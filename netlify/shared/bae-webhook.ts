import { createHmac, createPrivateKey, privateDecrypt, constants, createDecipheriv, timingSafeEqual } from 'node:crypto';

type ObjectValue = Record<string, unknown>;
function object(value: unknown): ObjectValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as ObjectValue : {};
}

export interface BaeTransaction {
  transactionId: string;
  status: string;
  responseCode: string | null;
  approvalCode: string | null;
  amount: string | null;
  currency: string | null;
}
export function readBaeTransaction(value: unknown): BaeTransaction {
  const result = object(value);
  const details = object(result.details);
  const processor = object(details.processorInformation);
  const amountDetails = object(object(details.orderInformation).amountDetails);
  const id = details.id ?? result.id;
  const status = details.status ?? result.status;
  if ((details.id !== undefined && result.id !== undefined && details.id !== result.id) ||
      typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id) ||
      typeof status !== 'string' || !/^[A-Z0-9_]{1,80}$/.test(status)) {
    throw new Error('Invalid transaction result');
  }
  const amount = amountDetails.authorizedAmount;
  // Accept equivalent decimal representations. Preserve the exact value for
  // numeric comparison in PostgreSQL, including amounts with three fils digits.
  const amountText = typeof amount === 'string' || typeof amount === 'number' ? String(amount) : '';
  return {
    transactionId: id,
    status,
    approvalCode: typeof processor.approvalCode === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(processor.approvalCode.trim()) ? processor.approvalCode.trim() : null,
    responseCode: typeof processor.responseCode === 'string' && /^[A-Za-z0-9_-]{1,30}$/.test(processor.responseCode) ? processor.responseCode : null,
    amount: /^-?\d{1,12}(?:\.\d{1,12})?$/.test(amountText) ? amountText : null,
    currency: typeof amountDetails.currency === 'string' && /^[A-Z]{3}$/.test(amountDetails.currency) ? amountDetails.currency : null,
  };
}

export class WebhookError extends Error {
  constructor(public status: number) { super('Webhook could not be accepted'); }
}
export class UnreadableNotification extends WebhookError {
  constructor(public ciphertext: string) { super(503); }
}

interface BaeNotification extends BaeTransaction {
  traceId: string;
  submitTime: string | null;
}
type Env = Record<string,string | undefined>;

// Long enough for the subscription's three one-minute retries and clock drift.
const signatureWindowMs = 10 * 60 * 1000;

