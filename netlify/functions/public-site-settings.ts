import type { Handler } from '@netlify/functions';
import { handler as readSettings } from './site-settings';
import { getCorsHeaders } from '../shared/admin-security';

/** Separate cacheable URL: never forwards credentials or serves private settings. */
export const handler: Handler = async (event, context) => {
  const headers = getCorsHeaders(event, 'GET, OPTIONS');
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: 'Method not allowed' };
  const publicHeaders = Object.fromEntries(Object.entries(event.headers).filter(([key]) => !['authorization', 'cookie'].includes(key.toLowerCase())));
  const result = await readSettings({ ...event, headers: publicHeaders }, context, () => {});
  if (!result) return { statusCode: 503, headers, body: 'Settings unavailable' };
  const cacheable = result.statusCode === 200 && JSON.parse(result.body || '{}').source === 'database' && !event.queryStringParameters?.fresh;
  return {
    ...result,
    headers: {
      ...result.headers,
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': cacheable ? 'public, s-maxage=15, stale-while-revalidate=15' : 'no-store',
      'Vary': 'Origin',
    },
  };
};
