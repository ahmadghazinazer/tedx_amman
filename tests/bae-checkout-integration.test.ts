import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes, webcrypto } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import jwt from 'jsonwebtoken';
import type { Handler } from '@netlify/functions';
import { makeBaeSigningFixture } from './fixtures/bae-signing';
import { createBaeLedger } from './fixtures/bae-ledger';

const encode = (value: string | Uint8Array) => Buffer.from(value).toString('base64url');

async function bankNotification(transaction: object, hmac: Buffer, publicKey: JsonWebKey, traceId: string) {
  // The synthetic bank uses WebCrypto. The actual receiver uses node:crypto.
  const cek = randomBytes(32);
  const iv = randomBytes(12);
  const protectedHeader = encode(JSON.stringify({kid:'mle',alg:'RSA-OAEP-256',enc:'A256GCM'}));
  const rsa = await webcrypto.subtle.importKey('jwk',publicKey,{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
  const aes = await webcrypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const plaintext = JSON.stringify({organizationId:'local-merchant',webhookId:'local-subscription',
    productId:'unifiedCheckout',eventType:'uc.orders.transactionresults',transactionTraceId:traceId,
    payload:{transactionResult:transaction}});
  const wrappedKey = await webcrypto.subtle.encrypt({name:'RSA-OAEP'},rsa,cek);
  const sealed = Buffer.from(await webcrypto.subtle.encrypt(
    {name:'AES-GCM',iv,additionalData:Buffer.from(protectedHeader),tagLength:128},aes,Buffer.from(plaintext)));
  const encData = [protectedHeader,encode(new Uint8Array(wrappedKey)),encode(iv),
    encode(sealed.subarray(0,-16)),encode(sealed.subarray(-16))].join('.');
  const body = JSON.stringify({encData});
  const timestamp = String(Date.now());
  const sig = createHmac('sha256',hmac).update(timestamp+'.'+body).digest('base64');
  return {httpMethod:'POST',headers:{'v-c-signature':`t=${timestamp};keyId=hmac;sig=${sig}`},body};
}

test('a captured checkout, booked seat, signed browser result and encrypted bank callback settle once together', async () => {
  const db = new PGlite();
  const originalFetch = globalThis.fetch;
  const context = makeBaeSigningFixture('production','capture-signer');
  const result = makeBaeSigningFixture('production','checkout-result');
  const mle = makeBaeSigningFixture('production','mle');
  const hmac = randomBytes(32);
  const env = {CONTEXT:'production',ETIHAD_ENV:'production',ETIHAD_AUTH_TOKEN:'fixture-token',
    ETIHAD_CHECKOUT_ENABLED:'true',ALLOWED_ORIGIN:'https://tickets.example.test',
    SUPABASE_URL:'https://db.example.test',SUPABASE_SERVICE_ROLE_KEY:'fixture-db',RATE_LIMIT_SECRET:'fixture-limit',
    BAE_WEBHOOK_ORGANIZATION_ID:'local-merchant',BAE_WEBHOOK_SUBSCRIPTION_ID:'local-subscription',
    BAE_WEBHOOK_SIGNATURE_KEY_ID:'hmac',BAE_WEBHOOK_SIGNATURE_KEY_B64:hmac.toString('base64'),
    BAE_WEBHOOK_MLE_KEY_ID:'mle',BAE_WEBHOOK_PRIVATE_KEY_B64:Buffer.from(mle.privateKey.export({type:'pkcs8',format:'pem'})).toString('base64'),
    ETIHAD_RESULT_VERIFICATION:JSON.stringify({environment:'production',transactionClaim:'payment'})};
  const previousEnv = Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
  Object.assign(process.env,env);
  const approved = {id:'7950000000000000000001',details:{status:'AUTHORIZED',
    submitTimeUtc:new Date().toISOString(),processorInformation:{responseCode:'00',approvalCode:'AB12CD'},
    orderInformation:{amountDetails:{authorizedAmount:'40.490',currency:'JOD'}}}};
  const expiry = Math.floor(Date.now()/1000)+900;
  const captureJwt = jwt.sign({exp:expiry,jti:'fixture-production-capture',flx:{jwk:result.key}},context.privateKey,
    {algorithm:'RS256',keyid:context.key.kid});
  try {
    await createBaeLedger(db);
    // Provide transport only. The app handlers and PostgreSQL payment routines do the processing.
    globalThis.fetch = async (input,init) => {
      const url = new URL(String(input));
      if (url.hostname === 'merchant-order-token.bankaletihad.com') {
        assert.deepEqual(JSON.parse(String(init?.body)),{targetOrigins:[env.ALLOWED_ORIGIN],totalAmount:'40.490',currency:'JOD',withDecode:true});
        return Response.json({token:captureJwt,clientLibrary:'https://up.cybersource.com/sdk.js',
          clientLibraryIntegrity:'sha384-'+createHash('sha384').update('sdk').digest('base64')});
      }
      if (url.hostname === 'api.cybersource.com') {
        assert.equal(url.pathname,'/flex/v2/public-keys/capture-signer');
        return Response.json(context.key);
      }
      assert.equal(url.hostname,'db.example.test','every HTTP call must use the synthetic transport');
      const path = url.pathname.split('/').at(-1)!;
      if (path==='consume_public_rate_limit') return Response.json(true);
      if (path==='public_ticket_availability') return Response.json({salesOpen:true,inventory:[{name:'Class C Maxima',status:'active',remaining:2,available:true}]});
      if (path==='page_controls') return Response.json([{state:'live'}]);
      if (path==='bae_merchant_environment') return Response.json((await db.query('SELECT environment FROM bae_merchant_environment WHERE singleton')).rows);
      if (path==='payment_sessions') {
        if (!init?.body) {
          const sid=url.searchParams.get('session_id')?.slice(3);
          const mode=url.searchParams.get('bae_environment')?.slice(3);
          return Response.json((await db.query('SELECT consumed_by_order,bae_result_jwk FROM payment_sessions WHERE session_id=$1 AND bae_environment=$2',[sid,mode])).rows);
        }
        const fields = 'session_id,status,expected_amount,currency,quantity,payment_method,ticket_type,expires_at,bae_environment,bae_context_id,bae_result_jwk';
        await db.query('INSERT INTO payment_sessions ('+fields+') SELECT '+fields+' FROM jsonb_populate_record(NULL::payment_sessions,$1)',[init.body]);
        return new Response(null,{status:201});
      }
      assert.ok(['record_bae_signed_result','store_bae_webhook','reconcile_bae_payment'].includes(path),path);
      const args = Object.entries(JSON.parse(String(init?.body)));
      const named = args.map(([name],index)=>{
        assert.match(name,/^p_[a-z_]+$/);
        return name+' => $'+(index+1);
      });
      const query = await db.query<{outcome:unknown}>('SELECT '+path+'('+named.join(',')+') AS outcome',args.map(([,value])=>value));
      return Response.json(query.rows[0].outcome);
    };
    const {handler:create} = await import('../netlify/functions/create-payment-session');
    const {handler:confirm} = await import('../netlify/functions/confirm-payment-result');
    const {handler:notify} = await import('../netlify/functions/cybersource-webhook');
    const post = async (handler:Handler,body:object,contentType='application/json') => {
      const event = {httpMethod:'POST',headers:{'content-type':contentType},body:JSON.stringify(body)};
      const reply = (await handler(event as never,{} as never,()=>{}))!;
      assert.equal(reply.statusCode,200,reply.body);
      return JSON.parse(reply.body!);
    };
    const {sessionId} = await post(create,{ticketType:'Class C Maxima',quantity:1,paymentMethod:'credit_card'});
    // The seat reservation is the input to settlement; its purchase RPC has its own concurrency coverage.
    await db.query("INSERT INTO orders(id,payment_status,payment_method,net_amount,ticket_qty) VALUES ('TEDX-LOCAL','PENDING','credit_card',40.490,1)");
    await db.query("INSERT INTO tickets(order_id,email,status,payment_status,issue_type,ticket_type) VALUES ('TEDX-LOCAL','guest@example.test','VALID','PENDING','purchased','Class C Maxima')");
    await db.query("UPDATE payment_sessions SET consumed_by_order='TEDX-LOCAL',consumed_at=now(),status='COMPLETED' WHERE session_id=$1",[sessionId]);
    const signedResult = jwt.sign({payment:approved},result.privateKey,{algorithm:'RS256',keyid:result.key.kid});
    const submit = () => post(confirm,{sessionId,signedResult},'text/plain;charset=UTF-8');
    const notification = await bankNotification(approved,hmac,mle.key,'trace-local-charge');
    assert.deepEqual(await submit(),{paymentStatus:'PENDING'});
    const countJobs = async () => (await db.query<{total:number}>('SELECT count(*)::int AS total FROM email_delivery_jobs')).rows[0].total;
    assert.equal(await countJobs(),0);
    assert.equal((await notify(notification as never)).statusCode,200);
    assert.deepEqual(await submit(),{paymentStatus:'PAID'});
    assert.equal((await notify(notification as never)).statusCode,200);
    assert.equal(await countJobs(),1);
    const {rows} = await db.query('SELECT o.payment_reference,o.payment_status AS booking,t.payment_status AS seat,j.recipient FROM orders o JOIN tickets t ON t.order_id=o.id JOIN email_delivery_jobs j ON j.context->>\'ticketId\'=t.id::text');
    assert.deepEqual(rows,[{payment_reference:approved.id,booking:'PAID',seat:'PAID',recipient:'guest@example.test'}]);
    const decline = {id:approved.id,details:{status:'DECLINED',processorInformation:{responseCode:'51'}}};
    const contradictory = await bankNotification(decline,hmac,mle.key,'trace-conflicting-decline');
    assert.equal((await notify(contradictory as never)).statusCode,200);
    const ledger = await db.query<{review_reason:string}>('SELECT review_reason FROM bae_transactions WHERE transaction_id=$1',[approved.id]);
    assert.match(ledger.rows[0].review_reason,/conflicting notifications/i);
    assert.equal(await countJobs(),1);
  } finally {
    globalThis.fetch = originalFetch;
    for(const [key,value] of Object.entries(previousEnv)) {
      if (value===undefined) delete process.env[key]; else process.env[key]=value;
    }
    await db.close();
  }
});
