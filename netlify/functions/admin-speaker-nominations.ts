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
      event.httpMethod === 'GET' ? ['Super Admin', 'Content Manager', 'Read-only Viewer', 'Curation Team'] : ['Super Admin', 'Content Manager', 'Curation Team'], { pages: ['/admin/speakers'] });
    if (!['GET', 'PATCH'].includes(event.httpMethod)) return json(405, { error: 'Method not allowed.' });

    if (event.httpMethod === 'GET') {
      const { data, error } = await db.from('speaker_nominations').select('id,reference,edition_year,nominator_first_name,nominator_last_name,nominator_email,nominator_phone,is_self_nomination,nominee_first_name,nominee_last_name,nominee_email,nominee_phone,nominee_city,nominee_country,gender,nominee_bio,unique_idea,key_takeaway,categories,previous_speaking,video_links,article_links,cv_link,personal_connection,status,review_notes,confirmation_delivery_status,confirmation_sent_at,source,created_at,updated_at').order('created_at', { ascending: false }).limit(2000);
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

    if (!UUID.test(String(body.requestKey || '')) || !body.expectedUpdatedAt || !Number.isFinite(Date.parse(String(body.expectedUpdatedAt)))) return json(400, { error: 'Refresh this nomination before saving.' });
    const {data,error}=await db.rpc('admin_review_speaker_nomination',{p_admin:admin.id,p_request:body.requestKey,p_id:id,p_expected:body.expectedUpdatedAt,p_status:status,p_notes:reviewNotes});
    if(error) return json(error.code==='42501'?403:error.code==='40001'?409:error.code==='P0002'?404:503,{error:error.code==='40001'?'This nomination changed. Refresh before reviewing again.':'The nomination review could not be saved.'});
    return json(200,data);

  } catch (error) {
    if (error instanceof AdminAuthorizationError) return json(error.statusCode, { error: error.message });
    console.error(JSON.stringify({event:'speaker_nomination_admin_unavailable'}));
    return json(500, { error: 'Unable to manage speaker nominations.' });
  }
};
