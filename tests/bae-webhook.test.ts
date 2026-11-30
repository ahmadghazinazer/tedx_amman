import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { constants, createCipheriv, createHmac, generateKeyPairSync, publicEncrypt, randomBytes } from 'node:crypto';
import { createBaeLedger } from './fixtures/bae-ledger';
import { PGlite } from '@electric-sql/pglite';
import { readBaeNotification, webhookKeysReady, WebhookError } from '../netlify/shared/bae-webhook';

const keys = generateKeyPairSync('rsa',{modulusLength:2048});
const hmacKey = randomBytes(32);
const env = {
  BAE_WEBHOOK_ORGANIZATION_ID:'fixture-org', BAE_WEBHOOK_SUBSCRIPTION_ID:'fixture-subscription',
  BAE_WEBHOOK_SIGNATURE_KEY_ID:'fixture-hmac', BAE_WEBHOOK_SIGNATURE_KEY_B64:hmacKey.toString('base64'),
  BAE_WEBHOOK_MLE_KEY_ID:'fixture-cert', BAE_WEBHOOK_PRIVATE_KEY_B64:Buffer.from(keys.privateKey.export({format:'pem',type:'pkcs8'})).toString('base64'),
};
const transactionResult = {
  id:'TX-1',details:{status:'AUTHORIZED',submitTimeUtc:'2026-10-19T09:53:12Z',processorInformation:{responseCode:'00',approvalCode:'AB12CD'},
    orderInformation:{amountDetails:{authorizedAmount:'40.185',currency:'JOD'}}},
};
const message = {organizationId:'fixture-org',webhookId:'fixture-subscription',productId:'unifiedCheckout',
  eventType:'uc.orders.transactionresults',transactionTraceId:'trace-1',payload:{transactionResult}};
const expected = {transactionId:'TX-1',status:'AUTHORIZED',responseCode:'00',approvalCode:'AB12CD',amount:'40.185',currency:'JOD',
  traceId:'trace-1',submitTime:'2026-10-19T09:53:12.000Z'};
function signature(raw:Buffer, timestamp = String(Date.now())) {
  return 't='+timestamp+';keyId=fixture-hmac;sig='+createHmac('sha256',hmacKey).update(timestamp+'.').update(raw).digest('base64');
}
function encrypted(fields:Record<string,unknown>={}, plaintext:object=message) {
  const header = Buffer.from(JSON.stringify({kid:'fixture-cert',alg:'RSA-OAEP-256',enc:'A256GCM',...fields})).toString('base64url');
  const cek=randomBytes(32), iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',cek,iv);
  cipher.setAAD(Buffer.from(header,'ascii'));
  const content=Buffer.concat([cipher.update(JSON.stringify(plaintext)),cipher.final()]);
  const wrapped=publicEncrypt({key:keys.publicKey,oaepHash:'sha256',padding:constants.RSA_PKCS1_OAEP_PADDING},cek);
  return [header,wrapped.toString('base64url'),iv.toString('base64url'),content.toString('base64url'),cipher.getAuthTag().toString('base64url')].join('.');
}
function decrypt(jwe:string) {
  const raw=Buffer.from(JSON.stringify({encData:jwe}));
  return readBaeNotification(raw,signature(raw),env);
}
test('Business Center ping verifies the exact signed bytes, key ID and padded signature',()=>{
  const raw=Buffer.from('{ "payload": {} }\n');
  const sig=signature(raw);
  assert.equal(readBaeNotification(raw,sig,env),null);
  for(const invalid of [undefined,sig.replace('fixture-hmac','other'),sig+';t=discarded',sig.replace('sig=','sig=AA')]) {
    assert.throws(()=>readBaeNotification(raw,invalid,env),e=>e instanceof WebhookError && e.status===401);
  }
  assert.throws(()=>readBaeNotification(Buffer.from(raw.toString().trim()),sig,env),{status:401});
  assert.throws(()=>readBaeNotification(raw,sig,{...env,BAE_WEBHOOK_SIGNATURE_KEY_B64:''}),{status:503});
});
test('real, authenticated notifications require the registered RSA-OAEP-256 / A256GCM key and tag',()=>{
  assert.deepEqual(decrypt(encrypted()),expected);
  assert.equal(decrypt(encrypted({}, {payload:{}})),null);
  for(const options of [{kid:'wrong'},{alg:'RSA1_5'},{enc:'A128GCM'},{zip:'DEF'}]) {
    assert.throws(()=>decrypt(encrypted(options)),{status:503});
  }
  const broken=encrypted().split('.'); broken[4]=randomBytes(16).toString('base64url');
  assert.throws(()=>decrypt(broken.join('.')),{status:503});
  const plain=Buffer.from(JSON.stringify({payload:{transactionResult}}));
  assert.throws(()=>readBaeNotification(plain,signature(plain),env),{status:400});
});

