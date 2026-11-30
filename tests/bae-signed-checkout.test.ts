import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { readBaeTransaction } from '../netlify/shared/bae-webhook';
import { requestBankCapture } from '../netlify/shared/card-gateway';
import { resultVerification, verifyBoundResult, verifyCaptureContext } from '../netlify/shared/bae-signatures';
import { makeBaeSigningFixture } from './fixtures/bae-signing';
import { handler as confirmResult } from '../netlify/functions/confirm-payment-result';

const signer = makeBaeSigningFixture('sandbox','result-key');
const contextSigner = makeBaeSigningFixture('sandbox','capture-key');
const capture = (claims:object) => jwt.sign(claims,contextSigner.privateKey,{algorithm:'RS256',keyid:contextSigner.key.kid});
const contextKey = {kty:signer.key.kty,kid:signer.key.kid,n:signer.key.n,e:signer.key.e};
const sign = (claims: object) => jwt.sign(claims, signer.privateKey, {algorithm:'RS256',keyid:signer.key.kid});
const contextId = 'fixture-capture-97863354';
const exampleTransaction = {id:'fixture-transaction',details:{status:'AUTHORIZED',processorInformation:{responseCode:'00',approvalCode:'AB12CD'},
  orderInformation:{amountDetails:{authorizedAmount:'40.490',currency:'JOD'}}}};
const claims = {iss:signer.settings.issuer,
  aud:signer.settings.audience,payment:exampleTransaction};

test('capture request and key lookup use their separate, fixed sandbox hosts', async () => {
  const expiry = Math.floor(Date.now()/1000)+900;
  const token = capture({jti:contextId,exp:expiry,flx:{jwk:{...signer.key,use:'enc'}}});
  const library = 'https://checkout.baelab.net/sdk.js';
  const integrity = 'sha384-' + createHash('sha384').update('test-sdk').digest('base64');
  const requests: string[] = [];
  const mockFetch: typeof fetch = async (input,init) => {
    const url = String(input); requests.push(url);
    assert.equal(init?.redirect,'error');
    if (init?.method === 'POST') {
      assert.equal(new Headers(init.headers).get('Authorization'),'local-token');
      assert.deepEqual(JSON.parse(String(init.body)),{targetOrigins:['https://test.example'],totalAmount:'40.490',currency:'JOD',withDecode:true});
      return Response.json({token,clientLibrary:library,clientLibraryIntegrity:integrity});
    }
    assert.equal(new Headers(init?.headers).has('Authorization'),false);
    return Response.json(contextSigner.key);
  };
  const response = await requestBankCapture('sandbox','local-token','https://test.example',40.49,'JOD',mockFetch);
  const context = await verifyCaptureContext(response.token,'sandbox',mockFetch);
  assert.equal(context.contextId,contextId);
  assert.deepEqual(context.resultJwk,contextKey);
  assert.deepEqual(requests,['https://merchant-order-token.baelab.net/v1/payments/capture-context',
    'https://apitest.cybersource.com/flex/v2/public-keys/capture-key']);
  await assert.rejects(requestBankCapture('sandbox','local-token','https://test.example/tickets',40.49,'JOD',mockFetch));
  await assert.rejects(verifyCaptureContext(capture({jti:contextId,exp:5,flx:{jwk:signer.key}}),'sandbox',mockFetch));
  await assert.rejects(verifyCaptureContext(token,'sandbox',async()=>Response.json({...contextSigner.key,kid:'different'})));
  const paddedExponent = Buffer.concat([Buffer.alloc(1),Buffer.from(signer.key.e!,'base64url')]).toString('base64url');
  for (const jwk of [undefined, {}, {...signer.key,n:''}, {...signer.key,e:paddedExponent}, {...signer.key,d:'not-public'}]) {
    await assert.rejects(verifyCaptureContext(capture({jti:contextId,exp:expiry,flx:{jwk}}),'sandbox',mockFetch));
  }
});

