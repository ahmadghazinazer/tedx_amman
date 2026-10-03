import { parsePublicBody, publicEmail, enforcePublicRateLimit, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { sendSecureEmail } from '../shared/email-utils';
import { getCorsHeaders } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const newsletterHtml = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to TEDxAmman</title>
</head>
<body style="margin:0;padding:0;background-color:#0d0d0d;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;color:#333333;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#0d0d0d;padding:40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.5);">

          <!-- Top Brand Accent Bar -->
          <tr>
            <td style="background:linear-gradient(90deg, #eb0028, #ff4d6d);height:6px;"></td>
          </tr>

          <!-- Header Section -->
          <tr>
            <td style="background-color:#111111;padding:36px 40px;text-align:left;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="font-size:26px;font-weight:900;color:#eb0028;letter-spacing:-1px;">TEDx</span><span style="font-size:26px;font-weight:900;color:#ffffff;letter-spacing:-1px;">Amman</span>
                    <div style="color:#888888;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;margin-top:4px;">x = independently organized TED event</div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="background-color:rgba(235,0,40,0.15);color:#ff4d6d;border:1px solid rgba(235,0,40,0.3);padding:6px 14px;border-radius:20px;font-size:11px;font-weight:bold;letter-spacing:0.5px;">
                      ✦ VIP Community
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Area -->
          <tr>
            <td style="padding:40px 40px 32px;background-color:#ffffff;">
              <h2 style="margin:0 0 16px 0;font-size:24px;font-weight:800;color:#111111;letter-spacing:-0.5px;">
                Welcome to the TEDxAmman Community!
              </h2>
              <p style="margin:0 0 24px 0;font-size:15px;color:#4b5563;line-height:1.6;">
                Thank you for subscribing to our official newsletter. You are now part of an exclusive circle that will be the very first to discover:
              </p>

              <!-- Highlights List -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
                <tr>
                  <td style="padding:10px 0;vertical-align:top;width:28px;">
                    <span style="color:#eb0028;font-size:16px;font-weight:bold;">✦</span>
                  </td>
                  <td style="padding:10px 0;font-size:14px;color:#374151;line-height:1.5;">
                    <strong style="color:#111111;">Speaker Announcements & Lineup Reveals:</strong> Ideas and visionaries shaping Jordan and the MENA region.
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;width:28px;">
                    <span style="color:#eb0028;font-size:16px;font-weight:bold;">✦</span>
                  </td>
                  <td style="padding:10px 0;font-size:14px;color:#374151;line-height:1.5;">
                    <strong style="color:#111111;">Early-Bird Ticket Access:</strong> Priority reservation windows before general public release.
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;width:28px;">
                    <span style="color:#eb0028;font-size:16px;font-weight:bold;">✦</span>
                  </td>
                  <td style="padding:10px 0;font-size:14px;color:#374151;line-height:1.5;">
                    <strong style="color:#111111;">Exclusive Behind-the-Scenes:</strong> Organizing team insights, venue updates, and community activations.
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
                <tr>
                  <td align="center">
                    <a href="https://tedxamman.org" style="display:inline-block;background-color:#eb0028;color:#ffffff !important;text-decoration:none;padding:14px 32px;border-radius:10px;font-weight:700;font-size:14px;letter-spacing:0.5px;box-shadow:0 10px 20px rgba(235,0,40,0.25);">
                      Visit Official Website →
                    </a>
                  </td>
                </tr>
              </table>

              <div style="border-top:1px solid #f0f0f0;padding-top:24px;">
                <p style="margin:0;font-size:14px;color:#111111;font-weight:600;">
                  Warm regards,<br/>
                  <span style="color:#eb0028;">The TEDxAmman Team</span>
                </p>
              </div>
            </td>
          </tr>

          <!-- Footer Area -->
          <tr>
            <td style="background-color:#f9fafb;padding:24px 40px;border-top:1px solid #e5e7eb;text-align:center;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding-bottom:12px;">
                    <a href="https://tedxamman.org" style="color:#111111;text-decoration:none;font-size:12px;font-weight:600;margin:0 10px;">Website</a>
                    <span style="color:#d1d5db;">•</span>
                    <a href="https://instagram.com/tedx_amman" style="color:#111111;text-decoration:none;font-size:12px;font-weight:600;margin:0 10px;">Instagram @tedx_amman</a>
                    <span style="color:#d1d5db;">•</span>
                    <a href="https://tedxamman.org/past-talks" style="color:#111111;text-decoration:none;font-size:12px;font-weight:600;margin:0 10px;">Past Talks</a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <p style="margin:0;font-size:11px;color:#9ca3af;line-height:1.5;">
                      You are receiving this email because you subscribed to our newsletter.<br/>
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
    const email = publicEmail(payload.email);
    await enforcePublicRateLimit(supabase, event, 'newsletter-subscribe', email);

    // Insert into Supabase
    const { error: dbError } = await supabase
      .from('newsletter_subscribers')
      .insert({ email })
      .select()
      .single();

    if (dbError) {
      // If error is unique violation (23505), they are already subscribed.
      if (dbError.code === '23505') {
        return { statusCode: 200, headers, body: JSON.stringify({ message: 'Your subscription request has been received.' }) };
      }
      console.error('Newsletter DB Error:', dbError);
      throw new Error('Database error');
    }

    // Send confirmation email
    await sendSecureEmail({
      to: email,
      subject: 'Welcome to TEDxAmman Newsletter!',
      html: newsletterHtml,
      emailType: 'newsletter_signup',
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ message: 'Your subscription request has been received.' }),
    };

  } catch (error: unknown) {
    if (error instanceof PublicRequestError) return {
      statusCode: error.statusCode,
      headers: { ...headers, ...(error.statusCode === 429 ? { 'Retry-After': '900' } : {}) },
      body: JSON.stringify({ error: error.message }),
    };
    console.error('Newsletter Function Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Internal server error' }),
    };
  }
};
