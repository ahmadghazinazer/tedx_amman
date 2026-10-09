import crypto from 'node:crypto';
import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { getCorsHeaders } from '../shared/admin-security';
import { parsePublicBody, publicText, enforcePublicRateLimit, PublicRequestError } from '../shared/public-request';
import { validateSponsorCall, sponsorCallFingerprint, renderSponsorCallConfirmation, SPONSOR_CALL_CC, SPONSOR_CALL_SUBJECT } from '../shared/sponsor-call';
import { encryptEmailPayload } from '../shared/email-jobs';

export const handler: Handler = async event => {
  const headers = { ...getCorsHeaders(event, 'POST, OPTIONS'), 'Cache-Control': 'no-store' };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed.' }) };
  try {
    const body = parsePublicBody(event);
    if (publicText(body.website, 'Website', 200, false)) throw new PublicRequestError('Unable to accept this request.');
    const input = validateSponsorCall(body);
    const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    if (!url || !process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.EMAIL_JOBS_ENABLED !== 'true') throw new PublicRequestError('Call requests are temporarily unavailable. Please email sponsorship@tedxamman.org.', 503);
    const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { global: { fetch: (url,init) => fetch(url,{ ...init,signal: AbortSignal.timeout(8000) }) } });
    await enforcePublicRateLimit(db, event, 'sponsor-call-request', input.email);
    const batchId = crypto.randomUUID();
    const payload = encryptEmailPayload({ subject: SPONSOR_CALL_SUBJECT, html: renderSponsorCallConfirmation(input), audience: 'SPONSOR_CALL', cc: SPONSOR_CALL_CC.filter(email => email !== input.email) }, batchId);
    const { data, error } = await db.rpc('submit_sponsor_call_request', {
      p_request: input.requestKey, p_fingerprint: sponsorCallFingerprint(input), p_name: input.name, p_phone: input.phone, p_email: input.email,
      p_company: input.company, p_position: input.position, p_message: input.message, p_batch: batchId, p_subject: SPONSOR_CALL_SUBJECT, p_payload: payload,
    });
    if (error?.code === '22023') throw new PublicRequestError('This request reference has already been used. Close the form and start a new request.', 409);
    if (error) throw new Error('Unable to save call request.');
    return { statusCode: 200, headers, body: JSON.stringify({ success: true, requestId: data.requestId, emailStatus: data.emailStatus }) };
  } catch (error) {
    const statusCode = error instanceof PublicRequestError ? error.statusCode : 503;
    return { statusCode, headers: { ...headers, ...(statusCode === 429 ? { 'Retry-After': '900' } : {}) }, body: JSON.stringify({ error: error instanceof PublicRequestError ? error.message : 'We could not accept your request. Please try again or email sponsorship@tedxamman.org.' }) };
  }
};
