/**
 * Centralized Email Utility - TEDxAmman Ticketing System
 *
 * ALL outgoing emails MUST go through this module.
 * Provides:
 *  - Auto BCC archiving (TEDxAmmanarchive@gmail.com)
 *  - Retry with exponential backoff (3 attempts)
 *  - Failure logging to email_logs table
 *  - Admin alert on critical email failures
 *  - Gmail rate-limit detection
 */

// Shared server-only email module. This file is not a public Netlify endpoint.
import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createSecureTransporter, getRuntimeSmtp, invalidateSmtpRuntime, type SmtpRuntimeConfig } from './smtp-runtime';

// ─── Environment Configuration (no hardcoded values) ───
const SMTP_USER = process.env.SMTP_USER || 'a.alnazer@TEDxAmman.org';

const ARCHIVE_BCC_EMAIL = process.env.ARCHIVE_BCC_EMAIL || 'TEDxAmmanarchive@gmail.com';
const ADMIN_ALERT_EMAILS = (process.env.ADMIN_ALERT_EMAILS || 'a.alnazer@TEDxAmman.org,t.sarayji@TEDxAmman.org').split(',').map(e => e.trim());

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// ─── Supabase (lazy init for logging) ───
let _supabase: SupabaseClient | null = null;
function getSupabase() {
  if (!_supabase && SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
    _supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { global: { fetch: (input,init) => fetch(input,{ ...init,signal: AbortSignal.timeout(5000) }) } });
  }
  return _supabase;
}

// ─── Email Delivery Status Types ───
export type DeliveryStatus = 'SENDING' | 'SENT' | 'FAILED' | 'RETRYING' | 'BOUNCED' | 'RATE_LIMITED';

export interface SendEmailOptions {
  to: string | string[];
  cc?: string | string[];
  subject: string;
  html: string;
  from?: string;
  attachments?: NonNullable<SendMailOptions['attachments']>;
  bcc?: string | string[];
  emailType: string;
  adminId?: string | null;
  retries?: number;          // Default: 3
  skipBcc?: boolean;         // For admin alerts themselves (avoid infinite loop)
  skipLogging?: boolean;     // For internal retry notifications
  messageId?: string;
  replyTo?: string;
  smtpTimeoutMs?: number;
  headers?: Record<string,string>;
  /** Server-only override for explicitly authorized operational sends. Never accept from a public request. */
  smtpConfig?: SmtpRuntimeConfig;
}

export interface SendEmailResult {
  success: boolean;
  error?: string;
  deliveryStatus: DeliveryStatus;
  attempts: number;
  retryable?: boolean;
  uncertain?: boolean;
}

// ─── Helper: Classify SMTP errors ───
interface SmtpErrorDetails {
  code?: string | number;
  responseCode?: string | number;
  message?: string;
  command?: string;
}

function getSmtpErrorDetails(error: unknown): SmtpErrorDetails {
  if (!error || typeof error !== 'object') return { message: String(error || '') };
  return error as SmtpErrorDetails;
}

export function classifySmtpError(error: unknown): { status: DeliveryStatus; isRetryable: boolean; uncertain?: boolean; humanMessage: string } {
  const details = getSmtpErrorDetails(error);
  const code = details.responseCode || details.code || '';
  const msg = (details.message || '').toLowerCase();

  if (details.code === 'SMTP_CONFIGURATION') return { status: 'FAILED', isRetryable: false, humanMessage: 'SMTP configuration is unavailable. Check the saved profile and server configuration in SMTP Profiles.' };

  // Gmail rate limiting (421, 450)
  if (Number(code) >= 400 && Number(code) < 500) {
    return { status: 'RATE_LIMITED', isRetryable: true, humanMessage: 'Gmail rate limit reached. Will retry.' };
  }

  // Authentication must be classified before generic "invalid" recipient
  // matching because Gmail's 535 response contains "Invalid login".
  if (Number(code) === 535 || details.code === 'EAUTH' || msg.includes('authentication') || msg.includes('credentials') || msg.includes('username and password not accepted') || msg.includes('invalid login')) {
    return { status: 'FAILED', isRetryable: false, humanMessage: 'Google rejected the active SMTP credential. Update and activate a fresh App Password in SMTP Profiles.' };
  }

  // Bounce / invalid recipient (550, 553, 554)
  if ([550, 551, 552, 553, 554].includes(Number(code)) || msg.includes('not found') || msg.includes('does not exist') || msg.includes('rejected') || msg.includes('invalid')) {
    return { status: 'BOUNCED', isRetryable: false, humanMessage: `Recipient address bounced: ${details.message || 'Rejected by recipient server'}` };
  }

  // Only retry failures that prove SMTP never accepted the message. A lost
  // connection after DATA can mean delivery succeeded; blind retries duplicate mail.
  if (['CONN', 'EHLO', 'HELO', 'STARTTLS', 'AUTH', 'MAIL FROM', 'RCPT TO'].includes(details.command || '') || code === 'ECONNREFUSED' || code === 'EDNS') {
    return { status: 'FAILED', isRetryable: true, humanMessage: 'SMTP connection failed before message submission.' };
  }

  // No proof of rejection: require reconciliation before retrying.
  return { status: 'FAILED', isRetryable: false, uncertain: true, humanMessage: 'SMTP delivery outcome is uncertain. Check the provider before resending.' };
}