test('only current millisecond signatures are accepted, with a bounded retry window',()=>{
  const now = 1788888888000;
  const raw=Buffer.from('{}');
  const verify=(stamp:string)=>readBaeNotification(raw,signature(raw,stamp),env,now);
  for(const stamp of [now,now-600_000,now+600_000]) assert.equal(verify(String(stamp)),null);
  for(const stamp of [String(now-600_001),String(now+600_001),'1788888888','not-a-date']) assert.throws(()=>verify(stamp),{status:401});
  const padded={...env,BAE_WEBHOOK_SIGNATURE_KEY_B64:'  "'+env.BAE_WEBHOOK_SIGNATURE_KEY_B64+'"  '};
  assert.equal(readBaeNotification(raw,signature(raw,String(now)),padded,now),null);
});

test('merchant, product, event, subscription and delivery identifier come from the authenticated body',()=>{
  for(const fields of [{organizationId:'another-org'},{webhookId:'another-subscription'}, {eventType:'another-event'},
    {productId:'another-product'},{transactionTraceId:''}]) assert.throws(()=>decrypt(encrypted({},{...message,...fields})),{status:400});
  const result={...transactionResult,status:'AUTHORIZED',details:{...transactionResult.details,id:'TX-1',status:undefined}};
  assert.deepEqual(decrypt(encrypted({},{...message,organizationId:' fixture-org ',payload:{transactionResult:result}})),expected);
  const conflicting={...result,details:{...result.details,id:'TX-2'}};
  assert.throws(()=>decrypt(encrypted({},{...message,payload:{transactionResult:conflicting}})),{status:400});
  const absentApproval = {...result,details:{...result.details,processorInformation:{responseCode:'00'}}};
  assert.equal(decrypt(encrypted({},{...message,payload:{transactionResult:absentApproval}}))?.approvalCode,null);
  const noTime = {...result,details:{...result.details,submitTimeUtc:undefined}};
  assert.equal(decrypt(encrypted({},{...message,payload:{transactionResult:noTime}}))?.submitTime,null);
  const badJson=Buffer.from('{');
  assert.throws(()=>readBaeNotification(badJson,signature(badJson),env),{status:400});
});

test('production readiness requires usable secrets and in-flight deliveries can use the previous certificate',()=>{
  assert.equal(webhookKeysReady(env),true);
  assert.equal(webhookKeysReady({...env,BAE_WEBHOOK_PRIVATE_KEY_B64:'invalid'}),false);
  assert.equal(webhookKeysReady({...env,BAE_WEBHOOK_SIGNATURE_KEY_B64:''}),false);
  const next=generateKeyPairSync('rsa',{modulusLength:2048});
  const rotated={...env,BAE_WEBHOOK_MLE_KEY_ID:'next-cert',
    BAE_WEBHOOK_PRIVATE_KEY_B64:Buffer.from(next.privateKey.export({format:'pem',type:'pkcs8'})).toString('base64'),
    BAE_WEBHOOK_PREVIOUS_MLE_KEY_ID:env.BAE_WEBHOOK_MLE_KEY_ID,BAE_WEBHOOK_PREVIOUS_PRIVATE_KEY_B64:env.BAE_WEBHOOK_PRIVATE_KEY_B64};
  assert.equal(webhookKeysReady(rotated),true);
  const raw=Buffer.from(JSON.stringify({encData:encrypted()}));
  assert.deepEqual(readBaeNotification(raw,signature(raw),rotated),expected);
});

