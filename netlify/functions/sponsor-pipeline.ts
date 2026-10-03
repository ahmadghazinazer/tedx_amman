import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { verifyAdminRequest, AdminAuthorizationError, getCorsHeaders } from '../shared/admin-security';
import { AdminInputError, adminId, adminRecord, adminText, parseAdminBody } from '../shared/admin-input';
import { publicEmail, PublicRequestError } from '../shared/public-request';

const supabase = createClient(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '', process.env.SUPABASE_SERVICE_ROLE_KEY || '');
const stages = ['lead', 'pitched', 'negotiating', 'closed_won', 'closed_lost'];

function dealFields(payload: Record<string, unknown>, creating: boolean) {
  const fields: Record<string, unknown> = {};
  for (const [key, max] of Object.entries({ company_name: 300, industry: 200, contact_name: 300, notes: 10_000 })) {
    if (creating || key in payload) fields[key] = adminText(payload[key], key.replaceAll('_', ' '), max, key === 'company_name');
  }
  if (creating || 'contact_email' in payload) fields.contact_email = payload.contact_email ? publicEmail(payload.contact_email) : '';
  if (creating || 'stage' in payload) {
    const stage = payload.stage ?? 'lead';
    if (typeof stage !== 'string' || !stages.includes(stage)) throw new AdminInputError('Invalid pipeline stage.');
    fields.stage = stage;
  }
  for (const [key, fallback] of Object.entries({ expected_value: 0, confidence_percentage: 50 })) {
    if (!creating && !(key in payload)) continue;
    const value = payload[key] ?? fallback;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (key === 'confidence_percentage' && (!Number.isInteger(value) || value > 100))) throw new AdminInputError('Expected value must be nonnegative and confidence must be between 0 and 100.');
    fields[key] = value;
  }
  if (creating || 'assigned_admin_id' in payload) fields.assigned_admin_id = payload.assigned_admin_id ? adminId(payload.assigned_admin_id) : null;
  return fields;
}

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event, 'GET, POST, PATCH, DELETE, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  try {
    await verifyAdminRequest(event.headers.authorization || event.headers.Authorization, supabase, ['Super Admin', 'Communications Lead']);
    if (event.httpMethod === 'GET') {
      const { data, error } = await supabase.from('sponsor_pipeline').select('*, assigned_admin:admin_users!sponsor_pipeline_assigned_admin_id_fkey(id, username, role)').order('created_at', { ascending: false });
      if (error) throw error;
      return { statusCode: 200, headers, body: JSON.stringify(data || []) };
    }
    if (event.httpMethod === 'DELETE') {
      const { data, error } = await supabase.from('sponsor_pipeline').delete().eq('id', adminId(event.queryStringParameters?.id)).select('id').maybeSingle();
      if (error) throw error;
      return { statusCode: data ? 200 : 404, headers, body: JSON.stringify(data ? { success: true } : { error: 'Deal not found' }) };
    }
    if (!['POST', 'PATCH'].includes(event.httpMethod)) return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
    const payload = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
    const creating = event.httpMethod === 'POST';
    const fields = dealFields(payload, creating);
    if (!Object.keys(fields).length) throw new AdminInputError('No editable fields were supplied.');
    const query = creating ? supabase.from('sponsor_pipeline').insert(fields) : supabase.from('sponsor_pipeline').update(fields).eq('id', adminId(payload.id));
    const { data, error } = await query.select().single();
    if (error) throw error;
    return { statusCode: creating ? 201 : 200, headers, body: JSON.stringify(data) };
  } catch (error) {
    const statusCode = error instanceof AdminAuthorizationError || error instanceof AdminInputError || error instanceof PublicRequestError ? error.statusCode : 500;
    if (statusCode === 500) console.error('Sponsor pipeline failed:', error);
    return { statusCode, headers, body: JSON.stringify({ error: error instanceof Error && statusCode !== 500 ? error.message : 'Unable to complete the pipeline request.' }) };
  }
};