function signingKey(env: Env) {
  let encoded = env.BAE_WEBHOOK_SIGNATURE_KEY_B64?.trim();
  if (encoded && /^(['"]).*\1$/.test(encoded)) encoded = encoded.slice(1,-1).trim();
  return decodeBase64(encoded);
}

function decodeBase64(text: string | undefined): Buffer {
  if (!text || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) throw new Error('Invalid base64');
  const bytes = Buffer.from(text,'base64');
  if (bytes.toString('base64') !== text) throw new Error('Invalid base64');
  return bytes;
}

function registeredPrivateKey(encoded: string | undefined) {
  const key = createPrivateKey(decodeBase64(encoded));
  if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) {
    throw new Error('Invalid notification decryption key');
  }
  return key;
}

export function webhookKeysReady(env: Env): boolean {
  try {
    if (!env.BAE_WEBHOOK_SIGNATURE_KEY_ID?.trim() || !env.BAE_WEBHOOK_MLE_KEY_ID?.trim()) return false;
    if (!env.BAE_WEBHOOK_ORGANIZATION_ID?.trim() || !env.BAE_WEBHOOK_SUBSCRIPTION_ID?.trim()) return false;
    signingKey(env);
    registeredPrivateKey(env.BAE_WEBHOOK_PRIVATE_KEY_B64);
    if (env.BAE_WEBHOOK_PREVIOUS_MLE_KEY_ID || env.BAE_WEBHOOK_PREVIOUS_PRIVATE_KEY_B64) {
      if (!env.BAE_WEBHOOK_PREVIOUS_MLE_KEY_ID?.trim() ||
          env.BAE_WEBHOOK_PREVIOUS_MLE_KEY_ID === env.BAE_WEBHOOK_MLE_KEY_ID) return false;
      registeredPrivateKey(env.BAE_WEBHOOK_PREVIOUS_PRIVATE_KEY_B64);
    }
    return true;
  } catch {
    return false;
  }
}

function jwePart(part: string): Buffer {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) throw new Error('Invalid JWE');
  const bytes = Buffer.from(part,'base64url');
  if (bytes.toString('base64url') !== part) throw new Error('Invalid JWE');
  return bytes;
}

export function readBaeNotification(body: Buffer, signature: string | undefined, env: Env, now = Date.now()): BaeNotification | null {
  if (!env.BAE_WEBHOOK_SIGNATURE_KEY_ID) throw new WebhookError(503);
  let key: Buffer;
  try { key = signingKey(env); } catch { throw new WebhookError(503); }
  const fields = new Map<string,string>();
  for (const part of (signature || '').split(';')) {
    const delimiter = part.indexOf('=');
    const name = part.slice(0,delimiter).trim();
    if (delimiter < 1 || fields.has(name)) throw new WebhookError(401);
    fields.set(name,part.slice(delimiter+1).trim());
  }
  const timestamp = fields.get('t');
  if (!timestamp || !/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > signatureWindowMs ||
      fields.get('keyId') !== env.BAE_WEBHOOK_SIGNATURE_KEY_ID.trim()) throw new WebhookError(401);
  try {
    const supplied = decodeBase64(fields.get('sig'));
    const expected = createHmac('sha256',key).update(timestamp+'.','utf8').update(body).digest();
    if (supplied.length!==expected.length || !timingSafeEqual(expected,supplied)) throw new Error();
  } catch { throw new WebhookError(401); }

  let envelope: ObjectValue;
  try {
    const parsed = JSON.parse(body.toString('utf8'));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    envelope = parsed;
  } catch { throw new WebhookError(400); }
  if (!Object.hasOwn(envelope,'encData')) {
    if (Object.hasOwn(object(envelope.payload),'transactionResult')) throw new WebhookError(400);
    return null; // Signed Business Center test notifications contain no result.
  }
  const ciphertext = envelope.encData;
  if (typeof ciphertext !== 'string' || !/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+){4}$/.test(ciphertext)) throw new WebhookError(400);
  if (!env.BAE_WEBHOOK_MLE_KEY_ID || !env.BAE_WEBHOOK_PRIVATE_KEY_B64) throw new UnreadableNotification(ciphertext);
  let decrypted: Buffer;
  try {
    const parts = ciphertext.split('.');
    const [protectedHeader, wrapped, iv, content, tag] = parts.map(jwePart);
    const header = object(JSON.parse(protectedHeader.toString('utf8')));
    if (header.alg !== 'RSA-OAEP-256' || header.enc !== 'A256GCM' ||
        'crit' in header || 'zip' in header || iv.length !== 12 || tag.length !== 16) throw new Error();
    let pem: string | undefined;
    if (header.kid === env.BAE_WEBHOOK_MLE_KEY_ID) pem = env.BAE_WEBHOOK_PRIVATE_KEY_B64;
    else if (typeof header.kid === 'string' && header.kid === env.BAE_WEBHOOK_PREVIOUS_MLE_KEY_ID) {
      pem = env.BAE_WEBHOOK_PREVIOUS_PRIVATE_KEY_B64;
    } else throw new Error();
    const privateKey = registeredPrivateKey(pem);
    const cek = privateDecrypt({key:privateKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},wrapped);
    if (cek.length!==32) throw new Error();
    const decipher = createDecipheriv('aes-256-gcm',cek,iv,{authTagLength:16});
    decipher.setAAD(Buffer.from(parts[0],'ascii'));
    decipher.setAuthTag(tag);
    decrypted = Buffer.concat([decipher.update(content),decipher.final()]);
  } catch {
    throw new UnreadableNotification(ciphertext);
  }
  let message: ObjectValue;
  try {
    const parsed = JSON.parse(decrypted.toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    message = parsed;
  } catch { throw new WebhookError(400); }
  const payload = object(message.payload);
  if (!Object.hasOwn(payload,'transactionResult')) return null;
  const org = env.BAE_WEBHOOK_ORGANIZATION_ID?.trim();
  const subscription = env.BAE_WEBHOOK_SUBSCRIPTION_ID?.trim();
  if (!org || !subscription) throw new WebhookError(503);
  if (typeof message.organizationId !== 'string' || message.organizationId.trim() !== org ||
      message.webhookId !== subscription || message.productId !== 'unifiedCheckout' ||
      message.eventType !== 'uc.orders.transactionresults') throw new WebhookError(400);
  const traceId = message.transactionTraceId;
  if (typeof traceId !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(traceId)) throw new WebhookError(400);
  const details = object(object(payload.transactionResult).details);
  const time = details.submitTimeUtc;
  const utcStamp = typeof time === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(time) ? Date.parse(time) : NaN;
  try {
    return {...readBaeTransaction(payload.transactionResult), traceId,
      submitTime: Number.isFinite(utcStamp) ? new Date(utcStamp).toISOString() : null};
  } catch { throw new WebhookError(400); }
}