// ─── Helper: Log email to database ───
async function createEmailLog(
  sentTo: string | string[],
  emailType: string,
  adminId: string | null,
  subject: string,
  cc?: string | string[],
  bcc?: string[],
): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Email audit storage is not configured.');

  const recipients = Array.isArray(sentTo) ? sentTo : [sentTo];
  const { data, error } = await supabase.from('email_logs').insert({
    sent_to: String(recipients[0] || '').slice(0, 254),
    email_type: emailType,
    sent_by_admin_id: adminId || null,
    delivery_status: 'SENDING',
    metadata: {
      subject,
      recipients,
      cc: cc ? (Array.isArray(cc) ? cc : [cc]) : [],
      bcc: bcc || [],
    },
  }).select('id').single();
  if (error || !data) throw new Error('Unable to create the required email delivery record.');
  return data.id;
}

async function updateEmailLog(logId: string, deliveryStatus: DeliveryStatus, errorMessage?: string) {
  const supabase = getSupabase();
  if (!supabase) return;
  try {
    const { error } = await supabase.from('email_logs').update({
      delivery_status: deliveryStatus,
      error_message: errorMessage || null,
    }).eq('id', logId);
    if (error) throw error;
  } catch (err) {
    // The pre-delivery SENDING record remains as a visible reconciliation item.
    console.error('Failed to finalize email delivery record:', err);
  }
}

// ─── Helper: Sleep ───
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── MAIN: Send Email with BCC, Retry, and Failure Logging ───
export async function sendSecureEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  const {
    to,
    cc,
    subject,
    html,
    from = `"TEDxAmman" <${SMTP_USER}>`,
    attachments = [],
    bcc,
    emailType,
    adminId = null,
    retries = 3,
    skipBcc = false,
    skipLogging = false,
  } = options;

  // Build BCC list: always include archive + any explicit BCCs
  const bccList: string[] = [];
  if (!skipBcc) {
    bccList.push(ARCHIVE_BCC_EMAIL);
  }
  if (bcc) {
    const extraBcc = Array.isArray(bcc) ? bcc : [bcc];
    extraBcc.forEach(e => {
      if (!bccList.includes(e)) bccList.push(e);
    });
  }

  let lastError: unknown = null;
  let attempts = 0;
  let emailLogId = '';

  if (!skipLogging) {
    try {
      emailLogId = await createEmailLog(to, emailType, adminId, subject, cc, bccList);
    } catch (error) {
      const message = getSmtpErrorDetails(error).message || 'Unable to create email audit record.';
      console.error(`[EMAIL] Delivery blocked before SMTP: ${message}`);
      return { success: false, error: message, deliveryStatus: 'FAILED', attempts: 0 };
    }
  }

  let runtime: Awaited<ReturnType<typeof getRuntimeSmtp>>;
  try {
    runtime = options.smtpConfig
      ? { config: options.smtpConfig, transporter: createSecureTransporter(options.smtpConfig, options.smtpTimeoutMs) }
      : await getRuntimeSmtp();
  }
  catch {
    if (emailLogId) await updateEmailLog(emailLogId, 'FAILED', 'Email service configuration is unavailable. Check SMTP Profiles and server configuration.');
    return { success: false, error: 'Email service configuration is unavailable.', deliveryStatus: 'FAILED', attempts: 0, retryable: false };
  }
  const transporter = options.smtpTimeoutMs && !options.smtpConfig ? createSecureTransporter(runtime.config,options.smtpTimeoutMs) : runtime.transporter;
  const runtimeFrom = from.includes('<')
    ? from.replace(/<[^>]+>/, `<${runtime.config.username}>`)
    : `"${runtime.config.fromName}" <${runtime.config.username}>`;
  try {
    for (let attempt = 1; attempt <= retries; attempt++) {
      attempts = attempt;
      try {
        const delivery = await transporter.sendMail({
          from: runtimeFrom,
          to,
          cc,
          bcc: bccList.length > 0 ? bccList : undefined,
          subject,
          html,
          attachments,
          messageId: options.messageId,
          replyTo: options.replyTo,
          headers: options.headers,
        });

        if (delivery.rejected?.length) {
          const message = `SMTP accepted ${delivery.accepted?.length || 0} recipients and rejected ${delivery.rejected.length}. Review delivery before resending.`;
          if (emailLogId) await updateEmailLog(emailLogId, 'FAILED', message);
          return { success: false, error: message, deliveryStatus: 'FAILED', attempts, retryable: false, uncertain: true };
        }

        // Success - log it
        if (emailLogId) await updateEmailLog(emailLogId, 'SENT');

        return { success: true, deliveryStatus: 'SENT', attempts };

      } catch (error: unknown) {
        lastError = error;
        const classified = classifySmtpError(error);
        if (getSmtpErrorDetails(error).code === 'EAUTH' || Number(getSmtpErrorDetails(error).responseCode) === 535) invalidateSmtpRuntime();

        console.error(`[EMAIL] Attempt ${attempt}/${retries} FAILED for ${emailType} to ${Array.isArray(to) ? to[0] : to}: ${classified.humanMessage}`);

        if (!classified.isRetryable || attempt >= retries) {
          // Final failure - log to DB and alert admins
          if (emailLogId) await updateEmailLog(emailLogId, classified.status, classified.humanMessage);

          // Send admin alert for critical email failures (tickets, invoices)
          const criticalTypes = ['TICKET_QR', 'INVOICE', 'TICKET_CANCELLED', 'TICKET_RESEND'];
          if (criticalTypes.includes(emailType) && !options.skipBcc) {
            await sendEmailFailureAlert(to, emailType, classified.humanMessage, subject);
          }

          return {
            success: false,
            error: classified.humanMessage,
            deliveryStatus: classified.status,
            attempts,
            retryable: classified.isRetryable,
            uncertain: classified.uncertain,
          };
        }

        // Exponential backoff: 1s → 2s → 4s
        const delay = Math.pow(2, attempt - 1) * 1000;
        console.log(`[EMAIL] Retrying in ${delay}ms...`);
        await sleep(delay);
      }
    }

    // Should not reach here, but just in case
    return {
      success: false,
      error: getSmtpErrorDetails(lastError).message || 'Max retries exceeded',
      deliveryStatus: 'FAILED',
      attempts,
    };
  } finally {
    if (options.smtpTimeoutMs || options.smtpConfig) transporter.close();
  }
}