test('public inventory and session creation share readiness and persist the booking-specific public verification key', async () => {
  const originalFetch = globalThis.fetch;
  const env = {CONTEXT:'deploy-preview',ETIHAD_ENV:'sandbox',ETIHAD_AUTH_TOKEN:'fixture',
    ALLOWED_ORIGIN:'https://tickets.example', ETIHAD_RESULT_VERIFICATION:'', RATE_LIMIT_SECRET:'fixture',
    SUPABASE_URL:'https://session-store.example',SUPABASE_SERVICE_ROLE_KEY:'fixture'};
  const previous = Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
  Object.assign(process.env,env);
  const expiry = Math.floor(Date.now()/1000) + 900;
  const token = capture({jti:contextId,exp:expiry,flx:{jwk:signer.key}});
  const saved: Record<string,unknown>[] = [];
  let captures = 0;
  let databaseEnvironment: 'production' | 'sandbox' | 'unavailable' | null = null;
  let environmentReads = 0;
  globalThis.fetch = async (input,init) => {
    const url = new URL(String(input));
    if (url.hostname === 'merchant-order-token.baelab.net') {
      captures++;
      return Response.json({token,clientLibrary:'https://checkout.baelab.net/sdk.js',
        clientLibraryIntegrity:'sha384-'+createHash('sha384').update('fixture').digest('base64')});
    }
    if (url.hostname === 'apitest.cybersource.com') return Response.json(contextSigner.key);
    assert.equal(url.hostname,'session-store.example');
    switch(url.pathname.split('/').at(-1)) {
      case 'bae_merchant_environment':
        assert.equal(url.searchParams.get('singleton'),'eq.true');
        environmentReads++;
        if (databaseEnvironment === 'unavailable') return Response.json({code:'PGRST205'},{status:404});
        return Response.json(databaseEnvironment ? [{environment:databaseEnvironment}] : []);
      case 'consume_public_rate_limit': return Response.json(true);
      case 'public_ticket_availability':
        return Response.json({salesOpen:true,inventory:[{name:'Class C Maxima',status:'active',remaining:4,available:true}]});
      case 'page_controls': return Response.json([{state:'live'}]);
      case 'payment_sessions':
        saved.push(JSON.parse(String(init?.body)));
        return new Response(null,{status:201});
      default: throw new Error('Unexpected test request.');
    }
  };
  try {
    const {handler:inventory} = await import('../netlify/functions/public-ticket-inventory');
    const {handler:create} = await import('../netlify/functions/create-payment-session');
    const availability = async () => {
      const reply = (await inventory({httpMethod:'GET',headers:{}} as never,{} as never,()=>{}))!;
      return JSON.parse(reply.body!);
    };
    const payload = {ticketType:'Class C Maxima',quantity:1,paymentMethod:'credit_card',targetOrigins:['https://wrong.example']};
    const session = async () => (await create({httpMethod:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)} as never,{} as never,()=>{}))!;
    assert.equal((await availability()).cardPaymentsAvailable,false);
    assert.equal((await session()).statusCode,503);
    assert.equal(captures,0);
    assert.equal(environmentReads,0);
    process.env.ETIHAD_RESULT_VERIFICATION = signer.config;
    for (const marker of [null, 'unavailable', 'production'] as const) {
      databaseEnvironment = marker;
      const current = await availability();
      assert.equal(current.salesOpen,true);
      assert.equal(current.inventory.length,1);
      assert.equal(current.cardPaymentsAvailable,false);
      assert.equal((await session()).statusCode,503);
      assert.equal(captures,0);
    }
    databaseEnvironment = 'sandbox';
    assert.equal((await availability()).cardPaymentsAvailable,true);
    const response = await session();
    assert.equal(response.statusCode,200);
    assert.match(JSON.parse(response.body!).sessionId,/^PS-[A-F0-9]{32}$/);
    assert.equal(captures,1);
    assert.equal(saved[0].bae_context_id,contextId);
    assert.deepEqual(saved[0].bae_result_jwk,contextKey);
    assert.equal(saved[0].bae_environment,'sandbox');
    assert.equal(saved[0].expected_amount,40.49);
    assert.equal(saved[0].expires_at,new Date(expiry*1000).toISOString());
    assert.equal(JSON.stringify(saved).includes(token),false);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key,value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('completion is bound to the original capture’s key and confirmed claim location', () => {
  const profile = resultVerification(signer.config,'sandbox')!;
  assert.ok(profile);
  assert.equal(resultVerification(signer.config,'production'),null);
  assert.equal(resultVerification(JSON.stringify({...signer.settings,transactionClaim:'__proto__.payment'}),'sandbox'),null);
  assert.equal(resultVerification(JSON.stringify({...signer.settings,keys:[signer.key]}),'sandbox'),null);
  assert.deepEqual(verifyBoundResult(sign(claims),profile,contextKey),exampleTransaction);
  const nested = {...signer.settings,transactionClaim:'payment.receipt'};
  assert.deepEqual(verifyBoundResult(sign({...claims,payment:{receipt:exampleTransaction}}),
    resultVerification(JSON.stringify(nested),'sandbox')!,contextKey),exampleTransaction);
  const root = resultVerification(JSON.stringify({environment:'sandbox',transactionClaim:'$'}),'sandbox')!;
  const flat = {id:exampleTransaction.id,...exampleTransaction.details};
  const verifiedFlat = verifyBoundResult(sign(flat),root,contextKey);
  assert.deepEqual(readBaeTransaction(verifiedFlat),readBaeTransaction(exampleTransaction));
  for (const input of [{...claims,iss:'different'}, {...claims,aud:'other'}, {...claims,exp:1}]) {
    assert.throws(()=>verifyBoundResult(sign(input),profile,contextKey));
  }
  const anotherSession = makeBaeSigningFixture('sandbox','other-result-key');
  assert.throws(()=>verifyBoundResult(sign(claims),profile,anotherSession.key));
  assert.throws(()=>verifyBoundResult(sign(claims),profile,{...anotherSession.key,kid:contextKey.kid}));
  assert.throws(()=>verifyBoundResult(jwt.sign(claims,contextSigner.privateKey,{algorithm:'RS256',keyid:signer.key.kid}),profile,contextKey));
  assert.throws(()=>verifyBoundResult(jwt.sign(claims,signer.privateKey,{algorithm:'RS384',keyid:signer.key.kid}),profile,contextKey));
  assert.throws(()=>verifyBoundResult(JSON.stringify({status:'COMPLETED'}),profile,contextKey));
});

test('confirmation endpoint records only bound transaction facts and returns the database decision', async () => {
  const originalFetch = globalThis.fetch;
  const env = {CONTEXT:'deploy-preview',ETIHAD_ENV:'sandbox',ETIHAD_RESULT_VERIFICATION:signer.config,
    SUPABASE_URL:'https://signed-checkout.example',SUPABASE_SERVICE_ROLE_KEY:'fixture-db-key',RATE_LIMIT_SECRET:'fixture-limit'};
  const previous = Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
  Object.assign(process.env,env);
  const recorded: unknown[] = [];
  let outcome = 'paid';
  let savedKey: object | null = null;
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.hostname,'signed-checkout.example');
    switch(url.pathname.split('/').at(-1)) {
      case 'consume_public_rate_limit': return Response.json(true);
      case 'payment_sessions':
        assert.equal(url.searchParams.get('bae_environment'),'eq.sandbox');
        assert.match(url.searchParams.get('select') || '',/bae_result_jwk/);
        return Response.json([{bae_result_jwk:savedKey,consumed_by_order:'fixture-order'}]);
      case 'record_bae_signed_result':
        recorded.push(JSON.parse(String(init?.body)));
        return Response.json(outcome);
      default: throw new Error('Unexpected test request.');
    }
  };
  const confirm = async (signedResult: unknown) => {
    const event = {httpMethod:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},
      body:JSON.stringify({sessionId:'PS-AABBCCDD11223344',signedResult})};
    return (await confirmResult(event as never,{} as never,()=>{}))!;
  };
  try {
    assert.equal((await confirm({status:'COMPLETED'})).statusCode,400);
    assert.equal((await confirm(sign(claims))).statusCode,409);
    savedKey = {...contextSigner.key,kid:signer.key.kid};
    assert.equal((await confirm(sign(claims))).statusCode,422);
    savedKey = contextKey;
    assert.equal(recorded.length,0);
    const approval = await confirm(sign(claims));
    assert.equal(approval.statusCode,200);
    assert.deepEqual(JSON.parse(approval.body!),{paymentStatus:'PAID'});
    assert.deepEqual(recorded,[{p_session_id:'PS-AABBCCDD11223344',p_transaction_id:exampleTransaction.id,
      p_status:'AUTHORIZED',p_response_code:'00',p_approval_code:'AB12CD',p_amount:'40.490',p_currency:'JOD'}]);
    outcome = 'review';
    assert.deepEqual(JSON.parse((await confirm(sign(claims))).body!),{paymentStatus:'PENDING'});
    outcome = 'failed';
    const decline = {...exampleTransaction,details:{status:'DECLINED'}};
    assert.deepEqual(JSON.parse((await confirm(sign({...claims,payment:decline}))).body!),{paymentStatus:'DECLINED'});
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key,value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
