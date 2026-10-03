import { trustedClientIp } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';
import { isApprovedSuperAdmin, normalizeAdminUsername } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';
const RESET_PEPPER = process.env.ADMIN_RESET_PEPPER || process.env.JWT_SECRET || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const HEADERS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const GENERIC_REQUEST_MESSAGE = 'If the account is eligible, a recovery code will be sent to its registered email address.';
const RESET_EXPIRY_MINUTES = 10;
const REQUEST_MIN_RESPONSE_MS = 1_200;
const MAX_REQUESTS_PER_ACCOUNT_HOUR = 3;
const MAX_REQUESTS_PER_IP_HOUR = 8;
const SECURITY_RECIPIENTS = ['a.alnazer@TEDxAmman.org', 't.sarayji@TEDxAmman.org'];

const getClientIp = trustedClientIp;

const hmacOtp = (requestId: string, otp: string) =>
  crypto.createHmac('sha256', RESET_PEPPER).update(`TEDxAmman-admin-reset:${requestId}:${otp}`).digest('hex');

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const requestEmailHtml = (displayName: string, username: string, otp: string) => `
<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;background:#050505;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111;border:1px solid #27272a;border-radius:18px;overflow:hidden;">
<tr><td style="height:5px;background:#e62b1e"></td></tr>
<tr><td style="padding:28px 36px;background:#090909;text-align:center;border-bottom:1px solid #222;"><span style="font-size:26px;font-weight:900;color:#e62b1e">TEDx</span><span style="font-size:26px;font-weight:900;color:#fff">Amman</span><p style="margin:8px 0 0;color:#777;font-size:10px;letter-spacing:3px;text-transform:uppercase">Super Admin Recovery</p></td></tr>
<tr><td style="padding:38px 36px;color:#d4d4d8;"><h1 style="margin:0 0 12px;color:#fff;font-size:24px">Password reset verification</h1><p style="line-height:1.7;margin:0 0 24px">Hello ${displayName}. A password reset was requested for the super-admin username <strong style="color:#fff">${username}</strong>.</p>
<div style="background:#080808;border:1px solid #3f3f46;border-left:4px solid #e62b1e;border-radius:12px;padding:24px;text-align:center"><p style="margin:0 0 10px;color:#888;font-size:11px;letter-spacing:2px;text-transform:uppercase">Single-use recovery code</p><div style="font-size:34px;letter-spacing:9px;font-weight:900;color:#fff;font-family:monospace">${otp}</div><p style="margin:12px 0 0;color:#e62b1e;font-size:12px">Expires in ${RESET_EXPIRY_MINUTES} minutes</p></div>
<p style="margin:24px 0 0;line-height:1.7;color:#888;font-size:13px">Do not share this code. If you did not request this reset, ignore this message and notify the other super administrator.</p></td></tr>
<tr><td style="padding:20px 36px;background:#090909;border-top:1px solid #222;text-align:center;color:#555;font-size:11px">TEDxAmman Security · Automated account protection</td></tr>
</table></td></tr></table></body></html>`;

