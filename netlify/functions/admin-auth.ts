import { trustedClientIp } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';
import { isApprovedSuperAdmin, LOGIN_ADMIN_ROLES, normalizeAdminUsername } from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const JWT_SECRET = process.env.JWT_SECRET || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const WINDOW_MINUTES = 15;
const ACCOUNT_FAILURE_LIMIT = 5;
const IP_FAILURE_LIMIT = 20;

const HEADERS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

const getClientIp = trustedClientIp;

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const getPersistentFailureCounts = async (username: string, ip: string) => {
  const since = new Date(Date.now() - WINDOW_MINUTES * 60_000).toISOString();
  const [accountResult, ipResult] = await Promise.all([
    supabase.from('admin_login_attempts').select('id', { count: 'exact', head: true })
      .eq('username_key', username).eq('succeeded', false).gte('created_at', since),
    supabase.from('admin_login_attempts').select('id', { count: 'exact', head: true })
      .eq('ip_address', ip).eq('succeeded', false).gte('created_at', since),
  ]);

  if (accountResult.error || ipResult.error) throw accountResult.error || ipResult.error;
  return { account: accountResult.count || 0, ip: ipResult.count || 0 };
};

const recordAttempt = async (username: string, ip: string, succeeded: boolean) => {
  const { error } = await supabase.from('admin_login_attempts').insert({
    username_key: username,
    ip_address: ip,
    succeeded,
  });

  if (error) throw new Error('Cannot record login attempt');
};

const securityAlertHtml = (username: string, ip: string, userAgent: string, attempts: number) => `
<!doctype html><html><body style="margin:0;background:#050505;font-family:Arial,sans-serif;color:#ddd">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111;border:1px solid #27272a;border-radius:16px;overflow:hidden">
<tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:28px 36px;background:#090909;text-align:center"><b style="font-size:25px;color:#e62b1e">TEDx</b><b style="font-size:25px;color:#fff">Amman</b><p style="color:#f59e0b;font-size:10px;letter-spacing:3px;text-transform:uppercase">Security Monitor</p></td></tr>
<tr><td style="padding:34px 36px"><h1 style="margin:0 0 20px;color:#fff;font-size:22px">Repeated admin login failures</h1><p style="line-height:1.7">The protected admin portal recorded <b style="color:#f59e0b">${attempts}</b> failed attempts during the current security window.</p><div style="background:#080808;border:1px solid #27272a;border-left:4px solid #e62b1e;border-radius:10px;padding:18px;line-height:1.9;font-size:12px;color:#999"><b style="color:#fff">Username:</b> ${escapeHtml(username)}<br><b style="color:#fff">Source IP:</b> ${escapeHtml(ip)}<br><b style="color:#fff">Browser:</b> ${escapeHtml(userAgent)}</div></td></tr>
<tr><td style="padding:20px 36px;background:#090909;border-top:1px solid #222;text-align:center;color:#555;font-size:11px">TEDxAmman automated account protection</td></tr></table>
</td></tr></table></body></html>`;