// ─── Admin Alert for Email Failures ───
async function sendEmailFailureAlert(
  failedRecipient: string | string[],
  emailType: string,
  errorMessage: string,
  originalSubject: string
) {
  const recipient = Array.isArray(failedRecipient) ? failedRecipient[0] : failedRecipient;
  const timestamp = new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman' });
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
  const safeRecipient = escapeHtml(recipient || 'Unknown');
  const safeEmailType = escapeHtml(emailType);
  const safeSubject = escapeHtml(originalSubject);
  const safeErrorMessage = escapeHtml(errorMessage);

  try {
    const runtime = await getRuntimeSmtp();
    const transporter = runtime.transporter;
    await transporter.sendMail({
      from: `"TEDxAmman System" <${runtime.config.username}>`,
      to: ADMIN_ALERT_EMAILS,
      bcc: ARCHIVE_BCC_EMAIL,
      subject: `⚠️ EMAIL DELIVERY FAILED: ${emailType.replace(/[\r\n]/g, ' ')} to ${recipient.replace(/[\r\n]/g, ' ')}`,
      html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background-color:#050505;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;background-color:#050505;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color:#111111;border-radius:16px;border:1px solid #222;box-shadow:0 20px 40px rgba(0,0,0,0.8);max-width:600px;width:100%;">
          <tr><td style="background:#fbbf24;height:6px;border-top-left-radius:16px;border-top-right-radius:16px;"></td></tr>
          <tr>
            <td style="padding:30px 40px 20px;background-color:#0a0a0a;border-bottom:1px solid #1a1a1a;">
              <span style="font-size:22px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;color:#ffffff;">Amman</span>
              <span style="display:inline-block;margin-left:8px;background:rgba(251,191,36,0.15);color:#fbbf24;font-size:9px;font-weight:800;padding:3px 8px;border-radius:4px;letter-spacing:1.5px;">EMAIL FAILURE</span>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 40px;text-align:center;">
              <div style="width:56px;height:56px;margin:0 auto 16px;background:rgba(251,191,36,0.1);border:1px solid rgba(251,191,36,0.25);border-radius:14px;line-height:56px;font-size:28px;">⚠️</div>
              <h1 style="margin:0 0 20px;font-size:20px;color:#ffffff;font-weight:800;">Email Delivery Failed</h1>
            </td>
          </tr>
          <tr><td style="padding:0 30px;"><div style="border-top:2px dashed #2a2a2a;"></div></td></tr>
          <tr>
            <td style="padding:25px 40px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#1a1a1a;border:1px solid #2a2a2a;border-radius:10px;">
                <tr><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:12px;color:#6b7280;">Recipient</td><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:13px;color:#ffffff;font-weight:600;text-align:right;">${safeRecipient}</td></tr>
                <tr><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:12px;color:#6b7280;">Email Type</td><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:13px;color:#e62b1e;font-weight:600;text-align:right;">${safeEmailType}</td></tr>
                <tr><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:12px;color:#6b7280;">Subject</td><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:13px;color:#ffffff;text-align:right;">${safeSubject}</td></tr>
                <tr><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:12px;color:#6b7280;">Time</td><td style="padding:12px 16px;border-bottom:1px solid #2a2a2a;font-size:13px;color:#ffffff;text-align:right;">${timestamp}</td></tr>
                <tr><td style="padding:12px 16px;font-size:12px;color:#6b7280;">Error</td><td style="padding:12px 16px;font-size:13px;color:#ef4444;font-weight:600;text-align:right;">${safeErrorMessage}</td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 40px 25px;">
              <div style="background:rgba(239,68,68,0.06);border:1px solid rgba(239,68,68,0.2);border-left:4px solid #ef4444;border-radius:0 10px 10px 0;padding:14px 18px;">
                <p style="margin:0;font-size:12px;color:#a0a0a0;line-height:1.5;">
                  <strong style="color:#ffffff;">Action Required:</strong> This customer may have paid but NOT received their ticket.
                  Go to <a href="https://TEDxAmman.org/admin/email-logs" style="color:#e62b1e;text-decoration:none;font-weight:600;">Admin Panel → Email Logs</a> to resend.
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#0a0a0a;padding:25px 40px;border-bottom-left-radius:16px;border-bottom-right-radius:16px;border-top:1px solid #1a1a1a;text-align:center;">
              <span style="font-size:22px;font-weight:900;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;color:#ffffff;">Amman</span>
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;margin-bottom:12px;">
                <tr>
                  <td style="text-align:center;">
                    <span style="font-size:11px;color:#666;">✉️ contact@TEDxAmman.org</span>
                    <span style="color:#333;margin:0 6px;">|</span>
                    <span style="font-size:11px;color:#666;">📞 +962 79 693 9305</span>
                  </td>
                </tr>
              </table>
              <table cellpadding="0" cellspacing="0" style="margin:0 auto 12px;">
                <tr>
                  <td style="padding:0 8px;"><a href="https://www.instagram.com/tedx_amman" style="color:#e62b1e;text-decoration:none;font-size:11px;font-weight:700;">📸 Instagram</a></td>
                  <td style="color:#333;">•</td>
                  <td style="padding:0 8px;"><a href="https://www.facebook.com/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:11px;font-weight:700;">📘 Facebook</a></td>
                  <td style="color:#333;">•</td>
                  <td style="padding:0 8px;"><a href="https://www.linkedin.com/company/TEDxAmman/" style="color:#e62b1e;text-decoration:none;font-size:11px;font-weight:700;">💼 LinkedIn</a></td>
                  <td style="color:#333;">•</td>
                  <td style="padding:0 8px;"><a href="https://TEDxAmman.org" style="color:#e62b1e;text-decoration:none;font-size:11px;font-weight:700;">🌐 Website</a></td>
                </tr>
              </table>
              <p style="margin:0;font-size:10px;color:#444;">© ${new Date().getFullYear()} TEDxAmman · Automated System Alert</p>
            </td>
          </tr>
          <tr><td style="background:#fbbf24;height:4px;border-bottom-left-radius:16px;border-bottom-right-radius:16px;"></td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `,
    });
  } catch (alertErr) {
    // If even the alert fails, just log to console - don't recurse
    console.error('[EMAIL] CRITICAL: Failed to send email failure alert:', alertErr);
  }
}

// ─── Export Constants for Other Modules ───
export const EMAIL_CONFIG = {
  SMTP_USER,
  ADMIN_ALERT_EMAILS,
  ARCHIVE_BCC_EMAIL,
};

// ─── Export the raw transporter for backward compatibility (broadcast bulk sends) ───
export async function getRawTransporter(): Promise<Transporter> {
  invalidateSmtpRuntime();
  return (await getRuntimeSmtp()).transporter;
}

export { invalidateSmtpRuntime };