const db = new PGlite();
before(() => createBaeLedger(db));
after(() => db.close());

async function reserve(id: string, environment = 'production', amount = '40.185', time = new Date()) {
  await db.query("INSERT INTO orders(id,payment_status,payment_method,net_amount,ticket_qty) VALUES ($1,'PENDING','credit_card',$2,2)",[id,amount]);
  await db.query("INSERT INTO tickets(order_id,email,status,payment_status,issue_type,ticket_type) SELECT $1,'buyer@example.test','VALID','PENDING','purchased','Class C Maxima' FROM generate_series(1,2)",[id]);
  const jwk={kty:'RSA',kid:id,n:Buffer.from(id).toString('base64url'),e:'AQAB'};
  await db.query(`INSERT INTO payment_sessions(session_id,status,consumed_by_order,expected_amount,currency,quantity,payment_method,
    ticket_type,bae_environment,bae_context_id,bae_result_jwk,consumed_at)
    VALUES ($1,'COMPLETED',$1,$2,'JOD',2,'credit_card','Class C Maxima',$3,$1,$4,$5)`, [id,amount,environment,jwk,time]);
}
type Facts = [string,string|null,string|null,string|null,string|null];
const approval: Facts = ['AUTHORIZED','00','40.185','JOD','ABC123'];
const decline: Facts = ['DECLINED','51',null,null,null];
async function submit(session: string, txn: string, facts: Facts = approval) {
  return (await db.query<{state: string}>('SELECT record_bae_signed_result($1,$2,$3,$4,$5,$6,$7) AS state',[session,txn,...facts])).rows[0].state;
}
async function store(txn: string, facts: Facts = approval, trace = txn+'-delivery', at: Date | null = new Date()) {
  return (await db.query<{stored: boolean}>('SELECT store_bae_webhook($1,$2,$3,$4,$5,$6,$7,$8) AS stored',[txn,...facts,trace,at])).rows[0].stored;
}
async function processPending() {
  return (await db.query<{n:number}>('SELECT process_bae_webhook_backlog() AS n')).rows[0].n;
}
async function state(order: string) {
  return (await db.query<{payment_status:string}>('SELECT payment_status FROM orders WHERE id=$1',[order])).rows[0].payment_status;
}
async function deliveryCount(order: string) {
  return (await db.query<{count:number}>("SELECT count(*)::int AS count FROM email_delivery_jobs WHERE context->>'orderId'=$1",[order])).rows[0].count;
}
async function manual(txn: string, order: string, proof = 'BANK-CASE-12345') {
  return (await db.query<{result:string}>('SELECT confirm_bae_booking_match($1,$2,$3) AS result',[txn,order,proof])).rows[0].result;
}
test('webhook before browser binds to exactly one order, deduplicates trace IDs and never reissues a ticket', async () => {
  await reserve('webhook-first');
  assert.equal(await store('tx-first'),true);
  assert.equal(await store('tx-first'),false);
  assert.equal(await processPending(),1);
  assert.equal(await state('webhook-first'),'PENDING');
  assert.equal(await submit('webhook-first','tx-first'),'paid');
  assert.equal(await store('tx-first',approval,'retry-with-a-new-trace'),true);
  await processPending();
  assert.equal(await submit('webhook-first','tx-first'),'paid');
  assert.equal(await deliveryCount('webhook-first'),2);
  assert.equal((await db.query("SELECT 1 FROM audit_logs WHERE entity_id='webhook-first'")).rows.length,1);
  assert.equal((await db.query("SELECT 1 FROM tickets WHERE order_id='webhook-first' AND payment_status='PAID'")).rows.length,2);
  await reserve('conflicting-reservation');
  assert.equal(await submit('conflicting-reservation','tx-first'),'review');
  assert.equal(await submit('webhook-first','other-charge'),'review');
  assert.equal(await submit('webhook-first','other-charge'),'review');
  assert.equal(await state('conflicting-reservation'),'PENDING');
  assert.equal((await db.query("SELECT 1 FROM bae_binding_conflicts WHERE transaction_id IN ('tx-first','other-charge')")).rows.length,2);
});
test('browser approval holds seats until the matching webhook, even beyond original session expiry',async()=>{
  await reserve('browser-first');
  assert.equal(await submit('browser-first','tx-browser-first'),'pending');
  await db.exec("UPDATE payment_sessions SET expires_at=now()-interval '1 hour' WHERE session_id='browser-first'");
  await processPending();
  assert.equal(await state('browser-first'),'PENDING');
  assert.equal(await deliveryCount('browser-first'),0);
  await store('tx-browser-first'); await processPending();
  assert.equal(await state('browser-first'),'PAID');
  assert.equal(await deliveryCount('browser-first'),2);
});
test('webhook requires approval code, successful response, exact amount and currency for admission',async()=>{
  const invalid: Facts[] = [
    ['AUTHORIZED','00','40.18','JOD','ABC123'],['AUTHORIZED','00','40.185','USD','ABC123'],
    ['AUTHORIZED','10','40.185','JOD','ABC123'],['AUTHORIZED','00','-40.185','JOD','ABC123'],
    ['AUTHORIZED','00','40.185','JOD',null],['AUTHORIZED','00','40.185','JOD',' '],
    ['PARTIAL_AUTHORIZED','00','40.185','JOD','ABC123'],['COMPLETED','00','40.185','JOD','ABC123'],
    ['DECLINED','00',null,null,null],['DECLINED',null,null,null,null],
  ];
  for(const [i,facts] of invalid.entries()){
    const id='invalid-bank-'+i; await reserve(id);
    assert.equal(await submit(id,id),'pending');
    await store(id,facts);await processPending();
    assert.equal(await state(id),'PENDING');assert.equal(await deliveryCount(id),0);
    assert.equal((await db.query('SELECT review_reason FROM bae_transactions WHERE transaction_id=$1',[id])).rows[0].review_reason,
      'Bank status, approval code, processor response, amount or currency requires review');
  }
});
test('signed result with a missing or discrepant amount or currency cannot bind an approval',async()=>{
  for(const [i,[amount,currency]] of [[null,'JOD'],['40.185',null],['40.185','USD'],['40.184','JOD']].entries()) {
    const id='invalid-binding-'+i;await reserve(id);await store(id);
    assert.equal(await submit(id,id,['AUTHORIZED','00',amount,currency,'ABC123']),'review');
    assert.equal((await db.query('SELECT session_id FROM bae_transactions WHERE transaction_id=$1',[id])).rows[0].session_id,null);
    assert.equal(await state(id),'PENDING');
  }
});
test('authoritative webhook wins a signed disagreement and preserves the conflict for review',async()=>{
  await reserve('signed-approval');await submit('signed-approval','tx-decline');
  await store('tx-decline',decline);await processPending();
  assert.equal(await state('signed-approval'),'FAILED');assert.equal(await deliveryCount('signed-approval'),0);
  await reserve('signed-decline');assert.equal(await submit('signed-decline','tx-approve',decline),'pending');
  await store('tx-approve');await processPending();
  assert.equal(await state('signed-decline'),'PAID');assert.equal(await deliveryCount('signed-decline'),2);
  assert.equal((await db.query("SELECT 1 FROM bae_transactions WHERE transaction_id IN ('tx-approve','tx-decline') AND review_reason IS NOT NULL")).rows.length,2);
});
test('delayed pending notifications and refunds cannot reopen or reissue already settled orders',async()=>{
  await reserve('pending-update');
  await store('tx-transitions',['PENDING',null,null,null,null]);await submit('pending-update','tx-transitions');
  await store('tx-transitions',approval,'transitions-final');await processPending();
  await store('tx-transitions',['PENDING',null,null,null,null],'transitions-late');await processPending();
  assert.equal(await state('pending-update'),'PAID');assert.equal(await deliveryCount('pending-update'),2);
  await db.exec("UPDATE orders SET payment_status='REFUNDED' WHERE id='pending-update'");
  await store('tx-transitions',approval,'transitions-again');await processPending();
  assert.equal(await state('pending-update'),'REFUNDED');assert.equal(await deliveryCount('pending-update'),2);
});
test('scheduled reconciliation exposes precise, ambiguous and absent candidates without inferring a booking',async()=>{
  const payment=new Date(Date.now()-3600000),amount='25.000';
  const twoMinutesBefore=new Date(payment.getTime()-120000);
  const candidates=async(txn:string)=>(await db.query<{candidate_order_ids:string[]}>('SELECT candidate_order_ids FROM bae_unmatched_review WHERE transaction_id=$1',[txn])).rows[0]?.candidate_order_ids;
  await reserve('outside-window','production',amount,new Date(payment.getTime()-31*60000));
  await reserve('after-payment','production',amount,new Date(payment.getTime()+1));
  await reserve('other-currency','production',amount,twoMinutesBefore);
  await db.exec("UPDATE payment_sessions SET currency='USD' WHERE session_id='other-currency'");
  await reserve('candidate-one','production',amount,twoMinutesBefore);
  const facts:Facts=['AUTHORIZED','00',amount,'JOD','AUTH01'];
  await store('tx-candidates',facts,'delayed-notification',payment);
  await processPending();
  assert.deepEqual(await candidates('tx-candidates'),['candidate-one']);
  assert.equal(await state('candidate-one'),'PENDING');assert.equal(await deliveryCount('candidate-one'),0);
  await reserve('candidate-two','production',amount,twoMinutesBefore);
  assert.deepEqual(await candidates('tx-candidates'),['candidate-one','candidate-two']);
  const stale=await db.query("SELECT order_id FROM bae_pending_review WHERE order_id LIKE 'candidate-%' ORDER BY order_id");
  assert.deepEqual(stale.rows.map(r=>r.order_id),['candidate-one','candidate-two']);
  await store('no-time',facts,'missing-bank-time',null);
  assert.deepEqual(await candidates('no-time'),[]);
  await store('no-match',['AUTHORIZED','00','999.123','JOD','AUTH02']);
  assert.deepEqual(await candidates('no-match'),[]);
  const counts=(await db.query<{counts:Record<string,number>}>('SELECT bae_reconciliation_counts() AS counts')).rows[0].counts;
  assert.ok(counts.unmatched>=3);assert.ok(counts.pending_over_15m>=2);
  assert.ok(counts.no_candidate>=2);assert.ok(counts.multiple_candidates>=1);
  assert.equal(counts.no_candidate+counts.one_candidate+counts.multiple_candidates,counts.unmatched);
  await assert.rejects(manual('tx-candidates','candidate-two',''),/reference/);
  await assert.rejects(manual('no-match','candidate-two'),/ineligible/);
  assert.equal(await manual('tx-candidates','candidate-two'),'paid');
  assert.equal(await manual('tx-candidates','candidate-two'),'paid');
  assert.equal(await candidates('tx-candidates'),undefined);
  assert.equal(await state('candidate-one'),'PENDING');assert.equal(await deliveryCount('candidate-two'),2);
  assert.equal((await db.query("SELECT 1 FROM audit_logs WHERE action='BAE_BOOKING_MATCH_VERIFIED' AND entity_id='candidate-two'")).rows.length,1);
  assert.equal(await submit('candidate-one','tx-candidates',facts),'review');
});
test('environment isolation, unique per-context public keys and an isolated sandbox checkout',async()=>{
  const jwk=(await db.query("SELECT bae_result_jwk FROM payment_sessions WHERE session_id='browser-first'")).rows[0].bae_result_jwk;
  await assert.rejects(db.query("INSERT INTO payment_sessions(session_id,bae_environment,bae_context_id,bae_result_jwk) VALUES ('other-key','production','other-context',$1)",[jwk]),/unique/i);
  await assert.rejects(db.query("INSERT INTO payment_sessions(session_id,bae_environment,bae_context_id,bae_result_jwk) VALUES ('private-key','production','private-context',$1)",[{...jwk as object,d:'private'}]),/check constraint/i);
  await db.exec('SET ROLE service_role');
  try {
    await assert.rejects(db.query("UPDATE bae_merchant_environment SET environment='sandbox'"));
    await assert.rejects(db.query("INSERT INTO payment_sessions(session_id,bae_environment) VALUES('cross-mode','sandbox')"),/environment mismatch/);
    await assert.rejects(manual('tx-candidates','candidate-two'),/permission denied/);
  } finally {await db.exec('RESET ROLE');}
  await db.exec("UPDATE bae_merchant_environment SET environment='sandbox' WHERE singleton");
  try {
    await assert.rejects(store('sandbox-webhook'),/environment mismatch/);
    await assert.rejects(submit('browser-first','wrong-environment'),/environment mismatch/);
    assert.equal(await processPending(),0);
    await reserve('sandbox-order','sandbox');assert.equal(await submit('sandbox-order','sandbox-only'),'paid');
    assert.equal(await deliveryCount('sandbox-order'),0);
  } finally {await db.exec("UPDATE bae_merchant_environment SET environment='production' WHERE singleton");}
});
test('an authenticated final webhook can add missing approval evidence while contradictory receipts remain available for review',async()=>{
  await reserve('supplement');await submit('supplement','tx-supplement');
  await store('tx-supplement',['AUTHORIZED','00','40.185','JOD',null]);await processPending();
  assert.equal(await state('supplement'),'PENDING');
  await store('tx-supplement',approval,'more-evidence');await processPending();
  assert.equal(await state('supplement'),'PAID');
  await store('tx-supplement',decline,'contradictory-event');await processPending();
  assert.equal((await db.query("SELECT facts->>'status' AS status FROM bae_webhook_deliveries WHERE trace_id='contradictory-event'")).rows[0].status,'DECLINED');
  assert.match(String((await db.query("SELECT review_reason FROM bae_transactions WHERE transaction_id='tx-supplement'")).rows[0].review_reason),/Conflicting notifications/);
  assert.equal(await deliveryCount('supplement'),2);
});
test('legacy provisional admission is closed when the authoritative webhook declines it',async()=>{
  await reserve('legacy-paid');
  await db.exec(`UPDATE orders SET payment_status='PAID',payment_reference='tx-legacy' WHERE id='legacy-paid';
    UPDATE tickets SET payment_status='PAID' WHERE order_id='legacy-paid';
    INSERT INTO bae_transactions(environment,transaction_id,session_id,signed_result,applied_outcome)
    VALUES('production','tx-legacy','legacy-paid','{"status":"AUTHORIZED","code":"00","amount":40.185,"currency":"JOD"}','paid');`);
  await store('tx-legacy',decline);await processPending();
  assert.equal(await state('legacy-paid'),'FAILED');
  assert.equal((await db.query("SELECT 1 FROM tickets WHERE order_id='legacy-paid' AND payment_status='PAID'")).rows.length,0);
  assert.equal(await deliveryCount('legacy-paid'),0);
});
test('queue insertion failure rolls back settlement, binding and ticket changes',async()=>{
  await reserve('rollback');await store('tx-rollback');
  await db.exec("ALTER TABLE email_delivery_jobs ADD CONSTRAINT simulate_enqueue_failure CHECK(context->>'orderId'<>'rollback')");
  await assert.rejects(submit('rollback','tx-rollback'));
  await db.exec("ALTER TABLE email_delivery_jobs DROP CONSTRAINT simulate_enqueue_failure");
  assert.equal(await state('rollback'),'PENDING');
  assert.equal((await db.query("SELECT 1 FROM audit_logs WHERE entity_id='rollback'")).rows.length,0);
  assert.equal(await submit('rollback','tx-rollback'),'paid');
});
test('anonymous and browser roles cannot read candidates, deliver notifications or link reservations',async()=>{
  for(const role of ['anon','authenticated']){
    await db.exec('SET ROLE '+role);
    try {
      for(const table of ['bae_transactions','bae_binding_conflicts','bae_webhook_deliveries','bae_unmatched_review','bae_pending_review']) {
        await assert.rejects(db.query('SELECT * FROM '+table));
      }
      await assert.rejects(db.query('SELECT bae_reconciliation_counts()'));
      await assert.rejects(submit('browser-first','tx-browser-first'));
      await assert.rejects(store('forbidden'));await assert.rejects(processPending());
      await assert.rejects(manual('tx-candidates','candidate-two'));
    } finally {await db.exec('RESET ROLE');}
  }
});

