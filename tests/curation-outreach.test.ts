import test from'node:test';
import assert from'node:assert/strict';
import{randomUUID}from'node:crypto';
import{readFile}from'node:fs/promises';
import{fixture,manager,member,outsider}from'./helpers/curation-fixture';
import{signOutreachPreview,verifyOutreachPreview,curationOutreachEmail}from'../netlify/shared/curation-outreach';
const phase=await readFile('setup_db_phase59_curation_outreach.sql','utf8');
async function setup(){const db=await fixture();await db.exec(await readFile('setup_db_phase54_curation_calendar.sql','utf8'));await db.exec('create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text);grant usage on schema storage to service_role;grant all on all tables in schema storage to service_role;');await db.exec(await readFile('setup_db_phase58_curation_dossiers.sql','utf8'));await db.exec(phase);const candidate=randomUUID();await db.query('select curation_mutate($1,$2,$3,$4)',[member,randomUUID(),'candidate',JSON.stringify({id:candidate,version:0,fields:{name:'Synthetic Speaker',email:'speaker@example.test',owner_id:member}})]);return{db,candidate};}
async function queue(db:Awaited<ReturnType<typeof fixture>>,candidate:string,request=randomUUID(),patch:{admin?:string;subject?:string;body?:string;version?:number;resources?:string[];meeting?:string;review?:unknown}={}){
 const attachments=(await db.query('SELECT id,version,sha256,size_bytes FROM curation_resources WHERE id=ANY($1) ORDER BY id',[patch.resources||[]])).rows;
 const meeting=patch.meeting?(await db.query<{version:number}>('SELECT version FROM curation_meetings WHERE id=$1',[patch.meeting])).rows[0]:null;
 const review=patch.review||{meetingVersion:meeting?.version??null,attachments};
 const r=await db.query<{r:{id:string;jobId:string;replayed:boolean;status:string}}>('select curation_queue_outreach($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) r',[patch.admin||member,request,candidate,patch.version||1,patch.subject||'A speaker conversation',patch.body||'A thoughtful individual message.',patch.meeting||null,patch.resources||[],randomUUID(),JSON.stringify({version:1,ciphertext:'syntheticencryptedfixture'}),JSON.stringify(review)]);return r.rows[0].r;
}
test('email previews bind exact recipient context, content, actor, attachments and expiry',()=>{
 process.env.JWT_SECRET='synthetic-outreach-preview-secret';const draft={subject:'Conversation',body:'Hello, Speaker.',meetingId:null,resourceIds:[]};const now=Date.now(),signed=signOutreachPreview(member,'candidate',1,draft,now);
 assert.equal(verifyOutreachPreview(signed,member,'candidate',1,draft,now),true);assert.equal(verifyOutreachPreview(signed,manager,'candidate',1,draft,now),false);assert.equal(verifyOutreachPreview(signed,member,'candidate',2,draft,now),false);assert.equal(verifyOutreachPreview(signed,member,'candidate',1,{...draft,body:'Changed'},now),false);assert.equal(verifyOutreachPreview(signed,member,'candidate',1,draft,now+16*60000),false);
 const html=curationOutreachEmail('Speaker','<script>alert(1)</script>');assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('admin/curation'));
});
test('reviewed outreach queues once, rejects changed retries and cannot duplicate a pending or sent message',async()=>{
 const{db,candidate}=await setup();try{const request=randomUUID(),first=await queue(db,candidate,request);assert.equal(first.replayed,false);assert.equal((await queue(db,candidate,request)).replayed,true);assert.equal((await db.query('select * from email_delivery_jobs')).rows.length,1);
 await assert.rejects(queue(db,candidate,request,{body:'Changed retry'}),/changed/);await assert.rejects(queue(db,candidate),/earlier message/);
 await db.query("update email_delivery_jobs set status='SENT' where id=$1",[first.jobId]);await assert.rejects(queue(db,candidate),/identical message/);
 assert.equal((await db.query('select stage from curation_candidates where id=$1',[candidate])).rows[0].stage,'new');
 }finally{await db.close();}
});
test('outreach validates active contacts, selected files, current versions and mandatory audits',async()=>{
 const{db,candidate}=await setup();try{await assert.rejects(queue(db,candidate,undefined,{admin:outsider}),/denied/);await assert.rejects(queue(db,candidate,undefined,{version:5}),/changed/);await assert.rejects(queue(db,candidate,undefined,{resources:[randomUUID()]}),/active files/);
 await db.exec("create function reject_outreach_audit() returns trigger language plpgsql as $$begin if new.action='CURATION_OUTREACH_QUEUED' then raise exception 'audit unavailable';end if;return new;end$$;create trigger no_outreach_audit before insert on audit_logs for each row execute function reject_outreach_audit();");
 await assert.rejects(queue(db,candidate),/audit unavailable/);assert.equal((await db.query('select * from email_delivery_jobs')).rows.length,0);assert.equal((await db.query('select * from curation_outreach_requests')).rows.length,0);
 }finally{await db.close();}
});
test('fresh eligibility cancels changed contacts, withdrawn speakers, archived attachments and revoked curators',async()=>{
 const{db,candidate}=await setup();try{const first=await queue(db,candidate);const eligible=async()=> (await db.query<{ok:boolean}>('select curation_outreach_eligible($1) ok',[first.jobId])).rows[0].ok;assert.equal(await eligible(),true);await db.query("update curation_candidates set email='changed@example.test' where id=$1",[candidate]);assert.equal(await eligible(),false);await db.query("update curation_candidates set email='speaker@example.test',stage='withdrawn' where id=$1",[candidate]);assert.equal(await eligible(),false);await db.query("update curation_candidates set stage='new' where id=$1",[candidate]);await db.query('update curation_members set active=false where admin_id=$1',[member]);assert.equal(await eligible(),false);
 }finally{await db.close();}
});
test('cancellation is audited and cannot cancel an email after a delivery attempt',async()=>{
 const{db,candidate}=await setup();try{const request=randomUUID(),first=await queue(db,candidate,request);const cancel=()=>db.query<{r:{cancelled:boolean;replayed:boolean}}>('select curation_cancel_outreach($1,$2) r',[member,request]);assert.equal((await cancel()).rows[0].r.cancelled,true);assert.equal((await cancel()).rows[0].r.replayed,true);assert.equal((await db.query('select status from email_delivery_jobs where id=$1',[first.jobId])).rows[0].status,'CANCELLED');
 const second=randomUUID();await queue(db,candidate,second,{body:'A second, different conversation.'});await db.exec("update email_delivery_jobs set status='SENDING' where status='QUEUED'");await assert.rejects(db.query('select curation_cancel_outreach($1,$2)',[member,second]),/already sending/);
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);await assert.rejects(db.query('select * from curation_outreach_requests'),/permission denied/);await assert.rejects(db.query('select curation_outreach_eligible($1)',[first.jobId]),/permission denied/);await db.exec('reset role');}
 }finally{await db.close();}
});

