import { createPublicKey, type KeyObject } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { CardGatewayMode } from '../../src/lib/payment-library';

type Fields = Record<string, unknown>;
const object = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isKeyId = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value);

// JWK RSA integers use their shortest unsigned base64url representation. This
// keeps the database's per-session key uniqueness check independent of encoding.
function isPublicInteger(value: string) {
  const bytes = Buffer.from(value,'base64url');
  return bytes[0] !== 0 && bytes.toString('base64url') === value;
}

// Store only public RSA parameters, without carrying through key metadata.
function publicRsaJwk(value: unknown) {
  if (!object(value) || value.kty !== 'RSA' || !isKeyId(value.kid)
    || typeof value.n !== 'string' || typeof value.e !== 'string'
    || !/^[A-Za-z0-9_-]{342,1366}$/.test(value.n) || !/^[A-Za-z0-9_-]{1,8}$/.test(value.e)
    || ['d','p','q','dp','dq','qi','oth'].some(member => member in value)
    || !isPublicInteger(value.n) || !isPublicInteger(value.e)) {
    throw new Error('Invalid gateway verification key.');
  }
  const jwk = {kty:'RSA', kid:value.kid, n:value.n, e:value.e};
  const key = createPublicKey({format:'jwk',key:jwk});
  if ((key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) throw new Error('Invalid RSA modulus.');
  return {jwk,key};
}

function signedHeader(token: unknown) {
  if (typeof token !== 'string' || token.length > 65536 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) {
    throw new Error('Invalid signed payment token.');
  }
  const header = jwt.decode(token, {complete:true})?.header;
  if (!header || header.alg !== 'RS256' || !isKeyId(header.kid) || header.crit || 'b64' in header) {
    throw new Error('Invalid signed payment header.');
  }
  return header.kid;
}

function verifiedClaims(token: string, key: KeyObject, issuer?: string, audience?: string) {
  const claims = jwt.verify(token, key, {algorithms:['RS256'],issuer,audience});
  if (!object(claims) || (claims.iat !== undefined && (!Number.isSafeInteger(claims.iat) || claims.iat > Date.now()/1000 + 60))) {
    throw new Error('Invalid signed payment claims.');
  }
  return claims;
}

function claimPath(path: unknown): path is string {
  return typeof path === 'string' && path.length <= 200 && (
    path === '$' || path.split('.').every(key =>
      /^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(key) && !['__proto__','constructor','prototype'].includes(key)));
}

function claimAt(claims: Fields, path: string): unknown {
  if (path === '$') return claims;
  let value: unknown = claims;
  for (const key of path.split('.')) {
    if (!object(value) || !Object.hasOwn(value,key)) return undefined;
    value = value[key];
  }
  return value;
}

export type ResultVerification = { transactionClaim: string; issuer?: string; audience?: string };

// Section 6.3 defines the signer, but explicitly leaves confirmation of the
// transaction's location in the completion payload to the merchant environment.
export function resultVerification(settings: string | undefined, mode: CardGatewayMode): ResultVerification | null {
  if (!settings || settings.length > 2048) return null;
  try {
    const value: unknown = JSON.parse(settings);
    if (!object(value) || value.environment !== mode || !claimPath(value.transactionClaim)
      || Object.keys(value).some(key => !['environment','transactionClaim','issuer','audience'].includes(key))) return null;
    const {issuer,audience} = value;
    if ((issuer !== undefined && (typeof issuer !== 'string' || !issuer.trim()))
      || (audience !== undefined && (typeof audience !== 'string' || !audience.trim()))) return null;
    return {transactionClaim:value.transactionClaim,issuer,audience};
  } catch { return null; }
}

export async function verifyCaptureContext(token: string, mode: CardGatewayMode, fetcher = fetch) {
  const kid = signedHeader(token);
  const host = mode === 'production' ? 'api.cybersource.com' : 'apitest.cybersource.com';
  const response = await fetcher(`https://${host}/flex/v2/public-keys/${kid}`, {
    redirect:'error', signal:AbortSignal.timeout(8000), headers:{Accept:'application/json'},
  });
  if (!response.ok) throw new Error('Capture context signing key unavailable.');
  const signer = publicRsaJwk(await response.json());
  if (signer.jwk.kid !== kid) throw new Error('Capture context signing key mismatch.');
  const claims = verifiedClaims(token, signer.key);
  if (typeof claims.jti !== 'string' || !/^[A-Za-z0-9_.:-]{8,256}$/.test(claims.jti)
    || !Number.isSafeInteger(claims.exp) || !claims.exp
    || claims.exp > Date.now()/1000 + 86400 || !object(claims.flx)) {
    throw new Error('Invalid capture context identity, lifetime or checkout key.');
  }
  const {jwk:resultJwk} = publicRsaJwk(claims.flx.jwk);
  return {contextId:claims.jti, expiresAt:new Date(claims.exp*1000), signingKeyId:kid, resultJwk};
}

export function verifyBoundResult(signedResult: string, profile: ResultVerification, storedJwk: unknown): unknown {
  const kid = signedHeader(signedResult);
  const {jwk,key} = publicRsaJwk(storedJwk);
  if (kid !== jwk.kid) throw new Error('Payment result does not belong to this checkout.');
  const claims = verifiedClaims(signedResult,key,profile.issuer,profile.audience);
  const transaction = claimAt(claims,profile.transactionClaim);
  // A configured completion claim may point directly to the bank's payment
  // fields. Normalize that layout here; the webhook parser keeps its own schema.
  if (object(transaction) && !Object.hasOwn(transaction,'details')) return {details:transaction};
  return transaction;
}
