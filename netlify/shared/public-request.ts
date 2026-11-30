import crypto from 'node:crypto';
import { isIP } from 'node:net';
import type { HandlerEvent } from '@netlify/functions';
import type { SupabaseClient } from '@supabase/supabase-js';

export class PublicRequestError extends Error {
  constructor(message: string, public statusCode = 400) { super(message); }
}

export function parsePublicBody(event: Pick<HandlerEvent, 'body' | 'headers' | 'isBase64Encoded'>, maxBytes = 16_384): Record<string, unknown> {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
  if (Buffer.byteLength(raw) > maxBytes) throw new PublicRequestError('Request is too large.', 413);
  try {
    const value = event.headers['content-type']?.includes('application/x-www-form-urlencoded')
      ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch { throw new PublicRequestError('A valid request body is required.'); }
}

export function publicText(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== 'string' && !(value == null && !required)) throw new PublicRequestError(`${label} is invalid.`);
  const text = typeof value === 'string' ? value.trim() : '';
  // Control bytes are rejected deliberately; tabs and newlines remain valid in messages.
  // eslint-disable-next-line no-control-regex
  if ((required && !text) || text.length > max || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)) {
    throw new PublicRequestError(`${label} is invalid.`);
  }
  return text;
}

export function publicEmail(value: unknown): string {
  const email = publicText(value, 'Email', 254).toLowerCase();
  // Accept exactly one mailbox, never a display name, recipient list or header.
  if (!/^[a-z0-9.!#$%&'*+\-/=?^_`{|}~]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email)) {
    throw new PublicRequestError('A valid email address is required.');
  }
  return email;
}

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]!));

export function trustedClientIp(event: Pick<HandlerEvent, 'headers'>): string {
  // Netlify overwrites this header. Do not trust user-supplied X-Forwarded-For.
  const ip = event.headers['x-nf-client-connection-ip'] || '';
  return isIP(ip) ? ip : 'unknown';
}

export async function enforcePublicRateLimit(supabase: SupabaseClient, event: Pick<HandlerEvent, 'headers'>, endpoint: string, email?: string, policy: {ip?: number; global?: number; identity?: number} = {}): Promise<void> {
  const secret = process.env.RATE_LIMIT_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new PublicRequestError('This service is temporarily unavailable.', 503);
  const hash = (value: string) => crypto.createHmac('sha256', secret).update(value).digest('hex');
  const limits: [string, number][] = [[`ip:${trustedClientIp(event)}`, policy.ip ?? 5], ['global', policy.global ?? 100]];
  if (email) limits.push([`email:${email}`, policy.identity ?? 3]);
  for (const [identity, limit] of limits) {
    const { data, error } = await supabase.rpc('consume_public_rate_limit', {
      p_key: hash(`${endpoint}:${identity}`), p_limit: limit, p_window_seconds: 900,
    });
    if (error || typeof data !== 'boolean') throw new PublicRequestError('This service is temporarily unavailable.', 503);
    if (!data) throw new PublicRequestError('Too many requests. Please try again in 15 minutes.', 429);
  }
}
