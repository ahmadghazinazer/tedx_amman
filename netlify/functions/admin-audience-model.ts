import type { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';
import { AdminAuthorizationError, getCorsHeaders, verifyAdminRequest } from '../shared/admin-security';
import { audienceModel2025 } from '../shared/audience-model-2025';

export const handler: Handler = async event => {
  const headers = getCorsHeaders(event, 'GET, OPTIONS');
  const respond = (statusCode: number, payload: unknown) => ({
    statusCode,
    headers,
    body: JSON.stringify(payload),
  });
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'GET') {
    return { ...respond(405, { error: 'Method not allowed.' }), headers: { ...headers, Allow: 'GET, OPTIONS' } };
  }

  const authorization = event.headers.authorization || event.headers.Authorization;
  if (!authorization) return respond(401, { error: 'Unauthorized' });

  try {
    const db = createClient(
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
      process.env.SUPABASE_SERVICE_ROLE_KEY || '',
      { db: { retry: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) } },
    );
    await verifyAdminRequest(authorization, db, ['Super Admin'], { pages: ['/admin/partner-presentation'] });
    return respond(200, { model: audienceModel2025 });
  } catch (error) {
    if (error instanceof AdminAuthorizationError && error.statusCode < 500) {
      return respond(error.statusCode, { error: error.message });
    }
    return respond(503, { error: 'The 2025 audience model is temporarily unavailable.' });
  }
};
