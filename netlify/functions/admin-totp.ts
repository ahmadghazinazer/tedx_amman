import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { base32Encode, generateTotpUri, generateQrCodeDataUrl, matchedTotpStep, verifyTotpCode } from '../shared/totp-utils';
import { AdminAuthorizationError, getCorsHeaders, LOGIN_ADMIN_ROLES, normalizeAdminUsername, verifyAdminRequest } from '../shared/admin-security';
import { enforcePublicRateLimit, PublicRequestError, trustedClientIp } from '../shared/public-request';

const JWT_SECRET = process.env.JWT_SECRET || '';
const db = createClient(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const hashBackupCode = (code: string) => crypto.createHash('sha256').update(code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');

// The same short-lived setup session can safely be refreshed in multiple tabs.
// Derive its recovery codes separately so knowing its authenticator secret never reveals them.
function enrollment(sessionId: string) {
  const derive = (purpose: string) => crypto.createHmac('sha256', JWT_SECRET).update(`admin-mfa-enrollment-v1:${purpose}:${sessionId}`).digest();
  const secret = base32Encode(derive('authenticator').subarray(0, 20));
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const backupCodes = Array.from({length: 8}, (_, index) => {
    const bytes = derive(`recovery-${index}`).subarray(0, 8);
    const raw = Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
    return raw.slice(0, 4) + '-' + raw.slice(4);
  });
  return { secret, backupCodes };
}

interface Account { id: string; username: string; role: string; page_access: string[] | null }

function sessionResult(user: Account, sessionVersion: number) {
  const username = normalizeAdminUsername(user.username);
  const token = jwt.sign({ id:user.id, username, role:user.role, sessionVersion, twoFactorAuthenticated:true }, JWT_SECRET, {
    algorithm:'HS256', expiresIn:'4h', issuer:'TEDxAmman-admin', audience:'TEDxAmman-admin-panel',
    subject:user.id, jwtid:crypto.randomUUID(),
  });
  return { token, user:{ id:user.id, username, role:user.role, totpEnabled:true, pageAccess:user.page_access ?? null } };
}

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event, 'GET, POST, OPTIONS');
  const reply = (statusCode: number, value: unknown) => ({statusCode, headers, body:JSON.stringify(value)});
  if (event.httpMethod === 'OPTIONS') return {statusCode:204, headers, body:''};
  if (!['GET','POST'].includes(event.httpMethod)) return reply(405,{error:'Method not allowed.'});
  let body: Record<string,unknown>;
  try {
    const parsed: unknown = JSON.parse(event.body || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return reply(400,{error:'Invalid request.'});
    body = parsed as Record<string,unknown>;
  } catch { return reply(400,{error:'Invalid request.'}); }
  const action = String(body.action || event.queryStringParameters?.action || 'status');
  if (event.httpMethod !== 'POST' && action !== 'status') return reply(405,{error:'This action requires POST.'});
  const client = {p_ip:trustedClientIp(event), p_agent:(event.headers['user-agent'] || '').slice(0,512)};
  try {
    if (action === 'verify-login') {
      const code = String(body.code || '').trim();
      if (!code || code.length > 32 || typeof body.tempToken !== 'string') return reply(400,{error:'Enter your authentication code.'});
      let claims: JwtPayload;
      try {
        const decoded = jwt.verify(body.tempToken, JWT_SECRET, {algorithms:['HS256'], issuer:'TEDxAmman-admin-2fa-temp', audience:'TEDxAmman-admin-2fa-pending'});
        if (typeof decoded === 'string' || decoded.scope !== '2FA_PENDING' || !decoded.id || !decoded.jti || !decoded.exp) throw new Error();
        claims = decoded;
      } catch { return reply(401,{error:'Login session expired. Please sign in again.'}); }
      await enforcePublicRateLimit(db,event,'admin-totp',claims.id,{ip:40,global:500,identity:8});
      const {data:user,error} = await db.from('admin_users')
        .select('id,username,role,status,page_access,session_version,totp_enabled,totp_secret,totp_backup_codes')
        .eq('id',claims.id).maybeSingle();
      if (error) throw error;
      if (!user || user.status!=='active' || user.session_version!==claims.sessionVersion || !user.totp_enabled || !user.totp_secret)
        return reply(401,{error:'Login session expired. Please sign in again.'});
      const step = matchedTotpStep(user.totp_secret,code);
      const backupHash = hashBackupCode(code);
      const usedBackup = step===null && Array.isArray(user.totp_backup_codes) && user.totp_backup_codes.includes(backupHash);
      if (step===null && !usedBackup) {
        const drift = /^\d{6}$/.test(code) && verifyTotpCode(user.totp_secret,code,6);
        const audit = await db.from('audit_logs').insert({admin_id:user.id,action:'FAILED_2FA_VERIFICATION',entity_type:'AUTHENTICATION',
          reason:drift?'Authenticator clock out of sync':'Authentication code rejected',ip_address:client.p_ip,user_agent:client.p_agent});
        if (audit.error) throw audit.error;
        return reply(401,{error:drift?'Your authenticator clock is out of sync. Enable automatic date and time, then try a new code.':'Invalid authenticator or recovery code.',
          code:drift?'AUTHENTICATOR_CLOCK_OUT_OF_SYNC':'INVALID_AUTHENTICATION_CODE'});
      }
      const result = await db.rpc('admin_finish_mfa_login',{p_admin:user.id,p_version:user.session_version,p_step:step,
        p_backup_hash:usedBackup?backupHash:null,p_challenge:claims.jti,p_expires:claims.exp,...client});
      if (result.error) throw result.error;
      if (!Number.isInteger(result.data)) return reply(401,{error:'This code or login request is no longer valid. Sign in with a fresh code.'});
      return reply(200,{...sessionResult(user,user.session_version),usedBackup,remainingBackupCodes:result.data});
    }

    if (!['setup','activate','disable','status','logout'].includes(action)) return reply(400,{error:'Unknown authentication action.'});
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, db,
      ['Super Admin',...LOGIN_ADMIN_ROLES],{allowTotpSetup:action!=='disable'});
    if (action!=='status' && (!admin.sessionId || !admin.expiresAt)) return reply(401,{error:'Please sign in again.'});
    if (action === 'logout') {
      const result = await db.rpc('admin_end_session',{p_admin:admin.id,p_version:admin.sessionVersion,p_jti:admin.sessionId,p_expires:admin.expiresAt,...client});
      if (result.error) throw result.error;
      return reply(200,{success:true});
    }
    const {data:user,error} = await db.from('admin_users').select('id,username,role,page_access,session_version,totp_enabled,totp_verified_at,totp_backup_codes')
      .eq('id',admin.id).maybeSingle();
    if (error) throw error;
    if (!user || user.session_version!==admin.sessionVersion) return reply(401,{error:'Session expired. Sign in again.'});
    if (action === 'status') return reply(200,{totpEnabled:Boolean(user.totp_enabled),pageAccess:user.page_access ?? null,
      totpVerifiedAt:user.totp_verified_at || null,remainingBackupCodes:Array.isArray(user.totp_backup_codes)?user.totp_backup_codes.length:0});
    if (action === 'disable') {
      const password = body.password;
      if (typeof password!=='string' || !password || password.length>256) return reply(400,{error:'Enter your current password.'});
      await enforcePublicRateLimit(db,event,'admin-disable-mfa');
      const passwordCheck = await db.rpc('admin_match_password',{p_admin:admin.id,p_password:password});
      if (passwordCheck.error) throw passwordCheck.error;
      if (passwordCheck.data!==true) return reply(403,{error:'Incorrect password.'});
      const result = await db.rpc('admin_update_mfa',{p_admin:admin.id,p_version:admin.sessionVersion,p_jti:admin.sessionId,
        p_enable:false,p_secret:null,p_codes:null,...client});
      if (result.error) throw result.error;
      if (!Number.isInteger(result.data)) return reply(409,{error:'Account security changed. Please sign in again.'});
      return reply(200,{success:true,message:'Authenticator removed. Sign in to enroll a new authenticator.'});
    }
    if (!admin.setupOnly || user.totp_enabled) return reply(403,{error:'First-time enrollment is closed for this account.'});
    const {secret,backupCodes} = enrollment(admin.sessionId!);
    if (action === 'setup') {
      const uri = generateTotpUri(user.username,secret,'TEDxAmman');
      return reply(200,{secret,uri,qrCode:await generateQrCodeDataUrl(uri),backupCodes,username:user.username});
    }
    if (body.secret!==secret) return reply(409,{error:'Refresh the setup page, scan the current QR code and save the new recovery codes.'});
    if (!verifyTotpCode(secret,String(body.code || ''))) return reply(400,{error:'Check the time on your authenticator and enter its current six-digit code.'});
    const result = await db.rpc('admin_update_mfa',{p_admin:admin.id,p_version:admin.sessionVersion,p_jti:admin.sessionId,
      p_enable:true,p_secret:secret,p_codes:backupCodes.map(hashBackupCode),...client});
    if (result.error) throw result.error;
    if (!Number.isInteger(result.data)) return reply(409,{error:'Enrollment has already changed. Please sign in again.'});
    return reply(200,{success:true,...sessionResult(user,result.data)});
  } catch (error) {
    if (error instanceof PublicRequestError) return {...reply(error.statusCode,{error:error.message}),
      headers:error.statusCode===429?{...headers,'Retry-After':'900'}:headers};
    if (error instanceof AdminAuthorizationError) return reply(error.statusCode,{error:error.message});
    console.error('Admin authenticator operation unavailable.');
    return reply(503,{error:'Authenticator service unavailable. Please try again.'});
  }
};
