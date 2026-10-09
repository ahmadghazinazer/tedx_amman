import { trustedClientIp } from '../shared/public-request';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, verifyAdminRequest, getCorsHeaders } from '../shared/admin-security';
import { EMAIL_CONFIG, sendSecureEmail } from '../shared/email-utils';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);


const STATES = ['live', 'hidden', 'paused', 'stopped'] as const;
type PageState = typeof STATES[number];

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

const getClientIp = trustedClientIp;

export const handler: Handler = async (event) => {
  const HEADERS = getCorsHeaders(event, 'GET, PUT, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: HEADERS, body: '' };

  try {
    const admin = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Content Manager'], { pages: ['/admin/page-controls'] });

    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('page_controls').select('*').order('display_name');
      if (error) throw error;

      let pagesData = data || [];

      if (pagesData.length === 0) {
        const DEFAULT_PAGES = [
          { page_key: 'home', path: '/', display_name: 'Home', state: 'live' },
          { page_key: 'about', path: '/about', display_name: 'About', state: 'live' },
          { page_key: 'speakers', path: '/speakers', display_name: 'Speakers', state: 'live' },
          { page_key: 'schedule', path: '/schedule', display_name: 'Conference Schedule', state: 'live' },
          { page_key: 'tickets', path: '/tickets', display_name: 'Tickets', state: 'live' },
          { page_key: 'past-talks', path: '/past-talks', display_name: 'Past Talks', state: 'live' },
          { page_key: 'sponsors', path: '/sponsors', display_name: 'Sponsors', state: 'live' },
          { page_key: 'contact', path: '/contact', display_name: 'Contact', state: 'live' },
          { page_key: 'location', path: '/location', display_name: 'Venue', state: 'live' },
          { page_key: 'join-team', path: '/join-team', display_name: 'Join the Team', state: 'live' },
          { page_key: 'gathering', path: '/gathering', display_name: 'Community Gathering', state: 'live' },
          { page_key: 'faq', path: '/faq', display_name: 'Frequently Asked Questions', state: 'live' },
          { page_key: 'legal', path: '/legal', display_name: 'Legal', state: 'live' },
          { page_key: 'ourteam', path: '/ourteam', display_name: 'Our Team', state: 'live' },
          { page_key: 'publishtalk', path: '/publishtalk', display_name: 'Publish a Talk', state: 'live' },
          { page_key: 'nominate', path: '/nominate', display_name: 'Speaker Nomination', state: 'live' },
          { page_key: 'deadsea', path: '/deadsea', display_name: 'Dead Sea', state: 'live' },
          { page_key: 'theme', path: '/theme', display_name: 'Conference Theme', state: 'live' },
          { page_key: 'legacy', path: '/legacy', display_name: '2025 Legacy', state: 'live' },
          { page_key: 'media', path: '/media', display_name: 'Media', state: 'live' },
          { page_key: 'invite', path: '/invite', display_name: 'Free Ticket Invitation', state: 'live' },
          { page_key: 'org-invite', path: '/org-invite', display_name: 'Organizer Invitation', state: 'live' },
          { page_key: 'interview', path: '/interview', display_name: 'Interview Invitation', state: 'live' }
        ];
        const res = await supabase.from('page_controls').upsert(DEFAULT_PAGES, { onConflict: 'page_key' }).select();
        if (res.data) pagesData = res.data;
      }

      return { statusCode: 200, headers: HEADERS, body: JSON.stringify({ pages: pagesData }) };
    }
    if (event.httpMethod !== 'PUT') {
      return { statusCode: 405, headers: HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
    }

    const body = JSON.parse(event.body || '{}') as Record<string, unknown>;
    const pageId = String(body.pageId || '');
    const state = String(body.state || '') as PageState;
    if (!pageId || !STATES.includes(state)) {
      return { statusCode: 400, headers: HEADERS, body: JSON.stringify({ error: 'Choose a page and a valid operational state.' }) };
    }
    const message = String(body.publicMessage || '').trim().slice(0, 500) || null;
    const reason = String(body.reason || '').trim().slice(0, 500) || `Page state changed to ${state}`;

    const { data: previous, error: fetchError } = await supabase.from('page_controls').select('*').eq('id', pageId).maybeSingle();
    if (fetchError || !previous) return { statusCode: 404, headers: HEADERS, body: JSON.stringify({ error: 'Page control not found.' }) };

    const nextRow = {
      state,
      public_message: message,
      state_changed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      updated_by_admin_id: admin.id,
    };
    const { data, error } = await supabase.from('page_controls').update(nextRow).eq('id', pageId).select('*').single();
    if (error) throw error;

    const ip = getClientIp(event);
    const userAgent = event.headers['user-agent'] || 'unknown';
    const { error: auditError } = await supabase.from('audit_logs').insert({
      admin_id: admin.id,
      action: state === 'live' ? 'RESUME_PAGE' : state === 'hidden' ? 'HIDE_PAGE' : state === 'paused' ? 'PAUSE_PAGE' : 'STOP_PAGE',
      entity_type: 'PAGE_CONTROL',
      entity_id: pageId,
      old_value_json: { state: previous.state, public_message: previous.public_message },
      new_value_json: nextRow,
      reason,
      ip_address: ip,
      user_agent: userAgent,
    });
    if (auditError) throw new Error(`Required page-control audit logging failed: ${auditError.message}`);

    const notification = await sendSecureEmail({
      from: `"TEDxAmman Website Operations" <${EMAIL_CONFIG.SMTP_USER}>`,
      to: EMAIL_CONFIG.ADMIN_ALERT_EMAILS,
      subject: `Website Page ${state === 'live' ? 'Resumed' : state === 'hidden' ? 'Hidden' : state === 'paused' ? 'Paused' : 'Stopped'}: ${previous.display_name}`,
      html: `<!doctype html><html><body style="margin:0;background:#050505;color:#ddd;font-family:Arial,sans-serif"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px"><tr><td align="center"><table width="600" style="max-width:600px;width:100%;background:#111;border:1px solid #292929;border-radius:16px;overflow:hidden"><tr><td style="height:5px;background:#e62b1e"></td></tr><tr><td style="padding:28px 34px"><b style="font-size:24px;color:#e62b1e">TEDx</b><b style="font-size:24px;color:#fff">Amman</b><h1 style="color:#fff;font-size:22px;margin:26px 0 18px">Page operational state changed</h1><p style="line-height:1.8;color:#aaa"><b style="color:#fff">Page:</b> ${escapeHtml(previous.display_name)}<br><b style="color:#fff">Path:</b> ${escapeHtml(previous.path)}<br><b style="color:#fff">Previous:</b> ${escapeHtml(previous.state)}<br><b style="color:#fff">New state:</b> ${escapeHtml(state)}<br><b style="color:#fff">Changed by:</b> ${escapeHtml(admin.username)}<br><b style="color:#fff">Reason:</b> ${escapeHtml(reason)}</p><p style="color:#666;font-size:12px">This notice is archived automatically.</p></td></tr></table></td></tr></table></body></html>`,
      emailType: 'PAGE_STATE_CHANGED',
      adminId: admin.id,
    });

    return { statusCode: 200, headers: HEADERS, body: JSON.stringify({
      page: data,
      notificationSent: notification.success,
      notificationWarning: notification.success ? null : notification.error,
    }) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError ? error.statusCode : 500;
    const message = error instanceof AdminAuthorizationError ? error.message : 'Unable to manage website pages.';
    console.error('Page management failed:', error instanceof Error ? error.message : 'unknown error');
    return { statusCode, headers: HEADERS, body: JSON.stringify({ error: message }) };
  }
};