const notificationEmailHtml = (displayName: string, username: string, ip: string, userAgent: string) => `
<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;background:#050505;"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111;border:1px solid #27272a;border-radius:18px;overflow:hidden;">
<tr><td style="height:5px;background:#22c55e"></td></tr><tr><td style="padding:28px 36px;background:#090909;text-align:center"><span style="font-size:26px;font-weight:900;color:#e62b1e">TEDx</span><span style="font-size:26px;font-weight:900;color:#fff">Amman</span><p style="margin:8px 0 0;color:#22c55e;font-size:10px;letter-spacing:3px;text-transform:uppercase">Security Confirmation</p></td></tr>
<tr><td style="padding:38px 36px;color:#d4d4d8"><h1 style="margin:0 0 12px;color:#fff;font-size:24px">Super-admin password reset</h1><p style="line-height:1.7">The password for <strong style="color:#fff">${displayName}</strong>, username <strong style="color:#e62b1e">${username}</strong>, was reset successfully. All previously issued admin sessions were revoked.</p><div style="margin-top:24px;padding:18px;background:#080808;border:1px solid #27272a;border-radius:10px;font-size:12px;color:#888;line-height:1.8"><strong style="color:#fff">Source IP:</strong> ${ip}<br><strong style="color:#fff">Browser:</strong> ${userAgent}<br><strong style="color:#fff">Time:</strong> ${new Date().toLocaleString('en-US', { timeZone: 'Asia/Amman', dateStyle: 'full', timeStyle: 'long' })}</div><p style="margin:22px 0 0;color:#f87171;font-size:13px">If this was not authorized, contact the other super administrator immediately and rotate the SMTP and JWT credentials.</p></td></tr>
<tr><td style="padding:20px 36px;background:#090909;border-top:1px solid #222;text-align:center;color:#555;font-size:11px">TEDxAmman Security · This email contains no password</td></tr>
</table></td></tr></table></body></html>`;

async function requestReset(usernameInput: unknown, event: Parameters<Handler>[0]) {
  const username = normalizeAdminUsername(usernameInput);
  const ip = getClientIp(event);
  const generic = { statusCode: 202, headers: HEADERS, body: JSON.stringify({ message: GENERIC_REQUEST_MESSAGE }) };

  if (!RESET_PEPPER || !isApprovedSuperAdmin(username)) return generic;

  const { data: admin } = await supabase
    .from('admin_users')
    .select('id, username, display_name, recovery_email, role, status')
    .eq('username', username)
    .maybeSingle();

  if (!admin || admin.status !== 'active' || admin.role !== 'Super Admin' || !admin.recovery_email) return generic;

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [{ count: accountCount }, { count: ipCount }] = await Promise.all([
    supabase.from('admin_password_reset_requests').select('id', { count: 'exact', head: true }).eq('admin_id', admin.id).gte('created_at', since),
    supabase.from('admin_password_reset_requests').select('id', { count: 'exact', head: true }).eq('requested_ip', ip).gte('created_at', since),
  ]);

  if ((accountCount || 0) >= MAX_REQUESTS_PER_ACCOUNT_HOUR || (ipCount || 0) >= MAX_REQUESTS_PER_IP_HOUR) {
    return generic;
  }

  await supabase.from('admin_password_reset_requests')
    .update({ superseded_at: new Date().toISOString() })
    .eq('admin_id', admin.id)
    .is('used_at', null)
    .is('superseded_at', null);

  const requestId = crypto.randomUUID();
  const otp = crypto.randomInt(0, 100_000_000).toString().padStart(8, '0');
  const otpHash = hmacOtp(requestId, otp);
  const expiresAt = new Date(Date.now() + RESET_EXPIRY_MINUTES * 60_000).toISOString();

  const { error: insertError } = await supabase.from('admin_password_reset_requests').insert({
    id: requestId,
    admin_id: admin.id,
    otp_hash: otpHash,
    expires_at: expiresAt,
    requested_ip: ip,
    requested_user_agent: event.headers['user-agent'] || 'unknown',
  });
  if (insertError) throw insertError;

  const result = await sendSecureEmail({
    from: `"TEDxAmman Security" <${EMAIL_CONFIG.SMTP_USER}>`,
    to: admin.recovery_email,
    subject: 'TEDxAmman Super Admin Password Reset Code',
    html: requestEmailHtml(escapeHtml(admin.display_name || admin.username), escapeHtml(admin.username), otp),
    emailType: 'ADMIN_PASSWORD_RESET_OTP',
    adminId: admin.id,
    skipBcc: true,
  });

  await supabase.from('admin_password_reset_requests')
    .update({ delivery_status: result.success ? 'SENT' : 'FAILED' })
    .eq('id', requestId);

  return generic;
}

