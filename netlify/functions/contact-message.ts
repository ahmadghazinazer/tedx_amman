import { parsePublicBody, publicText, publicEmail, escapeHtml, enforcePublicRateLimit, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { sendSecureEmail } from '../shared/email-utils';
import { KNOWLEDGE_BASE } from '../shared/ai-knowledge';
import { getCorsHeaders } from '../shared/admin-security';
import { CONTACT_STATUS } from '../shared/contact-status';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

export function formatMarkdownForEmail(text: string): string {
  return escapeHtml(text).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>');
}

const aiEmailHtml = (name: string, aiResponse: string, userMessage: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>TEDxAmman Support Response</title>
</head>
<body style="margin:0;padding:0;background-color:#050505;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;color:#e5e7eb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#050505;padding:40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#0d0d0f;border:1px solid #222228;border-radius:18px;overflow:hidden;box-shadow:0 24px 48px rgba(0,0,0,0.85);">

          <!-- Top TED Red Accent Line -->
          <tr>
            <td style="background:linear-gradient(90deg, #eb0028 0%, #ff2e4d 50%, #eb0028 100%);height:5px;"></td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td style="background-color:#0a0a0c;padding:34px 40px 28px;border-bottom:1px solid #1a1a20;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <span style="font-size:28px;font-weight:900;color:#eb0028;letter-spacing:-1.2px;line-height:1;">TEDx</span><span style="font-size:28px;font-weight:900;color:#ffffff;letter-spacing:-1.2px;line-height:1;">Amman</span>
                    <div style="color:#71717a;font-size:10.5px;letter-spacing:1.8px;text-transform:uppercase;margin-top:5px;font-weight:600;">x = independently organized TED event</div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;background:rgba(235,0,40,0.12);color:#ff4d6d;border:1px solid rgba(235,0,40,0.3);padding:6px 14px;border-radius:20px;font-size:11px;font-weight:700;letter-spacing:0.5px;">
                      ✦ Nashmi AI Support
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Area -->
          <tr>
            <td style="padding:36px 40px 24px;background-color:#0d0d0f;">
              <p style="margin:0 0 16px 0;font-size:16px;font-weight:700;color:#ffffff;">
                Dear ${escapeHtml(name || 'Friend')},
              </p>
              <p style="margin:0 0 24px 0;font-size:14px;color:#a1a1aa;line-height:1.7;">
                Thank you for contacting TEDxAmman. Here is an automated response from <strong style="color:#ffffff;">Nashmi (نشمي)</strong>, our website assistant. Our team can help if your question needs a personal reply:
              </p>

              <!-- AI Response Card -->
              <div style="background-color:#141418;border:1px solid #272730;border-left:4px solid #eb0028;border-radius:12px;padding:24px 24px 22px;margin-bottom:26px;">
                <div style="font-size:11px;font-weight:800;color:#eb0028;text-transform:uppercase;letter-spacing:1.2px;margin-bottom:12px;display:flex;align-items:center;">
                  Response from Nashmi:
                </div>
                <div style="font-size:14px;color:#f4f4f5;line-height:1.8;">
                  ${formatMarkdownForEmail(aiResponse)}
                </div>
              </div>

              <!-- Live AI Agent Interactive Card -->
              <div style="background:linear-gradient(135deg, rgba(235,0,40,0.08) 0%, rgba(20,20,24,0.9) 100%);border:1px solid rgba(235,0,40,0.25);border-radius:14px;padding:22px 24px;margin-bottom:26px;text-align:left;">
                <div style="font-size:13px;font-weight:800;color:#ffffff;margin-bottom:6px;">
                  💬 Want to continue this conversation or ask further questions?
                </div>
                <p style="margin:0 0 14px 0;font-size:13px;color:#a1a1aa;line-height:1.6;">
                  You can chat directly with our Live AI Agent in real-time on our website. Ask about published event updates, volunteering, speaking, or sponsorship.
                </p>
                <a href="https://tedxamman.org/ai-agent" style="display:inline-block;background-color:#eb0028;color:#ffffff;padding:10px 22px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:700;letter-spacing:0.3px;box-shadow:0 4px 12px rgba(235,0,40,0.35);">
                  Chat with Live AI Agent →
                </a>
              </div>

              <!-- Original Message Quote -->
              <div style="background-color:#121215;border-radius:10px;padding:16px 20px;margin-bottom:26px;border:1px solid #1e1e24;">
                <div style="font-size:11px;font-weight:700;color:#71717a;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:6px;">
                  Your Original Inquiry:
                </div>
                <div style="font-size:13px;color:#d4d4d8;line-height:1.6;font-style:italic;">
                  "${escapeHtml(userMessage)}"
                </div>
              </div>

              <!-- Human Team Assistance Note -->
              <div style="background-color:#111114;border:1px solid #202026;border-radius:12px;padding:18px 20px;margin-bottom:24px;">
                <p style="margin:0;font-size:13px;color:#a1a1aa;line-height:1.65;">
                  <strong style="color:#ffffff;">Need further assistance or personal help?</strong><br/>
                  Feel free to <strong style="color:#eb0028;">reply directly to this email</strong> so one of our organizing team members can review your case and personally get back to you.
                </p>
              </div>

              <div style="border-top:1px solid #1c1c22;padding-top:20px;margin-top:10px;">
                <p style="margin:0;font-size:13px;color:#d4d4d8;font-weight:600;">
                  Warm regards,<br/>
                  <span style="color:#eb0028;font-weight:700;">TEDxAmman Organizing Team</span>
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer Area -->
          <tr>
            <td style="background-color:#09090b;padding:26px 40px;border-top:1px solid #1c1c22;text-align:center;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding-bottom:14px;">
                    <a href="https://tedxamman.org" style="color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;margin:0 12px;">Official Website</a>
                    <span style="color:#3f3f46;">•</span>
                    <a href="https://tedxamman.org/ai-agent" style="color:#ff4d6d;text-decoration:none;font-size:12px;font-weight:700;margin:0 12px;">Live AI Agent</a>
                    <span style="color:#3f3f46;">•</span>
                    <a href="https://instagram.com/tedx_amman" style="color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;margin:0 12px;">Instagram @tedx_amman</a>
                    <span style="color:#3f3f46;">•</span>
                    <a href="https://tedxamman.org/past-talks" style="color:#ffffff;text-decoration:none;font-size:12px;font-weight:700;margin:0 12px;">Past Talks</a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <p style="margin:0;font-size:11px;color:#71717a;line-height:1.6;">
                      Roman Theatre, Downtown Amman, Jordan<br/>
                      This independent TEDx event is operated under license from TED.<br/>
                      &copy; ${new Date().getFullYear()} TEDxAmman. All rights reserved.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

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
- Speakers, performing artists, ticket prices and the proposed gala dinner details remain subject to confirmation. Never invent these or promise TED publication.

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
        html: aiEmailHtml(name, aiResponse, message), emailType: 'contact_auto_reply', retries: 1,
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
