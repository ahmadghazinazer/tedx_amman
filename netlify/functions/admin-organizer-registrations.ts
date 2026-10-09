import { readAllPages } from '../shared/paginated-read';
import type { Handler } from '@netlify/functions';
import { createHash, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { classifySmtpError } from '../shared/email-utils';
import { encryptEmailPayload } from '../shared/email-jobs';
import { renderOrganizerCorrectionEmail } from '../shared/organizer-email-templates';
import { createInvitationCode, formatInvitationCode, hashInvitationCode } from '../shared/invitation-security';
import { verifyRuntimeSmtp } from '../shared/smtp-runtime';

const db = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
);
const BUCKET = 'organizer-documents';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REVIEW_STATUSES = new Set(['submitted', 'under_review', 'verified', 'needs_update', 'archived']);
const NDA_STATUSES = new Set(['pending', 'verified', 'rejected']);
const DOCUMENT_KEYS = new Set(['summaryPdf', 'summaryXlsx', 'formalPhoto', 'cvResume', 'signedNdaEnglish', 'signedNdaArabic']);

type DocumentMeta = { path?: string; name?: string; type?: string; size?: number; sha256?: string };

const clean = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const csvCell = (value: unknown) => {
  let text = String(value ?? '').replace(/[\r\n]+/g, ' ');
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};
const migrationMessage = 'Organizer records are not available yet. Apply the Phase 21 and Phase 22 organizer migrations first.';

