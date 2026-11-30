import { Buffer } from 'node:buffer';
import type { HandlerEvent, HandlerResponse } from '@netlify/functions';
import { BAE_WEBHOOK_MAX_BYTES } from '../src/lib/bae-webhook-limits';
import { ORGANIZER_REQUEST_MAX_BYTES } from '../src/lib/organizer-upload-limits';

export const MAX_BODY_BYTES = 16 * 1024 * 1024;
export class RequestLimitError extends Error {}

/** Translate the existing API contract; only Cloudflare's edge identity is trusted. */
export async function requestEvent(request: Request, preserveRawBody = false): Promise<HandlerEvent> {
  const url = new URL(request.url);
  const maxBodyBytes = /^\/\.netlify\/functions\/organizer-registration(?:\/|$)/.test(url.pathname)
    ? ORGANIZER_REQUEST_MAX_BYTES : preserveRawBody ? BAE_WEBHOOK_MAX_BYTES : MAX_BODY_BYTES;
  const headers = Object.fromEntries(request.headers.entries());
  for (const key of ['x-nf-client-connection-ip', 'client-ip', 'x-forwarded-for', 'x-real-ip']) delete headers[key];
  const ip = request.headers.get('cf-connecting-ip') || '';
  headers['x-nf-client-connection-ip'] = ip;
  headers['client-ip'] = ip;
  headers['x-forwarded-for'] = ip;
  const values: Record<string, string[]> = {};
  for (const [key, value] of url.searchParams) (values[key] ||= []).push(value);
  const declaredLength = Number(request.headers.get('content-length'));
  if (declaredLength > maxBodyBytes) throw new RequestLimitError('Request is too large.');
  const reader = request.body?.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBodyBytes) { await reader.cancel(); throw new RequestLimitError('Request is too large.'); }
      parts.push(value);
    }
  }
  const bytes = Buffer.concat(parts);
  const binary = bytes.length > 0 && (preserveRawBody || !/^(?:application\/(?:json|.*\+json|x-www-form-urlencoded)|text\/)/i.test(headers['content-type'] || 'application/json'));
  return {
    rawUrl: request.url, rawQuery: url.search.slice(1), path: url.pathname,
    httpMethod: request.method, headers, multiValueHeaders: Object.fromEntries(Object.entries(headers).map(([k,v]) => [k,[v]])),
    queryStringParameters: Object.fromEntries(url.searchParams), multiValueQueryStringParameters: values,
    body: bytes.length ? bytes.toString(binary ? 'base64' : 'utf8') : null,
    isBase64Encoded: binary,
  };
}

export function handlerResponse(result: HandlerResponse, method = 'GET'): Response {
  const headers = new Headers();
  for (const [key, value] of Object.entries(result.headers || {})) if (value != null) headers.set(key, String(value));
  for (const [key, values] of Object.entries(result.multiValueHeaders || {})) {
    headers.delete(key);
    for (const value of values || []) headers.append(key, String(value));
  }
  const netlifyCache = headers.get('Netlify-CDN-Cache-Control');
  if (netlifyCache) { headers.set('Cloudflare-CDN-Cache-Control', netlifyCache); headers.delete('Netlify-CDN-Cache-Control'); }
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  const empty = method === 'HEAD' || [204,205,304].includes(result.statusCode);
  const body = empty ? null : result.isBase64Encoded ? Buffer.from(result.body || '', 'base64') : result.body || '';
  return new Response(body, { status: result.statusCode, headers });
}