test('queued attachments remain bound to this speaker and cancel if a file is archived',async()=>{
 const{db,candidate}=await setup();try{const id=randomUUID(),sha='a'.repeat(64),path=candidate+'/'+id+'/'+sha+'.pdf';await db.query('insert into storage.objects(bucket_id,name) values($1,$2)',['curation-documents',path]);await db.query('select curation_save_resource($1,$2,$3,$4,NULL,0,$5)',[member,id,candidate,'upload',JSON.stringify({title:'Approved outline',category:'outline',storage_path:path,file_name:'outline.pdf',mime_type:'application/pdf',size_bytes:100,sha256:sha})]);const r=await queue(db,candidate,undefined,{resources:[id]});assert.equal((await db.query<{ok:boolean}>('select curation_outreach_eligible($1) ok',[r.jobId])).rows[0].ok,true);await db.query('select curation_save_resource($1,$2,$3,$4,$5,1,$6)',[member,randomUUID(),candidate,'archive',id,'{}']);assert.equal((await db.query<{ok:boolean}>('select curation_outreach_eligible($1) ok',[r.jobId])).rows[0].ok,false);
 }finally{await db.close();}
});
test('delivery receipts advance only a still-current untouched prospect and remain atomic on audit failure',async()=>{
 const{db,candidate}=await setup();try{
  await db.exec("create or replace function finish_email_job_before_curation_outreach(p_id uuid,p_lease uuid,p_status text,p_error text default null) returns boolean language plpgsql as $$begin update email_delivery_jobs set status=p_status where id=p_id and status='SENDING';return found;end$$;");
  const first=await queue(db,candidate);await db.query("update email_delivery_jobs set status='SENDING' where id=$1",[first.jobId]);
  await db.exec("create function reject_sent_outreach_audit() returns trigger language plpgsql as $$begin if new.action='CURATION_OUTREACH_SENT' then raise exception 'audit unavailable';end if;return new;end$$;create trigger reject_sent_outreach_audit before insert on audit_logs for each row execute function reject_sent_outreach_audit();");
  await assert.rejects(db.query('select finish_email_job($1,$2,$3,NULL)',[first.jobId,randomUUID(),'SENT']),/audit unavailable/);assert.equal((await db.query('select status from email_delivery_jobs where id=$1',[first.jobId])).rows[0].status,'SENDING');assert.equal((await db.query('select stage from curation_candidates where id=$1',[candidate])).rows[0].stage,'new');
  await db.exec('drop trigger reject_sent_outreach_audit on audit_logs');assert.equal((await db.query<{ok:boolean}>('select finish_email_job($1,$2,$3,NULL) ok',[first.jobId,randomUUID(),'SENT'])).rows[0].ok,true);assert.equal((await db.query('select stage from curation_candidates where id=$1',[candidate])).rows[0].stage,'contacted');assert.equal((await db.query<{ok:boolean}>('select finish_email_job($1,$2,$3,NULL) ok',[first.jobId,randomUUID(),'SENT'])).rows[0].ok,false);
 }finally{await db.close();}
});

