import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { AdminInputError, adminId, adminRecord, adminText, parseAdminBody } from '../shared/admin-input';
import { parseWebhookUrl, sendWebhookTest } from '../shared/webhook-request';

const supabase = createClient(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const EVENTS = ['ticket.purchased', 'ticket.scanned', 'ticket.cancelled', 'sponsor.pipeline_updated', 'contact.message_received', 'invite.accepted', 'newsletter.subscribed'];

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event, 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  try {
    await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin'], { pages: ['/admin/webhooks'] });
    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('webhooks').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify(data || []) };
    }
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(event.httpMethod)) return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
    const payload = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
    if (event.httpMethod === 'DELETE') {
      const { data, error } = await supabase.from('webhooks').delete().eq('id', adminId(payload.id)).select('id').maybeSingle();
      if (error) throw error;
      return { statusCode: data ? 200 : 404, headers, body: JSON.stringify(data ? { success: true } : { error: 'Webhook not found' }) };
    }
    if (event.httpMethod === 'PATCH') {
      const id = adminId(payload.id);
      const { data: webhook, error } = await supabase.from('webhooks').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!webhook) return { statusCode: 404, headers, body: JSON.stringify({ error: 'Webhook not found' }) };
      const body = JSON.stringify({ event: 'test.ping', timestamp: new Date().toISOString(), data: { message: 'Hello from TEDxAmman Webhook Engine!' } });
      const status = await sendWebhookTest(webhook.url, webhook.secret_key, body);
      if (status < 200 || status >= 300) return { statusCode: 502, headers, body: JSON.stringify({ success: false, status, error: `Webhook returned HTTP ${status}.` }) };
      const { error: updateError } = await supabase.from('webhooks').update({ last_triggered_at: new Date().toISOString() }).eq('id', id);
      if (updateError) throw updateError;
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, status, statusText: 'Accepted' }) };
    }
    const name = adminText(payload.name, 'Name', 200, true);
    const url = parseWebhookUrl(payload.url).href;
    if (!Array.isArray(payload.events) || payload.events.length === 0 || payload.events.some(value => typeof value !== 'string' || !EVENTS.includes(value))) throw new AdminInputError('Select at least one supported event.');
    if (payload.is_active !== undefined && typeof payload.is_active !== 'boolean') throw new AdminInputError('Active must be true or false.');
    const fields = { name, url, events: [...new Set(payload.events)], is_active: payload.is_active ?? true };
    // Never accept client-supplied signing keys, timestamps or arbitrary database columns.
    const query = event.httpMethod === 'POST' ? supabase.from('webhooks').insert(fields) : supabase.from('webhooks').update(fields).eq('id', adminId(payload.id));
    const { data, error } = await query.select().single();
    if (error) throw error;
    return { statusCode: event.httpMethod === 'POST' ? 201 : 200, headers, body: JSON.stringify(data) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError || error instanceof AdminInputError ? error.statusCode : 500;
    if (statusCode === 500) console.error('Webhook management failed:', error);
    return { statusCode, headers, body: JSON.stringify({ error: error instanceof Error && statusCode !== 500 ? error.message : 'Unable to complete the webhook request.' }) };
  }
};