export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event, 'GET, PATCH, OPTIONS'), 'Cache-Control': 'no-store' };
  const json = (statusCode: number, body: unknown) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };

  try {
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      db,
      ['Super Admin'], { pages: ['/admin/organizer-registrations'] });
    if (!['GET', 'PATCH'].includes(event.httpMethod)) return json(405, { error: 'Method not allowed' });

    if (event.httpMethod === 'GET') {
      const id = clean(event.queryStringParameters?.id, 80);
      const documentKey = clean(event.queryStringParameters?.document, 80);

      if (documentKey) {
        if (!UUID.test(id) || !DOCUMENT_KEYS.has(documentKey)) return json(400, { error: 'Invalid document request.' });
        const { data: row, error } = await db.from('organizer_registrations').select('id,documents').eq('id', id).maybeSingle();
        if (error) return json(503, { error: migrationMessage });
        if (!row) return json(404, { error: 'Organizer registration not found.' });
        const metadata = ((row.documents || {}) as Record<string, DocumentMeta>)[documentKey];
        if (!metadata?.path || !metadata.path.startsWith(`${id}/`)) return json(404, { error: 'This document is not available.' });
        const { data, error: signError } = await db.storage.from(BUCKET).createSignedUrl(metadata.path, 300, {
          download: clean(metadata.name, 180) || true,
        });
        if (signError || !data?.signedUrl) return json(500, { error: 'Unable to prepare the secure download.' });
        const {error:auditError}=await db.from('audit_logs').insert({
          admin_id: admin.id,
          action: 'ORGANIZER_DOCUMENT_ACCESSED',
          entity_type: 'ORGANIZER_REGISTRATION',
          entity_id: id,
          new_value_json: { document: documentKey },
          reason: `Private organizer document accessed by ${admin.username}`,
        });
        if(auditError) return json(503,{error:'Required document-access audit failed. No download link was released.'});
        return json(200, { url: data.signedUrl, expiresIn: 300, name: metadata.name });
      }

      let query = db.from('organizer_registrations').select('*').order('submitted_at', { ascending: false }).order('id');
      if (id) {
        if (!UUID.test(id)) return json(400, { error: 'Invalid organizer registration.' });
        query = query.eq('id', id);
      }
      const { data, error } = await readAllPages((from,to)=>query.range(from,to));
      if (error) return json(503, { error: migrationMessage });
      const exportKind=event.queryStringParameters?.export;
      const search=String(event.queryStringParameters?.search || '').trim().toLowerCase(),status=String(event.queryStringParameters?.status || 'all');
      if(search.length>200 || (status!=='all' && !REVIEW_STATUSES.has(status)))return json(400,{error:'Invalid export filters.'});
      const registrations=(data || []).filter(row=>(status==='all' || row.review_status===status) && (!search || `${row.first_name} ${row.last_name} ${row.email} ${row.phone} ${row.preferred_position}`.toLowerCase().includes(search)));
      if(exportKind) {
        if(!['csv','excel'].includes(exportKind))return json(400,{error:'Invalid export format.'});
        const {error:auditError}=await db.from('audit_logs').insert({admin_id:admin.id,action:'ORGANIZER_FILES_EXPORTED',entity_type:'ORGANIZER_REGISTRATION',new_value_json:{count:registrations.length,format:exportKind,status},reason:'Private organizer records exported by authorized Super Admin'});
        if(auditError)return json(503,{error:'Required export audit failed. No export was released.'});
      }

      if (event.queryStringParameters?.export === 'csv') {
        const columns = [
          ['Reference', 'id'], ['First Name', 'first_name'], ['Last Name', 'last_name'], ['Email', 'email'],
          ['Phone', 'phone'], ['Address', 'address'], ['Sex', 'gender'], ['Date of Birth', 'date_of_birth'],
          ['T-Shirt', 'tshirt_size'], ['Hoodie', 'hoodie_size'], ['Pants', 'pants_size'], ['Shoe', 'shoe_size'],
          ['Attended TEDx', 'attended_tedx'], ['Attended Details', 'attended_details'],
          ['Organized TEDx', 'organized_tedx'], ['Organized Event', 'organized_event_name'],
          ['Preferred Position', 'preferred_position'], ['Motivation', 'motivation'], ['LinkedIn', 'linkedin'],
          ['TED.com Profile Name', 'ted_profile_name'], ['TED.com Profile URL', 'ted_profile_url'],
          ['Notes', 'notes'], ['Review Status', 'review_status'], ['Review Notes', 'review_notes'],
          ['English NDA', 'nda_english_status'], ['Arabic NDA', 'nda_arabic_status'],
          ['Submitted At', 'submitted_at'], ['Participant Email', 'participant_email_status'], ['Admin Email', 'admin_email_status'],
        ] as const;
        const documentColumns = ['formalPhoto', 'cvResume', 'signedNdaEnglish', 'signedNdaArabic', 'summaryPdf', 'summaryXlsx'] as const;
        const rows = [
          [
            ...columns.map(([label]) => csvCell(label)),
            ...documentColumns.flatMap(key => [csvCell(`${key} received`), csvCell(`${key} filename`), csvCell(`${key} bytes`), csvCell(`${key} SHA-256`)]),
          ].join(','),
          ...registrations.map(row => [
            ...columns.map(([, key]) => csvCell(row[key])),
            ...documentColumns.flatMap(key => {
              const document = (row.documents || {})[key] as DocumentMeta | undefined;
              return [csvCell(document ? 'Yes' : 'No'), csvCell(document?.name), csvCell(document?.size), csvCell(document?.sha256)];
            }),
          ].join(',')),
        ];
        return {
          statusCode: 200,
          headers: {
            ...headers,
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="TEDxAmman_Organizer_Registrations_${new Date().toISOString().slice(0, 10)}.csv"`,
            'Cache-Control': 'no-store',
          },
          body: `\uFEFF${rows.join('\r\n')}`,
        };
      }

      return json(200, { registrations });
    }

    let body: Record<string, unknown>;
    try { body = JSON.parse(event.body || '{}') as Record<string, unknown>; }
    catch { return json(400, { error: 'Invalid review request.' }); }
    const id = clean(body.id, 80);
    const reviewStatus = clean(body.reviewStatus, 24);
    const englishStatus = clean(body.ndaEnglishStatus, 20);
    const arabicStatus = clean(body.ndaArabicStatus, 20);
    const reviewNotes = clean(body.reviewNotes, 4000);
    if (!UUID.test(id) || !REVIEW_STATUSES.has(reviewStatus) || !NDA_STATUSES.has(englishStatus) || !NDA_STATUSES.has(arabicStatus)) {
      return json(400, { error: 'Invalid review update.' });
    }
    if (reviewStatus === 'verified' && (englishStatus !== 'verified' || arabicStatus !== 'verified')) {
      return json(400, { error: 'Verify both signed NDA files before marking the registration verified.' });
    }
    const needsCorrection = reviewStatus === 'needs_update' || englishStatus === 'rejected' || arabicStatus === 'rejected';
    if ((englishStatus === 'rejected' || arabicStatus === 'rejected') && reviewStatus !== 'needs_update') {
      return json(400, { error: 'Set the overall review to Needs Update when an NDA is rejected.' });
    }
    if (needsCorrection) {
      if (reviewNotes.length < 3) return json(400, { error: 'Explain clearly what must be corrected before notifying the organizer.' });
      const requestKey = clean(body.requestKey, 80);
      if (!UUID.test(requestKey)) return json(400, { error: 'A valid correction request key is required.' });
      if (process.env.EMAIL_JOBS_ENABLED !== 'true') return json(503, { error: 'Queued email delivery is not enabled. No review changes were made.' });

      const { data: existing, error: existingError } = await db.from('organizer_registrations')
        .select('id,first_name,last_name,email,correction_token_id')
        .eq('id', id).maybeSingle();
      if (existingError) return json(503, { error: migrationMessage });
      if (!existing) return json(404, { error: 'Organizer registration not found.' });
      if (existing.correction_token_id) {
        return json(409, { error: 'A correction request is already active. Wait for the organizer to submit the replacement form.' });
      }
      try { await verifyRuntimeSmtp(); }
      catch (error) { return json(503, { error: `Email delivery is unavailable, so no review changes were made: ${classifySmtpError(error).humanMessage}` }); }

      const rawCode = createInvitationCode(12);
      const formattedCode = formatInvitationCode(rawCode);
      const tokenId = randomUUID();
      const batchId = randomUUID();
      const jobId = randomUUID();
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      const subject = 'Action Required: Update Your TEDxAmman Organizer Registration';
      const html = renderOrganizerCorrectionEmail({
        name: `${existing.first_name} ${existing.last_name}`,
        reason: reviewNotes,
        formattedCode,
        ndaEnglishStatus: englishStatus,
        ndaArabicStatus: arabicStatus,
        expiresAtLabel: expiresAt.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Amman' }),
      });
      const payload = { subject, html, audience: 'ORGANIZER_CORRECTION' };
      let encryptedPayload;
      try { encryptedPayload = encryptEmailPayload(payload, batchId); }
      catch { return json(503, { error: 'Encrypted email delivery is not configured. No review changes were made.' }); }
      const fingerprint = createHash('sha256').update(JSON.stringify({ id, reviewNotes, englishStatus, arabicStatus, email: existing.email })).digest('hex');
      const { data: correction, error: correctionError } = await db.rpc('request_organizer_registration_correction', {
        p_registration_id: id,
        p_admin: admin.id,
        p_request_key: requestKey,
        p_reason: reviewNotes,
        p_english_status: englishStatus,
        p_arabic_status: arabicStatus,
        p_token_id: tokenId,
        p_token_hash: hashInvitationCode(rawCode),
        p_token_last4: rawCode.slice(-4),
        p_expires_at: expiresAt.toISOString(),
        p_batch_id: batchId,
        p_job_id: jobId,
        p_fingerprint: fingerprint,
        p_subject: subject,
        p_payload: encryptedPayload,
      });
      if (correctionError) {
        console.error('Organizer correction transaction failed:', correctionError.message);
        return json(503, { error: 'Unable to create the replacement invitation safely. Apply the Phase 22 migration and retry.' });
      }
      const { data: registration, error: reloadError } = await db.from('organizer_registrations').select('*').eq('id', id).maybeSingle();
      if (reloadError || !registration) return json(503, { error: 'The correction was queued, but the updated record could not be reloaded. Refresh the page before retrying.' });
      return json(202, { registration, correctionQueued: true, correction });
    }
    const {data,error}=await db.rpc('admin_review_organizer_file',{p_admin:admin.id,p_id:id,p_previous:body.previousUpdatedAt || null,p_status:reviewStatus,p_english:englishStatus,p_arabic:arabicStatus,p_notes:reviewNotes});
    if(error)return json(409,{error:'Review was not committed. Refresh to check conflicting edits, required files or an active correction request.'});
    return json(200, { registration: data });
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return json(error.statusCode, { error: error.message });
    console.error('Organizer registration administration error:', error);
    return json(500, { error: 'Unable to process organizer registrations.' });
  }
};
