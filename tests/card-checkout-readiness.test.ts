import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { configuredCardGateway, readCaptureContext } from '../netlify/shared/card-gateway';
import { loadPaymentSdk } from '../src/utils/load-payment-sdk';
import { paymentLibrary } from '../src/lib/payment-library';
import { loadTicketAvailability } from '../netlify/shared/ticket-availability';
import type { SupabaseClient } from '@supabase/supabase-js';
import { makeBaeSigningFixture } from './fixtures/bae-signing';

const digest = 'sha384-' + createHash('sha384').update('fixture library').digest('base64');
const sandbox = 'https://checkout.baelab.net/fixture.js';
const live = 'https://checkout.bankaletihad.com/fixture.js';

test('only a matching bank configuration can enable hosted checkout in a deployment', () => {
  const fixture = makeBaeSigningFixture('production');
  const merchant = { ETIHAD_AUTH_TOKEN: 'fixture credential', ETIHAD_CHECKOUT_ENABLED:'true',
    BAE_WEBHOOK_ORGANIZATION_ID:'fixture-org', BAE_WEBHOOK_SUBSCRIPTION_ID:'fixture-subscription',
    BAE_WEBHOOK_SIGNATURE_KEY_ID:'test', BAE_WEBHOOK_SIGNATURE_KEY_B64:Buffer.alloc(32,42).toString('base64'),
    BAE_WEBHOOK_MLE_KEY_ID:'test', BAE_WEBHOOK_PRIVATE_KEY_B64:Buffer.from(fixture.privateKey.export({type:'pkcs8',format:'pem'})).toString('base64'),
    ETIHAD_RESULT_VERIFICATION:fixture.config };
  assert.equal(configuredCardGateway({ ...merchant, CONTEXT: 'production', ETIHAD_ENV: 'production' }), 'production');
  assert.equal(configuredCardGateway({ ...merchant, CONTEXT: 'production', ETIHAD_ENV: 'sandbox' }), null);
  assert.equal(configuredCardGateway({ ...merchant, CONTEXT: 'production' }), null);
  assert.equal(configuredCardGateway({ ...merchant, CONTEXT: 'deploy-preview', ETIHAD_ENV: 'production' }), null);
  assert.equal(configuredCardGateway({ CONTEXT: 'production', ETIHAD_ENV: 'production' }), null);
  assert.equal(configuredCardGateway({ ...merchant, CONTEXT: 'deploy-preview', ETIHAD_ENV: 'sandbox' }), null);
  const sandbox = {ETIHAD_AUTH_TOKEN:'test', ETIHAD_ENV:'sandbox', CONTEXT:'deploy-preview',
    ETIHAD_RESULT_VERIFICATION:makeBaeSigningFixture('sandbox').config};
  assert.equal(configuredCardGateway(sandbox), 'sandbox');
  assert.equal(configuredCardGateway({...sandbox, ETIHAD_RESULT_VERIFICATION:''}), null);
  for (const key of Object.keys(merchant)) {
    assert.equal(configuredCardGateway({...merchant, CONTEXT:'production', ETIHAD_ENV:'production',[key]:''}), null);
  }
});

test('capture context exposes only fields needed by the bank widget and requires matching environment and integrity', () => {
  const response = { token: 'fixture.context.token', clientLibrary: live, clientLibraryIntegrity: digest };
  assert.deepEqual(readCaptureContext({ ...response, additionalMetadata: 'internal' }, 'production'), response);
  for (const changed of [{ clientLibrary: sandbox }, { clientLibraryIntegrity: '' }, { clientLibraryIntegrity: 'sha384-abc' }, { token: '' }]) {
    assert.throws(() => readCaptureContext({ ...response, ...changed }, 'production'));
  }
});

test('CyberSource SDK origins match the selected environment', () => {
  for (const hostname of ['apitest.cybersource.com', 'testup.cybersource.com']) {
    const url = `https://${hostname}/fixture.js`;
    assert.equal(paymentLibrary(url, digest, 'sandbox').url, url);
    assert.throws(() => paymentLibrary(url, digest, 'production'));
  }
  for (const hostname of ['api.cybersource.com', 'up.cybersource.com']) {
    const url = `https://${hostname}/fixture.js`;
    assert.equal(paymentLibrary(url, digest, 'production').url, url);
    assert.throws(() => paymentLibrary(url, digest, 'sandbox'));
  }
  assert.throws(() => paymentLibrary('https://elsewhere.cybersource.com/fixture.js', digest, 'production'));
});

test('concurrent SDK loads await one verified script and a load failure can be retried', async () => {
  type Script = { src?: string; integrity?: string; crossOrigin?: string; onload: () => void; onerror: () => void; remove: () => void };
  const scripts: Script[] = [];
  let removed = 0;
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const priorWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const Accept = async () => ({});
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { Accept } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => ({ remove: () => removed++ }),
    head: { appendChild: (script: Script) => scripts.push(script) },
  } });
  try {
    const first = loadPaymentSdk(sandbox, digest);
    assert.equal(loadPaymentSdk(sandbox, digest), first);
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].integrity, digest);
    assert.equal(scripts[0].crossOrigin, 'anonymous');
    scripts[0].onerror();
    await assert.rejects(first, /could not load/);
    assert.equal(removed, 1);
    const retry = loadPaymentSdk(sandbox, digest);
    assert.equal(scripts.length, 2);
    scripts[1].onload();
    assert.equal(await retry, Accept);
    assert.equal(loadPaymentSdk(sandbox, digest), retry);
  } finally {
    if (prior) Object.defineProperty(globalThis, 'document', prior);
    else Reflect.deleteProperty(globalThis, 'document');
    if (priorWindow) Object.defineProperty(globalThis, 'window', priorWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('storefront reads respect page availability and preserve a genuine zero or unlimited capacity', async () => {
  const tier = { name: 'Class C Maxima', status: 'active', available: true, remaining: 0 as number | null };
  let state: string | null = 'live', pageFailure = false;
  const db = {
    rpc: async () => ({ data: { salesOpen: true, inventory: [tier] } }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({data: state === null ? null : {state}, error: pageFailure}) }) }) }),
  } as unknown as SupabaseClient;
  assert.deepEqual(await loadTicketAvailability(db), { salesOpen: true, inventory: [tier] });
  for (state of ['hidden', 'stopped', 'paused']) assert.equal((await loadTicketAvailability(db)).salesOpen, false);
  state = null;
  tier.remaining = null;
  assert.equal((await loadTicketAvailability(db)).salesOpen, true);
  pageFailure = true;
  await assert.rejects(loadTicketAvailability(db), /cannot be verified/);
});
