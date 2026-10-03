import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { enforcePublicRateLimit, escapeHtml, parsePublicBody, publicEmail, publicText, PublicRequestError } from '../shared/public-request';
import { getCorsHeaders } from '../shared/admin-security';
import { sendSecureEmail } from '../shared/email-utils';

interface EscalationPayload {
  name: string;
  email: string;
  phone: string;
  inquiryType?: string;
  message?: string;
  chatTranscript?: Array<{
    type: 'user' | 'bot';
    content: string;
    timestamp?: string;
  }>;
}

const supabase = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
);

export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'POST, OPTIONS');
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, message: 'Method Not Allowed' }),
    };
  }

  try {
    const payload = parsePublicBody(event) as unknown as EscalationPayload & Record<string, unknown>;
    const name = publicText(payload.name, 'Name', 100);
    const email = publicEmail(payload.email);
    const phone = publicText(payload.phone, 'Phone number', 40);
    if (!/^[+0-9()\-\s]{7,40}$/.test(phone)) throw new PublicRequestError('Phone number is invalid.');
    const inquiryType = publicText(payload.inquiryType, 'Inquiry type', 100, false);
    const message = publicText(payload.message, 'Message', 4000, false);
    await enforcePublicRateLimit(supabase, event, 'agent-escalation', email);

    const cleanName = escapeHtml(name);
    const cleanEmail = escapeHtml(email);
    const cleanPhone = escapeHtml(phone);
    const cleanType = escapeHtml(inquiryType || 'General Inquiry / Agent Escalation');
    const cleanMessage = escapeHtml(message || 'No additional note provided.');

    const transcript = Array.isArray(payload.chatTranscript)
      ? payload.chatTranscript.slice(0, 20).flatMap((entry) => {
        if (!entry || typeof entry !== 'object' || (entry.type !== 'user' && entry.type !== 'bot')) return [];
        const content = typeof entry.content === 'string' ? entry.content.trim().slice(0, 1200) : '';
        return content ? [{ type: entry.type, content }] : [];
      })
      : [];

    // Format chat transcript into clean HTML
    let transcriptHtml = '';
    if (transcript.length > 0) {
      transcriptHtml = transcript
        .map((m, idx) => {
          const isUser = m.type === 'user';
          const sender = isUser ? cleanName : 'TEDxAmman AI Agent';
          const bg = isUser ? '#f4f4f5' : '#fff1f0';
          const border = isUser ? '#e4e4e7' : '#fecdd3';
          const color = isUser ? '#18181b' : '#991b1b';
          const cleanText = escapeHtml(String(m.content || '').slice(0, 2000));

          return `
            <div style="margin-bottom: 12px; padding: 12px 16px; background-color: ${bg}; border: 1px solid ${border}; border-radius: 8px;">
              <div style="font-size: 11px; font-weight: bold; color: ${color}; text-transform: uppercase; margin-bottom: 4px;">
                ${idx + 1}. ${sender}
              </div>
              <div style="font-size: 14px; color: #27272a; line-height: 1.5; white-space: pre-wrap;">
                ${cleanText}
              </div>
            </div>
          `;
        })
        .join('');
    } else {
      transcriptHtml = '<p style="color: #71717a; font-style: italic;">No prior chat messages recorded.</p>';
    }

    const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>New AI Agent Inquiry Escalation</title>
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #09090b; color: #ffffff; margin: 0; padding: 24px;">
        <div style="max-width: 650px; margin: 0 auto; background-color: #18181b; border: 1px solid #27272a; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">

          <!-- Header -->
          <div style="background: linear-gradient(135deg, #e62b1e 0%, #991b1b 100%); padding: 24px 32px; text-align: left;">
            <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #ffffff; letter-spacing: -0.5px;">
              TEDx<span style="color: #ffffff;">Amman</span> AI Concierge Escalation
            </h1>
            <p style="margin: 6px 0 0 0; font-size: 13px; color: rgba(255,255,255,0.85);">
              New direct attendee inquiry transferred to Management
            </p>
          </div>

          <!-- Body Container -->
          <div style="padding: 32px; background-color: #ffffff; color: #18181b;">

            <!-- Contact Card -->
            <div style="background-color: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <h2 style="margin: 0 0 14px 0; font-size: 16px; color: #e62b1e; font-weight: bold;">
                👤 Contact Information
              </h2>
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <tr>
                  <td style="padding: 6px 0; font-weight: bold; width: 140px; color: #52525b;">Name:</td>
                  <td style="padding: 6px 0; color: #18181b; font-weight: 600;">${cleanName}</td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-weight: bold; color: #52525b;">Email:</td>
                  <td style="padding: 6px 0; color: #18181b;"><a href="mailto:${cleanEmail}" style="color: #e62b1e; text-decoration: none; font-weight: bold;">${cleanEmail}</a></td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-weight: bold; color: #52525b;">Phone:</td>
                  <td style="padding: 6px 0; color: #18181b;"><a href="tel:${cleanPhone}" style="color: #18181b; text-decoration: none; font-weight: 600;">${cleanPhone}</a></td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-weight: bold; color: #52525b;">Inquiry Topic:</td>
                  <td style="padding: 6px 0; color: #18181b;"><span style="background-color: #fee2e2; color: #991b1b; padding: 2px 8px; border-radius: 6px; font-weight: bold; font-size: 12px;">${cleanType}</span></td>
                </tr>
                <tr>
                  <td style="padding: 6px 0; font-weight: bold; color: #52525b;">Submitted At:</td>
                  <td style="padding: 6px 0; color: #71717a; font-size: 13px;">${new Date().toLocaleString('en-US', { timeZone: 'Asia/Amman' })} (Amman Time)</td>
                </tr>
              </table>
            </div>

            <!-- User Note -->
            ${
              cleanMessage !== 'No additional note provided.'
                ? `
                <div style="margin-bottom: 24px;">
                  <h3 style="margin: 0 0 8px 0; font-size: 14px; font-weight: bold; color: #18181b;">
                    📝 User's Specific Note / Question:
                  </h3>
                  <div style="background-color: #fafafa; border-left: 4px solid #e62b1e; padding: 12px 16px; border-radius: 0 8px 8px 0; font-size: 14px; color: #3f3f46; line-height: 1.6;">
                    ${cleanMessage}
                  </div>
                </div>
              `
                : ''
            }

            <!-- Transcript Section -->
            <div style="margin-top: 24px;">
              <h3 style="margin: 0 0 12px 0; font-size: 15px; font-weight: bold; color: #18181b; border-bottom: 1px solid #e4e4e7; padding-bottom: 8px;">
                💬 AI Conversation Transcript
              </h3>
              <div style="max-height: 400px; overflow-y: auto; padding-right: 4px;">
                ${transcriptHtml}
              </div>
            </div>

          </div>

          <!-- Footer -->
          <div style="background-color: #18181b; padding: 16px 32px; font-size: 12px; color: #a1a1aa; text-align: center; border-top: 1px solid #27272a;">
            Sent automatically by <strong>TEDxAmman AI Agent System</strong> • <a href="https://tedxamman.org" style="color: #e62b1e; text-decoration: none;">tedxamman.org</a>
          </div>

        </div>
      </body>
      </html>
    `;

    // Send email to management@tedxamman.org
    let emailSent = false;
    let emailError = '';

    try {
      const result = await sendSecureEmail({
        to: 'management@tedxamman.org',
        subject: `[AI Agent Escalation] ${cleanType} from ${cleanName}`,
        html: emailHtml,
        emailType: 'AI_AGENT_ESCALATION',
      });
      emailSent = result.success;
      if (!result.success) {
        emailError = result.error || 'SMTP delivery failed';
        console.warn('[agent-escalation] sendSecureEmail warning:', emailError);
      }
    } catch (sendErr: any) {
      emailError = sendErr?.message || 'SMTP exception';
      console.warn('[agent-escalation] sendSecureEmail exception:', emailError);
    }

    // Always persist escalation to database so management never loses an inquiry
    try {
        await supabase.from('email_logs').insert({
          sent_to: 'management@tedxamman.org',
          email_type: 'AI_AGENT_ESCALATION',
          delivery_status: emailSent ? 'SENT' : 'FAILED',
          error_message: emailSent ? null : `SMTP rejected: ${emailError}. Stored for management review.`,
          metadata: {
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            inquiry_type: cleanType,
            user_note: cleanMessage,
            transcript_count: transcript.length,
            submitted_at: new Date().toISOString(),
          },
        });
    } catch (dbErr: any) {
      console.warn('[agent-escalation] Supabase backup log error:', dbErr?.message);
    }

    return {
      statusCode: emailSent ? 200 : 503,
      headers,
      body: JSON.stringify({
        success: emailSent,
        message: emailSent
          ? 'Your inquiry and conversation transcript have been delivered to TEDxAmman Management. Our team will get back to you shortly.'
          : 'We could not deliver the inquiry right now. Please contact us directly via contact@tedxamman.org or WhatsApp +962 7 9049 2074.',
      }),
    };
  } catch (error: any) {
    console.error('Error in agent escalation handler:', error);
    if (error instanceof PublicRequestError) {
      return { statusCode: error.statusCode, headers, body: JSON.stringify({ success: false, message: error.message }) };
    }
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        message: 'An error occurred while processing your request.',
      }),
    };
  }
};
