import type { Handler } from '@netlify/functions';
import { getCorsHeaders } from './admin-security';

/** Keep public projections separate from Access-protected admin endpoints. */
export const publicReadHandler = (read: Handler): Handler => async (event, context, callback) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(event.httpMethod)) {
    return { statusCode: 405, headers: { ...getCorsHeaders(event, 'GET, HEAD, OPTIONS'), Allow: 'GET, HEAD, OPTIONS' }, body: '' };
  }
  const headers = Object.fromEntries(Object.entries(event.headers).filter(([key]) => !['authorization', 'cookie'].includes(key.toLowerCase())));
  const multiValueHeaders = Object.fromEntries(Object.entries(event.multiValueHeaders || {}).filter(([key]) => !['authorization', 'cookie'].includes(key.toLowerCase())));
  const result = await read({ ...event, headers, multiValueHeaders, httpMethod: event.httpMethod === 'HEAD' ? 'GET' : event.httpMethod }, context, callback);
  if (!result) return { statusCode: 503, headers: getCorsHeaders(event, 'GET, HEAD, OPTIONS'), body: '' };
  return {
    ...result,
    headers: { ...result.headers, ...getCorsHeaders(event, 'GET, HEAD, OPTIONS'), Allow: 'GET, HEAD, OPTIONS' },
    body: ['HEAD', 'OPTIONS'].includes(event.httpMethod) ? '' : result.body,
  };
};
