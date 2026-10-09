import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { onboardingStage, onboardingSummary, reminderBlock, type OnboardingCandidate } from '../src/utils/team-onboarding';
import { renderOrganizerRegistrationReminderEmail } from '../netlify/shared/organizer-email-templates';
import { buildInterviewAcceptanceEmail } from '../netlify/shared/interview-decision-emails';
import { canAccessAdminRoute } from '../src/utils/admin-permissions';

async function fixture() {
  const db=new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE admin_users(id uuid PRIMARY KEY,role text,status text);
    CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,reason text,new_value_json jsonb);
    CREATE TABLE invitation_tokens(id uuid PRIMARY KEY,token_hash char(64) UNIQUE NOT NULL,token_last4 char(4) NOT NULL,
      token_type text,label text,invitee_name text,invitee_email text,notes text,status text DEFAULT 'active',max_uses int DEFAULT 1,use_count int DEFAULT 0,
      expires_at timestamptz,created_by_admin_id uuid,metadata jsonb DEFAULT '{}',revoked_at timestamptz,revoked_by_admin_id uuid,
      revocation_reason text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
    CREATE TABLE interview_slots(id uuid PRIMARY KEY,datetime timestamptz,duration_minutes int,meet_link text,label text,
      status text,booked_by_name text,booked_by_email text,booked_at timestamptz,created_at timestamptz,updated_at timestamptz);
    CREATE TABLE organizer_registrations(id uuid PRIMARY KEY,invitation_token_id uuid,email text,review_status text,
      nda_english_status text,nda_arabic_status text,submitted_at timestamptz DEFAULT now(),preferred_position text);`);
  for(const file of ['setup_db_phase18_email_jobs.sql','setup_db_phase20_interview_decisions.sql','setup_db_phase33_team_onboarding.sql'])await db.exec(readFileSync(file,'utf8'));
  const admin=randomUUID(),candidate=randomUUID();
  await db.query("INSERT INTO admin_users VALUES($1,'Super Admin','active')",[admin]);
  const round=(await db.query<{id:string}>('SELECT id FROM interview_rounds')).rows[0].id;
  await db.query("INSERT INTO interview_candidates(id,interview_round_id,name,email) VALUES($1,$2,'Synthetic Candidate','candidate@example.test')",[candidate,round]);
  return {db,admin,candidate,round};
}
const proposal=(candidateId:string,status='approved',expectedStatus='pending',existingTokenId:string|null=null)=>({
  ruleId:undefined as string|undefined,
  candidateId,email:'candidate@example.test',hasOriginalCode:true,status,expectedStatus,existingTokenId,notes:'Strong interview',tokenId:randomUUID(),tokenHash:randomUUID().replace(/-/g,'').repeat(2),
  tokenLast4:'TEST',encryptedCode:{version:1,ciphertext:'encrypted-original-code'},jobId:randomUUID(),payload:{version:1,ciphertext:'encrypted-email'},
});

test('automatic registration reminders enforce daily and lifetime limits atomically and stop when paused',async()=>{
 const f=await fixture();try{
  await f.db.exec(`ALTER TABLE admin_users ADD COLUMN username text,ADD COLUMN display_name text,ADD COLUMN email text,ADD COLUMN recovery_email text,ADD COLUMN password_hash text,ADD COLUMN must_change_password boolean,ADD COLUMN session_version integer DEFAULT 1,ADD COLUMN created_by_admin_id uuid,ADD COLUMN updated_at timestamptz,ADD COLUMN password_changed_at timestamptz;
   ALTER TABLE organizer_registrations ADD COLUMN first_name text,ADD COLUMN last_name text,ADD COLUMN ted_profile_url text,ADD COLUMN documents jsonb,ADD COLUMN updated_at timestamptz,ADD COLUMN review_notes text,ADD COLUMN reviewed_at timestamptz,ADD COLUMN reviewed_by_admin_id uuid,ADD COLUMN correction_token_id uuid;`);
  await f.db.exec(readFileSync('setup_db_phase34_conference_operations.sql','utf8'));
  const p=proposal(f.candidate);await apply(f,[p]);
  await f.db.exec("UPDATE email_delivery_jobs SET status='SENT';UPDATE interview_candidates SET decided_at=now()-interval '5 days';");
  const ruleId=randomUUID();await f.db.query("INSERT INTO team_reminder_rules(id,name,audience,enabled,daily_limit,max_reminders,created_by) VALUES($1,'Synthetic registration reminder','unregistered',true,1,2,$2)",[ruleId,f.admin]);
  const remind=()=>apply(f,[{...proposal(f.candidate,'approved','approved',p.tokenId),ruleId}],'remind');
  assert.equal((await remind()).emailQueued,1);
  await f.db.exec("UPDATE email_delivery_jobs SET status='SENT';UPDATE team_onboarding SET last_reminded_at=now()-interval '3 days';");
  assert.equal((await remind()).emailQueued,0); // Today's rule allowance has been consumed.
  await f.db.exec("UPDATE email_delivery_batches SET created_at=now()-interval '3 days';");
  assert.equal((await remind()).emailQueued,1);
  await f.db.exec("UPDATE email_delivery_jobs SET status='SENT';UPDATE email_delivery_batches SET created_at=now()-interval '3 days';UPDATE team_onboarding SET last_reminded_at=now()-interval '3 days';");
  assert.equal((await remind()).emailQueued,0); // Lifetime cap remains despite a new day.
  await f.db.exec("UPDATE team_reminder_rules SET enabled=false,max_reminders=5;");
  assert.equal((await remind()).emailQueued,0);
  const report=(await f.db.query<{r:{candidates:OnboardingCandidate[]}}>('SELECT admin_team_onboarding_report($1,NULL) AS r',[f.admin])).rows[0].r;
  assert.equal(report.candidates[0].reminder_count,2);
 }finally{await f.db.close();}
});
async function apply(f:Awaited<ReturnType<typeof fixture>>,items:ReturnType<typeof proposal>[],action='decide',request=randomUUID(),send=true) {
  return (await f.db.query<{result:{emailQueued:number;tokensGenerated:number;replayed:boolean;skipped:number;batchId:string}}>(
    'SELECT admin_apply_team_onboarding($1,$2,$3,$4,$5,$6,$7,$8::jsonb) AS result',
    [f.admin,f.round,request,'intent-fingerprint',randomUUID(),action,send,JSON.stringify(items)])).rows[0].result;
}
async function count(db:PGlite,table:string) {return (await db.query<{n:number}>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;}

test('approval atomically creates one single-use token, one email, audit and replay receipt; repeats keep original interview lineage',async()=>{
  const f=await fixture();try{
    const oldJob=randomUUID();await f.db.query("UPDATE interview_candidates SET invitation_job_id=$1,invitation_delivery_status='sent'",[oldJob]);
    const p=proposal(f.candidate),request=randomUUID();const first=await apply(f,[p],'decide',request);
    assert.equal(first.tokensGenerated,1);assert.equal(first.emailQueued,1);
    assert.equal((await apply(f,[{...p,tokenId:randomUUID(),jobId:randomUUID()}],'decide',request)).replayed,true);
    assert.equal(await count(f.db,'invitation_tokens'),1);assert.equal(await count(f.db,'email_delivery_jobs'),1);assert.equal(await count(f.db,'audit_logs'),1);
    const c=(await f.db.query<{invitation_job_id:string;decided_at:string}>('SELECT invitation_job_id,decided_at FROM interview_candidates')).rows[0];
    assert.equal(c.invitation_job_id,oldJob);
    await apply(f,[{...proposal(f.candidate,'approved','approved',p.tokenId),notes:'Updated private notes'}]);
    assert.equal(await count(f.db,'email_delivery_jobs'),1);assert.equal(await count(f.db,'invitation_tokens'),1);
    assert.equal(String((await f.db.query<{decided_at:string}>('SELECT decided_at FROM interview_candidates')).rows[0].decided_at),String(c.decided_at));
    const json=JSON.stringify(first);assert.doesNotMatch(json,/encrypted|tokenHash|formattedCode|ciphertext/);
    const context=(await f.db.query<{context:{kind:string}}>('SELECT context FROM email_delivery_jobs')).rows[0].context;
    assert.equal(context.kind,'ORGANIZER_ONBOARDING');
  }finally{await f.db.close();}
});

test('token, decision and queue writes all roll back on an audit failure; stale decisions and changed tokens cannot clobber newer state',async()=>{
  const f=await fixture();try{
    await f.db.exec(`CREATE FUNCTION reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failed'; END $$;
      CREATE TRIGGER reject_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_audit();`);
    await assert.rejects(apply(f,[proposal(f.candidate)]));
    for(const table of ['invitation_tokens','email_delivery_jobs','team_onboarding','team_onboarding_requests'])assert.equal(await count(f.db,table),0);
    assert.equal((await f.db.query<{decision_status:string}>('SELECT decision_status FROM interview_candidates')).rows[0].decision_status,'pending');
    await f.db.exec('DROP TRIGGER reject_audit ON audit_logs;');const p=proposal(f.candidate);await apply(f,[p]);
    await assert.rejects(apply(f,[proposal(f.candidate,'refused','pending')]));
    await assert.rejects(apply(f,[proposal(f.candidate,'approved','approved',randomUUID())],'prepare'));
    assert.equal(await count(f.db,'email_delivery_jobs'),1);
  }finally{await f.db.close();}
});

test('reminders reuse existing tokens, require delivered invitations, enforce cooldown and exclude submitted registrations',async()=>{
  const f=await fixture();try{
    const p=proposal(f.candidate);await apply(f,[p]);const reminder=()=>apply(f,[proposal(f.candidate,'approved','approved',p.tokenId)],'remind');
    assert.equal((await reminder()).emailQueued,0);
    await f.db.exec("UPDATE email_delivery_jobs SET status='SENT'");assert.equal((await reminder()).emailQueued,1);
    assert.equal((await reminder()).emailQueued,0);assert.equal(await count(f.db,'invitation_tokens'),1);
    await f.db.exec("UPDATE team_onboarding SET last_reminded_at=now()-interval '3 days'; UPDATE email_delivery_jobs SET status='SENT'");
    await f.db.query("INSERT INTO organizer_registrations(id,invitation_token_id,email,review_status) VALUES($1,$2,'candidate@example.test','needs_update')",[randomUUID(),p.tokenId]);
    assert.equal((await reminder()).emailQueued,0);
    const report=(await f.db.query<{r:{candidates:OnboardingCandidate[]}}>('SELECT admin_team_onboarding_report($1,NULL) AS r',[f.admin])).rows[0].r;
    assert.equal(report.candidates[0].review_status,'needs_update');assert.equal(onboardingStage(report.candidates[0]),'needs_update');
    assert.doesNotMatch(JSON.stringify(report),/token_hash|encrypted_code|ciphertext|documents|date_of_birth/);
  }finally{await f.db.close();}
});

test('legacy invitations retain their code, expired access does not silently rotate and role boundaries fail closed',async()=>{
  const f=await fixture();try{
    const existing=randomUUID();await f.db.query(`INSERT INTO invitation_tokens(id,token_hash,token_last4,token_type,label,invitee_email,expires_at)
      VALUES($1,$2,'KEEP','organizer','Original organizer','candidate@example.test',now()+interval '1 day')`,[existing,'a'.repeat(64)]);
    await f.db.exec(`UPDATE invitation_tokens SET metadata='{"recipient_delivery_status":"SENT"}'`);
    const p={...proposal(f.candidate,'approved','pending',existing),hasOriginalCode:false};const result=await apply(f,[p]);assert.equal(result.tokensGenerated,0);assert.equal(result.emailQueued,1);
    const row=(await f.db.query<{token_id:string;encrypted_code:null}>('SELECT token_id,encrypted_code FROM team_onboarding')).rows[0];
    assert.equal(row.token_id,existing);assert.equal(row.encrypted_code,null);
    await f.db.exec("UPDATE invitation_tokens SET expires_at=now()-interval '1 day'; UPDATE email_delivery_jobs SET status='SENT'");
    assert.equal((await apply(f,[proposal(f.candidate,'approved','approved',existing)],'remind')).emailQueued,0);assert.equal(await count(f.db,'invitation_tokens'),1);
    await f.db.exec("UPDATE admin_users SET role='Read-only Viewer'");await assert.rejects(apply(f,[p]));
    await assert.rejects(f.db.query('SELECT admin_team_onboarding_report($1,NULL)',[f.admin]));
    for(const role of ['anon','authenticated']){await f.db.exec(`SET ROLE ${role}`);try{await assert.rejects(f.db.query('SELECT admin_team_onboarding_prepare($1,$2)',[f.admin,[f.candidate]]));}finally{await f.db.exec('RESET ROLE');}}
  }finally{await f.db.close();}
});

test('cross-round approvals share one organizer invitation, and withdrawing the last approval revokes only workflow access',async()=>{
  const f=await fixture();try{
    const p=proposal(f.candidate);await apply(f,[p]);
    const round=randomUUID(),candidate=randomUUID();await f.db.query("INSERT INTO interview_rounds(id,name) VALUES($1,'Second round')",[round]);
    await f.db.query("INSERT INTO interview_candidates(id,interview_round_id,name,email) VALUES($1,$2,'Same person','candidate@example.test')",[candidate,round]);
    await apply({...f,round},[proposal(candidate,'approved','pending',p.tokenId)]);assert.equal(await count(f.db,'email_delivery_jobs'),1);
    await apply(f,[proposal(f.candidate,'refused','approved')]);
    assert.equal((await f.db.query<{status:string}>('SELECT status FROM invitation_tokens')).rows[0].status,'active');
    await apply({...f,round},[proposal(candidate,'pending','approved')]);
    const t=(await f.db.query<{status:string}>('SELECT status FROM invitation_tokens')).rows[0];assert.equal(t.status,'revoked');
    assert.ok((await f.db.query<{encrypted_code:null}>('SELECT encrypted_code FROM team_onboarding')).rows.every(r=>r.encrypted_code===null));
  }finally{await f.db.close();}
});

test('leader summary counts unique people, never marks a file ready with an unverified NDA, and identifies overdue reminders',()=>{
  const now=Date.parse('2026-10-07T19:00:00Z');
  const base={id:'1',email:'same@example.test',decided_at:'2026-10-02T12:00:00Z',token_id:'token',token_status:'active',token_use_count:0,token_max_uses:1,delivery_status:'SENT',registration_id:null} as OnboardingCandidate;
  assert.equal(onboardingStage(base,now),'awaiting_registration');assert.equal(reminderBlock(base,now),null);
  assert.equal(onboardingSummary([base,{...base,id:'2'}],now).total,1);assert.equal(onboardingSummary([base],now).dueReminders,1);
  assert.equal(onboardingStage({...base,registration_id:'reg',review_status:'verified',nda_english_status:'verified',nda_arabic_status:'pending'},now),'needs_review');
  assert.equal(onboardingStage({...base,token_expires_at:'2026-10-03T12:00:00Z'},now),'access_issue');
  assert.ok(reminderBlock({...base,last_reminded_at:'2026-10-07T12:00:00Z'},now));
  assert.equal(canAccessAdminRoute('Super Admin','/admin/team-onboarding'),true);assert.equal(canAccessAdminRoute('Ticketing Manager','/admin/team-onboarding'),true);
  assert.equal(canAccessAdminRoute('Communications Lead','/admin/team-onboarding'),false);
});

test('welcome includes organizer code and direct link; legacy reminders never fabricate working codes and event dates remain planned',()=>{
  const email=buildInterviewAcceptanceEmail('Test <Candidate>','ABCD-EFGH-JKLM');assert.match(email,/ABCD-EFGH-JKLM/);assert.match(email,/org-invite/);assert.doesNotMatch(email,/separate email/);assert.match(email,/Planned date/);assert.match(email,/&lt;Candidate&gt;/);
  const legacy=renderOrganizerRegistrationReminderEmail({name:'Test',daysElapsed:4});assert.doesNotMatch(legacy,/XXXX-XXXX|undefined/);assert.match(legacy,/original email code/);
  const reminder=renderOrganizerRegistrationReminderEmail({name:'Test',formattedCode:'ABCD-EFGH-JKLM',daysElapsed:4});assert.match(reminder,/ABCD-EFGH-JKLM/);assert.match(reminder,/4 days/);
});

test('follow-up ownership and role planning are audited, reject stale saves, and roll back notes if auditing fails',async()=>{
  const f=await fixture();try{
    await apply(f,[proposal(f.candidate)],'decide',randomUUID(),false);
    const save=(previous:string|null,owner='Team lead')=>f.db.query<{r:{updatedAt:string}}>('SELECT admin_team_onboarding_followup($1,$2,$3,$4,$5,$6,$7) AS r',[f.admin,f.candidate,previous,owner,'Volunteer operations','2026-10-12','Arrange first team meeting']);
    const first=(await save(null)).rows[0].r;await assert.rejects(save(null,'Other lead'));
    const report=(await f.db.query<{r:{candidates:OnboardingCandidate[]}}>('SELECT admin_team_onboarding_report($1,NULL) AS r',[f.admin])).rows[0].r;
    assert.equal(report.candidates[0].followup_owner,'Team lead');assert.equal(report.candidates[0].followup_team,'Volunteer operations');
    await f.db.exec(`CREATE FUNCTION reject_followup_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failed'; END $$;
      CREATE TRIGGER reject_followup_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_followup_audit();`);
    await assert.rejects(save(first.updatedAt,'Other lead'));
    assert.equal((await f.db.query<{owner:string}>('SELECT owner FROM team_onboarding_followups')).rows[0].owner,'Team lead');
  }finally{await f.db.close();}
});

test('simultaneous retries of the same approval operation create a single receipt, email and token',async()=>{
  const f=await fixture();try{
    const request=randomUUID(),p=proposal(f.candidate);
    const results=await Promise.all([apply(f,[p],'decide',request),apply(f,[p],'decide',request)]);
    assert.deepEqual(results.map(r=>r.replayed).sort(),[false,true]);assert.equal(await count(f.db,'invitation_tokens'),1);assert.equal(await count(f.db,'email_delivery_jobs'),1);
    assert.equal(await count(f.db,'team_onboarding_requests'),1);
  }finally{await f.db.close();}
});

test('onboarding worker skips submitted, declined, stale, expired and revoked candidates on delivery and retry',async()=>{
  const { createClient }=await import('@supabase/supabase-js');
  const { processEmailJob,encryptEmailPayload }=await import('../netlify/shared/email-jobs');
  const original=globalThis.fetch;const previousKey=process.env.EMAIL_JOB_ENCRYPTION_KEY;
  process.env.EMAIL_JOB_ENCRYPTION_KEY='b'.repeat(64);
  const db=createClient('https://onboarding-fixture.supabase.co','fixture-only');
  const batch=randomUUID(),job=randomUUID(),candidate=randomUUID(),token=randomUUID();let state='valid',sent=0,finished='';
  globalThis.fetch=(async(input,init)=>{
    const url=new URL(String(input));
    if(url.pathname.endsWith('/email_delivery_batches'))return Response.json({payload:null,requested_by:randomUUID(),email_type:'ORGANIZER_ONBOARDING_REMINDER'});
    if(url.pathname.endsWith('/interview_candidates'))return Response.json({email:'candidate@example.test',decision_status:state==='declined'?'refused':'approved'});
    if(url.pathname.endsWith('/invitation_tokens'))return Response.json({id:token,token_type:'organizer',invitee_email:'candidate@example.test',status:state==='revoked'?'revoked':'active',use_count:0,max_uses:1,expires_at:state==='expired'?'2000-01-01T00:00:00Z':null});
    if(url.pathname.endsWith('/team_onboarding'))return Response.json({token_id:token,invitation_job_id:randomUUID(),reminder_job_id:state==='stale'?randomUUID():job});
    if(url.pathname.endsWith('/organizer_registrations'))return state==='query-error'?Response.json({message:'database unavailable'},{status:503}):Response.json(state==='submitted'?[{id:randomUUID()}]:[]);
    if(url.pathname.endsWith('/rpc/finish_email_job')){finished=JSON.parse(String(init?.body)).p_status;return Response.json(true);}
    throw new Error(`Unexpected fixture request ${url.pathname}`);
  }) as typeof fetch;
  try{
    const input={id:job,batch_id:batch,recipient:'candidate@example.test',lease_token:randomUUID(),attempts:1,
      payload:encryptEmailPayload({subject:'Reminder',html:'Original code ABCD-EFGH-JKLM',audience:'ORGANIZER_REMINDER'},batch),context:{kind:'ORGANIZER_REMINDER',candidateId:candidate,tokenId:token}};
    const send=async()=>{sent++;return {success:true};};
    for(const condition of ['submitted','declined','stale','expired','revoked']){state=condition;assert.equal(await processEmailJob(db,input,send),'SKIPPED');assert.equal(finished,'SKIPPED');}
    assert.equal(sent,0);state='query-error';assert.equal(await processEmailJob(db,input,send),'FAILED');assert.equal(sent,0);
    state='valid';assert.equal(await processEmailJob(db,input,send),'SENT');assert.equal(sent,1);
  }finally{globalThis.fetch=original;if(previousKey===undefined)delete process.env.EMAIL_JOB_ENCRYPTION_KEY;else process.env.EMAIL_JOB_ENCRYPTION_KEY=previousKey;}
});

test('server preparation reuses the encrypted original code and never sends private codes to CC or the response',async()=>{
  const { createClient }=await import('@supabase/supabase-js');
  const { applyOnboarding }=await import('../netlify/shared/team-onboarding');
  const { encryptEmailPayload,decryptEmailPayload }=await import('../netlify/shared/email-jobs');
  const { hashInvitationCode }=await import('../netlify/shared/invitation-security');
  const original=globalThis.fetch,previousKey=process.env.EMAIL_JOB_ENCRYPTION_KEY,previousPepper=process.env.INVITATION_TOKEN_PEPPER;
  process.env.EMAIL_JOB_ENCRYPTION_KEY='b'.repeat(64);process.env.INVITATION_TOKEN_PEPPER='fixture-invitation-pepper';
  const candidate=randomUUID(),token=randomUUID(),code='ABCD-EFGH-JKLM';let applied=0;
  const db=createClient('https://onboarding-fixture.supabase.co','fixture-only');
  globalThis.fetch=(async(input,init)=>{
    const url=new URL(String(input));
    if(url.pathname.endsWith('/rpc/admin_team_onboarding_prepare'))return Response.json([{id:candidate,token_id:token,token_hash:hashInvitationCode(code),encrypted_code:encryptEmailPayload({subject:'Secret',html:code,audience:'ONBOARDING_SECRET'},token),decided_at:'2026-10-01T12:00:00Z'}]);
    if(url.pathname.endsWith('/rpc/admin_apply_team_onboarding')){
      applied++;const body=JSON.parse(String(init?.body));const item=body.p_items[0];assert.equal(item.existingTokenId,token);assert.equal(item.tokenHash,undefined);
      const payload=decryptEmailPayload(item.payload,body.p_batch);assert.match(payload.html,/ABCD-EFGH-JKLM/);assert.equal(payload.cc,undefined);assert.equal(payload.bcc,undefined);
      return Response.json({updated:0,tokensGenerated:0,emailQueued:1,skipped:0,batchId:body.p_batch,replayed:false});
    }
    throw new Error(`Unexpected fixture request ${url.pathname}`);
  }) as typeof fetch;
  try{
    const result=await applyOnboarding(db,{adminId:randomUUID(),requestKey:randomUUID(),action:'remind',sendEmail:true,decisions:[{candidateId:candidate,name:'Synthetic Candidate',email:'candidate@example.test',status:'approved',expectedStatus:'approved',notes:''}]});
    assert.equal(applied,1);assert.doesNotMatch(JSON.stringify(result),/ABCD|formattedCode|ciphertext/);
  }finally{globalThis.fetch=original;for(const [key,value] of [['EMAIL_JOB_ENCRYPTION_KEY',previousKey],['INVITATION_TOKEN_PEPPER',previousPepper]])if(value===undefined)delete process.env[key!];else process.env[key!]=value;}
});

test('recruitment round creation rolls back when audit storage is unavailable',async()=>{
  const f=await fixture();try{
    const before=await count(f.db,'interview_rounds');
    await f.db.exec(`CREATE FUNCTION reject_round_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failed'; END $$;
      CREATE TRIGGER reject_round_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_round_audit();`);
    await assert.rejects(f.db.query('SELECT admin_create_interview_round($1,$2)',[f.admin,'New onboarding round']));
    assert.equal(await count(f.db,'interview_rounds'),before);
    await f.db.exec('DROP TRIGGER reject_round_audit ON audit_logs;');await f.db.query('SELECT admin_create_interview_round($1,$2)',[f.admin,'New onboarding round']);
    assert.equal(await count(f.db,'interview_rounds'),before+1);
  }finally{await f.db.close();}
});

test('onboarding API replays a lost response after registration, rejects unauthorized roles and does not expose encrypted codes',async()=>{
  const jwt=(await import('jsonwebtoken')).default;
  process.env.SUPABASE_URL='https://onboarding-api-fixture.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='fixture-only';process.env.JWT_SECRET='onboarding-fixture-secret';
  const { handler }=await import('../netlify/functions/admin-team-onboarding');
  const { onboardingRequestFingerprint }=await import('../netlify/shared/team-onboarding');
  const admin=randomUUID(),candidate=randomUUID(),request=randomUUID();let role='Super Admin',mutations=0;const receipt=true;
  const original=globalThis.fetch;
  const claims=()=>jwt.sign({id:admin,username:'ahmadnazertedxamman',role,sessionVersion:1},process.env.JWT_SECRET!,{issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel',expiresIn:'5m'});
  const invoke=(method='POST')=>handler({httpMethod:method,headers:{authorization:`Bearer ${claims()}`},queryStringParameters:{},body:JSON.stringify({action:'remind',requestKey:request,candidateIds:[candidate]})} as never,{} as never,()=>{});
  globalThis.fetch=(async(input,init)=>{
    const url=new URL(String(input));if(init?.method && init.method!=='GET')mutations++;
    if(url.pathname.endsWith('/admin_users'))return Response.json({id:admin,username:'ahmadnazertedxamman',role,status:'active',session_version:1,totp_enabled:true});
    if(url.pathname.endsWith('/rpc/admin_team_onboarding_report'))return Response.json({candidates:[{id:candidate,name:'Local Candidate',email:'candidate@example.test',registration_id:'already-completed'}]});
    if(url.pathname.endsWith('/team_onboarding_requests'))return Response.json(receipt?{admin_id:admin,fingerprint:onboardingRequestFingerprint('remind',undefined,true,[{candidateId:candidate,status:'approved',notes:''}]),result:{success:true,emailQueued:1,tokensGenerated:0}}:null);
    throw new Error(`Unexpected fixture request ${url.pathname}`);
  }) as typeof fetch;
  try{
    const response=await invoke();assert.ok(response);assert.equal(response.statusCode,200);assert.equal(JSON.parse(response.body).replayed,true);
    assert.doesNotMatch(response.body,/encrypted_code|token_hash|formattedCode|ciphertext/);assert.equal(mutations,1); // read-only report RPC, no queue mutation
    role='Read-only Viewer';const denied=await invoke();assert.ok(denied);assert.equal(denied.statusCode,403);assert.equal(mutations,1);
  }finally{globalThis.fetch=original;}
});

test('an older unsent hash-only invitation is flagged for access review instead of sending a fabricated or unusable code',async()=>{
  const f=await fixture();try{
    const existing=randomUUID();await f.db.query(`INSERT INTO invitation_tokens(id,token_hash,token_last4,token_type,label,invitee_email)
      VALUES($1,$2,'KEEP','organizer','Original organizer','candidate@example.test')`,[existing,'a'.repeat(64)]);
    const p={...proposal(f.candidate,'approved','pending',existing),hasOriginalCode:false};
    assert.equal((await apply(f,[p])).emailQueued,0);assert.equal(await count(f.db,'invitation_tokens'),1);
    const r=(await f.db.query<{r:{candidates:OnboardingCandidate[]}}>('SELECT admin_team_onboarding_report($1,NULL) AS r',[f.admin])).rows[0].r;
    assert.equal(onboardingStage(r.candidates[0]),'access_issue');
  }finally{await f.db.close();}
});

test('encrypted invitation codes are purged after expiry without deleting token hashes or delivery history',async()=>{
  const f=await fixture();try{
    const p=proposal(f.candidate);await apply(f,[p]);await f.db.exec("UPDATE invitation_tokens SET expires_at=now()-interval '1 day'");
    const result=(await f.db.query<{n:number}>('SELECT purge_team_onboarding_secrets() AS n')).rows[0].n;assert.equal(result,1);
    assert.equal((await f.db.query<{encrypted_code:null}>('SELECT encrypted_code FROM team_onboarding')).rows[0].encrypted_code,null);
    assert.equal(await count(f.db,'invitation_tokens'),1);assert.equal(await count(f.db,'email_delivery_jobs'),1);assert.equal(await count(f.db,'audit_logs'),1);
  }finally{await f.db.close();}
});
