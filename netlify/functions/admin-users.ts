import { getCorsHeaders } from '../shared/admin-security';
import { trustedClientIp } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import { AdminAuthorizationError, isApprovedSuperAdmin, normalizeAdminUsername, verifyAdminRequest } from '../shared/admin-security';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);



const LIMITED_ROLES = ['Check-in Scanner', 'Read-only Viewer', 'Ticketing Manager', 'Content Manager', 'Communications Lead'] as const;

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const getClientIp = trustedClientIp;

const validatePassword = (password: unknown, username: string) => {
  const value = String(password || '');
  if (value.length < 15 || value.length > 128) return 'Password must be between 15 and 128 characters.';
  const lowered = value.toLowerCase();
  if (lowered.includes(username) || ['password', 'TEDxAmman', '12345678', 'qwerty'].some(term => lowered.includes(term))) {
    return 'Choose a stronger password without the username, conference name, or common password terms.';
  }
  return null;
};

const sendAccountNotice = async (
  subject: string,
  heading: string,
  target: { username: string; display_name?: string | null; email?: string | null; role: string; status: string },
  actor: { id: string; username: string },
) => sendSecureEmail({
  from: `"TEDxAmman Admin Security" <${EMAIL_CONFIG.SMTP_USER}>`,
  to: [target.email, ...EMAIL_CONFIG.ADMIN_ALERT_EMAILS].filter((value): value is string => Boolean(value)),
  subject,
  html: `<!doctype html><html><body style="margin:0;background:#050505;color:#ddd;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center"><table width="600" style="max-width:600px;width:100%;background:#111;border:1px solid #292929;border-radius:16px;overflow:hidden"><tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:30px 36px"><b style="font-size:25px;color:#e62b1e">TEDx</b><b style="font-size:25px;color:#fff">Amman</b><h1 style="margin:26px 0 20px;color:#fff;font-size:22px">${escapeHtml(heading)}</h1><p style="line-height:1.9;color:#aaa"><b style="color:#fff">Name:</b> ${escapeHtml(target.display_name || target.username)}<br><b style="color:#fff">Username:</b> ${escapeHtml(target.username)}<br><b style="color:#fff">Role:</b> ${escapeHtml(target.role)}<br><b style="color:#fff">Status:</b> ${escapeHtml(target.status)}<br><b style="color:#fff">Changed by:</b> ${escapeHtml(actor.username)}</p><p style="color:#777;font-size:12px">No password is included in this message. This security notice is archived automatically.</p></td></tr></table></td></tr></table></body></html>`,
  emailType: 'ADMIN_USER_LIFECYCLE',
  adminId: actor.id,
});

export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'GET, POST, PUT, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };

  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase);
    const ip = getClientIp(event);
    const userAgent = event.headers['user-agent'] || 'unknown';

    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('admin_users')
        .select('id, username, display_name, email, recovery_email, role, status, must_change_password, session_version, created_at, updated_at, last_login_at')
        .order('created_at');
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ users: data || [], allowedRoles: LIMITED_ROLES }) };
    }

    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    if (event.httpMethod === 'POST') {
      const username = normalizeAdminUsername(body.username);
      const displayName = String(body.displayName || '').trim().slice(0, 160);
      const email = String(body.email || '').trim().toLowerCase().slice(0, 320);
      const role = String(body.role || '');
      const password = String(body.password || '');
      if (!/^[a-z0-9._-]{4,100}$/.test(username)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Use a valid username with at least four characters.' }) };
      if (!displayName || !/^\S+@\S+\.\S+$/.test(email)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Name and valid email are required.' }) };
      if (!LIMITED_ROLES.includes(role as typeof LIMITED_ROLES[number])) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Only limited operational roles can be created.' }) };
      const passwordError = validatePassword(password, username);
      if (passwordError) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: passwordError }) };

      const passwordHash = await bcrypt.hash(password, 12);
      const { data: user, error } = await supabase.from('admin_users').insert({
        username, display_name: displayName, email, recovery_email: email,
        password_hash: passwordHash, role, status: 'active', must_change_password: false,
        session_version: 1, created_by_admin_id: admin.id,
      }).select('id, username, display_name, email, role, status, must_change_password, created_at').single();
      if (error) throw error;

      const { error: auditError } = await supabase.from('audit_logs').insert({
        admin_id: admin.id, action: 'CREATE_LIMITED_ADMIN_USER', entity_type: 'ADMIN_USER', entity_id: user.id,
        new_value_json: { username, display_name: displayName, email, role, status: 'active' },
        reason: 'Limited administrator account created by a Super Admin', ip_address: ip, user_agent: userAgent,
      });
      if (auditError) throw new Error(`Required administrator audit logging failed: ${auditError.message}`);
      const notification = await sendAccountNotice('TEDxAmman Limited Admin Account Created', 'Limited administrator account created', user, admin);
      return { statusCode: 201, headers: HEADERS, body: JSON.stringify({ user, notificationSent: notification.success, notificationWarning: notification.error || null }) };
    }

    if (event.httpMethod === 'PUT') {
      const userId = String(body.userId || '');
      const action = String(body.action || '');
      const { data: target, error: fetchError } = await supabase.from('admin_users').select('*').eq('id', userId).maybeSingle();
      if (fetchError || !target) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Administrator account not found.' }) };
      if (target.role === 'Super Admin' || isApprovedSuperAdmin(target.username)) {
        return { statusCode: 403, headers: HEADERS, body: JSON.stringify({ error: 'Approved Super Admin accounts cannot be changed here.' }) };
      }

      let update: Record<string, unknown>;
      let auditAction: string;
      if (action === 'set_status') {
        const status = body.status === 'active' ? 'active' : 'inactive';
        update = { status, session_version: Number(target.session_version || 1) + 1, updated_at: new Date().toISOString() };
        auditAction = status === 'active' ? 'ACTIVATE_ADMIN_USER' : 'DEACTIVATE_ADMIN_USER';
      } else if (action === 'reset_password') {
        const password = String(body.password || '');
        const passwordError = validatePassword(password, target.username);
        if (passwordError) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: passwordError }) };
        update = {
          password_hash: await bcrypt.hash(password, 12), must_change_password: false,
          password_changed_at: new Date().toISOString(), session_version: Number(target.session_version || 1) + 1,
          updated_at: new Date().toISOString(),
        };
        auditAction = 'RESET_LIMITED_ADMIN_PASSWORD';
      } else {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid account action.' }) };
      }

      const { data: user, error } = await supabase.from('admin_users').update(update).eq('id', userId)
        .select('id, username, display_name, email, role, status, must_change_password, session_version, updated_at').single();
      if (error) throw error;
      const { error: auditError } = await supabase.from('audit_logs').insert({
        admin_id: admin.id, action: auditAction, entity_type: 'ADMIN_USER', entity_id: userId,
        old_value_json: { status: target.status, session_version: target.session_version },
        new_value_json: { status: user.status, session_version: user.session_version },
        reason: `Limited administrator account changed by ${admin.username}`, ip_address: ip, user_agent: userAgent,
      });
      if (auditError) throw new Error(`Required administrator audit logging failed: ${auditError.message}`);
      const notification = await sendAccountNotice(`TEDxAmman Administrator Account Updated: ${user.username}`, 'Administrator account updated', user, admin);
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ user, notificationSent: notification.success, notificationWarning: notification.error || null }) };
    }

    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError ? error.message : 'Unable to manage administrator accounts.';
    console.error('Admin user management failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
