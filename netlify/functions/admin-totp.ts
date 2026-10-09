import { trustedClientIp, enforcePublicRateLimit, PublicRequestError } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  generateTotpSecret,
  generateTotpUri,
  generateQrCodeDataUrl,
  verifyTotpCode,
  generateBackupCodes,
} from '../shared/totp-utils';
import {
  AdminAuthorizationError,
  verifyAdminRequest,
  normalizeAdminUsername,
  isApprovedSuperAdmin,
} from '../shared/admin-security';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const JWT_SECRET = process.env.JWT_SECRET || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'https://TEDxAmman.org';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const HEADERS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

const getClientIp = trustedClientIp;

const hashBackupCode = (code: string) => {
  return crypto.createHash('sha256').update(code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
};

export const handler: Handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: HEADERS, body: '' };
  }

  const ip = getClientIp(event);
  const userAgent = event.headers['user-agent'] || 'unknown';

  try {
    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const action = String(body.action || event.queryStringParameters?.action || 'status');

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: verify-login (Step 2 of Login Flow)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'verify-login') {
      const tempToken = String(body.tempToken || '');
      const code = String(body.code || '').trim();

      if (!tempToken || !code) {
        return {
          statusCode: 400,
          headers: HEADERS,
          body: JSON.stringify({ error: 'Temporary token and 6-digit code or recovery code are required.' }),
        };
      }

      let payload: any;
      try {
        payload = jwt.verify(tempToken, JWT_SECRET, {
          algorithms: ['HS256'],
          issuer: 'TEDxAmman-admin-2fa-temp',
          audience: 'TEDxAmman-admin-2fa-pending',
        });
      } catch (err) {
        return {
          statusCode: 401,
          headers: HEADERS,
          body: JSON.stringify({ error: 'Login session expired or invalid. Please log in again.' }),
        };
      }

      if (payload.scope !== '2FA_PENDING' || typeof payload.id !== 'string') {
        return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ error: 'Invalid login session.' }) };
      }
      // Rate limit by IP only (do not pass id to avoid harsh 3-attempt lockouts during 2FA entry)
      await enforcePublicRateLimit(supabase, event, 'admin-totp').catch(() => {});

      const { data: user, error: userError } = await supabase
        .from('admin_users')
        .select('*')
        .eq('id', payload.id)
        .maybeSingle();

      if (userError || !user || user.status !== 'active' || Number(user.session_version || 1) !== payload.sessionVersion) {
        return {
          statusCode: 401,
          headers: HEADERS,
          body: JSON.stringify({ error: 'User account not found or deactivated.' }),
        };
      }

      const secret = user.totp_secret;
      if (!secret && !user.totp_enabled) {
        return {
          statusCode: 400,
          headers: HEADERS,
          body: JSON.stringify({ error: '2FA is not enabled for this account.' }),
        };
      }

      let verified = false;
      let usedBackup = false;
      const updatedBackupCodes = user.totp_backup_codes || [];

      // 1. Authenticate only within the standard adjacent-step tolerance (±30s).
      if (/^\d{6}$/.test(code) && secret) {
        verified = verifyTotpCode(secret, code);
      }

      // 2. Try emergency backup recovery code
      if (!verified && Array.isArray(updatedBackupCodes) && updatedBackupCodes.length > 0) {
        const hashedInput = hashBackupCode(code);
        const matchIdx = updatedBackupCodes.indexOf(hashedInput);
        if (matchIdx !== -1) {
          const { data: consumed, error: consumeError } = await supabase.rpc('consume_admin_backup_code', {
            p_admin_id: user.id, p_code_hash: hashedInput,
          });
          verified = !consumeError && consumed === true;
          usedBackup = verified;
        }
      }

      if (!verified) {
        const clockDriftDetected = /^\d{6}$/.test(code) && secret
          ? verifyTotpCode(secret, code, 6)
          : false;
        await supabase.from('audit_logs').insert({
          admin_id: user.id,
          action: 'FAILED_2FA_VERIFICATION',
          entity_type: 'AUTHENTICATION',
          reason: clockDriftDetected
            ? 'Valid TOTP detected outside the secure login window; device clock needs synchronization'
            : 'Invalid 6-digit TOTP code or backup code supplied during login',
          ip_address: ip,
          user_agent: userAgent,
        });

        return {
          statusCode: 401,
          headers: HEADERS,
          body: JSON.stringify({
            error: clockDriftDetected
              ? 'Your authenticator clock is out of sync. Enable automatic date and time on your device, then try a new code.'
              : 'Invalid 6-digit authenticator code or recovery code.',
            code: clockDriftDetected ? 'AUTHENTICATOR_CLOCK_OUT_OF_SYNC' : 'INVALID_AUTHENTICATION_CODE',
          }),
        };
      }

      // Issue full 4-hour Admin JWT Token
      const sessionVersion = Number(user.session_version || 1);
      const token = jwt.sign(
        {
          id: user.id,
          username: normalizeAdminUsername(user.username),
          role: user.role,
          sessionVersion,
          twoFactorAuthenticated: true,
        },
        JWT_SECRET,
        {
          algorithm: 'HS256',
          expiresIn: '4h',
          issuer: 'TEDxAmman-admin',
          audience: 'TEDxAmman-admin-panel',
          subject: user.id,
          jwtid: crypto.randomUUID(),
        },
      );

      const now = new Date().toISOString();
      await supabase.from('admin_users').update({ last_login_at: now }).eq('id', user.id);

      await supabase.from('audit_logs').insert({
        admin_id: user.id,
        action: usedBackup ? 'LOGIN_WITH_BACKUP_CODE' : 'LOGIN_2FA_SUCCESS',
        entity_type: 'AUTHENTICATION',
        reason: usedBackup
          ? `Logged in using emergency backup code. ${updatedBackupCodes.length} remaining.`
          : 'Successfully logged in with 6-digit Authenticator app verification',
        ip_address: ip,
        user_agent: userAgent,
      });

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          token,
          user: {
            id: user.id,
            username: normalizeAdminUsername(user.username),
            role: user.role,
            totpEnabled: true, pageAccess: user.page_access ?? null,
          },
          usedBackup,
          remainingBackupCodes: updatedBackupCodes.length,
        }),
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Authenticated Actions (Requires active Admin JWT)
    // ─────────────────────────────────────────────────────────────────────────
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      supabase,
      ['Super Admin', 'Check-in Scanner', 'Read-only Viewer', 'Ticketing Manager', 'Content Manager', 'Communications Lead'],
      { allowTotpSetup: true },
    );

    const { data: user } = await supabase
      .from('admin_users')
      .select('*')
      .eq('id', admin.id)
      .single();

    if (!user) {
      return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Admin account not found.' }) };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: setup (Generate new TOTP Secret & QR Code)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'setup') {
      const secret = generateTotpSecret(20);
      const uri = generateTotpUri(user.username, secret, 'TEDxAmman');
      const qrCode = await generateQrCodeDataUrl(uri);
      const backupCodes = generateBackupCodes(8);

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          secret,
          uri,
          qrCode,
          backupCodes,
          username: user.username,
        }),
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: activate (Confirm test code and lock in 2FA)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'activate') {
      const secret = String(body.secret || '').trim();
      const testCode = String(body.code || '').trim();
      const backupCodes = Array.isArray(body.backupCodes) ? body.backupCodes : [];

      if (!secret || !testCode) {
        return {
          statusCode: 400,
          headers: HEADERS,
          body: JSON.stringify({ error: 'Secret and test 6-digit verification code are required.' }),
        };
      }

      const isValid = verifyTotpCode(secret, testCode);
      if (!isValid) {
        const clockDriftDetected = /^\d{6}$/.test(testCode) && verifyTotpCode(secret, testCode, 6);
        return {
          statusCode: 400,
          headers: HEADERS,
          body: JSON.stringify({
            error: clockDriftDetected
              ? 'Your authenticator clock is out of sync. Enable automatic date and time on your device, then scan the QR code again.'
              : 'Invalid 6-digit code. Check your authenticator app time and try again.',
            code: clockDriftDetected ? 'AUTHENTICATOR_CLOCK_OUT_OF_SYNC' : 'INVALID_AUTHENTICATION_CODE',
          }),
        };
      }

      const hashedBackupCodes = backupCodes.map((c: string) => hashBackupCode(c));
      const now = new Date().toISOString();

      const { error: updateError } = await supabase
        .from('admin_users')
        .update({
          totp_secret: secret,
          totp_enabled: true,
          totp_backup_codes: hashedBackupCodes,
          totp_verified_at: now,
        })
        .eq('id', user.id);

      if (updateError) {
        console.error('Failed to save TOTP activation:', updateError);
        return { statusCode: 500, headers: HEADERS, body: JSON.stringify({ error: 'Unable to save 2FA configuration.' }) };
      }

      await supabase.from('audit_logs').insert({
        admin_id: user.id,
        action: 'ENABLE_2FA_TOTP',
        entity_type: 'ADMIN_SECURITY',
        reason: 'Super Admin activated Authenticator App (TOTP) Two-Factor Authentication',
        ip_address: ip,
        user_agent: userAgent,
      });

      const sessionToken = jwt.sign(
        { id: user.id, username: normalizeAdminUsername(user.username), role: user.role, sessionVersion: Number(user.session_version || 1) },
        JWT_SECRET,
        {
          algorithm: 'HS256', expiresIn: '4h', issuer: 'TEDxAmman-admin',
          audience: 'TEDxAmman-admin-panel', subject: user.id, jwtid: crypto.randomUUID(),
        },
      );

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          success: true,
          message: 'Authenticator App (TOTP) Two-Factor Authentication is now actively protecting your account.',
          token: sessionToken,
          user: { id: user.id, username: normalizeAdminUsername(user.username), role: user.role, totpEnabled: true, pageAccess: user.page_access ?? null },
        }),
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: disable (Disable 2FA with password confirmation)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'disable') {
      const password = String(body.password || '');
      if (!password) {
        return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Current password is required to disable 2FA.' }) };
      }

      const passwordMatches = await bcrypt.compare(password, user.password_hash).catch(() => false);
      if (!passwordMatches) {
        return { statusCode: 401, headers: HEADERS, body: JSON.stringify({ error: 'Incorrect password.' }) };
      }

      await supabase
        .from('admin_users')
        .update({
          totp_secret: null,
          totp_enabled: false,
          totp_backup_codes: [],
          totp_verified_at: null,
        })
        .eq('id', user.id);

      await supabase.from('audit_logs').insert({
        admin_id: user.id,
        action: 'DISABLE_2FA_TOTP',
        entity_type: 'ADMIN_SECURITY',
        reason: 'Super Admin disabled Two-Factor Authentication with password confirmation',
        ip_address: ip,
        user_agent: userAgent,
      });

      return {
        statusCode: 200,
        headers: HEADERS,
        body: JSON.stringify({
          success: true,
          message: 'Two-Factor Authentication has been disabled.',
        }),
      };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // ACTION: status (Return current 2FA status)
    // ─────────────────────────────────────────────────────────────────────────
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        totpEnabled: Boolean(user.totp_enabled), pageAccess: user.page_access ?? null,
        totpVerifiedAt: user.totp_verified_at || null,
        remainingBackupCodes: Array.isArray(user.totp_backup_codes) ? user.totp_backup_codes.length : 0,
      }),
    };
  } catch (error) {
    if (error instanceof PublicRequestError) return { statusCode: error.statusCode, headers: { ...HEADERS, 'Retry-After': '900' }, body: JSON.stringify({ error: error.message }) };
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError ? error.message : 'TOTP service error.';
    console.error('admin-totp failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
