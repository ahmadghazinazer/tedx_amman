import { randomUUID, createHmac } from 'node:crypto';
import { rolePages, ADMIN_PAGE_LABELS } from '../../src/utils/admin-permissions';
import { getCorsHeaders } from '../shared/admin-security';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import { AdminAuthorizationError, MANAGED_ADMIN_ROLES as LIMITED_ROLES, normalizeAdminUsername, verifyAdminRequest } from '../shared/admin-security';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);




const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');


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
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin'], { pages: ['/admin/admin-users'] });

    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('admin_users')
        .select('id, username, display_name, email, recovery_email, role, status, must_change_password, session_version, created_at, updated_at, last_login_at, totp_enabled, page_access')
        .order('created_at');
      if (error) throw error;
      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ users: data || [], allowedRoles: LIMITED_ROLES, pageLabels: ADMIN_PAGE_LABELS }) };
    }

    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    if (!['POST','PUT'].includes(event.httpMethod)) return {statusCode:405,headers:HEADERS,body:JSON.stringify({error:'Method not allowed'})};
    const requestKey=String(body.requestKey || '');
    if(!/^[a-f0-9-]{36}$/i.test(requestKey)) return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'A valid request key is required.'})};
    const action=event.httpMethod==='POST' ? 'create' : String(body.action || '');
    const targetId=event.httpMethod==='POST' ? String(body.newUserId || randomUUID()) : String(body.userId || '');
    let target: {username:string;role:string;session_version:number} | null=null;
    if(action!=='create') {
      const result=await supabase.from('admin_users').select('username,role,session_version').eq('id',targetId).maybeSingle();
      if(result.error || !result.data)return {statusCode:404,headers:HEADERS,body:JSON.stringify({error:'Account not found.'})};
      target=result.data;
    }
    const input:Record<string,unknown>={};
    if(action==='create' || action==='set_access') {
      const role=String(body.role || '');
      if(!LIMITED_ROLES.includes(role as typeof LIMITED_ROLES[number]))return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'Choose an operational role.'})};
      const pages=Array.isArray(body.pages) ? [...new Set(body.pages.map(String))] : [];
      if(!pages.length || pages.some(page=>!rolePages(role).includes(page)))return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'Select at least one page allowed by this role.'})};
      input.role=role;input.pages=pages.sort();
    }
    if(action==='create') {
      const username=normalizeAdminUsername(body.username),name=String(body.displayName || '').trim(),email=String(body.email || '').trim().toLowerCase();
      if(!/^[a-z0-9._-]{4,100}$/.test(username) || !name || name.length>160 || email.length>320 || !/^\S+@\S+\.\S+$/.test(email))return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'Valid name, username and email are required.'})};
      input.username=username;input.displayName=name;input.email=email;
    }
    if(action==='create' || action==='reset_password') {
      const password=String(body.password || '');const error=validatePassword(password,String(input.username || target?.username || ''));
      if(error)return {statusCode:400,headers:HEADERS,body:JSON.stringify({error})};
      input.passwordHash=await bcrypt.hash(password,12);
    } else if(action==='set_status') {
      if(!['active','inactive'].includes(String(body.status)))return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'Invalid account status.'})};
      input.status=body.status;
    } else if(action!=='set_access')return {statusCode:400,headers:HEADERS,body:JSON.stringify({error:'Invalid account action.'})};
    const fingerprint=createHmac('sha256',process.env.JWT_SECRET || '').update(JSON.stringify({...body,passwordHash:undefined})).digest('hex');
    const {data:result,error}=await supabase.rpc('admin_manage_account',{p_admin:admin.id,p_request:requestKey,p_fingerprint:fingerprint,p_target:targetId,p_action:action,p_previous:Number(body.previousVersion || 0),p_data:input});
    if(error)return {statusCode:error.code==='42501' ? 403 : 409,headers:HEADERS,body:JSON.stringify({error:'Account changes were not committed. Refresh to check for conflicting edits, duplicate usernames, or the unapplied phase 34 migration.'})};
    // The transaction receipt prevents duplicate notices on HTTP retries.
    const notification=result.replayed ? {success:false,error:null} : await sendAccountNotice('TEDxAmman Administrator Account Updated','Administrator account updated',result.user,admin);
    return {statusCode:action==='create' ? 201 : 200,headers:HEADERS,body:JSON.stringify({...result,notificationSent:notification.success,notificationWarning:notification.error || null})};

  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError ? error.message : 'Unable to manage administrator accounts.';
    if (error instanceof AdminAuthorizationError) {
      console.warn(JSON.stringify({ event: 'admin_authorization_denied', endpoint: 'admin-users', statusCode }));
    } else {
      // Provider errors may include record values; retain only a safe marker.
      console.error(JSON.stringify({ event: 'admin_user_management_failed', endpoint: 'admin-users' }));
    }
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