test('Cloudflare runtime verifies encrypted delivery and requires durable storage before ACK',async()=>{
  const {build}=await import('esbuild');
  const {Miniflare,convertV4MiniflareOptions}=await import('miniflare');
  const bundle=await build({
    stdin:{contents:`
      import { handler } from './netlify/functions/cybersource-webhook.ts';
      export default { async fetch(request, env, context) {
        const raw = await request.arrayBuffer();
        const result = await handler({httpMethod:request.method,headers:Object.fromEntries(request.headers),
          isBase64Encoded:true,body:Buffer.from(raw).toString('base64')},context);
        return new Response(result.body,{status:result.statusCode});
      }}`, resolveDir:process.cwd()},
    bundle:true,platform:'node',target:'es2022',format:'esm',write:false,minify:true,
  });
  let storageOk=false;
  let firstDelivery=true;
  const rpcs:string[]=[];
  const mf=new Miniflare(convertV4MiniflareOptions({
    modules:true,script:bundle.outputFiles[0].text,compatibilityDate:'2026-10-10',compatibilityFlags:['nodejs_compat'],
    bindings:{...env,CONTEXT:'production',ETIHAD_ENV:'production',SUPABASE_URL:'https://mock.example.test',SUPABASE_SERVICE_ROLE_KEY:'fixture'},
    outboundService:async(req:Request)=>{
      const url=new URL(req.url);assert.equal(url.host,'mock.example.test');
      const rpc=url.pathname.split('/').at(-1)!;rpcs.push(rpc);
      if(rpc==='store_bae_webhook'){
        assert.deepEqual(await req.json(),{p_transaction_id:'TX-1',p_status:'AUTHORIZED',p_response_code:'00',p_amount:'40.185',p_currency:'JOD',p_approval_code:'AB12CD',p_trace_id:'trace-1',p_submit_time:'2026-10-19T09:53:12.000Z'});
        if (!storageOk) return Response.json({message:'unavailable'},{status:400});
        const fresh=firstDelivery;firstDelivery=false;return Response.json(fresh);
      }
      if(rpc==='quarantine_bae_notification'){
        const saved=await req.json() as {p_ciphertext:string};
        assert.equal(saved.p_ciphertext.split('.').length,5);return Response.json(null);
      }
      assert.equal(rpc,'reconcile_bae_payment');return Response.json('pending');
    },
  }));
  const raw=Buffer.from(JSON.stringify({encData:encrypted()}));
  const post=async()=>mf.dispatchFetch('https://local.example.test/webhooks/cybersource',{method:'POST',headers:{'v-c-signature':signature(raw)},body:raw});
  try{
    const failed=await post();assert.equal(failed.status,503);
    storageOk=true;
    const retried=await post();assert.equal(retried.status,200);
    assert.equal((await post()).status,200);
    const badKey=Buffer.from(JSON.stringify({encData:encrypted({kid:'rotated-away'})}));
    assert.equal((await mf.dispatchFetch('https://local.example.test/webhooks/cybersource',{method:'POST',
      headers:{'v-c-signature':signature(badKey)},body:badKey})).status,503);
    assert.equal((await mf.dispatchFetch('https://local.example.test/webhooks/cybersource',{method:'POST',body:badKey})).status,401);
    assert.deepEqual(rpcs,['store_bae_webhook','store_bae_webhook','reconcile_bae_payment','store_bae_webhook','quarantine_bae_notification']);
  }finally{await mf.dispose();}
});
