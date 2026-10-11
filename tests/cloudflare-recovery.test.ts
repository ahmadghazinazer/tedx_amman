import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
// @ts-expect-error Migration helper is JavaScript without declaration files.
import { createRecoveryHandler, recoveryNames } from '../scripts/cloudflare/recovery/handler.mjs';
// @ts-expect-error Migration helper is JavaScript without declaration files.
import { openEnvelope, signChallenge } from '../scripts/cloudflare/recovery/envelope.mjs';

const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const now = 1_800_000_000_000;
const environment = { CONTEXT: 'production', ...Object.fromEntries(recoveryNames.map((name: string) => [name, `synthetic-original-${name}-1234`])) };
const request = signChallenge(pair.privateKey, now);
const event = { httpMethod: 'POST', body: JSON.stringify(request) };
const handler = createRecoveryHandler(pair.publicKey, now + 60_000, environment, () => now);

test('recovery requires a valid signed challenge and rejects a known preview context', async () => {
  for (const invalid of [{ ...event, httpMethod: 'GET' }, { ...event, body: '{}' }, { ...event, body: '{' }, { ...event, body: 'x'.repeat(4097) }, { ...event, isBase64Encoded: true }, { ...event, body: JSON.stringify(signChallenge(other.privateKey, now)) }, { ...event, body: JSON.stringify(signChallenge(pair.privateKey, now - 91_000)) }]) {
    assert.equal((await handler(invalid)).statusCode, 404);
  }
  assert.equal((await createRecoveryHandler(pair.publicKey, now + 60_000, { ...environment, CONTEXT: 'deploy-preview' }, () => now)(event)).statusCode, 404);
  assert.equal((await createRecoveryHandler(pair.publicKey, now, environment, () => now)(event)).statusCode, 404);
});

test('recovery exposes only an encrypted envelope bound to its challenge', async () => {
  const response = await handler(event);
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['Cache-Control'], 'no-store');
  const envelope = JSON.parse(response.body);
  for (const name of recoveryNames) assert.equal(response.body.includes(environment[name as keyof typeof environment]), false);
  const originals = openEnvelope(pair.privateKey, request, envelope);
  assert.deepEqual(Object.keys(originals).sort(), [...recoveryNames].sort());
  for (const name of recoveryNames) assert.equal(originals[name], environment[name as keyof typeof environment]);
  assert.throws(() => openEnvelope(other.privateKey, request, envelope));
  assert.throws(() => openEnvelope(pair.privateKey, { ...request, nonce: 'f'.repeat(64) }, envelope), /signed request/);
  const tampered = { ...envelope, ciphertext: Buffer.from('tampered').toString('base64') };
  assert.throws(() => openEnvelope(pair.privateKey, request, tampered));
});

test('recovery refuses missing and masked runtime values', async () => {
  for (const value of [undefined, '', '****************1234']) {
    const invalid = { ...environment, EMAIL_JOB_ENCRYPTION_KEY: value };
    const response = await createRecoveryHandler(pair.publicKey, now + 60_000, invalid, () => now)(event);
    assert.equal(response.statusCode, 503);
    assert.equal(response.body.includes('synthetic-original'), false);
  }
});

// Netlify CONTEXT is build-only; the coordinator verifies production through
// its authenticated deploy API. Lambda may omit CONTEXT even in production.
test('signed encrypted recovery accepts missing build-only CONTEXT after coordinator verification', async () => {
 const runtime = { ...environment, CONTEXT: undefined };
 const response = await createRecoveryHandler(pair.publicKey, now + 60_000, runtime, () => now)(event);
 assert.equal(response.statusCode,200);
 assert.deepEqual(openEnvelope(pair.privateKey, request, JSON.parse(response.body)), Object.fromEntries(recoveryNames.map((name:string)=>[name,environment[name as keyof typeof environment]])));
});
