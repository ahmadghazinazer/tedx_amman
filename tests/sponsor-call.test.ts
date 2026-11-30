import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { load } from 'cheerio';
import { validateSponsorCall, sponsorCallFingerprint, renderSponsorCallConfirmation, SPONSOR_CALL_CC } from '../netlify/shared/sponsor-call';
import { canAccessAdminRoute } from '../src/utils/admin-permissions';
import { prepareEmailPresentation, renderAnnouncementEmail } from '../netlify/shared/email-presentation';
import { renderInvitationEmail } from '../netlify/shared/invitation-email-templates';
import { EVENT_2027 } from '../src/content/event2027';

const sample = () => ({requestKey:randomUUID(),name:'Synthetic Sponsor',phone:'+962 7 9000 0000',email:'sponsor@example.test',company:'Example Studio',position:'Partnerships Director',message:'Interested in the Partners Village.'});
test('call fields reject recipient injection, invalid phones, long messages and changed retry content', () => {
  const input = validateSponsorCall({...sample(),email:' Sponsor@Example.Test '});
  assert.equal(input.email,'sponsor@example.test');
  for(const fields of [{email:'name@example.test,other@example.test'},{name:'Name\r\nBcc: attacker@example.test'},{company:'Name\tBcc'},{phone:'call me'},{phone:'123'},{message:'x'.repeat(1501)},{requestKey:'invalid'}]) assert.throws(()=>validateSponsorCall({...sample(),...fields}));
  assert.equal(sponsorCallFingerprint(input),sponsorCallFingerprint({...input}));
  assert.notEqual(sponsorCallFingerprint(input),sponsorCallFingerprint({...input,message:'Different interest'}));
  assert.deepEqual(SPONSOR_CALL_CC,['a.alnazer@tedxamman.org','t.sarayji@tedxamman.org','sponsorship@tedxamman.org']);
});
test('confirmation escapes submitted content and every shared email presentation carries current event facts once', () => {
  const input = {...sample(),name:'<img src=x onerror=alert(1)>',message:'<script>alert(1)</script>\nA new idea'};
  const confirmation = renderSponsorCallConfirmation(input);
  const $ = load(confirmation);
  assert.equal($('script,img[src="x"]').length,0);
  assert.ok($.text().includes(input.name));
  assert.ok($.text().includes('<script>alert(1)</script>'));
  assert.match($.text(),/A call has not been scheduled yet/);
  assert.equal($('a[href="https://tedxamman.org/legacy#talks"]').length,0);
  assert.equal($('a[href="https://linktr.ee/tedx_amman"]').attr('href'),'https://linktr.ee/tedx_amman');
  for(const raw of [confirmation,renderAnnouncementEmail('Update','Hello'),renderInvitationEmail({invitationType:'interview',inviteeName:'Sample',inviteeEmail:'sample@example.test',formattedCode:'DEMO-ONLY',expiresAtLabel:'Preview only',invitationUrl:'https://tedxamman.org/interview',hasHero:false}),'<html><body>Legacy email</body></html>']) {
    const prepared=prepareEmailPresentation(raw,'TEDxAmman');const doc=load(prepared.html);
    assert.equal(doc('[data-tedx-event-details]').length,1);
    assert.match(prepared.text,/Beyond Why/);assert.ok(prepared.text.includes(EVENT_2027.plannedDate));
    for(const p of EVENT_2027.pillars)assert.ok(prepared.text.includes(p.title));
  }
});
test('call requests are restricted to permitted communications administrators', () => {
  assert.equal(canAccessAdminRoute('Super Admin','/admin/sponsor-call-requests',[]),true);
  assert.equal(canAccessAdminRoute('Communications Lead','/admin/sponsor-call-requests'),true);
  assert.equal(canAccessAdminRoute('Communications Lead','/admin/sponsor-call-requests',['/admin/newsletter']),false);
  for(const role of ['Read-only Viewer','Content Manager','Ticketing Manager','Check-in Scanner'])assert.equal(canAccessAdminRoute(role,'/admin/sponsor-call-requests'),false);
});
test('database atomically saves and queues once, rolls back invalid requests, rejects changed keys, and isolates private records', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
      CREATE TABLE admin_users(id uuid PRIMARY KEY,role text,status text,page_access text[]);CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,reason text,new_value_json jsonb);GRANT SELECT ON admin_users TO service_role;`);
    await db.exec(readFileSync('setup_db_phase18_email_jobs.sql','utf8'));
    await db.exec("ALTER TABLE email_delivery_jobs ADD COLUMN context jsonb NOT NULL DEFAULT '{}';ALTER TABLE email_delivery_jobs ADD COLUMN payload jsonb;");
    const onboarding = readFileSync('setup_db_phase33_team_onboarding.sql','utf8');
    await db.exec(onboarding.slice(onboarding.indexOf('CREATE OR REPLACE FUNCTION public.admin_email_queue_action'),onboarding.lastIndexOf("NOTIFY pgrst")));
    await db.exec(readFileSync('setup_db_phase35_sponsor_call_requests.sql','utf8'));
    await db.exec(readFileSync('setup_db_phase36_public_email_ownership.sql','utf8'));
    const input = validateSponsorCall(sample());
    const submit = (value=input) => db.query<{result:{replayed:boolean}}>('SELECT submit_sponsor_call_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) result',[value.requestKey,sponsorCallFingerprint(value),value.name,value.phone,value.email,value.company,value.position,value.message,randomUUID(),'Test confirmation',{version:1,ciphertext:'sample',iv:'sample',tag:'sample'}]);
    await db.exec('SET ROLE service_role');
    const results = await Promise.all([submit(),submit()]);
    assert.deepEqual(results.map(r=>r.rows[0].result.replayed),[false,true]);
    const count = async (table:string) => (await db.query<{n:number}>(`SELECT count(*)::integer n FROM ${table}`)).rows[0].n;
    assert.equal(await count('sponsor_call_requests'),1);assert.equal(await count('email_delivery_jobs'),1);assert.equal(await count('email_delivery_batches'),1);
    await assert.rejects(()=>submit({...input,message:'Changed message'}),/already used/);
    await assert.rejects(()=>submit({...input,requestKey:randomUUID(),name:''}),/check constraint/);
    assert.equal(await count('email_delivery_jobs'),1);assert.equal(await count('email_delivery_batches'),1);
    const noAdmin = randomUUID();
    await assert.rejects(()=>db.query('SELECT admin_sponsor_call_requests($1)',[noAdmin]),/Forbidden/);
    await db.exec('RESET ROLE');
    const manager=randomUUID();await db.query("INSERT INTO admin_users VALUES($1,'Communications Lead','active',ARRAY['/admin/sponsor-call-requests'])",[manager]);
    await db.exec('SET ROLE service_role');
    const report=(await db.query<{r:{items:Record<string,unknown>[];total:number}}>('SELECT admin_sponsor_call_requests($1,$2,0) r',[manager,'Example'])).rows[0].r;
    const batch = (await db.query<{id:string}>('SELECT id FROM email_delivery_batches')).rows[0].id;
    await assert.rejects(()=>db.query('SELECT public.admin_email_queue_action($1,$2,$3)',[batch,manager,'cancel']),/Batch not found/);
    assert.equal(await count('email_delivery_jobs'),1);
    assert.equal(report.total,1);assert.equal(report.items[0].email_status,'QUEUED');assert.equal(report.items[0].fingerprint,undefined);
    const empty=(await db.query<{r:{items:unknown[];total:number}}>('SELECT admin_sponsor_call_requests($1,$2,0) r',[manager,"',%_ "])).rows[0].r;assert.equal(empty.total,0);
    await db.exec('RESET ROLE');await db.query("UPDATE admin_users SET page_access=ARRAY['/admin/newsletter'] WHERE id=$1",[manager]);
    await db.exec('SET ROLE service_role');await assert.rejects(()=>db.query('SELECT admin_sponsor_call_requests($1)',[manager]),/Forbidden/);
    for(const role of ['anon','authenticated']) {
      await db.exec('RESET ROLE');await db.exec(`SET ROLE ${role}`);
      await assert.rejects(()=>db.query('SELECT * FROM sponsor_call_requests'),/permission denied/);
      await assert.rejects(()=>submit(),/permission denied/);
      await assert.rejects(()=>db.query('SELECT admin_sponsor_call_requests($1)',[manager]),/permission denied/);
    }
  } finally { await db.close(); }
});

test('delivery worker sends the requester and management CC only for the linked request, without an admin identity', async () => {
  const { encryptEmailPayload, processEmailJob } = await import('../netlify/shared/email-jobs');
  process.env.EMAIL_JOB_ENCRYPTION_KEY='34'.repeat(32);
  const payload=encryptEmailPayload({subject:'Partnership confirmation',html:'<p>Receipt</p>',audience:'SPONSOR_CALL',cc:SPONSOR_CALL_CC},'batch');
  for(const linked of [true,false]) {
    let sent=0;let final='';
    const db={from:(table:string)=>{
      const chain={select:()=>chain,eq:()=>chain,single:async()=>({data:{payload,requested_by:null,email_type:'SPONSOR_CALL_CONFIRMATION'},error:null}),maybeSingle:async()=>({data:{email:'sponsor@example.test',confirmation_job_id:linked?'job':'other-job'},error:null})};
      assert.ok(['email_delivery_batches','sponsor_call_requests'].includes(table));return chain;
    },rpc:async (_name:string,args:{p_status:string})=>{final=args.p_status;return {data:true,error:null};}};
    await processEmailJob(db as unknown as import('@supabase/supabase-js').SupabaseClient,{id:'job',batch_id:'batch',recipient:'sponsor@example.test',attempts:1,lease_token:'lease',context:{kind:'SPONSOR_CALL',requestId:'request'}},async options=>{
      sent++;assert.equal(options.to,'sponsor@example.test');assert.deepEqual(options.cc,SPONSOR_CALL_CC);assert.equal(options.adminId,null);
      return {success:true,deliveryStatus:'SENT',attempts:1};
    });
    assert.equal(sent,linked?1:0);assert.equal(final,linked?'SENT':'SKIPPED');
  }
});

test('public and admin endpoints reject invalid or unauthenticated requests before external work', async () => {
  const { handler: submit } = await import('../netlify/functions/sponsor-call-request');
  const { handler: admin } = await import('../netlify/functions/admin-sponsor-call-requests');
  process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-key';process.env.JWT_SECRET='synthetic-auth-secret';
  const original=globalThis.fetch;let externalCalls=0;
  globalThis.fetch=async()=>{externalCalls++;throw new Error('External work is not allowed in this test.');};
  const event=(method:string,body?:unknown)=>({httpMethod:method,headers:{'content-type':'application/json'},body:body?JSON.stringify(body):null,isBase64Encoded:false,queryStringParameters:null}) as unknown as import('@netlify/functions').HandlerEvent;
  const context={} as import('@netlify/functions').HandlerContext;
  try {
    const bad=await submit(event('POST',{...sample(),email:'one@example.test,two@example.test'}),context);assert.equal(bad?.statusCode,400);
    const trap=await submit(event('POST',{...sample(),website:'bot.test'}),context);assert.equal(trap?.statusCode,400);
    const denied=await admin(event('GET'),context);assert.equal(denied?.statusCode,401);
    assert.equal(externalCalls,0);
  } finally { globalThis.fetch=original; }
});
