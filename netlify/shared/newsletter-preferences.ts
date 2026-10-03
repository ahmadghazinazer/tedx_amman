import crypto from 'node:crypto';
import { EMAIL_SITE_URL } from './email-presentation';

function signingKey() {
  const secret = process.env.EMAIL_JOB_ENCRYPTION_KEY;
  if (!secret) throw new Error('Newsletter preferences signing is not configured');
  return secret;
}
export function newsletterUnsubscribeUrl(subscriberId: string,now = Date.now()): string {
  const data = Buffer.from(JSON.stringify({id:subscriberId,expires:Math.floor(now/1000)+90*86400})).toString('base64url');
  const signature = crypto.createHmac('sha256',signingKey()).update(`newsletter-unsubscribe:${data}`).digest('base64url');
  return `${EMAIL_SITE_URL}/.netlify/functions/newsletter-unsubscribe?token=${data}.${signature}`;
}
export function verifyUnsubscribeToken(token: string,now = Date.now()): string | null {
  if (token.length>1024) return null;
  const [data,signature,...extra] = token.split('.');
  if (!data || !signature || extra.length) return null;
  const expected = crypto.createHmac('sha256',signingKey()).update(`newsletter-unsubscribe:${data}`).digest();
  const provided = Buffer.from(signature,'base64url');
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided,expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data,'base64url').toString('utf8'));
    return typeof payload.id === 'string' && /^[a-f0-9-]{36}$/i.test(payload.id) && Number.isFinite(payload.expires) && payload.expires>now/1000 ? payload.id : null;
  } catch { return null; }
}