const logAudit = async (entry: Record<string, unknown>) => {
  const { error } = await supabase.from('audit_logs').insert(entry);
  if (error) console.error('Unable to write admin authentication audit log:', error.message);
};

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }
  if (!JWT_SECRET || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Admin authentication environment is incomplete.');
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Authentication is temporarily unavailable.' }) };
  }

  const ip = getClientIp(event);
  const userAgent = event.headers['user-agent'] || 'unknown';

  try {
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const username = normalizeAdminUsername(body.username);
    const password = typeof body.password === 'string' ? body.password : '';

    if (!/^[a-z0-9._-]{3,100}$/.test(username) || !password || password.length > 256) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid login request.' }) };
    }

    let counts: { account: number; ip: number };
    try {
      counts = await getPersistentFailureCounts(username, ip);
    } catch (error) {
      console.error('Persistent login limiter unavailable.');
      return { statusCode: 503, headers: HEADERS, body: JSON.stringify({ error: 'Authentication is temporarily unavailable.' }) };
    }

    if (counts.account >= ACCOUNT_FAILURE_LIMIT || counts.ip >= IP_FAILURE_LIMIT) {
      await logAudit({
        action: 'RATE_LIMITED_LOGIN', entity_type: 'SYSTEM',
        reason: 'Admin login blocked by persistent rate controls', ip_address: ip, user_agent: userAgent,
      });
      return {
        statusCode: 429,
        headers: { ...HEADERS, 'Retry-After': String(WINDOW_MINUTES * 60) },
        body: JSON.stringify({ error: `Too many failed login attempts. Try again in ${WINDOW_MINUTES} minutes.` }),
      };
    }

    const { data: user, error: lookupError } = await supabase
      .from('admin_users')
      .select('id,username,role,status,totp_enabled,session_version,page_access')
      .eq('username', username)
      .maybeSingle();

    if (lookupError) throw new Error('Account verification unavailable');
    const verifier = user?.role === 'Curation Team' ? 'curation_verify_password'
      : user?.role === 'Sponsorship Team' ? 'sponsor_verify_password' : 'admin_match_password';
    const passwordCheck = await supabase.rpc(verifier,{p_admin:user?.id ?? null,p_password:password});
    if (passwordCheck.error) throw new Error('Password verification unavailable');
    const passwordMatches = passwordCheck.data === true;
    const approvedRole = user?.role === 'Super Admin'
      ? isApprovedSuperAdmin(user.username)
      : LOGIN_ADMIN_ROLES.includes(user?.role || '');
    const authenticated = !lookupError && Boolean(user) && user?.status === 'active' && approvedRole && passwordMatches;

    if (!authenticated || !user) {
      await recordAttempt(username, ip, false);
      const nextAttemptCount = Math.max(counts.account, counts.ip) + 1;
      await logAudit({
        action: 'FAILED_LOGIN', entity_type: 'SYSTEM',
        reason: `Rejected admin login (attempt ${nextAttemptCount})`, ip_address: ip, user_agent: userAgent,
      });

      if (nextAttemptCount === 3 || nextAttemptCount === ACCOUNT_FAILURE_LIMIT) {
        await sendSecureEmail({
          from: `"TEDxAmman Security" <${EMAIL_CONFIG.SMTP_USER}>`,
          to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
          subject: 'TEDxAmman Admin Security Alert',
          html: securityAlertHtml(username, ip, userAgent, nextAttemptCount),
          emailType: 'ADMIN_ALERT',
          skipLogging: true,
        }).catch(error => console.error('Unable to send admin security alert:', error));
      }

      return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ error: 'Invalid credentials' }) };
    }

    await recordAttempt(username, ip, true);

    // ── Two-Factor Authentication Check (RFC 6238 TOTP) ──
    if (user.totp_enabled) {
      const tempToken = jwt.sign(
        { id: user.id, username: normalizeAdminUsername(user.username), role: user.role, sessionVersion: Number(user.session_version || 1), scope: '2FA_PENDING' },
        JWT_SECRET,
        {
          algorithm: 'HS256',
          expiresIn: '5m',
          issuer: 'TEDxAmman-admin-2fa-temp',
          audience: 'TEDxAmman-admin-2fa-pending',
          subject: user.id,
          jwtid: crypto.randomUUID(),
        },
      );

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          requires2FA: true,
          tempToken,
          username: normalizeAdminUsername(user.username),
        }),
      };
    }

    // Accounts awaiting first-time enrollment receive a setup-only token. The
    // shared admin verifier rejects it everywhere except the TOTP endpoint.
    const setupToken = jwt.sign(
      {
        id: user.id,
        username: normalizeAdminUsername(user.username),
        role: user.role,
        sessionVersion: Number(user.session_version || 1),
        scope: 'TOTP_SETUP',
      },
      JWT_SECRET,
      {
        algorithm: 'HS256', expiresIn: '15m', issuer: 'TEDxAmman-admin',
        audience: 'TEDxAmman-admin-panel', subject: user.id, jwtid: crypto.randomUUID(),
      },
    );

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        token: setupToken,
        requires2FASetup: true,
        user: { id: user.id, username: normalizeAdminUsername(user.username), role: user.role, totpEnabled: false, pageAccess: user.page_access ?? null },
      }),
    };
  } catch (error) {
    console.error('Admin login failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Authentication is temporarily unavailable.' }) };
  }
};
