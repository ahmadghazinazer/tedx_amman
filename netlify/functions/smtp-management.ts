import { trustedClientIp, parsePublicBody, publicEmail, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { EMAIL_CONFIG, invalidateSmtpRuntime, sendSecureEmail } from '../shared/email-utils';
import { createSecureTransporter, decryptSmtpPassword, encryptSmtpPassword } from '../shared/smtp-runtime';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const REQUIRED_SECURITY_RECIPIENTS = ['a.alnazer@tedxamman.org', 't.sarayji@tedxamman.org'];


const getClientIp = trustedClientIp;

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const SECRET_PROFILE_FIELDS = new Set(['encrypted_password', 'encryption_iv', 'encryption_tag']);
const sanitizeProfiles = (profiles: Array<Record<string, unknown>>) => profiles.map(profile => {
  const sanitized = Object.fromEntries(Object.entries(profile).filter(([key]) => !SECRET_PROFILE_FIELDS.has(key)));
  sanitized.password_configured = Boolean(profile.encrypted_password && profile.encryption_iv && profile.encryption_tag);
  return sanitized;
});

const normalizeAppPassword = (value: unknown) => String(value || '').replace(/\s+/g, '').trim();

const smtpProviderError = (error: unknown) => {
  const details = (error && typeof error === 'object' ? error : {}) as {
    code?: string;
    responseCode?: number;
    message?: string;
  };
  const rawMessage = String(details.message || 'SMTP verification failed.').replace(/\s+/g, ' ').slice(0, 500);
  if (details.code === 'EAUTH' || details.responseCode === 535 || /badcredentials|username and password not accepted|invalid login/i.test(rawMessage)) {
    return {
      statusCode: 422,
      code: 'SMTP_AUTH_REJECTED',
      message: 'Google rejected this credential. Create a new 16-character Google Workspace App Password for the exact SMTP email account, then try again. Do not use the normal Google account password.',
      auditMessage: 'Google rejected the supplied SMTP credential (535 EAUTH).',
    };
  }
  if (/timeout|econnreset|econnrefused|network/i.test(rawMessage)) {
    return {
      statusCode: 503,
      code: 'SMTP_CONNECTION_FAILED',
      message: 'The SMTP server could not be reached securely. Check the connection and try again.',
      auditMessage: 'Secure SMTP connection or verification failed.',
    };
  }
  return {
    statusCode: 422,
    code: 'SMTP_VERIFICATION_FAILED',
    message: 'SMTP verification failed. Confirm the account, app password, and Google Workspace SMTP access.',
    auditMessage: 'Secure SMTP connection or verification failed.',
  };
};

const verifyCredential = async (config: { host: string; port: number; secure: boolean; username: string; password: string }) => {
  const transporter = createSecureTransporter(config);
  try {
    await transporter.verify();
  } finally {
    transporter.close();
  }
};

const recordAudit = async (
  admin: { id: string; username: string },
  action: string,
  profileId: string | null,
  details: Record<string, unknown>,
  event: Parameters<Handler>[0],
) => {
  const { error } = await supabase.from('audit_logs').insert({
    admin_id: admin.id, action, entity_type: 'SMTP_PROFILE', entity_id: profileId,
    new_value_json: details, reason: `SMTP configuration changed by ${admin.username}`,
    ip_address: getClientIp(event), user_agent: event.headers['user-agent'] || 'unknown',
  });
  if (error) throw new Error(`Required SMTP audit logging failed: ${error.message}`);
};

const sendProfileNotice = async (title: string, profile: Record<string, unknown>, admin: { id: string; username: string }) => {
  const recipients = [...new Set([...EMAIL_CONFIG.ADMIN_ALERT_EMAILS, ...REQUIRED_SECURITY_RECIPIENTS].map(value => value.toLowerCase()))];
  return sendSecureEmail({
    from: `"TEDxAmman SMTP Security" <${EMAIL_CONFIG.SMTP_USER}>`,
    to: recipients,
    subject: `TEDxAmman SMTP Configuration: ${title}`,
    html: `<!doctype html><html><body style="margin:0;background:#050505;color:#ddd;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center"><table width="600" style="max-width:600px;width:100%;background:#111;border:1px solid #292929;border-radius:16px;overflow:hidden"><tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:30px 36px"><b style="font-size:25px;color:#e62b1e">TEDx</b><b style="font-size:25px;color:#fff">Amman</b><h1 style="color:#fff;font-size:22px;margin:26px 0 20px">${escapeHtml(title)}</h1><p style="line-height:1.9;color:#aaa"><b style="color:#fff">Profile:</b> ${escapeHtml(profile.profile_name)}<br><b style="color:#fff">SMTP username:</b> ${escapeHtml(profile.username)}<br><b style="color:#fff">Host:</b> ${escapeHtml(profile.host)}<br><b style="color:#fff">Status:</b> ${escapeHtml(profile.status)}<br><b style="color:#fff">Changed by:</b> ${escapeHtml(admin.username)}</p><p style="color:#777;font-size:12px">The SMTP password is AES-256-GCM encrypted and is never included in notifications or audit records. This notice is archived automatically.</p></td></tr></table></td></tr></table></body></html>`,
    emailType: 'SMTP_PROFILE_LIFECYCLE',
    adminId: admin.id,
  });
};

export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'GET, POST, PUT, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };

  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin'], { pages: ['/admin/smtp-settings'] });

    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('smtp_profiles').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ profiles: sanitizeProfiles((data || []) as Array<Record<string, unknown>>), environmentFallbackConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS) }) };
    }

    if (event.httpMethod === 'POST') {
      const body = parsePublicBody(event);
      const action = String(body.action || '');
      if (!['test', 'save', 'save_activate'].includes(action)) return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid SMTP action.' }) };

      const username = publicEmail(body.username);
      if (username.length > 96) throw new PublicRequestError('SMTP email must be at most 96 characters.');
      if (typeof body.password !== 'string') throw new PublicRequestError('An App Password is required.');
      const password = normalizeAppPassword(body.password);

      const host = 'smtp.gmail.com';
      const port = 465;
      const secure = true;
      const fromName = 'TEDxAmman';
      const profileName = `TEDxAmman Workspace - ${username}`;

      if (!/^\S+@\S+\.\S+$/.test(username) || password.length !== 16) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Enter the exact SMTP email and its 16-character Google App Password. Spaces are removed automatically.' }) };
      }

      try {
        await verifyCredential({ host, port, secure, username, password });
      } catch (error) {
        const providerError = smtpProviderError(error);
        await recordAudit(admin, 'TEST_SMTP_PROFILE_FAILED', null, {
          profile_name: profileName, host, port, secure, username, result: 'FAILED', error: providerError.auditMessage,
        }, event);
        return {
          statusCode: providerError.statusCode,
          headers: HEADERS,
          body: JSON.stringify({ error: providerError.message, code: providerError.code }),
        };
      }
      if (action === 'test') {
        await recordAudit(admin, 'TEST_SMTP_PROFILE', null, { profile_name: profileName, host, port, secure, username, result: 'SUCCESS' }, event);
        return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ message: 'SMTP authentication and TLS verification succeeded.' }) };
      }

      const encrypted = encryptSmtpPassword(password);
      const row = {
        profile_name: profileName, host, port, secure, username, from_name: fromName,
        encrypted_password: encrypted.encryptedPassword,
        encryption_iv: encrypted.encryptionIv,
        encryption_tag: encrypted.encryptionTag,
        status: 'inactive', last_tested_at: new Date().toISOString(), last_test_status: 'SUCCESS', last_error: null,
        updated_at: new Date().toISOString(), updated_by_admin_id: admin.id,
      };
      const { data: existing, error: existingError } = await supabase.from('smtp_profiles').select('id, status').eq('profile_name', profileName).maybeSingle();
      if (existingError) throw existingError;

      let profile: Record<string, unknown>;
      let savedAction = 'CREATE_SMTP_PROFILE';
      if (existing) {
        const { data, error } = await supabase.from('smtp_profiles').update({ ...row, status: existing.status === 'active' ? 'active' : 'inactive' }).eq('id', existing.id).select('*').single();
        if (error || !data) throw error || new Error('Unable to update SMTP profile');
        profile = data;
        savedAction = 'UPDATE_SMTP_PROFILE_CREDENTIAL';
      } else {
        const { data, error } = await supabase.from('smtp_profiles').insert({ ...row, created_by_admin_id: admin.id }).select('*').single();
        if (error || !data) throw error || new Error('Unable to create SMTP profile');
        profile = data;
      }

      const shouldActivate = action === 'save_activate' || action === 'save';
      if (shouldActivate) {
        const { data: activatedId, error: activationError } = await supabase.rpc('activate_smtp_profile', { p_profile_id: profile.id, p_admin_id: admin.id });
        if (activationError || !activatedId) throw activationError || new Error('Unable to activate the verified SMTP profile');
        const { data: activeProfile, error: activeProfileError } = await supabase.from('smtp_profiles').select('*').eq('id', profile.id).single();
        if (activeProfileError || !activeProfile) throw activeProfileError || new Error('Unable to reload the active SMTP profile');
        profile = activeProfile;
        invalidateSmtpRuntime();
      }

      await recordAudit(admin, savedAction, String(profile.id), {
        profile_name: profileName, host, port, secure, username, status: profile.status, credential_replaced: Boolean(existing),
      }, event);
      const noticeTitle = existing ? 'SMTP profile updated and activated' : 'SMTP profile created and activated';
      const notification = await sendProfileNotice(noticeTitle, profile, admin);
      return { statusCode: 201, headers: HEADERS, body: JSON.stringify({
        profile: sanitizeProfiles([profile])[0],
        active: profile.status === 'active',
        notificationSent: notification.success,
        notificationWarning: notification.error || null,
      }) };
    }

    if (event.httpMethod === 'PUT') {
      const body = parsePublicBody(event);
      const profileId = String(body.profileId || '');
      const action = String(body.action || '');
      if (!['activate', 'disable', 'test_stored'].includes(action) || !/^[a-f0-9-]{36}$/i.test(profileId)) throw new PublicRequestError('Invalid SMTP profile action.');
      const { data: previous, error: fetchError } = await supabase.from('smtp_profiles').select('*').eq('id', profileId).maybeSingle();
      if (fetchError || !previous) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'SMTP profile not found.' }) };

      let profile: Record<string, unknown>;
      let notification;
      if (action === 'activate' || action === 'test_stored') {
        const storedPassword = decryptSmtpPassword(previous.encrypted_password, previous.encryption_iv, previous.encryption_tag);
        try {
          await verifyCredential({
            host: previous.host,
            port: Number(previous.port),
            secure: Boolean(previous.secure),
            username: previous.username,
            password: normalizeAppPassword(storedPassword),
          });
        } catch (error) {
          const providerError = smtpProviderError(error);
          await supabase.from('smtp_profiles').update({
            last_tested_at: new Date().toISOString(), last_test_status: 'FAILED', last_error: providerError.auditMessage,
            updated_at: new Date().toISOString(), updated_by_admin_id: admin.id,
          }).eq('id', profileId);
          await recordAudit(admin, action === 'test_stored' ? 'TEST_STORED_SMTP_PROFILE_FAILED' : 'ACTIVATE_SMTP_PROFILE_FAILED', profileId, {
            profile_name: previous.profile_name, username: previous.username, result: 'FAILED', error: providerError.auditMessage,
          }, event);
          return { statusCode: providerError.statusCode, headers: HEADERS, body: JSON.stringify({ error: providerError.message, code: providerError.code }) };
        }
        const testedAt = new Date().toISOString();
        const { error: testRecordError } = await supabase.from('smtp_profiles').update({
          last_tested_at: testedAt, last_test_status: 'SUCCESS', last_error: null,
        }).eq('id', profileId);
        if (testRecordError) throw testRecordError;
        if (action === 'test_stored') {
          await recordAudit(admin, 'TEST_STORED_SMTP_PROFILE', profileId, {
            username: previous.username, result: 'SUCCESS',
          }, event);
          return { statusCode: 200, headers: HEADERS, body: JSON.stringify({
            message: `Google accepted the saved credential for ${previous.username}. No email was sent.`,
          }) };
        }
        if (previous.status === 'disabled') {
          const { error: enableError } = await supabase.from('smtp_profiles').update({ status: 'inactive' }).eq('id', profileId);
          if (enableError) throw enableError;
        }
        const { data: activatedId, error } = await supabase.rpc('activate_smtp_profile', { p_profile_id: profileId, p_admin_id: admin.id });
        if (error || !activatedId) throw error || new Error('Unable to activate SMTP profile');
        const { data, error: reloadError } = await supabase.from('smtp_profiles').select('*').eq('id', profileId).single();
        if (reloadError || !data) throw new Error('Unable to reload the active SMTP profile.');
        profile = data;
        invalidateSmtpRuntime();
        await recordAudit(admin, 'ACTIVATE_SMTP_PROFILE', profileId, { profile_name: previous.profile_name, username: previous.username, status: 'active' }, event);
        notification = await sendProfileNotice('SMTP profile activated', profile, admin);
      } else if (action === 'disable') {
        const { data, error } = await supabase.from('smtp_profiles').update({ status: 'disabled', updated_at: new Date().toISOString(), updated_by_admin_id: admin.id }).eq('id', profileId).select('*').single();
        if (error) throw error;
        profile = data;
        invalidateSmtpRuntime();
        await recordAudit(admin, 'DISABLE_SMTP_PROFILE', profileId, { profile_name: previous.profile_name, username: previous.username, status: 'disabled' }, event);
        notification = await sendProfileNotice('SMTP profile disabled', profile, admin);
      } else {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Invalid SMTP profile action.' }) };
      }

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({
        profile: sanitizeProfiles([profile])[0],
        notificationSent: notification?.success || false,
        notificationWarning: notification?.error || null,
      }) };
    }

    return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError || error instanceof PublicRequestError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError || error instanceof PublicRequestError ? error.message : 'Unable to manage SMTP profiles.';
    console.error('SMTP management failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
