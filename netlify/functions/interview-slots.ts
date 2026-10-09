import { cancelGoogleCalendarMeeting } from '../shared/google-calendar';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { createInvitationCode, hashInvitationCode, formatInvitationCode } from '../shared/invitation-security';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';
import fs from 'fs';
import path from 'path';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
void ALLOWED_ORIGIN;

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const withoutPlaintextCode = (metadata: unknown): Record<string, unknown> => {
  const safe = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
    ? { ...(metadata as Record<string, unknown>) }
    : {};
  delete safe.plaintext_code;
  return safe;
};

const loadEmailAsset = (fileName: string) => {
  try {
    const filePath = path.join(process.cwd(), 'src', 'assets', fileName);
    return fs.existsSync(filePath) ? fs.readFileSync(filePath) : null;
  } catch { return null; }
};
const invitationHero = loadEmailAsset('tedxamman_54968990630_o.jpg');

// ─── Reminder Email (“You haven’t booked your slot yet”) ───────────────────────────
function buildReminderEmail(params: {
  firstName: string;
  fullName: string;
  email: string;
  invitationCode: string;
  invitationUrl: string;
  availableSlots: Array<{ datetime: string; duration_minutes: number; label?: string | null }>;
  expiresAtLabel: string;
  hasHero: boolean;
}): string {
  const safeName = escapeHtml(params.firstName);
  const safeEmail = escapeHtml(params.email);
  const safeCode = escapeHtml(params.invitationCode);
  const safeUrl = escapeHtml(params.invitationUrl);
  const safeExpiry = escapeHtml(params.expiresAtLabel);

  const slotsHtml = params.availableSlots.length > 0
    ? params.availableSlots.slice(0, 8).map((slot, i) => {
      const dt = new Date(slot.datetime);
      const dateLabel = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman' });
      const timeLabel = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short' });
      return `<tr><td style="padding:11px 20px;border-bottom:1px solid #222;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:26px;height:26px;border-radius:50%;background:#e62b1e;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:900;flex-shrink:0;">${i + 1}</div>
            <div><div style="color:#fff;font-size:13px;font-weight:800;">${escapeHtml(dateLabel)}</div>
              <div style="color:#9a9a9a;font-size:11px;margin-top:2px;">${escapeHtml(timeLabel)} &nbsp;·&nbsp; ${slot.duration_minutes} min${slot.label ? ` &nbsp;·&nbsp; <span style="color:#e62b1e">${escapeHtml(slot.label)}</span>` : ''}</div>
            </div></div></td></tr>`;
    }).join('')
    : `<tr><td style="padding:16px 20px;color:#555;font-size:13px;text-align:center;font-style:italic;">Slots are being finalized — visit the link below to see the latest availability.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Friendly reminder — your TEDxAmman interview slot is still waiting for you. Act now before slots fill up.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>

        <!-- Header -->
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
              <div style="margin-top:6px;color:#606060;font-size:9px;letter-spacing:2px;text-transform:uppercase;">x = independently organized TED event</div>
            </td>
            <td valign="middle" align="right">
              <span style="display:inline-block;padding:8px 13px;background:linear-gradient(135deg,rgba(255,165,0,0.15),rgba(255,140,0,0.05));border:1px solid rgba(255,165,0,0.35);border-radius:999px;color:#ffaa00;font-size:9px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">&#9201; Action Required</span>
            </td>
          </tr></table>
        </td></tr>

        ${params.hasHero ? `<tr><td><img src="cid:invitationHero" alt="TEDxAmman conference" width="640" style="display:block;width:100%;height:auto;max-height:200px;object-fit:cover;border:0;"></td></tr>` : ''}

        <!-- Urgent Banner -->
        <tr><td style="padding:24px 38px 0;">
          <div style="background:linear-gradient(135deg,rgba(255,165,0,0.08),rgba(230,43,30,0.08));border:1px solid rgba(255,165,0,0.25);border-radius:14px;padding:22px 26px;margin-bottom:28px;">
            <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:12px;">
              <span style="font-size:18px;">&#9201;</span>
              <span style="color:#ffaa00;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Friendly Reminder &mdash; Action Required</span>
            </div>
            <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear <strong style="color:#ffffff;">${safeName}</strong>,</p>
            <h1 style="margin:0 0 16px;color:#ffffff;font-size:26px;line-height:1.25;letter-spacing:-0.6px;font-weight:900;">You haven&rsquo;t scheduled your<br><span style="color:#e62b1e;">TEDxAmman interview yet.</span></h1>
            <p style="margin:0;color:#b0b0b0;font-size:14px;line-height:1.8;">We noticed you haven&rsquo;t selected an interview time slot yet. <strong style="color:#fff;">Interview slots are limited and filling up fast.</strong> Please book your preferred time as soon as possible.</p>
          </div>
        </td></tr>

        <!-- Available Slots -->
        <tr><td style="padding:0 38px 28px;">
          <p style="margin:0 0 12px;color:#fff;font-size:14px;font-weight:800;">Available Interview Slots</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:12px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Interview schedule &middot; Amman Time (UTC+3)</td></tr>
            ${slotsHtml}
          </table>
        </td></tr>

        <!-- Your Code -->
        <tr><td style="padding:0 38px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Your personal access</td></tr>
            <tr><td style="padding:18px 20px;color:#777;font-size:12px;border-bottom:1px solid #252525;">Your invitation code</td><td align="right" style="padding:18px 20px;color:#e62b1e;font-family:Courier New,monospace;font-size:22px;font-weight:900;letter-spacing:2.5px;border-bottom:1px solid #252525;">${safeCode}</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;">Valid until</td><td align="right" style="padding:14px 20px;color:#fff;font-size:12px;font-weight:700;">${safeExpiry}</td></tr>
          </table>
        </td></tr>

        <!-- CTA -->
        <tr><td style="padding:0 38px 36px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:18px 46px;background:linear-gradient(135deg,#e62b1e,#c41f14);color:#fff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:900;letter-spacing:0.3px;box-shadow:0 8px 32px rgba(230,43,30,0.35);">Book My Interview Slot &rarr;</a>
          <p style="margin:14px 0 0;color:#4a4a4a;font-size:11px;">Or visit: <a href="${safeUrl}" style="color:#e62b1e;text-decoration:none;">${safeUrl}</a></p>
          <p style="margin:8px 0 0;color:#4a4a4a;font-size:11px;">This invitation is personal and assigned to <strong style="color:#7a7a7a;">${safeEmail}</strong>. Do not share your code.</p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:24px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          <span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
          <p style="margin:10px 0 4px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management Team</p>
          <p style="margin:0;color:#505050;font-size:10px;line-height:1.7;">TEDxAmman is independently organized under license from TED. If you have questions, reply to this email &mdash; our team will respond promptly.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Reschedule Email (“Please select a new interview time slot”) ────────────
function buildRescheduleEmail(params: {
  firstName: string;
  fullName: string;
  email: string;
  invitationCode: string;
  invitationUrl: string;
  previousSlotDate: string;
  reason?: string;
  availableSlots: Array<{ datetime: string; duration_minutes: number; label?: string | null }>;
  expiresAtLabel: string;
  hasHero: boolean;
}): string {
  const safeName = escapeHtml(params.firstName);
  const safeCode = escapeHtml(params.invitationCode);
  const safeUrl = escapeHtml(params.invitationUrl);
  const safeExpiry = escapeHtml(params.expiresAtLabel);
  const safePrev = escapeHtml(params.previousSlotDate);
  const safeReason = params.reason ? escapeHtml(params.reason) : '';

  const slotsHtml = params.availableSlots.length > 0
    ? params.availableSlots.slice(0, 8).map((slot, i) => {
      const dt = new Date(slot.datetime);
      const dateLabel = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman' });
      const timeLabel = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short' });
      return `<tr><td style="padding:11px 20px;border-bottom:1px solid #222;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:26px;height:26px;border-radius:50%;background:#e62b1e;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:900;flex-shrink:0;">${i + 1}</div>
            <div><div style="color:#fff;font-size:13px;font-weight:800;">${escapeHtml(dateLabel)}</div>
              <div style="color:#9a9a9a;font-size:11px;margin-top:2px;">${escapeHtml(timeLabel)} &nbsp;·&nbsp; ${slot.duration_minutes} min${slot.label ? ` &nbsp;·&nbsp; <span style="color:#e62b1e">${escapeHtml(slot.label)}</span>` : ''}</div>
            </div></div></td></tr>`;
    }).join('')
    : `<tr><td style="padding:16px 20px;color:#555;font-size:13px;text-align:center;font-style:italic;">Slots are being updated &mdash; visit the link below to view available times.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your TEDxAmman interview has been rescheduled. Please choose your new time slot.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>

        <!-- Header -->
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
              <div style="margin-top:6px;color:#606060;font-size:9px;letter-spacing:2px;text-transform:uppercase;">x = independently organized TED event</div>
            </td>
            <td valign="middle" align="right">
              <span style="display:inline-block;padding:8px 13px;background:rgba(230,43,30,0.15);border:1px solid rgba(230,43,30,0.35);border-radius:999px;color:#e62b1e;font-size:9px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">&#128197; Reschedule</span>
            </td>
          </tr></table>
        </td></tr>

        ${params.hasHero ? `<tr><td><img src="cid:invitationHero" alt="TEDxAmman conference" width="640" style="display:block;width:100%;height:auto;max-height:200px;object-fit:cover;border:0;"></td></tr>` : ''}

        <!-- Reschedule Banner -->
        <tr><td style="padding:24px 38px 0;">
          <div style="background:linear-gradient(135deg,rgba(230,43,30,0.1),rgba(20,20,20,0.8));border:1px solid rgba(230,43,30,0.3);border-radius:14px;padding:22px 26px;margin-bottom:28px;">
            <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:12px;">
              <span style="font-size:18px;">&#128197;</span>
              <span style="color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Interview Rescheduling</span>
            </div>
            <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear <strong style="color:#ffffff;">${safeName}</strong>,</p>
            <h1 style="margin:0 0 16px;color:#ffffff;font-size:24px;line-height:1.25;letter-spacing:-0.6px;font-weight:900;">Please select a new time slot for your<br><span style="color:#e62b1e;">TEDxAmman interview.</span></h1>
            <p style="margin:0 0 12px;color:#b0b0b0;font-size:14px;line-height:1.8;">Your previously scheduled interview on <strong style="color:#fff;">${safePrev}</strong> needs to be rescheduled${safeReason ? ` due to: <em style="color:#ddd;">"${safeReason}"</em>` : '.'}</p>
            <p style="margin:0;color:#b0b0b0;font-size:14px;line-height:1.8;">Your personal invitation has been reactivated. Please select another slot that fits your schedule best.</p>
          </div>
        </td></tr>

        <!-- Available Slots -->
        <tr><td style="padding:0 38px 28px;">
          <p style="margin:0 0 12px;color:#fff;font-size:14px;font-weight:800;">Available Interview Times</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:12px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Amman Time (UTC+3)</td></tr>
            ${slotsHtml}
          </table>
        </td></tr>

        <!-- Access Code -->
        <tr><td style="padding:0 38px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Your personal access code</td></tr>
            <tr><td style="padding:18px 20px;color:#777;font-size:12px;border-bottom:1px solid #252525;">Invitation Code</td><td align="right" style="padding:18px 20px;color:#e62b1e;font-family:Courier New,monospace;font-size:22px;font-weight:900;letter-spacing:2.5px;border-bottom:1px solid #252525;">${safeCode}</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;">Valid until</td><td align="right" style="padding:14px 20px;color:#fff;font-size:12px;font-weight:700;">${safeExpiry}</td></tr>
          </table>
        </td></tr>

        <!-- CTA Button -->
        <tr><td style="padding:0 38px 36px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:18px 46px;background:linear-gradient(135deg,#e62b1e,#c41f14);color:#fff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:900;letter-spacing:0.3px;box-shadow:0 8px 32px rgba(230,43,30,0.35);">Choose New Interview Slot &rarr;</a>
          <p style="margin:14px 0 0;color:#4a4a4a;font-size:11px;">Or visit: <a href="${safeUrl}" style="color:#e62b1e;text-decoration:none;">${safeUrl}</a></p>
          <p style="margin:8px 0 0;color:#4a4a4a;font-size:11px;">Have questions? Visit our <a href="https://tedxamman.org/ai-agent" style="color:#e62b1e;text-decoration:none;">AI Assistant</a> or reply directly to this email.</p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:24px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          <span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
          <p style="margin:10px 0 4px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management Team</p>
          <p style="margin:0;color:#505050;font-size:10px;line-height:1.7;">TEDxAmman is independently organized under license from TED. If you need assistance, reply to this email &mdash; we are here to help.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Date Cancellation Apology Email (“Sincere apologies & priority reschedule”) ────
function buildDateCancellationApologyEmail(params: {
  candidateName: string;
  candidateEmail: string;
  cancelledDateLabel: string;
  cancelledTimeLabel: string;
  reason?: string;
  invitationCode: string;
  invitationUrl: string;
  expiresAtLabel: string;
  availableSlots: Array<{ datetime: string; duration_minutes: number; label?: string | null }>;
  hasHero: boolean;
}): string {
  const safeName = escapeHtml(params.candidateName);
  const safeEmail = escapeHtml(params.candidateEmail);
  const safeCode = escapeHtml(params.invitationCode);
  const safeUrl = escapeHtml(params.invitationUrl);
  const safeExpiry = escapeHtml(params.expiresAtLabel);
  const safeDate = escapeHtml(params.cancelledDateLabel);
  const safeTime = escapeHtml(params.cancelledTimeLabel);
  const safeReason = params.reason ? escapeHtml(params.reason) : '';

  const slotsHtml = params.availableSlots.length > 0
    ? params.availableSlots.slice(0, 8).map((slot, i) => {
      const dt = new Date(slot.datetime);
      const dateLabel = dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Amman' });
      const timeLabel = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short' });
      return `<tr><td style="padding:11px 20px;border-bottom:1px solid #222;">
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="width:26px;height:26px;border-radius:50%;background:#e62b1e;display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:900;flex-shrink:0;">${i + 1}</div>
            <div><div style="color:#fff;font-size:13px;font-weight:800;">${escapeHtml(dateLabel)}</div>
              <div style="color:#9a9a9a;font-size:11px;margin-top:2px;">${escapeHtml(timeLabel)} &nbsp;·&nbsp; ${slot.duration_minutes} min${slot.label ? ` &nbsp;·&nbsp; <span style="color:#e62b1e">${escapeHtml(slot.label)}</span>` : ''}</div>
            </div></div></td></tr>`;
    }).join('')
    : `<tr><td style="padding:16px 20px;color:#555;font-size:13px;text-align:center;font-style:italic;">New interview slots are being updated &mdash; click the button below to view current availability.</td></tr>`;

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Important update regarding your TEDxAmman interview. Please accept our sincere apologies and choose a new time slot.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>

        <!-- Header -->
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
              <div style="margin-top:6px;color:#606060;font-size:9px;letter-spacing:2px;text-transform:uppercase;">x = independently organized TED event</div>
            </td>
            <td valign="middle" align="right">
              <span style="display:inline-block;padding:8px 13px;background:rgba(230,43,30,0.15);border:1px solid rgba(230,43,30,0.4);border-radius:999px;color:#ff4757;font-size:9px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">&#9888;&#65039; Schedule Notice</span>
            </td>
          </tr></table>
        </td></tr>

        ${params.hasHero ? `<tr><td><img src="cid:invitationHero" alt="TEDxAmman conference" width="640" style="display:block;width:100%;height:auto;max-height:200px;object-fit:cover;border:0;"></td></tr>` : ''}

        <!-- Apology & Notice Card -->
        <tr><td style="padding:26px 38px 0;">
          <div style="background:linear-gradient(135deg,rgba(230,43,30,0.12),rgba(20,20,20,0.9));border:1px solid rgba(230,43,30,0.35);border-radius:14px;padding:24px 26px;margin-bottom:26px;">
            <div style="display:inline-flex;align-items:center;gap:8px;margin-bottom:12px;">
              <span style="color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">&#128591; Sincere Apologies &middot; Priority Reschedule</span>
            </div>
            <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear <strong style="color:#ffffff;">${safeName}</strong>,</p>
            <h1 style="margin:0 0 16px;color:#ffffff;font-size:24px;line-height:1.25;letter-spacing:-0.6px;font-weight:900;">
              We sincerely apologize for the disruption to your schedule.
            </h1>
            <p style="margin:0 0 14px;color:#c0c0c0;font-size:14px;line-height:1.8;">
              Due to unforeseen schedule adjustments${safeReason ? ` (<em>"${safeReason}"</em>)` : ''}, all interviews previously scheduled for <strong style="color:#ffffff;">${safeDate}</strong> must regrettably be cancelled and rescheduled.
            </p>
            <div style="background:rgba(0,0,0,0.4);border-left:3px solid #e62b1e;padding:12px 16px;border-radius:6px;margin-bottom:14px;">
              <div style="color:#888;font-size:11px;text-transform:uppercase;letter-spacing:1px;font-weight:700;">Cancelled Meeting Time</div>
              <div style="color:#ffffff;font-size:14px;font-weight:800;margin-top:2px;">${safeDate} &middot; ${safeTime}</div>
            </div>
            <p style="margin:0;color:#c0c0c0;font-size:14px;line-height:1.8;">
              Your candidacy and your time are extremely important to our team. To ensure this does not disadvantage you in any way, we have <strong style="color:#fff;">issued you a fresh priority invitation code</strong> with extended validity so you can choose any other available time slot that suits you best.
            </p>
          </div>
        </td></tr>

        <!-- Available Slots Preview -->
        <tr><td style="padding:0 38px 24px;">
          <p style="margin:0 0 12px;color:#fff;font-size:14px;font-weight:800;">Alternative Upcoming Interview Times</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:12px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Amman Time (UTC+3)</td></tr>
            ${slotsHtml}
          </table>
        </td></tr>

        <!-- Reactivated Token Box -->
        <tr><td style="padding:0 38px 26px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Your Priority Invitation Code</td></tr>
            <tr><td style="padding:18px 20px;color:#777;font-size:12px;border-bottom:1px solid #252525;">Invitation Code</td><td align="right" style="padding:18px 20px;color:#e62b1e;font-family:Courier New,monospace;font-size:22px;font-weight:900;letter-spacing:2.5px;border-bottom:1px solid #252525;">${safeCode}</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;">Valid until</td><td align="right" style="padding:14px 20px;color:#fff;font-size:12px;font-weight:700;">${safeExpiry}</td></tr>
          </table>
        </td></tr>

        <!-- CTA Button -->
        <tr><td style="padding:0 38px 32px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:18px 46px;background:linear-gradient(135deg,#e62b1e,#c41f14);color:#fff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:900;letter-spacing:0.3px;box-shadow:0 8px 32px rgba(230,43,30,0.35);">Choose Your New Time Slot &rarr;</a>
          <p style="margin:14px 0 0;color:#4a4a4a;font-size:11px;">Direct booking link: <a href="${safeUrl}" style="color:#e62b1e;text-decoration:none;">${safeUrl}</a></p>
          <p style="margin:10px 0 0;color:#888;font-size:12px;line-height:1.6;">
            If none of the available dates work with your schedule or if you need personal accommodations, please <strong style="color:#fff;">reply directly to this email</strong> or visit our <a href="https://tedxamman.org/ai-agent" style="color:#e62b1e;text-decoration:none;">AI Assistant</a>. One of our organizers will coordinate a dedicated time for you.
          </p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:24px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          <span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
          <p style="margin:10px 0 4px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management &amp; Organizing Team</p>
          <p style="margin:0;color:#505050;font-size:10px;line-height:1.7;">TEDxAmman is independently organized under license from TED. Once again, please accept our sincere apologies for any inconvenience caused.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── Token Reactivation / Creation for Reschedule ──────────────────────────
async function reactivateOrIssueToken(params: {
  candidateEmail: string;
  candidateName: string;
  tokenJti?: string | null;
  adminId: string;
}): Promise<{ code: string; isNew: boolean; expiresAtLabel: string }> {
  const emailLower = params.candidateEmail.toLowerCase().trim();

  let existingToken: Record<string, any> | null = null;
  if (params.tokenJti) {
    const { data: useRecord } = await supabase
      .from('invitation_token_uses')
      .select('token_id')
      .eq('access_jti', params.tokenJti)
      .maybeSingle();
    if (useRecord?.token_id) {
      const { data: tok } = await supabase
        .from('invitation_tokens')
        .select('*')
        .eq('id', useRecord.token_id)
        .maybeSingle();
      if (tok) existingToken = tok;
    }
  }

  if (!existingToken && emailLower) {
    const { data: tok } = await supabase
      .from('invitation_tokens')
      .select('*')
      .eq('invitee_email', emailLower)
      .eq('token_type', 'interview')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (tok) existingToken = tok;
  }

  if (existingToken) {
    const minExpiry = Date.now() + 7 * 86400000;
    const currentExpiryMs = existingToken.expires_at ? new Date(existingToken.expires_at).getTime() : 0;
    const newExpiresAt = new Date(Math.max(minExpiry, currentExpiryMs)).toISOString();

    const rawCode = createInvitationCode(12);
    const fullCode = formatInvitationCode(rawCode);

    await supabase
      .from('invitation_tokens')
      .update({
        status: 'active',
        use_count: Math.max(0, ((existingToken.use_count as number) || 1) - 1),
        expires_at: newExpiresAt,
        token_hash: hashInvitationCode(rawCode),
        token_last4: rawCode.slice(-4),
        metadata: {
          ...withoutPlaintextCode(existingToken.metadata),
          reactivated_at: new Date().toISOString(),
          reactivated_by_admin: params.adminId,
        },
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingToken.id);

    if (params.tokenJti) {
      await supabase
        .from('invitation_token_uses')
        .update({ completion_status: 'CANCELLED' })
        .eq('access_jti', params.tokenJti);
    }

    const expiryLabel = new Date(newExpiresAt).toLocaleString('en-US', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Asia/Amman',
    });

    return {
      code: fullCode,
      isNew: false,
      expiresAtLabel: expiryLabel,
    };
  }

  // Generate new code if not found
  const code = createInvitationCode(12);
  const formattedCode = formatInvitationCode(code);
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();

  await supabase.from('invitation_tokens').insert({
    token_hash: hashInvitationCode(code),
    token_last4: code.slice(-4),
    token_type: 'interview',
    label: `Reschedule Interview — ${params.candidateName}`,
    invitee_name: params.candidateName,
    invitee_email: emailLower,
    notes: 'Auto-generated for interview reschedule',
    status: 'active',
    max_uses: 1,
    use_count: 0,
    expires_at: expiresAt,
    created_by_admin_id: params.adminId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    metadata: { generated_for_reschedule: true },
  });

  const expiryLabel = new Date(expiresAt).toLocaleString('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Amman',
  });

  return {
    code: formattedCode,
    isNew: true,
    expiresAtLabel: expiryLabel,
  };
}

const isValidUrl = (url: string) => {
  try { const u = new URL(url); return u.protocol === 'https:'; } catch { return false; }
};

const isValidDatetime = (value: string) => {
  const d = new Date(value);
  return !isNaN(d.getTime());
};

const VALID_DURATIONS = [10, 15, 20, 30, 45, 60, 90] as const;

const DEFAULT_DURATION = 10;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'GET, POST, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };

  // ── Public GET: list available future slots (no auth required) ──────────
  if (event.httpMethod === 'GET') {
    const adminOnly = event.queryStringParameters?.admin === '1';
    if (adminOnly) {
      // Admin GET: full data (needs auth)
      try {
        await verifyAdminRequest(
          event.headers.authorization || event.headers.Authorization,
          supabase,
          ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/interview-slots'] });
        const roundId = event.queryStringParameters?.roundId || '';
        if (roundId && !UUID_PATTERN.test(roundId)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid interview round.' }) };
        let query = supabase.from('interview_slots').select('*');
        if (roundId) query = query.eq('interview_round_id',roundId);
        const { data, error } = await query.order('datetime', { ascending: true });
        if (error) throw error;
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slots: data || [] }) };
      } catch (error) {
        const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
        const message = error instanceof AdminAuthorizationError ? error.message : 'Unable to fetch slots.';
        return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
      }
    }
    // Public: return only available future slots (id, datetime, duration, label — no meet_link)
    const { data, error } = await supabase
      .from('interview_slots')
      .select('id, datetime, duration_minutes, label, status')
      .eq('status', 'available')
      .gt('datetime', new Date().toISOString())
      .order('datetime', { ascending: true });
    if (error) return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Unable to fetch slots.' }) };
    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slots: data || [] }) };
  }

  // ── All mutations require admin auth ──────────────────────────────────────
  try {
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      supabase,
      ['Super Admin', 'Ticketing Manager'], { pages: ['/admin/interview-slots'] });

    if (event.httpMethod !== 'POST') {
      return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
    }

    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const action = String(body.action || '');

    // ── POST action: create ──────────────────────────────────────────
    if (action === 'create') {
      const roundId = String(body.roundId || '');
      const datetime = String(body.datetime || '').trim();
      const durationMinutes = Number(body.durationMinutes) || DEFAULT_DURATION;
      const label = String(body.label || '').trim().slice(0, 200) || null;
      let meetLink = String(body.meetLink || '').trim();
      if (!meetLink) {
        meetLink = 'https://meet.google.com/new';
      } else if (!isValidUrl(meetLink)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A valid HTTPS link is required.' }) };
      }

      if (!isValidDatetime(datetime)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'A valid interview datetime is required.' }) };
      }
      if (new Date(datetime) <= new Date()) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The interview datetime must be in the future.' }) };
      }
      if (!VALID_DURATIONS.includes(durationMinutes as typeof VALID_DURATIONS[number])) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: `Duration must be one of: ${VALID_DURATIONS.join(', ')} minutes.` }) };
      }
      if (!UUID_PATTERN.test(roundId)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Select an interview round.' }) };

      const { data, error } = await supabase.rpc('admin_create_interview_slots', {
        p_round_id: roundId,
        p_admin_id: admin.id,
        p_slots: [{ datetime, duration_minutes: durationMinutes, meet_link: meetLink, label }],
      });
      if (error) throw error;
      return { statusCode: 201, headers: HEADERS, body: JSON.stringify({ slot: data.slots[0] }) };
    }

    // ── POST action: create-batch (Time Window Generator) ────────────
    if (action === 'create-batch') {
      const roundId = String(body.roundId || '');
      const dateStr = String(body.date || '').trim();
      const startTimeStr = String(body.startTime || '').trim();
      const endTimeStr = String(body.endTime || '').trim();
      const durationMinutes = Number(body.durationMinutes) || DEFAULT_DURATION;
      const breakMinutes = Number(body.breakMinutes) || 0;
      const label = String(body.label || '').trim().slice(0, 200) || null;
      const meetLink = String(body.meetLink || '').trim() || 'https://meet.google.com/new';

      if (!VALID_DURATIONS.includes(durationMinutes as typeof VALID_DURATIONS[number])
        || !Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes > 120
        || !isValidUrl(meetLink)) return {
          statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid duration, break, or meeting link.' }),
        };
      if (!dateStr || !startTimeStr || !endTimeStr) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Date, start time, and end time are required.' }) };
      }
      if (!UUID_PATTERN.test(roundId)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Select an interview round.' }) };

      const startDt = new Date(`${dateStr}T${startTimeStr}:00+03:00`);
      const endDt = new Date(`${dateStr}T${endTimeStr}:00+03:00`);

      if (isNaN(startDt.getTime()) || isNaN(endDt.getTime()) || endDt <= startDt) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'End time must be after start time.' }) };
      }

      if (startDt <= new Date()) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Interview start time must be in the future.' }) };
      }

      const slotsToInsert: Array<{
        datetime: string;
        duration_minutes: number;
        meet_link: string;
        label: string | null;
        status: string;
        interview_round_id: string;
        created_by_admin_id: string;
        created_at: string;
        updated_at: string;
      }> = [];

      let current = new Date(startDt.getTime());
      const stepMs = (durationMinutes + breakMinutes) * 60 * 1000;
      const slotDurationMs = durationMinutes * 60 * 1000;

      while (current.getTime() + slotDurationMs <= endDt.getTime() && slotsToInsert.length <= 100) {
        slotsToInsert.push({
          datetime: current.toISOString(),
          duration_minutes: durationMinutes,
          meet_link: meetLink,
          label,
          status: 'available',
          interview_round_id: roundId,
          created_by_admin_id: admin.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        current = new Date(current.getTime() + stepMs);
      }

      if (slotsToInsert.length === 0) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Time range is too short for the chosen slot duration.' }) };
      }

      if (slotsToInsert.length > 100) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Maximum 100 slots per window. Please shorten the time range.' }) };
      }

      const { data, error } = await supabase.rpc('admin_create_interview_slots', {
        p_round_id: roundId,
        p_admin_id: admin.id,
        p_slots: slotsToInsert.map(({ datetime, duration_minutes, meet_link, label }) => ({
          datetime, duration_minutes, meet_link, label,
        })),
      });
      if (error) throw error;
      return { statusCode: 201, headers: HEADERS, body: JSON.stringify(data) };
    }

    // ── POST action: delete ──────────────────────────────────────────
    if (action === 'delete') {
      const slotId = String(body.slotId || '');
      const force = Boolean(body.force);
      const allowReschedule = body.allowReschedule !== false;
      const reason = String(body.reason || 'Slot deleted from admin panel').trim().slice(0, 500);

      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: existing, error: fetchError } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchError || !existing) {
        return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Interview slot not found.' }) };
      }

      if (existing.status === 'booked' && !force) {
        return {
          statusCode: 409,
          headers: HEADERS,
          body: JSON.stringify({
            error: 'This slot is booked. Please confirm deletion with force option, or cancel/remove the booking first.',
            booked: true,
          }),
        };
      }

      // If booked, handle Google Calendar cancellation and optional candidate reschedule
      if (existing.status === 'booked') {
        if (existing.google_event_id) {
          await cancelGoogleCalendarMeeting(existing.google_event_id).catch(e => console.warn('Calendar cancel failed:', e));
        }

        if (existing.booked_by_email && allowReschedule) {
          try {
            const candidateName = existing.booked_by_name || 'Candidate';
            const slotDateLabel = new Date(existing.datetime).toLocaleString('en-US', {
              weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
              hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short',
            });

            const tokenInfo = await reactivateOrIssueToken({
              candidateEmail: existing.booked_by_email,
              candidateName,
              tokenJti: existing.token_jti,
              adminId: admin.id,
            });

            const { data: futureSlots } = await supabase
              .from('interview_slots')
              .select('datetime, duration_minutes, label')
              .eq('status', 'available')
              .gt('datetime', new Date().toISOString())
              .order('datetime', { ascending: true })
              .limit(8);

            const attachments = [
              ...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : []),
            ];

            await sendSecureEmail({
              from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
              to: existing.booked_by_email,
              subject: `📅 Reschedule Your TEDxAmman Interview — Choose a New Time Slot`,
              emailType: 'INTERVIEW_RESCHEDULE_INVITATION',
              adminId: admin.id,
              attachments,
              html: buildRescheduleEmail({
                firstName: candidateName.split(/\s+/)[0] || 'Candidate',
                fullName: candidateName,
                email: existing.booked_by_email,
                invitationCode: tokenInfo.code,
                invitationUrl: `https://tedxamman.org/interview?code=${encodeURIComponent(tokenInfo.code)}`,
                previousSlotDate: slotDateLabel,
                reason,
                availableSlots: futureSlots || [],
                expiresAtLabel: tokenInfo.expiresAtLabel,
                hasHero: Boolean(invitationHero),
              }),
            });
          } catch (reschedErr) {
            console.warn('Could not send reschedule email during slot delete:', reschedErr);
          }
        }
      }

      const { data: deleted, error } = await supabase.from('interview_slots').delete().eq('id', slotId).select('id');
      if (error) throw error;
      if (!deleted?.length) return { statusCode: 409, headers: HEADERS, body: JSON.stringify({ error: 'The slot changed. Refresh and try again.' }) };

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'DELETE_INTERVIEW_SLOT',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        old_value_json: { datetime: existing.datetime, status: existing.status, booked_by_email: existing.booked_by_email },
        reason,
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
    }

    // ── POST action: cancel ──────────────────────────────────────────
    if (action === 'cancel') {
      const slotId = String(body.slotId || '');
      const reason = String(body.reason || '').trim().slice(0, 500) || 'Interview slot cancelled by administrator';
      const allowReschedule = Boolean(body.allowReschedule);
      const reopenSlot = Boolean(body.reopenSlot);
      const silent = Boolean(body.silent);

      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: existing, error: fetchError } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchError || !existing) {
        return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Interview slot not found.' }) };
      }

      // Cancel Calendar event if any
      const calendarCancelled = !existing.google_event_id || await cancelGoogleCalendarMeeting(existing.google_event_id);

      // Notify candidate if booked
      if (existing.status === 'booked' && existing.booked_by_email && !silent) {
        const slotDate = new Date(existing.datetime).toLocaleString('en-US', {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
          hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short',
        });
        const candidateName = existing.booked_by_name || 'Candidate';

        if (allowReschedule) {
          try {
            const tokenInfo = await reactivateOrIssueToken({
              candidateEmail: existing.booked_by_email,
              candidateName,
              tokenJti: existing.token_jti,
              adminId: admin.id,
            });

            const { data: futureSlots } = await supabase
              .from('interview_slots')
              .select('datetime, duration_minutes, label')
              .eq('status', 'available')
              .gt('datetime', new Date().toISOString())
              .order('datetime', { ascending: true })
              .limit(8);

            const attachments = [
              ...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : []),
            ];

            await sendSecureEmail({
              from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
              to: existing.booked_by_email,
              subject: `📅 Reschedule Your TEDxAmman Interview — Choose a New Time Slot`,
              emailType: 'INTERVIEW_RESCHEDULE_INVITATION',
              adminId: admin.id,
              attachments,
              html: buildRescheduleEmail({
                firstName: candidateName.split(/\s+/)[0] || 'Candidate',
                fullName: candidateName,
                email: existing.booked_by_email,
                invitationCode: tokenInfo.code,
                invitationUrl: `https://tedxamman.org/interview?code=${encodeURIComponent(tokenInfo.code)}`,
                previousSlotDate: slotDate,
                reason,
                availableSlots: futureSlots || [],
                expiresAtLabel: tokenInfo.expiresAtLabel,
                hasHero: Boolean(invitationHero),
              }),
            });
          } catch (reschedErr) {
            console.warn('Could not send reschedule email during slot cancel:', reschedErr);
          }
        } else {
          // Standard cancellation notice
          await sendSecureEmail({
            to: existing.booked_by_email,
            subject: 'Your TEDxAmman Interview Has Been Cancelled',
            emailType: 'INTERVIEW_SLOT_CANCELLED',
            adminId: admin.id,
            html: `<!doctype html><html><body style="margin:0;background:#050505;color:#ddd;font-family:Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table width="600" style="max-width:600px;width:100%;background:#111;border:1px solid #292929;border-radius:16px;overflow:hidden">
<tr><td style="height:5px;background:#e62b1e"></td></tr>
<tr><td style="padding:28px 34px">
<b style="font-size:24px;color:#e62b1e">TEDx</b><b style="font-size:24px;color:#fff">Amman</b>
<h1 style="color:#fff;font-size:20px;margin:24px 0 14px">Interview Rescheduling Notice</h1>
<p style="color:#aaa;line-height:1.8">Dear ${escapeHtml(candidateName)},</p>
<p style="color:#aaa;line-height:1.8">We regret to inform you that your scheduled interview on <strong style="color:#fff">${escapeHtml(slotDate)}</strong> has been cancelled${reason ? ` (${escapeHtml(reason)})` : ''}.</p>
<p style="color:#aaa;line-height:1.8">The TEDxAmman team will be in touch with you shortly to arrange a new interview time. We apologize for any inconvenience caused.</p>
<p style="color:#aaa;line-height:1.8">Best regards,<br>TEDxAmman Management Team</p>
</td></tr>
<tr><td style="height:4px;background:#e62b1e"></td></tr>
</table></td></tr></table></body></html>`,
          });
        }
      }

      // Update slot: if reopenSlot is requested, set back to 'available'
      const updatePayload = reopenSlot ? {
        status: 'available',
        booked_by_name: null,
        booked_by_email: null,
        candidate_phone: null,
        candidate_notes: null,
        booked_at: null,
        token_jti: null,
        google_event_id: null,
        cancellation_reason: null,
        updated_at: new Date().toISOString(),
      } : {
        status: 'cancelled',
        cancellation_reason: reason,
        updated_at: new Date().toISOString(),
      };

      const { data: slot, error } = await supabase
        .from('interview_slots')
        .update(updatePayload)
        .eq('id', slotId)
        .select('*').maybeSingle();
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: reopenSlot ? 'CANCEL_AND_REOPEN_INTERVIEW_SLOT' : 'CANCEL_INTERVIEW_SLOT',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        old_value_json: { status: existing.status, booked_by_email: existing.booked_by_email },
        new_value_json: { status: updatePayload.status, reason, allowReschedule, reopenSlot },
        reason,
      });

      if (!calendarCancelled) return {
        statusCode: 502, headers: HEADERS,
        body: JSON.stringify({ error: 'The slot is cancelled, but its calendar event could not be removed. Retry cancellation to finish.' }),
      };
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot, allowReschedule, reopenSlot }) };
    }

    // ── POST action: remove-candidate ────────────────────────────────
    if (action === 'remove-candidate') {
      const slotId = String(body.slotId || '');
      const reason = String(body.reason || '').trim().slice(0, 500) || 'Candidate removed by administrator';
      const allowReschedule = body.allowReschedule !== false;
      const silent = Boolean(body.silent);

      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: existing, error: fetchError } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchError || !existing) {
        return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Interview slot not found.' }) };
      }
      if (existing.status !== 'booked') {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Slot is not currently booked.' }) };
      }

      if (existing.google_event_id) {
        await cancelGoogleCalendarMeeting(existing.google_event_id).catch(e => console.warn('Calendar cancel failed:', e));
      }

      const candidateName = existing.booked_by_name || 'Candidate';
      const slotDate = new Date(existing.datetime).toLocaleString('en-US', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short',
      });

      if (existing.booked_by_email && !silent && allowReschedule) {
        try {
          const tokenInfo = await reactivateOrIssueToken({
            candidateEmail: existing.booked_by_email,
            candidateName,
            tokenJti: existing.token_jti,
            adminId: admin.id,
          });

          const { data: futureSlots } = await supabase
            .from('interview_slots')
            .select('datetime, duration_minutes, label')
            .eq('status', 'available')
            .gt('datetime', new Date().toISOString())
            .order('datetime', { ascending: true })
            .limit(8);

          const attachments = [
            ...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : []),
          ];

          await sendSecureEmail({
            from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
            to: existing.booked_by_email,
            subject: `📅 Reschedule Your TEDxAmman Interview — Choose a New Time Slot`,
            emailType: 'INTERVIEW_RESCHEDULE_INVITATION',
            adminId: admin.id,
            attachments,
            html: buildRescheduleEmail({
              firstName: candidateName.split(/\s+/)[0] || 'Candidate',
              fullName: candidateName,
              email: existing.booked_by_email,
              invitationCode: tokenInfo.code,
              invitationUrl: `https://tedxamman.org/interview?code=${encodeURIComponent(tokenInfo.code)}`,
              previousSlotDate: slotDate,
              reason,
              availableSlots: futureSlots || [],
              expiresAtLabel: tokenInfo.expiresAtLabel,
              hasHero: Boolean(invitationHero),
            }),
          });
        } catch (reschedErr) {
          console.warn('Could not send reschedule email during remove-candidate:', reschedErr);
        }
      }

      // Free up slot back to available
      const { data: slot, error } = await supabase
        .from('interview_slots')
        .update({
          status: 'available',
          booked_by_name: null,
          booked_by_email: null,
          candidate_phone: null,
          candidate_notes: null,
          booked_at: null,
          token_jti: null,
          google_event_id: null,
          cancellation_reason: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', slotId)
        .select('*').maybeSingle();
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'REMOVE_CANDIDATE_FROM_SLOT',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        old_value_json: { booked_by_name: existing.booked_by_name, booked_by_email: existing.booked_by_email },
        new_value_json: { status: 'available', allowReschedule },
        reason,
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot, allowReschedule }) };
    }

    // ── POST action: reopen ──────────────────────────────────────────
    if (action === 'reopen') {
      const slotId = String(body.slotId || '');
      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: existing, error: fetchError } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchError || !existing) {
        return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Interview slot not found.' }) };
      }

      const { data: slot, error } = await supabase
        .from('interview_slots')
        .update({
          status: 'available',
          cancellation_reason: null,
          booked_by_name: null,
          booked_by_email: null,
          candidate_phone: null,
          candidate_notes: null,
          booked_at: null,
          token_jti: null,
          google_event_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', slotId)
        .select('*').maybeSingle();
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'REOPEN_INTERVIEW_SLOT',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        old_value_json: { status: existing.status },
        new_value_json: { status: 'available' },
        reason: 'Slot reopened by administrator',
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot }) };
    }

    // ── POST action: list-invitations ────────────────────────────────────────
    if (action === 'list-invitations') {
      const roundId = String(body.roundId || '');
      if (roundId && !UUID_PATTERN.test(roundId)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid interview round.' }) };
      // Fetch all interview invitation tokens joined with booking status
      let tokenQuery = supabase.from('invitation_tokens')
        .select('id, token_last4, label, invitee_name, invitee_email, status, expires_at, use_count, metadata, created_at')
        .eq('token_type', 'interview');
      let slotQuery = supabase.from('interview_slots').select('booked_by_email, booked_at, status').eq('status', 'booked');
      if (roundId) { tokenQuery = tokenQuery.eq('interview_round_id',roundId); slotQuery = slotQuery.eq('interview_round_id',roundId); }
      const [tokensResult, slotsResult] = await Promise.all([
        tokenQuery.order('created_at', { ascending: false }),
        slotQuery,
      ]);
      if (tokensResult.error) throw tokensResult.error;

      const bookedEmails = new Set((slotsResult.data || []).map(s => (s.booked_by_email || '').toLowerCase()));

      const invitations = (tokensResult.data || []).map(t => {
        const isExpired = t.expires_at && new Date(t.expires_at) < new Date();
        const isBooked = bookedEmails.has((t.invitee_email || '').toLowerCase()) || t.use_count > 0;
        const inviteeStatus: 'booked' | 'pending' | 'expired' | 'revoked' =
          t.status === 'revoked' ? 'revoked'
            : isBooked ? 'booked'
              : isExpired ? 'expired'
                : 'pending';
        return {
          id: t.id,
          token_last4: t.token_last4,
          invitee_name: t.invitee_name || '',
          invitee_email: t.invitee_email || '',
          status: t.status,
          invitee_status: inviteeStatus,
          expires_at: t.expires_at,
          created_at: t.created_at,
          metadata: withoutPlaintextCode(t.metadata),
        };
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ invitations }) };
    }

    // ── POST action: send-reminder ────────────────────────────────────────
    if (action === 'send-reminder') {
      const tokenIds = body.tokenIds as string[] | undefined;
      if (!Array.isArray(tokenIds) || tokenIds.length === 0) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Provide at least one tokenId.' }) };
      }
      if (tokenIds.length > 30) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Maximum 30 reminders per batch.' }) };
      }

      try {
        await verifyRuntimeSmtp();
      } catch {
        return {
          statusCode: 503,
          headers: HEADERS,
          body: JSON.stringify({ error: 'Email delivery is unavailable. No invitation codes were changed. Test the active SMTP profile and try again.' }),
        };
      }

      const [tokensResult, slotsResult, bookedResult] = await Promise.all([
        supabase
          .from('invitation_tokens')
          .select('id, token_hash, token_last4, invitee_name, invitee_email, expires_at, status, use_count, metadata')
          .in('id', tokenIds)
          .eq('token_type', 'interview'),
        supabase
          .from('interview_slots')
          .select('datetime, duration_minutes, label')
          .eq('status', 'available')
          .gt('datetime', new Date().toISOString())
          .order('datetime', { ascending: true })
          .limit(8),
        supabase
          .from('interview_slots')
          .select('booked_by_email')
          .eq('status', 'booked'),
      ]);
      if (tokensResult.error) throw tokensResult.error;
      if (slotsResult.error) throw slotsResult.error;
      if (bookedResult.error) throw bookedResult.error;
      const tokens = tokensResult.data;
      const slotsData = slotsResult.data;
      const availableSlots = slotsData || [];
      const bookedEmails = new Set((bookedResult.data || [])
        .map(slot => String(slot.booked_by_email || '').trim().toLowerCase())
        .filter(Boolean));

      const results: Array<{ id: string; name: string; email: string; status: 'sent' | 'skipped' | 'failed'; reason?: string }> = [];

      for (const token of (tokens || [])) {
        const email = (token.invitee_email || '').trim().toLowerCase();
        if (!email) { results.push({ id: token.id, name: token.invitee_name || '', email: '', status: 'skipped', reason: 'No email address' }); continue; }
        if (token.status === 'revoked') { results.push({ id: token.id, name: token.invitee_name || '', email, status: 'skipped', reason: 'Token revoked' }); continue; }
        if (token.use_count > 0 || bookedEmails.has(email)) { results.push({ id: token.id, name: token.invitee_name || '', email, status: 'skipped', reason: 'Already booked' }); continue; }

        const nameParts = (token.invitee_name || '').trim().split(/\s+/);
        const firstName = nameParts[0] || 'Candidate';
        const rawCode = createInvitationCode(12);
        const fullCode = formatInvitationCode(rawCode);
        const newExpiry = new Date(Date.now() + 14 * 86400000).toISOString();
        const expiryLabel = new Date(newExpiry).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Amman' });
        const safeMetadata = withoutPlaintextCode(token.metadata);
        const previousState = {
          token_hash: token.token_hash,
          token_last4: token.token_last4,
          status: token.status,
          use_count: token.use_count,
          expires_at: token.expires_at,
          metadata: safeMetadata,
        };

        const { data: rotated, error: rotateError } = await supabase.from('invitation_tokens').update({
          token_hash: hashInvitationCode(rawCode),
          token_last4: rawCode.slice(-4),
          status: 'active',
          use_count: 0,
          expires_at: newExpiry,
          metadata: safeMetadata,
          updated_at: new Date().toISOString(),
        }).eq('id', token.id).eq('use_count', 0).select('id').maybeSingle();
        if (rotateError || !rotated) {
          results.push({ id: token.id, name: token.invitee_name || '', email, status: 'skipped', reason: 'Invitation changed while reminders were being prepared' });
          continue;
        }

        const restorePreviousCode = async () => {
          await supabase.from('invitation_tokens').update({
            ...previousState,
            updated_at: new Date().toISOString(),
          }).eq('id', token.id).eq('token_hash', hashInvitationCode(rawCode));
        };

        const attachments = [
          ...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : []),
        ];

        try {
          const result = await sendSecureEmail({
            from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
            to: email,
            subject: `\u23F0 Reminder: Schedule your TEDxAmman interview, ${firstName} — slots are filling up`,
            html: buildReminderEmail({
              firstName,
              fullName: token.invitee_name || firstName,
              email,
              invitationCode: fullCode,
              invitationUrl: `https://tedxamman.org/interview?code=${fullCode}`,
              availableSlots,
              expiresAtLabel: expiryLabel,
              hasHero: Boolean(invitationHero),
            }),
            emailType: 'INTERVIEW_REMINDER',
            adminId: admin.id,
            attachments,
          });

          if (!result.success) {
            await restorePreviousCode();
            results.push({ id: token.id, name: token.invitee_name || '', email, status: 'failed', reason: result.error });
            continue;
          }

          await supabase.from('invitation_tokens').update({
            metadata: {
              ...safeMetadata,
              last_reminder_at: new Date().toISOString(),
              reminder_count: (Number(safeMetadata.reminder_count) || 0) + 1,
            },
            updated_at: new Date().toISOString(),
          }).eq('id', token.id).eq('token_hash', hashInvitationCode(rawCode));

          results.push({ id: token.id, name: token.invitee_name || '', email, status: 'sent' });
          await new Promise(r => setTimeout(r, 250)); // throttle
        } catch (err) {
          await restorePreviousCode();
          results.push({ id: token.id, name: token.invitee_name || '', email, status: 'failed', reason: err instanceof Error ? err.message : 'Unknown error' });
        }
      }

      const sent = results.filter(r => r.status === 'sent').length;
      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'INTERVIEW_REMINDER_SENT',
        entity_type: 'INVITATION_TOKEN',
        new_value_json: { total: tokenIds.length, sent, results: results.map(r => ({ email: r.email, status: r.status })) },
        reason: `Interview reminder emails sent to ${sent}/${tokenIds.length} invitees by ${admin.username}`,
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ sent, skipped: results.filter(r => r.status === 'skipped').length, failed: results.filter(r => r.status === 'failed').length, results }) };
    }

    // ── POST action: cancel-date ──────────────────────────────────────────
    if (action === 'cancel-date') {
      const roundId = String(body.roundId || '');
      if (!UUID_PATTERN.test(roundId)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Select a recruitment round before cancelling a date.' }) };
      }
      const dateStr = String(body.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !Number.isFinite(Date.parse(`${dateStr}T00:00:00Z`)) || new Date(`${dateStr}T00:00:00Z`).toISOString().slice(0,10) !== dateStr) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Valid date in YYYY-MM-DD format is required.' }) };
      }

      const reason = String(body.reason || '').trim().slice(0, 500);
      const sendEmail = body.sendEmail !== false;
      const allowReschedule = body.allowReschedule !== false;
      const deleteSlots = body.deleteSlots === true;
      const cancelUnbooked = body.cancelUnbooked !== false;

      // Amman timezone day bounds (UTC+3)
      const startDayAmman = new Date(`${dateStr}T00:00:00+03:00`).toISOString();
      const endDayAmman = new Date(`${dateStr}T23:59:59.999+03:00`).toISOString();

      // Never cancel another recruitment round sharing this date.
      const { data: slotsOnDate, error: fetchErr } = await supabase
        .from('interview_slots')
        .select('*')
        .eq('interview_round_id', roundId)
        .gte('datetime', startDayAmman)
        .lte('datetime', endDayAmman)
        .order('datetime', { ascending: true });

      if (fetchErr) throw fetchErr;
      const allSlots = slotsOnDate || [];

      if (allSlots.length === 0) {
        return {
          statusCode: 200,
          headers: HEADERS,
          body: JSON.stringify({
            success: true,
            date: dateStr,
            totalSlots: 0,
            bookedCancelled: 0,
            unbookedCancelled: 0,
            emailsSent: 0,
            emailsFailed: 0,
            results: [],
            message: `No interview slots were found on ${dateStr}.`,
          }),
        };
      }

      const bookedSlots = allSlots.filter(s => s.status === 'booked' && s.booked_by_email);
      const availableSlots = allSlots.filter(s => s.status === 'available');

      // Fetch alternative upcoming slots outside this date for the apology email
      const { data: allFutureAvail } = await supabase
        .from('interview_slots')
        .select('datetime, duration_minutes, label')
        .eq('interview_round_id', roundId)
        .eq('status', 'available')
        .gt('datetime', new Date().toISOString())
        .order('datetime', { ascending: true })
        .limit(30);

      const altSlots = (allFutureAvail || [])
        .filter(s => s.datetime < startDayAmman || s.datetime > endDayAmman)
        .slice(0, 8);

      const emailResults: Array<{
        slotId: string;
        candidateName: string;
        candidateEmail: string;
        status: 'sent' | 'skipped' | 'failed';
        tokenCode?: string;
        error?: string;
      }> = [];

      // Process booked slots
      for (const slot of bookedSlots) {
        const candidateEmail = (slot.booked_by_email || '').trim().toLowerCase();
        const candidateName = (slot.booked_by_name || 'Candidate').trim();

        // 1. Google Calendar cancellation
        if (slot.google_event_id) {
          try {
            await cancelGoogleCalendarMeeting(slot.google_event_id);
          } catch (calErr) {
            console.warn(`[cancel-date] Calendar cancellation failed for slot ${slot.id}:`, calErr);
          }
        }

        // 2. Token creation / reactivation
        let issuedCode: string | undefined;
        let expiryLabel = '14 days from today';

        if (allowReschedule && candidateEmail) {
          try {
            const rawCode = createInvitationCode(12);
            const formattedCode = formatInvitationCode(rawCode);
            const hashed = hashInvitationCode(rawCode);
            const expiresAt = new Date(Date.now() + 14 * 86400000).toISOString();
            expiryLabel = new Date(expiresAt).toLocaleString('en-US', {
              dateStyle: 'long',
              timeStyle: 'short',
              timeZone: 'Asia/Amman',
            });

            // Check if candidate already has an invitation token
            let existingToken: Record<string, any> | null = null;
            if (slot.token_jti) {
              const { data: useRec } = await supabase
                .from('invitation_token_uses')
                .select('token_id')
                .eq('access_jti', slot.token_jti)
                .maybeSingle();
              if (useRec?.token_id) {
                const { data: tok } = await supabase
                  .from('invitation_tokens')
                  .select('*')
                  .eq('id', useRec.token_id)
                  .maybeSingle();
                if (tok) existingToken = tok;
              }
            }

            if (!existingToken) {
              const { data: tok } = await supabase
                .from('invitation_tokens')
                .select('*')
                .eq('invitee_email', candidateEmail)
                .eq('token_type', 'interview')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();
              if (tok) existingToken = tok;
            }

            if (existingToken) {
              await supabase
                .from('invitation_tokens')
                .update({
                  token_hash: hashed,
                  token_last4: rawCode.slice(-4),
                  status: 'active',
                  use_count: 0,
                  expires_at: expiresAt,
                  metadata: {
                    ...(typeof existingToken.metadata === 'object' && existingToken.metadata ? existingToken.metadata : {}),
                    cancelled_date_reschedule: dateStr,
                    reschedule_issued_at: new Date().toISOString(),
                    rescheduled_by_admin: admin.id,
                    reason: reason || 'Meeting date cancelled by admin',
                  },
                  updated_at: new Date().toISOString(),
                })
                .eq('id', existingToken.id);

              if (slot.token_jti) {
                await supabase
                  .from('invitation_token_uses')
                  .update({ completion_status: 'CANCELLED_DATE_RESCHEDULE' })
                  .eq('access_jti', slot.token_jti);
              }
            } else {
              await supabase.from('invitation_tokens').insert({
                token_hash: hashed,
                token_last4: rawCode.slice(-4),
                token_type: 'interview',
                label: `Priority Reschedule — ${candidateName}`,
                invitee_name: candidateName,
                invitee_email: candidateEmail,
                notes: `Auto-issued for date cancellation on ${dateStr}`,
                status: 'active',
                max_uses: 1,
                use_count: 0,
                expires_at: expiresAt,
                created_by_admin_id: admin.id,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                metadata: {
                  generated_for_date_cancellation: true,
                  cancelled_interview_date: dateStr,
                  reason: reason || 'Meeting date cancelled by admin',
                },
              });
            }

            issuedCode = formattedCode;
          } catch (tokErr) {
            console.error(`[cancel-date] Token issuance failed for ${candidateEmail}:`, tokErr);
          }
        }

        // 3. Send Sincere Apology Email
        if (sendEmail && candidateEmail) {
          const dt = new Date(slot.datetime);
          const dateLabel = dt.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'Asia/Amman',
          });
          const timeLabel = dt.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Amman',
            timeZoneName: 'short',
          });

          const codeToDisplay = issuedCode || 'CONTACT-SUPPORT';
          const directUrl = issuedCode
            ? `https://tedxamman.org/interview?code=${issuedCode}`
            : 'https://tedxamman.org/interview';

          const attachments = [
            ...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : []),
          ];

          try {
            const emailRes = await sendSecureEmail({
              from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
              to: candidateEmail,
              subject: `Important Update: Sincere Apologies & Priority Rescheduling for Your TEDxAmman Interview`,
              html: buildDateCancellationApologyEmail({
                candidateName,
                candidateEmail,
                cancelledDateLabel: dateLabel,
                cancelledTimeLabel: timeLabel,
                reason: reason || undefined,
                invitationCode: codeToDisplay,
                invitationUrl: directUrl,
                expiresAtLabel: expiryLabel,
                availableSlots: altSlots,
                hasHero: Boolean(invitationHero),
              }),
              emailType: 'INTERVIEW_CANCELLATION',
              adminId: admin.id,
              attachments,
            });

            if (emailRes.success) {
              emailResults.push({
                slotId: slot.id,
                candidateName,
                candidateEmail,
                status: 'sent',
                tokenCode: issuedCode,
              });
            } else {
              emailResults.push({
                slotId: slot.id,
                candidateName,
                candidateEmail,
                status: 'failed',
                tokenCode: issuedCode,
                error: emailRes.error,
              });
            }

            // Throttle sending to protect SMTP
            await new Promise(r => setTimeout(r, 250));
          } catch (sendErr) {
            emailResults.push({
              slotId: slot.id,
              candidateName,
              candidateEmail,
              status: 'failed',
              tokenCode: issuedCode,
              error: sendErr instanceof Error ? sendErr.message : 'Unknown email error',
            });
          }
        } else {
          emailResults.push({
            slotId: slot.id,
            candidateName,
            candidateEmail,
            status: 'skipped',
            tokenCode: issuedCode,
          });
        }

        // 4. Update or delete the booked slot
        if (deleteSlots) {
          await supabase.from('interview_slots').delete().eq('id', slot.id);
        } else {
          await supabase.from('interview_slots').update({
            status: 'cancelled',
            cancellation_reason: reason ? `Date Cancelled: ${reason}` : `Date Cancelled by Administrator`,
            cancelled_at: new Date().toISOString(),
            cancelled_by_admin_id: admin.id,
            updated_at: new Date().toISOString(),
          }).eq('id', slot.id);
        }
      }

      // 5. Handle unbooked/available slots on that date
      let unbookedCancelledCount = 0;
      if (cancelUnbooked && availableSlots.length > 0) {
        const availableIds = availableSlots.map(s => s.id);
        if (deleteSlots) {
          await supabase.from('interview_slots').delete().in('id', availableIds);
        } else {
          await supabase.from('interview_slots').update({
            status: 'cancelled',
            cancellation_reason: reason ? `Date Cancelled: ${reason}` : `Date Cancelled by Administrator`,
            cancelled_at: new Date().toISOString(),
            cancelled_by_admin_id: admin.id,
            updated_at: new Date().toISOString(),
          }).in('id', availableIds);
        }
        unbookedCancelledCount = availableSlots.length;
      }

      const sentCount = emailResults.filter(r => r.status === 'sent').length;
      const failedCount = emailResults.filter(r => r.status === 'failed').length;

      // 6. Audit Log
      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'CANCEL_INTERVIEWS_BY_DATE',
        entity_type: 'INTERVIEW_SLOTS',
        new_value_json: {
          date: dateStr,
          totalSlots: allSlots.length,
          bookedCancelled: bookedSlots.length,
          unbookedCancelled: unbookedCancelledCount,
          emailsSent: sentCount,
          emailsFailed: failedCount,
          deleteSlots,
          cancelUnbooked,
          reason,
        },
        reason: `Cancelled all interview meetings on ${dateStr} (${bookedSlots.length} booked, ${unbookedCancelledCount} unbooked) by ${admin.username}`,
      });

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          success: true,
          date: dateStr,
          totalSlots: allSlots.length,
          bookedCancelled: bookedSlots.length,
          unbookedCancelled: unbookedCancelledCount,
          emailsSent: sentCount,
          emailsFailed: failedCount,
          results: emailResults,
        }),
      };
    }

    // ── POST action: mark-outcome ────────────────────────────────────────────
    if (action === 'mark-outcome') {
      const slotId = String(body.slotId || '');
      const outcome = String(body.outcome || '');
      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };
      if (!['completed', 'no_show', 'pending'].includes(outcome)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'outcome must be completed, no_show, or pending.' }) };
      }
      const { data: existing, error: fetchErr } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchErr || !existing) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Slot not found.' }) };
      if (existing.status !== 'booked') return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Outcome can only be set on booked slots.' }) };

      const { data: updated, error } = await supabase.from('interview_slots').update({
        interview_outcome: outcome,
        outcome_recorded_at: new Date().toISOString(),
        outcome_recorded_by_admin_id: admin.id,
        updated_at: new Date().toISOString(),
      }).eq('id', slotId).select('*').maybeSingle();
      if (error) throw error;

      // Also update meeting_status in interview_candidates if candidate email matches
      if (existing.booked_by_email) {
        const meetingStatus = outcome === 'completed' ? 'completed' : outcome === 'no_show' ? 'cancelled' : 'upcoming';
        await supabase.from('interview_candidates')
          .update({ meeting_status: meetingStatus, updated_at: new Date().toISOString() })
          .eq('email', existing.booked_by_email.toLowerCase().trim())
          .eq('interview_round_id', existing.interview_round_id);
      }

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'MARK_INTERVIEW_OUTCOME',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        old_value_json: { interview_outcome: existing.interview_outcome },
        new_value_json: { interview_outcome: outcome },
        reason: `Interview outcome set to ${outcome} by ${admin.username}`,
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot: updated }) };
    }

    // ── POST action: check-in ────────────────────────────────────────────────
    if (action === 'check-in') {
      const slotId = String(body.slotId || '');
      const checkedIn = body.checkedIn !== false; // default true (toggle on)
      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: existing, error: fetchErr } = await supabase
        .from('interview_slots').select('id, status, booked_by_name, checked_in').eq('id', slotId).maybeSingle();
      if (fetchErr || !existing) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Slot not found.' }) };
      if (existing.status !== 'booked') return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Check-in is only for booked slots.' }) };

      const updatePayload = checkedIn
        ? { checked_in: true, checked_in_at: new Date().toISOString(), checked_in_by_admin_id: admin.id, updated_at: new Date().toISOString() }
        : { checked_in: false, checked_in_at: null, checked_in_by_admin_id: null, updated_at: new Date().toISOString() };

      const { data: updated, error } = await supabase.from('interview_slots')
        .update(updatePayload).eq('id', slotId).select('*').maybeSingle();
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: checkedIn ? 'CANDIDATE_CHECKED_IN' : 'CANDIDATE_CHECK_IN_UNDONE',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        reason: `${existing.booked_by_name || 'Candidate'} ${checkedIn ? 'checked in' : 'check-in undone'} by ${admin.username}`,
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot: updated }) };
    }

    // ── POST action: update-admin-notes ──────────────────────────────────────
    if (action === 'update-admin-notes') {
      const slotId = String(body.slotId || '');
      const notes = String(body.notes || '').slice(0, 2000);
      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: updated, error } = await supabase.from('interview_slots')
        .update({ admin_notes: notes || null, updated_at: new Date().toISOString() })
        .eq('id', slotId).select('id, admin_notes').maybeSingle();
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot: updated }) };
    }

    // ── POST action: update (edit slot) ──────────────────────────────────────
    if (action === 'update') {
      const slotId = String(body.slotId || '');
      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: existing, error: fetchErr } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchErr || !existing) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Slot not found.' }) };
      if (existing.status === 'cancelled') return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Cannot edit a cancelled slot.' }) };

      const updateFields: Record<string, unknown> = { updated_at: new Date().toISOString() };

      if (body.datetime !== undefined) {
        const dt = String(body.datetime).trim();
        if (!isValidDatetime(dt)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid datetime.' }) };
        if (new Date(dt) <= new Date()) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Slot datetime must be in the future.' }) };
        updateFields.datetime = dt;
      }
      if (body.durationMinutes !== undefined) {
        const dur = Number(body.durationMinutes);
        if (!VALID_DURATIONS.includes(dur as typeof VALID_DURATIONS[number])) {
          return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: `Duration must be one of: ${VALID_DURATIONS.join(', ')} minutes.` }) };
        }
        updateFields.duration_minutes = dur;
      }
      if (body.meetLink !== undefined) {
        const link = String(body.meetLink || '').trim();
        if (link && !isValidUrl(link)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Meet link must be a valid HTTPS URL.' }) };
        updateFields.meet_link = link || 'https://meet.google.com/new';
      }
      if (body.label !== undefined) {
        updateFields.label = String(body.label || '').trim().slice(0, 200) || null;
      }

      const { data: updated, error } = await supabase.from('interview_slots')
        .update(updateFields).eq('id', slotId).select('*').maybeSingle();
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'UPDATE_INTERVIEW_SLOT',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        old_value_json: { datetime: existing.datetime, duration_minutes: existing.duration_minutes, meet_link: existing.meet_link, label: existing.label },
        new_value_json: updateFields,
        reason: 'Slot edited by administrator',
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ slot: updated }) };
    }

    // ── POST action: revoke-invitation ───────────────────────────────────────
    if (action === 'revoke-invitation') {
      const tokenId = String(body.tokenId || '');
      if (!tokenId || !UUID_PATTERN.test(tokenId)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Valid tokenId is required.' }) };
      }
      const { data: tok, error: fetchErr } = await supabase.from('invitation_tokens')
        .select('id, invitee_name, invitee_email, status').eq('id', tokenId).maybeSingle();
      if (fetchErr || !tok) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Invitation not found.' }) };
      if (tok.status === 'revoked') return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'This invitation is already revoked.' }) };

      const { error } = await supabase.from('invitation_tokens')
        .update({ status: 'revoked', updated_at: new Date().toISOString() }).eq('id', tokenId);
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'REVOKE_INTERVIEW_INVITATION',
        entity_type: 'INVITATION_TOKEN',
        entity_id: tokenId,
        old_value_json: { status: tok.status },
        new_value_json: { status: 'revoked' },
        reason: `Interview invitation revoked for ${tok.invitee_email} by ${admin.username}`,
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true, email: tok.invitee_email }) };
    }

    // ── POST action: resend-confirmation ─────────────────────────────────────
    if (action === 'resend-confirmation') {
      const slotId = String(body.slotId || '');
      if (!slotId) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'slotId is required.' }) };

      const { data: slot, error: fetchErr } = await supabase
        .from('interview_slots').select('*').eq('id', slotId).maybeSingle();
      if (fetchErr || !slot) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Slot not found.' }) };
      if (slot.status !== 'booked') return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Can only resend confirmation for booked slots.' }) };
      if (!slot.booked_by_email) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'No candidate email on this slot.' }) };

      const candidateName = slot.booked_by_name || 'Candidate';
      const firstName = candidateName.split(/\s+/)[0] || 'Candidate';
      const start = new Date(slot.datetime);
      const end = new Date(start.getTime() + slot.duration_minutes * 60 * 1000);
      const dateLabel = start.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Amman' });
      const timeLabel = `${start.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman', timeZoneName: 'short' })} – ${end.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman' })}`;
      const safeName = escapeHtml(firstName);
      const safeDate = escapeHtml(dateLabel);
      const safeTime = escapeHtml(timeLabel);
      const safeDur = escapeHtml(String(slot.duration_minutes));
      const safeMeet = escapeHtml(slot.meet_link || '');
      const safeEmail = escapeHtml(slot.booked_by_email);

      const confirmHtml = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your TEDxAmman interview confirmation (resent). See details below.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">
              <span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:31px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
              <div style="margin-top:6px;color:#606060;font-size:9px;letter-spacing:2px;text-transform:uppercase;">x = independently organized TED event</div>
            </td>
            <td valign="middle" align="right">
              <span style="display:inline-block;padding:8px 13px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);border-radius:999px;color:#34d399;font-size:9px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">&#10003; Confirmed</span>
            </td>
          </tr></table>
        </td></tr>
        ${invitationHero ? `<tr><td><img src="cid:invitationHero" alt="TEDxAmman conference" width="640" style="display:block;width:100%;height:auto;max-height:200px;object-fit:cover;border:0;"></td></tr>` : ''}
        <tr><td style="padding:24px 38px 0;">
          <div style="background:linear-gradient(135deg,rgba(16,185,129,0.08),rgba(20,20,20,0.8));border:1px solid rgba(16,185,129,0.2);border-radius:14px;padding:22px 26px;margin-bottom:28px;">
            <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear <strong style="color:#ffffff;">${safeName}</strong>,</p>
            <h1 style="margin:0 0 12px;color:#ffffff;font-size:24px;line-height:1.25;letter-spacing:-0.6px;font-weight:900;">Your TEDxAmman interview is <span style="color:#34d399;">confirmed.</span></h1>
            <p style="margin:0;color:#b0b0b0;font-size:14px;line-height:1.8;">This is a resent copy of your booking confirmation. Your interview details are below.</p>
          </div>
        </td></tr>
        <tr><td style="padding:0 38px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:12px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Interview Details</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;border-bottom:1px solid #252525;">Date</td><td style="padding:14px 20px;color:#fff;font-size:13px;font-weight:700;border-bottom:1px solid #252525;">${safeDate}</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;border-bottom:1px solid #252525;">Time (Amman UTC+3)</td><td style="padding:14px 20px;color:#fff;font-size:13px;font-weight:700;border-bottom:1px solid #252525;">${safeTime}</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;border-bottom:1px solid #252525;">Duration</td><td style="padding:14px 20px;color:#fff;font-size:13px;font-weight:700;border-bottom:1px solid #252525;">${safeDur} minutes</td></tr>
            <tr><td style="padding:14px 20px;color:#777;font-size:12px;">Google Meet</td><td style="padding:14px 20px;font-size:13px;font-weight:700;"><a href="${safeMeet}" style="color:#e62b1e;text-decoration:none;">${safeMeet}</a></td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:0 38px 32px;text-align:center;">
          <a href="${safeMeet}" style="display:inline-block;padding:16px 44px;background:linear-gradient(135deg,#e62b1e,#c41f14);color:#fff;text-decoration:none;border-radius:10px;font-size:15px;font-weight:900;letter-spacing:0.3px;box-shadow:0 8px 32px rgba(230,43,30,0.35);">Join Interview &rarr;</a>
          <p style="margin:10px 0 0;color:#4a4a4a;font-size:11px;">This confirmation was resent to <strong style="color:#7a7a7a;">${safeEmail}</strong></p>
        </td></tr>
        <tr><td style="padding:24px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          <span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-size:22px;font-weight:900;letter-spacing:-1.8px;color:#fff;">Amman</span>
          <p style="margin:10px 0 4px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management Team</p>
          <p style="margin:0;color:#505050;font-size:10px;line-height:1.7;">TEDxAmman is independently organized under license from TED. If you have questions, reply to this email.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

      const attachments = [...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : [])];
      const result = await sendSecureEmail({
        from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
        to: slot.booked_by_email,
        subject: `\u2705 Interview Confirmed (Resent): Your TEDxAmman Interview Details`,
        emailType: 'INTERVIEW_CONFIRMATION_RESEND',
        adminId: admin.id,
        html: confirmHtml,
        attachments,
      });
      if (!result.success) throw new Error(result.error || 'Failed to send confirmation email.');

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'RESEND_INTERVIEW_CONFIRMATION',
        entity_type: 'INTERVIEW_SLOT',
        entity_id: slotId,
        reason: `Confirmation email resent to ${slot.booked_by_email} by ${admin.username}`,
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ success: true }) };
    }

    // ── POST action: close-round ─────────────────────────────────────────────
    if (action === 'close-round') {
      const roundId = String(body.roundId || '');
      const newStatus = String(body.status || 'closed');
      if (!roundId || !UUID_PATTERN.test(roundId)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Valid roundId is required.' }) };
      }
      if (!['active', 'closed', 'archived'].includes(newStatus)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'status must be active, closed, or archived.' }) };
      }
      const { data: round, error: fetchErr } = await supabase
        .from('interview_rounds').select('id, name, status').eq('id', roundId).maybeSingle();
      if (fetchErr || !round) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Interview round not found.' }) };

      const { data: updated, error } = await supabase.from('interview_rounds')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', roundId).select('*').maybeSingle();
      if (error) throw error;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'UPDATE_INTERVIEW_ROUND_STATUS',
        entity_type: 'INTERVIEW_ROUND',
        entity_id: roundId,
        old_value_json: { status: round.status },
        new_value_json: { status: newStatus },
        reason: `Round "${round.name}" status changed to ${newStatus} by ${admin.username}`,
      });
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ round: updated }) };
    }

    // ── POST action: send-all-pending-reminders ───────────────────────────────
    if (action === 'send-all-pending-reminders') {
      const roundId = String(body.roundId || '');
      if (roundId && !UUID_PATTERN.test(roundId)) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid roundId.' }) };
      }

      try { await verifyRuntimeSmtp(); } catch {
        return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ error: 'Email delivery is unavailable. Configure and test the active SMTP profile first.' }) };
      }

      // Fetch all pending (not booked, not revoked, not expired) invitees for the round
      let tokenQuery = supabase.from('invitation_tokens')
        .select('id, token_hash, token_last4, invitee_name, invitee_email, expires_at, status, use_count, metadata')
        .eq('token_type', 'interview')
        .neq('status', 'revoked');
      if (roundId) tokenQuery = tokenQuery.eq('interview_round_id', roundId);

      const [tokensResult, bookedResult, slotsResult] = await Promise.all([
        tokenQuery.order('created_at', { ascending: true }),
        supabase.from('interview_slots').select('booked_by_email').eq('status', 'booked'),
        supabase.from('interview_slots').select('datetime, duration_minutes, label')
          .eq('status', 'available').gt('datetime', new Date().toISOString())
          .order('datetime', { ascending: true }).limit(8),
      ]);
      if (tokensResult.error) throw tokensResult.error;

      const bookedEmails = new Set((bookedResult.data || []).map(s => String(s.booked_by_email || '').trim().toLowerCase()).filter(Boolean));
      const availableSlots = slotsResult.data || [];
      const allTokens = tokensResult.data || [];

      // Filter to truly pending (unbooked, not expired, use_count === 0)
      const pending = allTokens.filter(t => {
        const email = (t.invitee_email || '').trim().toLowerCase();
        if (!email) return false;
        if (t.use_count > 0 || bookedEmails.has(email)) return false;
        if (t.expires_at && new Date(t.expires_at) < new Date()) return false;
        return true;
      });

      if (pending.length === 0) {
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ sent: 0, skipped: 0, failed: 0, total: 0, results: [], message: 'No pending invitees to remind.' }) };
      }

      const results: Array<{ id: string; name: string; email: string; status: 'sent' | 'skipped' | 'failed'; reason?: string }> = [];
      const attachments = [...(invitationHero ? [{ filename: 'tedxamman-event.jpg', content: invitationHero, cid: 'invitationHero' }] : [])];

      for (const token of pending) {
        const email = (token.invitee_email || '').trim().toLowerCase();
        const nameParts = (token.invitee_name || '').trim().split(/\s+/);
        const firstName = nameParts[0] || 'Candidate';
        const rawCode = createInvitationCode(12);
        const fullCode = formatInvitationCode(rawCode);
        const newExpiry = new Date(Date.now() + 14 * 86400000).toISOString();
        const expiryLabel = new Date(newExpiry).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Amman' });
        const safeMetadata = withoutPlaintextCode(token.metadata);

        const { data: rotated, error: rotateError } = await supabase.from('invitation_tokens').update({
          token_hash: hashInvitationCode(rawCode),
          token_last4: rawCode.slice(-4),
          status: 'active',
          use_count: 0,
          expires_at: newExpiry,
          updated_at: new Date().toISOString(),
        }).eq('id', token.id).eq('use_count', 0).select('id').maybeSingle();

        if (rotateError || !rotated) {
          results.push({ id: token.id, name: token.invitee_name || '', email, status: 'skipped', reason: 'Already booked while processing' });
          continue;
        }

        try {
          const result = await sendSecureEmail({
            from: `"TEDxAmman Management Team" <${EMAIL_CONFIG.SMTP_USER}>`,
            to: email,
            subject: `\u23F0 Reminder: Schedule your TEDxAmman interview, ${firstName} \u2014 slots are filling up`,
            html: buildReminderEmail({
              firstName,
              fullName: token.invitee_name || firstName,
              email,
              invitationCode: fullCode,
              invitationUrl: `https://tedxamman.org/interview?code=${fullCode}`,
              availableSlots,
              expiresAtLabel: expiryLabel,
              hasHero: Boolean(invitationHero),
            }),
            emailType: 'INTERVIEW_REMINDER',
            adminId: admin.id,
            attachments,
          });

          if (!result.success) {
            // Restore old code on failure
            await supabase.from('invitation_tokens').update({
              token_hash: token.token_hash, token_last4: token.token_last4,
              status: token.status, use_count: token.use_count, expires_at: token.expires_at,
              updated_at: new Date().toISOString(),
            }).eq('id', token.id).eq('token_hash', hashInvitationCode(rawCode));
            results.push({ id: token.id, name: token.invitee_name || '', email, status: 'failed', reason: result.error });
          } else {
            await supabase.from('invitation_tokens').update({
              metadata: { ...safeMetadata, last_reminder_at: new Date().toISOString(), reminder_count: (Number(safeMetadata.reminder_count) || 0) + 1 },
              updated_at: new Date().toISOString(),
            }).eq('id', token.id).eq('token_hash', hashInvitationCode(rawCode));
            results.push({ id: token.id, name: token.invitee_name || '', email, status: 'sent' });
          }
        } catch (err) {
          await supabase.from('invitation_tokens').update({
            token_hash: token.token_hash, token_last4: token.token_last4,
            status: token.status, use_count: token.use_count, expires_at: token.expires_at,
            updated_at: new Date().toISOString(),
          }).eq('id', token.id);
          results.push({ id: token.id, name: token.invitee_name || '', email, status: 'failed', reason: err instanceof Error ? err.message : 'Unknown error' });
        }
        await new Promise(r => setTimeout(r, 300)); // throttle
      }

      const sent = results.filter(r => r.status === 'sent').length;
      const failed = results.filter(r => r.status === 'failed').length;
      const skipped = results.filter(r => r.status === 'skipped').length;

      await supabase.from('audit_logs').insert({
        admin_id: admin.id,
        action: 'INTERVIEW_BATCH_REMINDER_ALL_PENDING',
        entity_type: 'INVITATION_TOKEN',
        new_value_json: { total: pending.length, sent, failed, skipped },
        reason: `All-pending reminder batch sent to ${sent}/${pending.length} invitees by ${admin.username}`,
      });

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ sent, failed, skipped, total: pending.length, results }) };
    }

    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid action.' }) };
  } catch (error) {
    const databaseCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode
      : databaseCode === '23P01' ? 409
        : databaseCode === '22023' ? 400
          : databaseCode === 'P0002' ? 404
            : databaseCode === '42501' ? 403
              : databaseCode === 'PGRST202' ? 503 : 500;
    const message = error instanceof AdminAuthorizationError ? error.message
      : databaseCode === '23P01' ? 'This time overlaps an existing interview slot. Choose a different time window.'
        : databaseCode === '22023' ? 'The interview round must be active and slot details must be valid.'
          : databaseCode === 'P0002' ? 'Interview round not found.'
            : databaseCode === '42501' ? 'An active interview administrator is required.'
              : databaseCode === 'PGRST202' ? 'Interview slot creation is unavailable until the database migration is installed.'
                : 'Unable to manage interview slots.';
    console.error('Interview slots management failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
