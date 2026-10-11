import { constants, createCipheriv, publicEncrypt, randomBytes, verify } from 'node:crypto';
import { isMaskedValue } from '../environment-values.mjs';

export const recoveryNames = Object.freeze([
  'ADMIN_RESET_PEPPER', 'EMAIL_JOB_ENCRYPTION_KEY', 'INVITATION_ACCESS_SECRET',
  'INVITATION_TOKEN_PEPPER', 'RATE_LIMIT_SECRET',
]);
export const challenge = (issuedAt, nonce) => `TEDxAmman host migration recovery v1\n${issuedAt}\n${nonce}`;

// Offline preparation only: this file is outside Netlify's function directory.
// The separately staged endpoint never returns plaintext, accepts only signed
// challenges from the Mac's private key, and has an absolute expiry.
export function createRecoveryHandler(publicKey, expiresAt, environment = process.env, now = Date.now) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  const deny = () => ({ statusCode: 404, headers, body: '{}' });
  return async event => {
    // CONTEXT is a build variable and may be absent from Lambda's runtime.
    // The deployment coordinator independently verifies production context via
    // Netlify's authenticated API before invoking this signed/encrypted helper.
    if ((environment.CONTEXT && environment.CONTEXT !== 'production') || event.httpMethod !== 'POST' || now() >= expiresAt || event.isBase64Encoded || typeof event.body !== 'string' || event.body.length > 4096) return deny();
    let request;
    try { request = JSON.parse(event.body); } catch { return deny(); }
    if (!request || !Number.isSafeInteger(request.issuedAt) || Math.abs(now() - request.issuedAt) > 90_000 || !/^[a-f0-9]{64}$/.test(request.nonce) || typeof request.signature !== 'string' || !/^[A-Za-z0-9+/=]{200,1024}$/.test(request.signature)) return deny();
    const aad = Buffer.from(challenge(request.issuedAt, request.nonce));
    try {
      if (!verify('sha256', aad, { key: publicKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST }, Buffer.from(request.signature, 'base64'))) return deny();
    } catch { return deny(); }
    if (recoveryNames.some(name => typeof environment[name] !== 'string' || !environment[name] || isMaskedValue(environment[name]))) {
      return { statusCode: 503, headers, body: JSON.stringify({ error: 'Original runtime values unavailable' }) };
    }
    const key = randomBytes(32);
    try {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      cipher.setAAD(aad);
      const payload = Buffer.from(JSON.stringify(Object.fromEntries(recoveryNames.map(name => [name, environment[name]]))));
      let encrypted;
      try { encrypted = Buffer.concat([cipher.update(payload), cipher.final()]); }
      finally { payload.fill(0); }
      return { statusCode: 200, headers, body: JSON.stringify({
        version: 1, issuedAt: request.issuedAt, nonce: request.nonce,
        sealedKey: publicEncrypt({ key: publicKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, key).toString('base64'),
        iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), ciphertext: encrypted.toString('base64'),
      }) };
    } finally { key.fill(0); }
  };
}
