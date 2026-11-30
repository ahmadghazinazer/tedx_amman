import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { getCorsHeaders } from '../shared/admin-security';
import { enforcePublicRateLimit, parsePublicBody, PublicRequestError } from '../shared/public-request';
import { validatedApplication } from '../shared/event-applications';

const db = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
);
export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, 'GET, POST, OPTIONS');
  const reply = (statusCode: number, data: unknown) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (event.httpMethod === 'OPTIONS') return reply(204, null);
  try {
    if (event.httpMethod === 'GET') {
      const { data, error } = await db
        .from('event_workshop')
        .select('accepting,workshop_date')
        .eq('id', 1)
        .single();
      if (error) throw error;
      return reply(200, data);
    }
    if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed.' });
    const app = validatedApplication(parsePublicBody(event, 48_000));
    await enforcePublicRateLimit(db, event, 'application-' + app.kind, app.email, { identity: 8 });
    const { data, error } = await db.rpc('submit_event_application', {
      p_request: app.requestId,
      p_kind: app.kind,
      p_answers: app.answers,
    });
    if (error?.code === 'PT409') return reply(409, { error: error.message });
    if (error || typeof data !== 'string') throw new Error('Submission could not be verified.');
    return reply(200, { reference: data });
  } catch (e) {
    if (e instanceof PublicRequestError)
      return {
        ...reply(e.statusCode, { error: e.message }),
        headers: { ...headers, ...(e.statusCode === 429 ? { 'Retry-After': '900' } : {}) },
      };
    return reply(503, { error: 'We could not confirm receipt. Please retry with the same details.' });
  }
};
