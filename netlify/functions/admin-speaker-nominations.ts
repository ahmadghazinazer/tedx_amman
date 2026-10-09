import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';

const db = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
const statuses = new Set(['new','under_review','shortlisted','contacted','accepted','declined','spam','archived']);
const clean = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const csvCell = (value: unknown) => {
  let text = Array.isArray(value) ? value.join(', ') : String(value ?? '');
  text = text.replace(/\r?\n/g, ' ');
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event, 'GET, PATCH, OPTIONS'), 'Cache-Control': 'no-store' };
  const json = (statusCode: number, body: unknown) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };

  try {
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      db,
      event.httpMethod === 'GET' ? ['Super Admin', 'Content Manager', 'Read-only Viewer'] : ['Super Admin', 'Content Manager'], { pages: ['/admin/speakers'] });
    if (!['GET', 'PATCH'].includes(event.httpMethod)) return json(405, { error: 'Method not allowed.' });

    if (event.httpMethod === 'GET') {
      const { data, error } = await db.from('speaker_nominations').select('*').order('created_at', { ascending: false }).limit(2000);
      if (error) return json(503, { error: 'Speaker nominations are not available. Apply the Phase 24 migration.' });
      const nominations = data || [];
      if (event.queryStringParameters?.export === 'csv') {
        const columns = [
          ['Reference','reference'],['Status','status'],['Submitted','created_at'],['Self nomination','is_self_nomination'],
          ['Nominator first name','nominator_first_name'],['Nominator last name','nominator_last_name'],['Nominator email','nominator_email'],['Nominator phone','nominator_phone'],
          ['Nominee first name','nominee_first_name'],['Nominee last name','nominee_last_name'],['Nominee email','nominee_email'],['Nominee phone','nominee_phone'],
          ['City','nominee_city'],['Country','nominee_country'],['Gender','gender'],['Biography','nominee_bio'],['Unique idea','unique_idea'],
          ['Key takeaway','key_takeaway'],['Categories','categories'],['Previous speaking','previous_speaking'],['Video links','video_links'],
          ['Article links','article_links'],['CV link','cv_link'],['Personal connection','personal_connection'],['Review notes','review_notes'],
          ['Confirmation','confirmation_delivery_status'],['Confirmation sent','confirmation_sent_at'],['Source','source'],
        ] as const;
        const rows = [
          columns.map(([label]) => csvCell(label)).join(','),
          ...nominations.map(row => columns.map(([, key]) => csvCell(row[key])).join(',')),
        ];
        return {
          statusCode: 200,
          headers: {
            ...headers,
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="TEDxAmman_Speaker_Nominations_${new Date().toISOString().slice(0,10)}.csv"`,
          },
          body: `\uFEFF${rows.join('\r\n')}`,
        };
      }
      return json(200, { nominations });
    }

    let body: Record<string, unknown>;
    try { body = JSON.parse(event.body || '{}') as Record<string, unknown>; }
    catch { return json(400, { error: 'Invalid review update.' }); }
    const id = clean(body.id, 80);
    const status = clean(body.status, 30);
    const reviewNotes = clean(body.reviewNotes, 5000);
    if (!UUID.test(id) || !statuses.has(status)) return json(400, { error: 'Invalid nomination review update.' });

    const { data: previous, error: previousError } = await db.from('speaker_nominations').select('*').eq('id', id).maybeSingle();
    if (previousError) return json(503, { error: 'Speaker nominations are not available. Apply the Phase 24 migration.' });
    if (!previous) return json(404, { error: 'Speaker nomination not found.' });
    const { data, error } = await db.from('speaker_nominations').update({
      status,
      review_notes: reviewNotes || null,
      reviewed_by_admin_id: admin.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', id).select('*').single();
    if (error) return json(500, { error: 'Unable to update the nomination.' });
    await db.from('audit_logs').insert({
      admin_id: admin.id,
      action: 'SPEAKER_NOMINATION_REVIEWED',
      entity_type: 'SPEAKER_NOMINATION',
      entity_id: id,
      old_value_json: { status: previous.status, review_notes: previous.review_notes },
      new_value_json: { status, review_notes: reviewNotes || null },
      reason: reviewNotes || `Speaker nomination marked ${status} by ${admin.username}`,
    });
    return json(200, { nomination: data });
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return json(error.statusCode, { error: error.message });
    console.error('Speaker nomination administration error', error);
    return json(500, { error: 'Unable to manage speaker nominations.' });
  }
};
