import { constants, createDecipheriv, privateDecrypt, randomBytes, sign } from 'node:crypto';
import { challenge, recoveryNames } from './handler.mjs';

export function signChallenge(privateKey, issuedAt = Date.now()) {
  const nonce = randomBytes(32).toString('hex');
  return { issuedAt, nonce, signature: sign('sha256', Buffer.from(challenge(issuedAt, nonce)), {
    key: privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
  }).toString('base64') };
}

export function openEnvelope(privateKey, request, envelope) {
  if (envelope.version !== 1 || envelope.issuedAt !== request.issuedAt || envelope.nonce !== request.nonce) throw new Error('Recovery response does not match the signed request.');
  const key = privateDecrypt({ key: privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(envelope.sealedKey, 'base64'));
  let plaintext;
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
    decipher.setAAD(Buffer.from(challenge(request.issuedAt, request.nonce)));
    decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
    plaintext = Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, 'base64')), decipher.final()]);
    const values = JSON.parse(plaintext.toString('utf8'));
    if (Object.keys(values).sort().join(',') !== [...recoveryNames].sort().join(',')) throw new Error('Recovery response contains unexpected fields.');
    return values;
  } finally { key.fill(0); plaintext?.fill(0); }
}
