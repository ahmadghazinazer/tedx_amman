import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import jwt from 'jsonwebtoken';
import {adminFetch,ADMIN_SESSION_EXPIRED} from '../src/utils/admin-fetch';

process.env.SUPABASE_URL='https://dashboard-fixture.supabase.co';
process.env.VITE_SUPABASE_URL=process.env.SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY='local-fixture-only';
process.env.JWT_SECRET='dashboard-test-secret';
const admin='11111111-1111-4111-8111-111111111111';
const manager='22222222-2222-4222-8222-222222222222';
const batch='33333333-3333-4333-8333-333333333333';
const db=new PGlite();
before(async()=>{
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE admin_users(id uuid PRIMARY KEY,role text,status text);
    INSERT INTO admin_users VALUES('${admin}','Super Admin','active'),('${manager}','Ticketing Manager','active');
    CREATE TABLE email_delivery_batches(id uuid PRIMARY KEY,requested_by uuid,email_type text,payload jsonb,created_at timestamptz);
    CREATE TABLE email_delivery_jobs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),batch_id uuid,recipient text,status text,payload jsonb,
      attempts int DEFAULT 3,next_attempt_at timestamptz,claimed_at timestamptz,lease_token uuid,last_error text,completed_at timestamptz);
    CREATE TABLE sponsor_pipeline(id uuid PRIMARY KEY,company_name text,stage text,expected_value numeric);
    INSERT INTO sponsor_pipeline VALUES('${batch}','Local partner','lead',1200);
    CREATE TABLE contact_messages(id uuid PRIMARY KEY,status text);
    INSERT INTO contact_messages VALUES('${batch}','new');
    CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,reason text,new_value_json jsonb);
    INSERT INTO email_delivery_batches VALUES('${batch}','${manager}','INTERVIEW_PHASE2_BULK',NULL,now());
    INSERT INTO email_delivery_jobs(batch_id,recipient,status,payload) SELECT '${batch}',state||'@example.test',state,
      '{"ciphertext":"original-token-payload"}'::jsonb FROM unnest(ARRAY['FAILED','REVIEW','SENT','SENDING','QUEUED']) AS state;`);
  await db.exec(await readFile('setup_db_phase32_admin_dashboard_controls.sql','utf8'));
});
after(async()=>db.close());
const action=(kind:string,actor=manager)=>db.query<{result:{changed:number}}>('SELECT admin_email_queue_action($1,$2,$3) AS result',[batch,actor,kind]);

test('personalized email retries preserve content and never resend sent, claimed or uncertain deliveries',async()=>{
  assert.equal((await action('retry')).rows[0].result.changed,1);
  const rows=(await db.query<{recipient:string;status:string;payload:{ciphertext:string}}>('SELECT recipient,status,payload FROM email_delivery_jobs')).rows;
  assert.equal(rows.find(r=>r.recipient==='FAILED@example.test')?.status,'QUEUED');
  for(const state of ['REVIEW','SENT','SENDING'])assert.equal(rows.find(r=>r.recipient===`${state}@example.test`)?.status,state);
  assert.ok(rows.every(r=>r.payload.ciphertext==='original-token-payload'));
  const repeats=await Promise.all([action('retry'),action('retry')]);
  assert.ok(repeats.every(r=>r.rows[0].result.changed===0));
  assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM audit_logs')).rows[0].n,1);
});

test('queue actions roll back delivery changes when audit storage fails',async()=>{
  await db.exec(`CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
    CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_audit();`);
  try{await assert.rejects(action('cancel'));}
  finally{await db.exec('DROP TRIGGER fail_audit ON audit_logs; DROP FUNCTION fail_audit();');}
  assert.equal((await db.query<{n:number}>("SELECT count(*)::int AS n FROM email_delivery_jobs WHERE status='QUEUED'")).rows[0].n,2);
  assert.equal((await action('cancel')).rows[0].result.changed,2);
  assert.equal((await db.query<{n:number}>("SELECT count(*)::int AS n FROM email_delivery_jobs WHERE status IN ('REVIEW','SENT','SENDING')")).rows[0].n,3);
});

test('queue ownership, interview-only roles, expiry and missing encrypted content fail closed',async()=>{
  await db.exec(`UPDATE email_delivery_batches SET requested_by='${admin}';`);
  await assert.rejects(action('retry'));
  await db.exec(`UPDATE email_delivery_batches SET requested_by='${manager}',email_type='BROADCAST';`);
  await assert.rejects(action('retry'));
  await db.exec(`UPDATE email_delivery_batches SET email_type='INTERVIEW_PHASE2_BULK',created_at=now()-interval '8 days';`);
  await assert.rejects(action('retry',admin));
  await db.exec(`UPDATE email_delivery_batches SET created_at=now(); UPDATE email_delivery_jobs SET status='FAILED',payload=NULL WHERE recipient='FAILED@example.test';`);
  await assert.rejects(action('retry',admin));
  await db.exec(`UPDATE admin_users SET status='inactive' WHERE id='${manager}';`);
  await assert.rejects(action('cancel'));
  await assert.rejects(action('invented',admin));
  for(const role of ['anon','authenticated']){
    await db.exec(`SET ROLE ${role}`);
    try{await assert.rejects(action('cancel',admin));}
    finally{await db.exec('RESET ROLE');}
  }
});

const token=(role='Super Admin')=>jwt.sign({id:admin,username:'ahmadnazertedxamman',role,sessionVersion:1},process.env.JWT_SECRET!,{issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel',expiresIn:'5m'});
const req=(path:string,method='GET',body:unknown={},role='Super Admin')=>({httpMethod:method,path:`/.netlify/functions/${path}`,headers:{authorization:`Bearer ${token(role)}`},queryStringParameters:{},body:JSON.stringify(body),isBase64Encoded:false});
const actor=(role='Super Admin')=>Response.json({id:admin,username:'ahmadnazertedxamman',role,status:'active',session_version:1,totp_enabled:true});

test('cancel-date rejects missing round and impossible dates and scopes database reads to the chosen round',async()=>{
  const original=globalThis.fetch;let slotQueries=0;
  globalThis.fetch=(async input=>{
    const url=new URL(String(input));
    if(url.pathname.endsWith('/admin_users'))return actor();
    if(url.pathname.endsWith('/interview_slots')){slotQueries++;assert.equal(url.searchParams.get('interview_round_id'),`eq.${batch}`);return Response.json([]);}
    throw new Error(`Unexpected local request: ${url.pathname}`);
  }) as typeof fetch;
  try{
    const {handler}=await import('../netlify/functions/interview-slots');
    for(const body of [{action:'cancel-date',date:'2026-10-05'},{action:'cancel-date',date:'2026-02-30',roundId:batch},{action:'cancel-date',date:'2026-99-99',roundId:batch}]){
      const result=await handler(req('interview-slots','POST',body) as never,{} as never,()=>{});
      assert.ok(result);assert.equal(result.statusCode,400);
    }
    assert.equal(slotQueries,0);
    const result=await handler(req('interview-slots','POST',{action:'cancel-date',date:'2026-10-05',roundId:batch}) as never,{} as never,()=>{});
    assert.ok(result);assert.equal(result.statusCode,200);assert.equal(slotQueries,1);
  }finally{globalThis.fetch=original;}
});

test('ticketing queue lists only its own interview batches and actions delegate to the audited transaction',async()=>{
  const original=globalThis.fetch;let invoked=0;
  globalThis.fetch=(async(input,init)=>{
    const url=new URL(String(input));
    if(url.pathname.endsWith('/admin_users'))return actor('Ticketing Manager');
    if(url.pathname.endsWith('/email_delivery_batches')){
      if(url.searchParams.get('select')==='email_type'){assert.equal(url.searchParams.get('id'),`eq.${batch}`);return Response.json({email_type:'INTERVIEW_PHASE2_BULK'});}
      assert.equal(url.searchParams.get('requested_by'),`eq.${admin}`);
      assert.match(url.searchParams.get('email_type')||'',/INTERVIEW_PHASE2_BULK/);
      assert.doesNotMatch(url.searchParams.get('select')||'',/payload/);return Response.json([]);
    }
    if(url.pathname.endsWith('/rpc/admin_email_queue_action')){invoked++;assert.deepEqual(JSON.parse(String(init?.body)),{p_batch:batch,p_admin:admin,p_action:'retry'});return Response.json({success:true,changed:2});}
    throw new Error('Unexpected local request');
  }) as typeof fetch;
  try{
    const {handler}=await import('../netlify/functions/admin-email-jobs');
    const list=await handler(req('admin-email-jobs','GET',{},'Ticketing Manager') as never,{} as never,()=>{});
    assert.ok(list);assert.equal(list.statusCode,200);
    const retry=await handler(req('admin-email-jobs','POST',{batchId:batch,action:'retry'},'Ticketing Manager') as never,{} as never,()=>{});
    assert.ok(retry);assert.equal(retry.statusCode,200);assert.equal(invoked,1);
  }finally{globalThis.fetch=original;}
});

test('admin fetch forwards cancellation and expires only authenticated function sessions',async()=>{
  const original=globalThis.fetch;
  const previous=Object.getOwnPropertyDescriptor(globalThis,'window');const events:string[]=[];
  Object.defineProperty(globalThis,'window',{configurable:true,value:{dispatchEvent:(event:Event)=>events.push(event.type)}});
  globalThis.fetch=(async(_input,init)=>{
    if(init?.signal?.aborted)throw init.signal.reason;
    return Response.json({error:'expired'},{status:401});
  }) as typeof fetch;
  try{
    await adminFetch('/.netlify/functions/admin-api',{headers:{Authorization:'Bearer fixture'}});
    await adminFetch('/public-api');
    assert.deepEqual(events,[ADMIN_SESSION_EXPIRED]);
    const controller=new AbortController();controller.abort(new DOMException('Cancelled','AbortError'));
    await assert.rejects(adminFetch('/.netlify/functions/admin-api',{signal:controller.signal}),{name:'AbortError'});
  }finally{
    globalThis.fetch=original;
    if(previous)Object.defineProperty(globalThis,'window',previous);else Reflect.deleteProperty(globalThis,'window');
  }
});


test('contact status controls reject stale changes and roll back if the audit fails',async()=>{
  const update=(status:string,previous='new',actor=admin)=>db.query('SELECT admin_contact_status($1,$2,$3,$4)',[batch,actor,status,previous]);
  await update('in_progress');
  await assert.rejects(update('resolved'));
  await assert.rejects(update('invented','in_progress'));
  await assert.rejects(update('resolved','in_progress',manager));
  await db.exec(`CREATE FUNCTION fail_contact_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
    CREATE TRIGGER fail_contact_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_contact_audit();`);
  try{await assert.rejects(update('resolved','in_progress'));}
  finally{await db.exec('DROP TRIGGER fail_contact_audit ON audit_logs; DROP FUNCTION fail_contact_audit();');}
  assert.equal((await db.query<{status:string}>('SELECT status FROM contact_messages')).rows[0].status,'in_progress');
  await update('resolved','in_progress');
  assert.equal((await db.query<{status:string}>('SELECT status FROM contact_messages')).rows[0].status,'resolved');
});


test('sponsor deletion is authorized, audited, and rolled back when its audit fails',async()=>{
  const remove=(actor=admin)=>db.query('SELECT admin_delete_sponsor_deal($1,$2)',[batch,actor]);
  await assert.rejects(remove(manager));
  await db.exec(`CREATE FUNCTION fail_sponsor_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
    CREATE TRIGGER fail_sponsor_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_sponsor_audit();`);
  try{await assert.rejects(remove());}
  finally{await db.exec('DROP TRIGGER fail_sponsor_audit ON audit_logs; DROP FUNCTION fail_sponsor_audit();');}
  assert.equal((await db.query<{n:number}>('SELECT count(*)::int AS n FROM sponsor_pipeline')).rows[0].n,1);
  await remove();await assert.rejects(remove());
  assert.equal((await db.query<{n:number}>("SELECT count(*)::int AS n FROM audit_logs WHERE action='SPONSOR_DEAL_DELETED'")).rows[0].n,1);
});
