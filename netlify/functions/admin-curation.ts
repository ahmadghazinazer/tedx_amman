import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { AdminInputError, adminId, adminRecord, parseAdminBody } from '../shared/admin-input';

const actions = new Set(['candidate','task','meeting','activity','preferences','import_nomination','calendar_schedule','calendar_update','calendar_cancel','calendar_remind','invite']);
const dateKeys = new Set(['next_followup_at','due_at','starts_at','ends_at']);
const idKeys = new Set(['owner_id','candidate_id','task_id','meeting_id']);
const nullableIds = new Set(['owner_id','candidate_id','task_id','meeting_id']);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function inputFields(value: unknown): Record<string, unknown> {
  const source = adminRecord(value ?? {});
  const fields: Record<string, unknown> = {};
  if (Object.keys(source).length > 30) throw new AdminInputError('Too many fields.');
  for (const [key, value] of Object.entries(source)) {
    if (idKeys.has(key)) {
      fields[key] = value === null || value === '' && nullableIds.has(key) ? null : adminId(value);
    } else if (dateKeys.has(key)) {
      if (value === null || value === '') fields[key] = null;
      else {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) throw new AdminInputError('Use a valid date and time, including its time zone.');
        fields[key] = new Date(value).toISOString();
      }
    } else if (key === 'participant_ids') {
      if (!Array.isArray(value) || value.length > 20) throw new AdminInputError('Select up to 20 curation team members.');
      fields[key] = [...new Set(value.map(adminId))];
    } else if (key === 'guests') {
      if (!Array.isArray(value) || value.length > 20) throw new AdminInputError('Add up to 20 meeting guests.');
      fields[key] = value.map(item => {
        const guest = adminRecord(item);
        if (Object.keys(guest).some(key => !['email','name'].includes(key)) || typeof guest.email !== 'string' || guest.email.length > 320 || !emailPattern.test(guest.email.trim()) || guest.name != null && typeof guest.name !== 'string' || String(guest.name ?? '').length > 160) throw new AdminInputError('Each guest needs a valid email and an optional name.');
        return { email: guest.email.trim().toLowerCase(), name: String(guest.name ?? '').trim() };
      });
    } else if (key === 'channels') {
      if (!Array.isArray(value) || value.length === 0 || value.length > 2 || value.some(channel => !['email','whatsapp'].includes(String(channel)))) throw new AdminInputError('Choose email, WhatsApp, or both.');
      fields[key] = [...new Set(value)];
    } else if (key === 'email_enabled' || key === 'whatsapp_enabled') {
      if (typeof value !== 'boolean') throw new AdminInputError('Notification preferences must be on or off.');
      fields[key] = value;
    } else {
      if (typeof value !== 'string' || value.length > 8000) throw new AdminInputError('Use text of at most 8,000 characters.');
      if (key === 'email' && value && (value.length > 320 || !emailPattern.test(value.trim()))) throw new AdminInputError('Use a valid email address.');
      if (key.endsWith('_url') && value) {
        let url: URL;
        try { url = new URL(value); } catch { throw new AdminInputError('Use a complete HTTPS link.'); }
        if (url.protocol !== 'https:' || url.username || url.password || value.length > 1000) throw new AdminInputError('Use a safe HTTPS link without account credentials.');
      }
      fields[key] = key === 'email' ? value.trim().toLowerCase() : value;
    }
  }
  return fields;
}

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event, 'GET, POST, OPTIONS');
  const reply = (statusCode: number, data: unknown) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (event.httpMethod === 'OPTIONS') return reply(204, {});
  if (!['GET','POST'].includes(event.httpMethod)) return reply(405, { error: 'Method not allowed.' });
  try {
    const db = createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '', {
      db: { retry: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000) }) },
    });
    const actor = await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, db, ['Super Admin','Curation Team'], { pages: ['/admin/curation'] });
    if (event.httpMethod === 'GET') {
      const { data, error } = await db.rpc('curation_dashboard', { p_admin: actor.id });
      if (error) throw error;
      return reply(200, data);
    }
    const body = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
    if (Object.keys(body).some(key => !['action','requestKey','input'].includes(key))) throw new AdminInputError('Invalid curation request.');
    const action = String(body.action || '');
    if (!actions.has(action)) throw new AdminInputError('Choose a supported curation action.');
    const request = adminId(body.requestKey);
    const input = adminRecord(body.input ?? {});
    if (Object.keys(input).some(key => !['id','version','fields'].includes(key))) throw new AdminInputError('Invalid curation record.');
    if (action === 'invite') {
      if (actor.role !== 'Super Admin') return reply(403, { error: 'Management sends account setup invitations.' });
      const { inviteCurationMember } = await import('../shared/curation-invitations');
      return reply(200, await inviteCurationMember(db, actor.id, adminId(input.id), request));
    }
    const data: Record<string, unknown> = { fields: inputFields(input.fields) };
    if (input.id != null && input.id !== '') data.id = adminId(input.id);
    if (input.version != null) {
      if (!Number.isSafeInteger(input.version) || Number(input.version) < 0) throw new AdminInputError('Use the current record version.');
      data.version = input.version;
    }
    if ((action.startsWith('calendar_') || action === 'import_nomination') && !data.id) throw new AdminInputError('Choose a record first.');
    if (action.startsWith('calendar_') && (!data.version || Number(data.version) < 1)) throw new AdminInputError('Refresh this meeting before continuing.');
    const { data: result, error } = await db.rpc(action.startsWith('calendar_') ? 'curation_calendar_action' : 'curation_mutate', { p_admin: actor.id, p_request: request, p_action: action, p_data: data });
    if (error) throw error;
    return reply(200, result);
  } catch (error) {
    if (error instanceof AdminAuthorizationError || error instanceof AdminInputError) return reply(error.statusCode, { error: error.message });
    const code = (error as { code?: string }).code || '';
    const status = code === '42501' ? 403 : ['40001','23505','55P03','55000','54000'].includes(code) ? 409 : ['P0002','P0001'].includes(code) && /not found|unavailable/i.test(String((error as {message?: string}).message)) ? 404 : ['22023','22007','22008','22P02','23502','23503','23514'].includes(code) ? 400 : 503;
    const message = status === 403 ? 'You do not have access to this curation workspace.' : status === 409 ? 'This record changed or an operation is pending. Refresh to check its saved state before retrying.' : status === 404 ? 'The curation record is no longer available.' : status === 400 ? 'Check the curation details, selected team members and required fields.' : 'Curation is temporarily unavailable. Refresh to check the saved state before retrying.';
    return reply(status, { error: message });
  }
};
