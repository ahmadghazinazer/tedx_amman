import { renderContactReply } from '../shared/community-email-templates';
export { formatMarkdownForEmail } from '../shared/community-email-templates';
import { parsePublicBody, publicText, publicEmail, enforcePublicRateLimit, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { sendSecureEmail } from '../shared/email-utils';
import { KNOWLEDGE_BASE } from '../shared/ai-knowledge';
import { getCorsHeaders } from '../shared/admin-security';
import { CONTACT_STATUS } from '../shared/contact-status';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function getGeminiApiKey(): string { return process.env.GEMINI_API_KEY?.trim() || ''; }

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const payload = parsePublicBody(event);
    const name = publicText(payload.name, 'Name', 100);
    const email = publicEmail(payload.email);
    const subject = publicText(payload.subject || payload['contact-subject'], 'Subject', 200, false);
    const message = publicText(payload.message, 'Message', 5000);
    if (/[\r\n]/.test(subject)) throw new PublicRequestError('Subject is invalid.');
    await enforcePublicRateLimit(supabase, event, 'contact-message', email);

    // Persist the inquiry before calling external providers.
    const { data: savedMessage, error: saveError } = await supabase.from('contact_messages')
      .insert({ name, email, subject, message, status: CONTACT_STATUS.unread }).select('id').single();
    if (saveError || !savedMessage) {
      // Log only the database error metadata; never log the inquiry contents.
      console.error('Contact inquiry persistence failed', {
        code: saveError?.code,
        message: saveError?.message,
        hint: saveError?.hint,
      });
      throw new Error('Unable to save inquiry');
    }

    // 1. Generate AI Response using Gemini with multi-model fallback
    let aiResponse = "Thank you for contacting TEDxAmman. We have received your message and our team will review it shortly. Stay tuned for our 2027 event updates!";

    const apiKey = getGeminiApiKey();

    if (apiKey && apiKey !== 'undefined' && apiKey !== 'null') {
      const models = [process.env.GEMINI_CONTACT_MODEL || 'gemini-flash-lite-latest'];

      const requestBody = {
        system_instruction: {
          parts: [{
            text: `You are Nashmi (نشمي), the official TEDxAmman AI Support Agent.
The user is contacting us via the website contact form.
Respond professionally, warmly, and concisely (max 150 words) to their email.

## 1. PRIMARY OBJECTIVE: HELP FIRST
- Your first responsibility is to HELP the user.
- Respond in the same language the user wrote their message in (English or Arabic).
- If human contact is needed for disputes or complex sponsorship contracts, provide contact@tedxamman.org or WhatsApp +962 7 9049 2074.

## 2. ANNOUNCED EVENT AND PLANNED DETAILS
- TEDxAmman 2027: Beyond Why. Share the announced theme and three pillars from the knowledge base.
- The planned date is 10 July 2027 in Amman, Jordan, with 4,000+ expected attendees.
- Roman Theatre, Hashemite Square and Odeon Theatre are planned venues. Clearly label the date, venues and programme as planned.
- Use the published prices and VIP dinner details from the knowledge base. Refer visitors to the tickets page for booking status. Speaker and performer names, programme timings and the dinner hotel remain subject to confirmation. Never promise TED publication.

## 3. VERIFIED KNOWLEDGE BASE:
${KNOWLEDGE_BASE}

Answer accurately based on this knowledge. Never invent unreleased dates, themes, prices, or policies.`
          }]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `Subject: ${subject || 'No Subject'}\nMessage: ${message}` }]
          }
        ],
        generationConfig: {
          maxOutputTokens: 450,
          temperature: 0.4,
        }
      };

      for (const model of models) {
        try {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            signal: AbortSignal.timeout(8_000),
            body: JSON.stringify(requestBody)
          });

          if (res.ok) {
            const data: any = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text && text.trim()) {
              aiResponse = text.trim();
              break;
            }
          } else {
            console.warn(`[contact-message] Gemini model ${model} status ${res.status}, trying fallback...`);
          }
        } catch (modelErr) {
          console.warn(`[contact-message] Gemini model ${model} fetch failed, trying next...`, modelErr);
        }
      }
    } else {
      console.warn("GEMINI_API_KEY is not set. Using fallback response.");
    }

    let delivered = false;
    try {
      const result = await sendSecureEmail({
        to: email, cc: 'management@tedxamman.org',
        subject: `Re: ${subject || 'Your Message to TEDxAmman'}`,
        html: renderContactReply(name, aiResponse, message), emailType: 'contact_auto_reply', retries: 1,
      });
      delivered = result.success;
    } catch { console.error('Contact inquiry saved; automatic reply delivery failed.'); }
    const { error: updateError } = await supabase.from('contact_messages')
      .update({ ai_response: aiResponse, status: delivered ? CONTACT_STATUS.answered : CONTACT_STATUS.unread }).eq('id', savedMessage.id);
    if (updateError) console.error('Contact reply status could not be updated.');

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Your message has been received.' }),
    };

  } catch (error: unknown) {
    if (error instanceof PublicRequestError) return {
      statusCode: error.statusCode,
      headers: { ...headers, ...(error.statusCode === 429 ? { 'Retry-After': '900' } : {}) },
      body: JSON.stringify({ error: error.message }),
    };
    console.error('Contact Function Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
