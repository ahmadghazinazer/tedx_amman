import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { adminRecord, parseAdminBody, AdminInputError } from '../shared/admin-input';
import { applicationKinds, type ApplicationKind } from '../../src/lib/application-forms';

const db = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
);
export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'GET, PUT, OPTIONS');
  const reply = (statusCode: number, data: unknown) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (event.httpMethod === 'OPTIONS') return reply(204, null);
  try {
    const token = event.headers.authorization || event.headers.Authorization;
    if (event.httpMethod === 'GET') {
      const admin = await verifyAdminRequest(token, db, ['Super Admin', 'Curation Team'], {
        pages: ['/admin/contact-messages', '/admin/curation'],
      });
      const kind = event.queryStringParameters?.kind || 'all';
      if (admin.role === 'Curation Team' && kind !== 'talk')
        return reply(403, { error: 'Only talk submissions are available here.' });
      if (kind !== 'all' && !applicationKinds.includes(kind as ApplicationKind))
        return reply(400, { error: 'Unknown application type.' });
      const page = Number(event.queryStringParameters?.page || 0);
      if (!Number.isSafeInteger(page) || page < 0 || page > 100000) return reply(400, { error: 'Invalid page.' });
      let query = db
        .from('event_applications')
        .select('id,kind,received_at,answers', { count: 'exact' })
        .order('received_at', { ascending: false })
        .order('id');
      if (kind !== 'all') query = query.eq('kind', kind);
      const { data, count, error } = await query.range(page * 25, page * 25 + 24);
      if (error) throw error;
      let workshop = null;
      if (admin.role === 'Super Admin') {
        const settings = await db
          .from('event_workshop')
          .select('accepting,workshop_date,revision')
          .eq('id', 1)
          .single();
        if (settings.error) throw settings.error;
        workshop = settings.data;
      }
      return reply(200, { items: data, total: count, workshop });
    }
    if (event.httpMethod !== 'PUT') return reply(405, { error: 'Method not allowed.' });
    const admin = await verifyAdminRequest(token, db, ['Super Admin'], { pages: ['/admin/contact-messages'] });
    const input = adminRecord(parseAdminBody(event.body, event.isBase64Encoded));
    if (
      !Number.isSafeInteger(input.revision) ||
      typeof input.accepting !== 'boolean' ||
      (input.workshop_date !== null &&
        (typeof input.workshop_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.workshop_date)))
    ) {
      return reply(400, { error: 'Enter a valid date and registration state.' });
    }
    const { data, error } = await db.rpc('update_event_workshop', {
      p_admin: admin.id,
      p_revision: input.revision,
      p_accepting: input.accepting,
      p_date: input.workshop_date,
    });
    if (error?.code === 'PT409') return reply(409, { error: error.message });
    if (error?.code === '22008' || error?.code === '22007')
      return reply(400, { error: 'Enter a valid workshop date.' });
    if (error) throw error;
    return reply(200, data);
  } catch (e) {
    if (e instanceof AdminAuthorizationError || e instanceof AdminInputError)
      return reply(e.statusCode, { error: e.message });
    return reply(503, { error: 'Unable to load or update the application inbox.' });
  }
};