test('outreach replay receipts retain real delivery status after workflow changes and reject changed requests',async()=>{
 const{db,candidate}=await setup();try{
  const request=randomUUID(),first=await queue(db,candidate,request);
  await db.query("UPDATE email_delivery_jobs SET status='SENT' WHERE id=$1",[first.jobId]);await db.query("UPDATE curation_candidates SET stage='contacted',version=version+1 WHERE id=$1",[candidate]);
  const replay=await queue(db,candidate,request);assert.equal(replay.status,'SENT');assert.equal(replay.replayed,true);
  const input={candidate,version:1,subject:'A speaker conversation',body:'A thoughtful individual message.',meeting:null,resources:[]};
  const receipt=(await db.query<{r:{status:string;replayed:boolean}}>('SELECT curation_outreach_receipt($1,$2,$3) r',[member,request,JSON.stringify(input)])).rows[0].r;assert.equal(receipt.status,'SENT');assert.equal(receipt.replayed,true);
  await assert.rejects(db.query('SELECT curation_outreach_receipt($1,$2,$3)',[member,request,JSON.stringify({...input,body:'Changed body'})]),/changed/);
  await assert.rejects(db.query('SELECT curation_outreach_receipt($1,$2,$3)',[manager,request,JSON.stringify(input)]),/changed/);
  for(const role of ['anon','authenticated']){await db.exec('SET ROLE '+role);await assert.rejects(db.query('SELECT curation_outreach_receipt($1,$2,$3)',[member,request,JSON.stringify(input)]),/permission denied/);await db.exec('RESET ROLE');}
 }finally{await db.close();}
});

test('reviewed meeting messages reject changed previews and cancel when the confirmed meeting changes or goes stale',async()=>{
 const{db,candidate}=await setup();try{
  const meeting=randomUUID();await db.query("INSERT INTO curation_meetings(id,title,candidate_id,starts_at,ends_at,status,meeting_url,last_synced_at,participant_ids,created_by) VALUES($1,'Speaker call',$2,now()+interval '3 hours',now()+interval '4 hours','scheduled','https://meet.google.com/abc-defg-hij',now(),$3,$4)",[meeting,candidate,[member],member]);
  await assert.rejects(queue(db,candidate,undefined,{meeting,review:{meetingVersion:2,attachments:[]}}),/Meeting changed/);assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);
  const first=await queue(db,candidate,undefined,{meeting});const eligible=async()=>(await db.query<{ok:boolean}>('SELECT curation_outreach_eligible($1) ok',[first.jobId])).rows[0].ok;assert.equal(await eligible(),true);
  await db.query("UPDATE curation_meetings SET meeting_url='https://meet.google.com/xyz-abcd-efg' WHERE id=$1",[meeting]);assert.equal(await eligible(),false,'A changed Meet URL must not leave an old link eligible');
  await db.query("UPDATE curation_meetings SET meeting_url='https://meet.google.com/abc-defg-hij',last_synced_at=now()-interval '16 minutes' WHERE id=$1",[meeting]);assert.equal(await eligible(),false);
  await db.query('UPDATE curation_meetings SET last_synced_at=now(),version=version+1 WHERE id=$1',[meeting]);assert.equal(await eligible(),false);
 }finally{await db.close();}
});

test('attachment snapshot changes between preview and queue do not reserve an email',async()=>{
 const{db,candidate}=await setup();try{
  const id=randomUUID(),sha='c'.repeat(64),path=candidate+'/'+id+'/'+sha+'.pdf';await db.query('INSERT INTO storage.objects(bucket_id,name) VALUES($1,$2)',['curation-documents',path]);
  await db.query('SELECT curation_save_resource($1,$2,$3,$4,NULL,0,$5)',[member,id,candidate,'upload',JSON.stringify({title:'Current outline',category:'outline',storage_path:path,file_name:'outline.pdf',mime_type:'application/pdf',size_bytes:100,sha256:sha})]);
  await assert.rejects(queue(db,candidate,undefined,{resources:[id],review:{meetingVersion:null,attachments:[{id,version:0,sha256:sha,size_bytes:100}]}}),/files changed/);
  assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);
 }finally{await db.close();}
});