const validateNewPassword = (password: unknown, username: string) => {
  const value = String(password || '');
  if (value.length < 15 || value.length > 128) return 'Password must be between 15 and 128 characters.';
  const lowered = value.toLowerCase();
  if (lowered.includes(username) || ['password', 'TEDxAmman', '12345678', 'qwerty'].some(term => lowered.includes(term))) {
    return 'Choose a stronger password that does not contain the username, conference name, or common password terms.';
  }
  return null;
};

async function confirmReset(body: Record<string, unknown>, event: Parameters<Handler>[0]) {
  const username = normalizeAdminUsername(body.username);
  const otp = String(body.otp || '').replace(/\D/g, '').slice(0, 8);
  const newPassword = String(body.newPassword || '');
  const ip = getClientIp(event);
  const invalid = { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The recovery code is invalid or expired.' }) };

  if (!RESET_PEPPER || !isApprovedSuperAdmin(username) || otp.length !== 8) return invalid;
  const passwordError = validateNewPassword(newPassword, username);
  if (passwordError) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: passwordError }) };

  const { data: admin } = await supabase
    .from('admin_users')
    .select('id, username, display_name, recovery_email, role, status, session_version, password_hash')
    .eq('username', username)
    .maybeSingle();
  if (!admin || admin.status !== 'active' || admin.role !== 'Super Admin') return invalid;
  if (await bcrypt.compare(newPassword, admin.password_hash).catch(() => false)) {
    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'The new password must be different from the current password.' }) };
  }

  const { data: activeReset } = await supabase
    .from('admin_password_reset_requests')
    .select('id')
    .eq('admin_id', admin.id)
    .is('used_at', null)
    .is('superseded_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!activeReset) return invalid;

  const submittedHash = hmacOtp(activeReset.id, otp);
  const { data: consumedId, error: consumeError } = await supabase.rpc('consume_admin_password_reset', {
    p_admin_id: admin.id,
    p_otp_hash: submittedHash,
  });
  if (consumeError) throw consumeError;
  if (!consumedId) return invalid;

  const now = new Date().toISOString();

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const nextSessionVersion = Number(admin.session_version || 1) + 1;
  const { error: passwordUpdateError } = await supabase.from('admin_users').update({
    password_hash: passwordHash,
    password_changed_at: now,
    session_version: nextSessionVersion,
    updated_at: now,
  }).eq('id', admin.id);
  if (passwordUpdateError) throw passwordUpdateError;

  await supabase.from('audit_logs').insert({
    admin_id: admin.id,
    action: 'SUPER_ADMIN_PASSWORD_RESET',
    entity_type: 'ADMIN_USER',
    entity_id: admin.id,
    reason: `Password reset completed for ${admin.username}; existing sessions revoked`,
    ip_address: ip,
    user_agent: event.headers['user-agent'] || 'unknown',
  });

  await sendSecureEmail({
    from: `"TEDxAmman Security" <${EMAIL_CONFIG.SMTP_USER}>`,
    to: [admin.recovery_email, ...SECURITY_RECIPIENTS],
    subject: `Security Notice: ${admin.username} password was reset`,
    html: notificationEmailHtml(
      escapeHtml(admin.display_name || admin.username),
      escapeHtml(admin.username),
      escapeHtml(ip),
      escapeHtml(event.headers['user-agent'] || 'unknown'),
    ),
    emailType: 'ADMIN_PASSWORD_RESET_CONFIRMATION',
    adminId: admin.id,
  });

  return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ message: 'Password reset successfully. Sign in with the new password.' }) };
}

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };

  try {
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    if (body.action === 'request') {
      const startedAt = Date.now();
      const response = await requestReset(body.username, event);
      const remainingDelay = REQUEST_MIN_RESPONSE_MS - (Date.now() - startedAt);
      if (remainingDelay > 0) await new Promise(resolve => setTimeout(resolve, remainingDelay));
      return response;
    }
    if (body.action === 'confirm') return await confirmReset(body, event);
    return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid request' }) };
  } catch (error) {
    console.error('Admin password recovery failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Unable to process password recovery right now.' }) };
  }
};
