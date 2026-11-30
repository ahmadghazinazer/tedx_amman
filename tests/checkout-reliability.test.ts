import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { allocateTicketAmounts } from '../netlify/shared/ticket-checkout';
import { assertTicketAvailability } from '../netlify/shared/ticket-availability';
import { makeBaeSigningFixture } from './fixtures/bae-signing';
import type { SupabaseClient } from '@supabase/supabase-js';

const db = new PGlite();
before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE public.page_controls(path text PRIMARY KEY, state text);
    GRANT SELECT,UPDATE ON public.page_controls TO service_role;
    CREATE TABLE site_settings(id INT,coming_soon_mode BOOLEAN,status_ticket_sales TEXT);
    INSERT INTO site_settings VALUES(1,false,'OPEN');
    CREATE TABLE ticket_inventory(ticket_type TEXT PRIMARY KEY,total_capacity INT,reserved INT DEFAULT 0,visibility TEXT DEFAULT 'public',status TEXT DEFAULT 'active',start_at TIMESTAMPTZ,end_at TIMESTAMPTZ);
    INSERT INTO ticket_inventory(ticket_type,total_capacity) VALUES('Class C Maxima',3);
    CREATE TABLE promo_codes(id UUID PRIMARY KEY,status TEXT DEFAULT 'active',start_at TIMESTAMPTZ,end_at TIMESTAMPTZ,discount_type TEXT,discount_value NUMERIC,current_uses INT DEFAULT 0,quantity_used INT DEFAULT 0,max_uses INT,quantity_limit INT,max_uses_per_email INT,allowed_ticket_types JSONB);
    CREATE TABLE orders(id TEXT PRIMARY KEY,buyer_name TEXT NOT NULL,buyer_email TEXT NOT NULL,buyer_phone TEXT,ticket_qty INT,base_cost NUMERIC,promo_code_id UUID REFERENCES promo_codes(id),discount_amount NUMERIC,service_charge NUMERIC,net_amount NUMERIC,payment_method TEXT,payment_status TEXT,cliq_alias TEXT,delivery_address TEXT,notes TEXT,paid_at TIMESTAMPTZ);
    CREATE TABLE tickets(id UUID PRIMARY KEY,full_name TEXT NOT NULL,email TEXT NOT NULL,phone_number TEXT,sex TEXT,age INT,ticket_type TEXT,status TEXT,order_id TEXT REFERENCES orders(id),payment_status TEXT,issue_type TEXT,price_original NUMERIC,final_amount NUMERIC);
    CREATE TABLE payment_sessions(session_id TEXT PRIMARY KEY,status TEXT,expires_at TIMESTAMPTZ,expected_amount NUMERIC,ticket_type TEXT,quantity INT,payment_method TEXT,promo_code_id UUID,consumed_at TIMESTAMPTZ,consumed_by_order TEXT);
    CREATE TABLE audit_logs(action TEXT,entity_type TEXT,entity_id TEXT,new_value_json JSONB,reason TEXT);`);
  await db.exec(await readFile('setup_db_phase28_checkout_reliability.sql','utf8'));
  await db.exec(await readFile('setup_db_phase65_ticket_checkout_retries.sql','utf8'));
  await db.exec(await readFile('setup_db_phase66_ticket_reactivation_capacity.sql','utf8'));
});
after(async()=>db.close());
const fixture = (overrides: Record<string, unknown>={}) => {
  const id='ORD-'+randomUUID();
  return {order:{id,buyer_name:'Local buyer',buyer_email:'local@example.org',buyer_phone:'0790000000',ticket_qty:1,base_cost:40,discount_amount:0,service_charge:0.64,net_amount:40.64,payment_method:'cliq',payment_status:'PENDING',...overrides}, tickets:[{id:randomUUID(),full_name:'Local buyer',email:'local@example.org',ticket_type:'Class C Maxima',status:'VALID',order_id:id,payment_status:'PENDING',price_original:40,final_amount:40.64}]};
};
const create = (value:ReturnType<typeof fixture>, session:string|null=null) => db.query('SELECT create_public_ticket_order($1::jsonb,$2::jsonb,$3)',[JSON.stringify(value.order),JSON.stringify(value.tickets),session]);
const reset = async()=>db.exec("TRUNCATE tickets,orders,promo_codes,payment_sessions,audit_logs,ticket_checkout_requests,page_controls; UPDATE ticket_inventory SET total_capacity=3,reserved=0,visibility='public',status='active',start_at=NULL,end_at=NULL; UPDATE site_settings SET coming_soon_mode=false,status_ticket_sales='OPEN';");

test('public checkout respects sales mode, visibility, dates and capacity under competing purchases',async()=>{
  await reset();
  for(const change of ["UPDATE site_settings SET status_ticket_sales='COMING_SOON'","UPDATE site_settings SET coming_soon_mode=true","UPDATE ticket_inventory SET visibility='hidden'","UPDATE ticket_inventory SET status='closed'","UPDATE ticket_inventory SET start_at=now()+interval '1 day'"]){
    await db.exec(change); await assert.rejects(create(fixture())); await reset();
  }
  await db.exec('UPDATE ticket_inventory SET total_capacity=1');
  const results=await Promise.allSettled([create(fixture()),create(fixture())]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(results.filter(r=>r.status==='rejected').map(r=>r.reason.message)));
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM tickets')).rows[0].count,1);
  const availability=(await db.query<{value:{inventory:Array<{remaining:number}>}}>('SELECT public_ticket_availability() AS value')).rows[0].value;
  assert.equal(availability.inventory[0].remaining,0);
});

test('ticket or audit failure rolls back the order, inventory, promo usage and gateway session',async()=>{
  await reset();const promo=randomUUID();
  await db.query("INSERT INTO promo_codes(id,discount_type,discount_value,quantity_limit) VALUES($1,'fixed',5,1)",[promo]);
  await db.exec("INSERT INTO payment_sessions(session_id,status,expires_at,expected_amount,ticket_type,quantity,payment_method,promo_code_id) SELECT 'PS-LOCAL','PENDING',now()+interval '1 hour',35.64,'Class C Maxima',1,'credit_card',id FROM promo_codes");
  const value=fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64,payment_method:'credit_card'});
  value.tickets[0].full_name=null as unknown as string;
  await assert.rejects(create(value,'PS-LOCAL'));
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM orders')).rows[0].count,0);
  assert.equal((await db.query<{current_uses:number}>('SELECT current_uses FROM promo_codes')).rows[0].current_uses,0);
  assert.equal((await db.query<{status:string}>('SELECT status FROM payment_sessions')).rows[0].status,'PENDING');
  value.tickets[0].full_name='Local buyer';
  await db.exec(`CREATE FUNCTION fail_checkout_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failure'; END $$;
    CREATE TRIGGER fail_checkout_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_checkout_audit();`);
  try { await assert.rejects(create(value,'PS-LOCAL')); }
  finally { await db.exec('DROP TRIGGER fail_checkout_audit ON audit_logs; DROP FUNCTION fail_checkout_audit();'); }
  assert.equal((await db.query<{status:string}>('SELECT status FROM payment_sessions')).rows[0].status,'PENDING');
  await create(value,'PS-LOCAL');
  assert.equal((await db.query<{status:string}>('SELECT status FROM payment_sessions')).rows[0].status,'COMPLETED');
  assert.equal((await db.query<{payment_status:string}>('SELECT payment_status FROM orders')).rows[0].payment_status,'PENDING');
  await assert.rejects(create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64,payment_method:'credit_card'}),'PS-LOCAL'));
});

test('concurrent promo uses enforce a single total use and per-email restrictions',async()=>{
  await reset();const promo=randomUUID();
  await db.query("INSERT INTO promo_codes(id,discount_type,discount_value,quantity_limit,max_uses_per_email,allowed_ticket_types) VALUES($1,'fixed',5,1,1,'[\"Class C Maxima\"]')",[promo]);
  const results=await Promise.allSettled([create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64})),create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64}))]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1,JSON.stringify(results.filter(r=>r.status==='rejected').map(r=>r.reason.message)));
  assert.equal((await db.query<{current_uses:number}>('SELECT current_uses FROM promo_codes')).rows[0].current_uses,1);
  await db.exec('UPDATE promo_codes SET quantity_limit=10');
  await assert.rejects(create(fixture({promo_code_id:promo,discount_amount:5,net_amount:35.64})));
});

test('browser database identities cannot bypass checkout enforcement',async()=>{
  for(const role of ['anon','authenticated']){
    await db.exec(`SET ROLE ${role}`);
    try { await assert.rejects(create(fixture())); await assert.rejects(db.query('SELECT public_ticket_availability()')); }
    finally { await db.exec('RESET ROLE'); }
  }
});

test('availability checks fail closed without storage and reject hidden, sold-out and closed sales',async()=>{
  const fake=(data:unknown,error:unknown=null)=>({
    rpc:async()=>({data,error}),
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{state:'live'},error:null})})})}),
  }) as unknown as SupabaseClient;
  await assert.rejects(assertTicketAvailability(fake(null,{}),'Class C Maxima',1),{statusCode:503});
  await assert.rejects(assertTicketAvailability(fake({salesOpen:false,inventory:[]}),'Class C Maxima',1),{statusCode:409});
  await assert.rejects(assertTicketAvailability(fake({salesOpen:true,inventory:[]}),'Class C Maxima',1),{statusCode:409});
  await assert.rejects(assertTicketAvailability(fake({salesOpen:true,inventory:[{name:'Class C Maxima',status:'active',available:true,remaining:1}]}),'Class C Maxima',2),{statusCode:409});
});

test('a gateway session cannot be reused or consumed by changed pricing or expired checkout',async()=>{
  await reset();
  await db.exec("INSERT INTO payment_sessions(session_id,status,expires_at,expected_amount,ticket_type,quantity,payment_method) VALUES('PS-ONCE','PENDING',now()+interval '1 hour',40.64,'Class C Maxima',1,'credit_card')");
  await assert.rejects(create(fixture({payment_method:'credit_card',net_amount:41.64}),'PS-ONCE'));
  await db.exec("UPDATE payment_sessions SET expires_at=now()-interval '1 second'");
  await assert.rejects(create(fixture({payment_method:'credit_card'}),'PS-ONCE'));
  await db.exec("UPDATE payment_sessions SET expires_at=now()+interval '1 hour'");
  await create(fixture({payment_method:'credit_card'}),'PS-ONCE');
  await assert.rejects(create(fixture({payment_method:'credit_card'}),'PS-ONCE'));
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM orders')).rows[0].count,1);
});

test('a committed checkout replays the same pending reservation without another ticket or confirmation',async()=>{
  await reset();
  const request = randomUUID(), hash = 'a'.repeat(64);
  const save = (value:ReturnType<typeof fixture>, digest=hash) => db.query<{receipt:{orderId:string;replayed:boolean;count:number;paymentStatus:string;confirmationEmailStatus:string}}>(
    'SELECT create_public_ticket_checkout($1,$2,$3,$4,NULL) AS receipt',
    [request,digest,JSON.stringify(value.order),JSON.stringify(value.tickets)]
  );
  await db.exec('SET ROLE service_role');
  try {
    const results=await Promise.all([save(fixture()),save(fixture())]);
    const receipts=results.map(result=>result.rows[0].receipt);
    assert.equal(receipts[0].orderId,receipts[1].orderId);
    assert.deepEqual(receipts.map(receipt=>receipt.replayed).sort(),[false,true]);
    assert.ok(receipts.every(receipt=>receipt.count===1 && receipt.paymentStatus==='PENDING' && receipt.confirmationEmailStatus==='unconfirmed'));
    await db.query("UPDATE ticket_checkout_requests SET confirmation_email_status='sent' WHERE request_id=$1",[request]);
  } finally { await db.exec('RESET ROLE'); }
  await db.exec("UPDATE site_settings SET status_ticket_sales='CLOSED'; INSERT INTO page_controls VALUES('/tickets','paused')");
  assert.equal((await save(fixture())).rows[0].receipt.confirmationEmailStatus,'sent');
  await assert.rejects(save(fixture(),'b'.repeat(64)),/different details/);
  assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM tickets')).rows[0].n,1);
  assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM audit_logs')).rows[0].n,1);
});

test('checkout requires a live tickets page and rolls back the entire reservation when its receipt fails',async()=>{
  await reset();
  const order=fixture(),request=randomUUID(),hash='c'.repeat(64);
  const save=()=>db.query('SELECT create_public_ticket_checkout($1,$2,$3,$4,NULL)',[request,hash,JSON.stringify(order.order),JSON.stringify(order.tickets)]);
  await db.exec("INSERT INTO page_controls VALUES('/tickets','paused')");
  for(const state of ['paused','stopped','hidden']){
    await db.query("UPDATE page_controls SET state=$1 WHERE path='/tickets'",[state]);
    await assert.rejects(save(),/currently closed/);
  }
  await db.exec("UPDATE page_controls SET state='live'; CREATE FUNCTION fail_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Receipt unavailable'; END $$; CREATE TRIGGER fail_receipt BEFORE INSERT ON ticket_checkout_requests FOR EACH ROW EXECUTE FUNCTION fail_receipt()");
  try { await assert.rejects(save(),/Receipt unavailable/); }
  finally { await db.exec('DROP TRIGGER fail_receipt ON ticket_checkout_requests; DROP FUNCTION fail_receipt()'); }
  assert.deepEqual((await db.query('SELECT (SELECT count(*)::int FROM orders) orders,(SELECT count(*)::int FROM tickets) tickets,(SELECT count(*)::int FROM audit_logs) audits')).rows,[{orders:0,tickets:0,audits:0}]);
  await save();
  for(const role of ['anon','authenticated']){
    await db.exec('SET ROLE '+role);
    try {
      await assert.rejects(db.query('SELECT * FROM ticket_checkout_requests'),/permission denied/);
      await assert.rejects(db.query('SELECT public_ticket_checkout_receipt($1,$2)',[request,hash]),/permission denied/);
      await assert.rejects(save(),/permission denied/);
    } finally { await db.exec('RESET ROLE'); }
  }
});

test('per-ticket amounts add up to the exact JOD order total',()=>{
  assert.deepEqual(allocateTicketAmounts(80.83,2),[40.415,40.415]);
  assert.deepEqual(allocateTicketAmounts(123.5,3),[41.167,41.167,41.166]);
  for(let quantity=1;quantity<=10;quantity++){
    const shares=allocateTicketAmounts(435.431,quantity);
    assert.equal(shares.reduce((sum,amount)=>sum+Math.round(amount*1000),0),435431);
  }
});

test('released seats, class transfers and existing confirmations use the actual destination capacity',async()=>{
  await reset();
  await db.exec("UPDATE ticket_inventory SET total_capacity=1; INSERT INTO ticket_inventory(ticket_type,total_capacity) VALUES ('Class B Media',1),('Unlimited',0)");
  try {
    const original=fixture(), replacement=fixture();
    await create(original);
    await db.query("UPDATE tickets SET status='CANCELLED' WHERE id=$1",[original.tickets[0].id]);
    await create(replacement);
    await assert.rejects(db.query("UPDATE tickets SET status='VALID' WHERE id=$1",[original.tickets[0].id]),{code:'PT409'});
    await db.query("UPDATE tickets SET payment_status='PAID' WHERE id=$1",[replacement.tickets[0].id]);
    await db.query("UPDATE tickets SET ticket_type='Class B Media',status='VALID' WHERE id=$1",[original.tickets[0].id]);
    await assert.rejects(db.query("UPDATE tickets SET ticket_type='Class B Media' WHERE id=$1",[replacement.tickets[0].id]),{code:'PT409'});
    const unchanged=await db.query("SELECT ticket_type,payment_status FROM tickets WHERE id=$1",[replacement.tickets[0].id]);
    assert.deepEqual(unchanged.rows,[{ticket_type:'Class C Maxima',payment_status:'PAID'}]);
    await db.exec("UPDATE tickets SET ticket_type='Unlimited',payment_status='PAID'");
  } finally { await db.exec("DELETE FROM ticket_inventory WHERE ticket_type IN ('Class B Media','Unlimited')"); }
});

test('reactivation preserves admin allocations and the held-back seats for current and legacy public purchases',async()=>{
  await reset();
  const orders=[fixture(),fixture(),fixture()];
  for(const order of orders) await create(order);
  await db.exec("UPDATE tickets SET status='CANCELLED'; UPDATE ticket_inventory SET total_capacity=2,reserved=1");
  const [current,legacy,guest]=orders.map(order=>order.tickets[0].id);
  await db.query("UPDATE tickets SET issue_type='ONLINE_PURCHASE' WHERE id=$1",[legacy]);
  await db.query("UPDATE tickets SET issue_type='sponsor_allocation' WHERE id=$1",[guest]);
  await db.query("UPDATE tickets SET status='VALID' WHERE id=$1",[current]);
  await assert.rejects(db.query("UPDATE tickets SET status='VALID' WHERE id=$1",[legacy]),{code:'PT409'});
  await db.query("UPDATE tickets SET status='VALID' WHERE id=$1",[guest]);
  await db.exec("UPDATE tickets SET status='CANCELLED'");
  // A purchased and a reserved allocation can also be restored in one batch.
  await db.query("UPDATE tickets SET status='VALID' WHERE id IN ($1,$2)",[current,guest]);
  assert.equal((await db.query<{count:number}>("SELECT count(*)::int count FROM tickets WHERE status='VALID'")).rows[0].count,2);
});

test('deployment can verify the active capacity guard with the service identity',async()=>{
  for(const role of ['service_role','anon','authenticated']){
    await db.exec('SET ROLE '+role);
    try {
      const ready=db.query('SELECT ticket_reactivation_capacity_ready() AS ready');
      if(role==='service_role') assert.deepEqual((await ready).rows,[{ready:true}]);
      else await assert.rejects(ready,/permission denied/);
    } finally { await db.exec('RESET ROLE'); }
  }
  await db.exec('ALTER TABLE tickets DISABLE TRIGGER ticket_reactivation_capacity');
  try { assert.deepEqual((await db.query('SELECT ticket_reactivation_capacity_ready() AS ready')).rows,[{ready:false}]); }
  finally { await db.exec('ALTER TABLE tickets ENABLE TRIGGER ticket_reactivation_capacity'); }
});

test('public checkout responds with its saved reference when email is unavailable and recovers the same reference on retry',async()=>{
  process.env.SUPABASE_URL='https://checkout-fixture.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY='checkout-fixture-key';
  process.env.RATE_LIMIT_SECRET='checkout-fixture-secret';
  const original=globalThis.fetch;
  let receipt: {success:boolean;orderId:string;count:number;paymentStatus:string;confirmationEmailStatus:string;replayed:boolean}|null=null;
  let savedHash='',commits=0,emailAttempts=0,reads=0,loseCommitResponse=false;
  globalThis.fetch=async(input,init)=>{
    const url=new URL(String(input));
    assert.equal(url.hostname,'checkout-fixture.supabase.co');
    const name=url.pathname.split('/').at(-1);
    const body=init?.body?JSON.parse(String(init.body)):{};
    switch(name){
      case 'consume_public_rate_limit': return Response.json(true);
      case 'public_ticket_checkout_receipt':
        if(receipt && body.p_input_hash!==savedHash) return Response.json({code:'22023',message:'Request changed'},{status:400});
        return Response.json(receipt?{...receipt,replayed:true}:null);
      case 'public_ticket_availability':
        reads++;
        return Response.json({salesOpen:true,inventory:[{name:'Class C Maxima',status:'active',available:true,remaining:3}]});
      case 'page_controls': return Response.json([{state:'live'}]);
      case 'payment_sessions': return Response.json({status:'PENDING',expires_at:new Date(Date.now()+300000).toISOString(),
        expected_amount:40.49, ticket_type:'Class C Maxima',quantity:1,payment_method:'credit_card',promo_code_id:null,client_ip:'unknown',currency:'JOD'});
      case 'create_public_ticket_checkout':
        savedHash=body.p_input_hash;commits++;
        assert.equal(body.p_order.payment_status,'PENDING');
        assert.equal(body.p_tickets[0].payment_status,'PENDING');
        receipt={success:true,orderId:body.p_order.id,count:1,paymentStatus:'PENDING',confirmationEmailStatus:'unconfirmed',replayed:false};
        if(loseCommitResponse)return Response.json({code:'FST01',message:'Confirmation unavailable'},{status:400});
        return Response.json(receipt);
      case 'email_logs':
        // The required audit fails before SMTP can run.
        emailAttempts++;
        return Response.json({code:'42501',message:'Fixture logging offline'},{status:403});
      default: throw new Error('Unexpected fixture request');
    }
  };
  const bankMode=process.env.ETIHAD_ENV, bankToken=process.env.ETIHAD_AUTH_TOKEN, context=process.env.CONTEXT;
  const resultConfig=process.env.ETIHAD_RESULT_VERIFICATION;
  try {
    const {handler}=await import('../netlify/functions/purchase-ticket');
    const order={checkoutRequestId:randomUUID(),ticketType:'Class C Maxima',attendees:[{fullName:'Buyer & Co.',email:'buyer@example.test',phoneNumber:'0790000000',sex:'Female',age:22}],paymentMethod:'cash_on_delivery',deliveryAddress:'Synthetic delivery address'};
    const buy=async(payload:typeof order)=>{const res=await handler({httpMethod:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});return {status:res.statusCode,data:JSON.parse(res.body)};};
    const initial=await buy(order);
    assert.equal(initial.status,200);assert.ok(initial.data.orderId);assert.equal(initial.data.confirmationEmailStatus,'unconfirmed');assert.equal(initial.data.replayed,false);
    const retry=await buy(order);
    assert.equal(retry.data.orderId,initial.data.orderId);assert.equal(retry.data.replayed,true);
    assert.equal((await buy({...order,deliveryAddress:'A different synthetic address'})).status,409);
    assert.equal(commits,1);assert.equal(emailAttempts,1);assert.equal(reads,1);
    receipt=null;loseCommitResponse=true;
    const ambiguous=await buy({...order,checkoutRequestId:randomUUID()});
    assert.equal(ambiguous.status,200);assert.equal(ambiguous.data.replayed,true);assert.ok(ambiguous.data.orderId);
    assert.equal(commits,2);assert.equal(emailAttempts,1);
    receipt=null;loseCommitResponse=false;
    process.env.CONTEXT='production';process.env.ETIHAD_ENV='sandbox';process.env.ETIHAD_AUTH_TOKEN='local-fixture';
    const card={...order,checkoutRequestId:randomUUID(),paymentMethod:'credit_card',paymentSessionId:'PS-0123456789ABCDEF'};
    const disabled=await buy(card);
    assert.equal(disabled.status,409);assert.match(disabled.data.error,/unavailable/);assert.equal(commits,2);
    process.env.CONTEXT='deploy-preview';
    process.env.ETIHAD_RESULT_VERIFICATION=makeBaeSigningFixture('sandbox').config;
    const fresh=await buy(card);
    assert.equal(fresh.status,200);assert.equal(fresh.data.paymentStatus,'PENDING');assert.equal(fresh.data.replayed,false);
    delete process.env.ETIHAD_AUTH_TOKEN;
    const recovered=await buy(card);
    assert.equal(recovered.data.orderId,fresh.data.orderId);assert.equal(recovered.data.replayed,true);assert.equal(commits,3);
  } finally {
    globalThis.fetch=original;
    for(const [key,value] of Object.entries({ETIHAD_ENV:bankMode,ETIHAD_AUTH_TOKEN:bankToken,CONTEXT:context,ETIHAD_RESULT_VERIFICATION:resultConfig})){
      if(value===undefined)delete process.env[key];else process.env[key]=value;
    }
  }
});
