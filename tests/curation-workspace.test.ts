import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {PGlite} from '@electric-sql/pglite';
import {fixture,manager,member,other,outsider,nomination,newRegistration,newMember} from './helpers/curation-fixture';

type Item={id:string;version:number;[key:string]:unknown};
async function mutate(db:PGlite,actor:string,action:string,input:unknown,request=randomUUID()){
 return (await db.query<{result:{item:Item;replayed:boolean;alreadyImported?:boolean}}>('SELECT curation_mutate($1,$2,$3,$4::jsonb) result',[actor,request,action,JSON.stringify(input)])).rows[0].result;
}
const candidateInput=(extra={})=>({id:randomUUID(),version:0,fields:{name:'Synthetic Speaker',email:'speaker@example.test',pillar:'self',owner_id:member,...extra}});

test('curation access is scoped, revoked memberships fail closed, and other role mappings are preserved',async()=>{
 const db=await fixture();try{
  const dashboard=(await db.query<{report:Record<string,unknown>}>('SELECT curation_dashboard($1) report',[member])).rows[0].report;
  assert.equal((dashboard.viewer as {id:string}).id,member);
  assert.equal((dashboard.members as unknown[]).length,3);
  assert.doesNotMatch(JSON.stringify(dashboard),/password_hash|token_hash|ciphertext|recovery_email|bootstrap/);
  assert.deepEqual((await db.query<{pages:string[]}>('SELECT admin_role_pages($1) pages',['Sponsorship Team'])).rows[0].pages,['/admin/sponsorship']);
  assert.deepEqual((await db.query<{pages:string[]}>('SELECT admin_role_pages($1) pages',['Curation Team'])).rows[0].pages,['/admin/curation','/admin/speakers']);
  await assert.rejects(db.query('SELECT curation_dashboard($1)',[outsider]));
  await db.query("UPDATE admin_users SET page_access=ARRAY['/admin/curation','/admin/speakers','/admin/smtp-settings'] WHERE id=$1",[member]);await assert.rejects(db.query('SELECT curation_dashboard($1)',[member]));
  await db.query("UPDATE admin_users SET page_access=ARRAY['/admin/curation','/admin/speakers'],status='inactive' WHERE id=$1",[member]);await assert.rejects(db.query('SELECT curation_dashboard($1)',[member]));
  for(const role of ['anon','authenticated']){await db.exec('SET ROLE '+role);await assert.rejects(db.query('SELECT curation_dashboard($1)',[manager]));await assert.rejects(db.query('SELECT * FROM curation_candidates'));await db.exec('RESET ROLE');}
 }finally{await db.close();}
});

test('candidate and task writes are versioned, request-idempotent and preserve a colleague’s newer changes',async()=>{
 const db=await fixture();try{
  const input=candidateInput(),request=randomUUID();const first=await mutate(db,member,'candidate',input,request);assert.equal(first.item.version,1);
  const before=(await db.query<{n:number}>('SELECT count(*)::int n FROM audit_logs')).rows[0].n;
  assert.equal((await mutate(db,member,'candidate',input,request)).replayed,true);
  assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM audit_logs')).rows[0].n,before);
  await assert.rejects(mutate(db,member,'candidate',{...input,fields:{...input.fields,name:'Changed request'}},request));
  const race=await Promise.allSettled([
   mutate(db,member,'candidate',{id:first.item.id,version:1,fields:{notes:'First colleague update'}}),
   mutate(db,other,'candidate',{id:first.item.id,version:1,fields:{notes:'Second colleague update'}})
  ]);assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal(race.filter(r=>r.status==='rejected').length,1);
  const current=(await db.query<Item>('SELECT * FROM curation_candidates WHERE id=$1',[first.item.id])).rows[0];assert.equal(current.version,2);
  const task=await mutate(db,other,'task',{id:randomUUID(),version:0,fields:{candidate_id:first.item.id,title:'Review the central idea',description:'Check evidence and the key takeaway.',owner_id:member,status:'todo',priority:'high'}});
  assert.equal(task.item.version,1);assert.equal(task.item.owner_id,member);
  await mutate(db,member,'activity',{fields:{candidate_id:first.item.id,task_id:task.item.id,body:'Evidence review completed; arrange a coaching call.'}});
  assert.equal((await db.query<{n:number}>("SELECT count(*)::int n FROM curation_activity WHERE action='activity'")).rows[0].n,1);
 }finally{await db.close();}
});

test('invalid ownership and audit failures cannot leave partial task or preference changes',async()=>{
 const db=await fixture();try{
  await assert.rejects(mutate(db,member,'candidate',candidateInput({owner_id:outsider})));
  assert.equal((await db.query('SELECT * FROM curation_candidates')).rows.length,0);
  const input={id:randomUUID(),version:0,fields:{title:'Synthetic audited task',owner_id:member}};
  await db.exec("CREATE FUNCTION reject_curation_audit() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF NEW.action LIKE 'CURATION_%' THEN RAISE EXCEPTION 'Audit unavailable';END IF;RETURN NEW;END$$;CREATE TRIGGER reject_curation_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_curation_audit();");
  await assert.rejects(mutate(db,member,'task',input));assert.equal((await db.query('SELECT * FROM curation_tasks')).rows.length,0);assert.equal((await db.query('SELECT * FROM curation_activity')).rows.length,0);assert.equal((await db.query('SELECT * FROM curation_requests')).rows.length,0);
  await assert.rejects(mutate(db,member,'preferences',{fields:{email_enabled:false}}));assert.equal((await db.query<{enabled:boolean}>('SELECT email_enabled enabled FROM curation_members WHERE admin_id=$1',[member])).rows[0].enabled,true);
  await db.exec('DROP TRIGGER reject_curation_audit ON audit_logs');await mutate(db,member,'task',input);assert.equal((await db.query('SELECT * FROM curation_tasks')).rows.length,1);
 }finally{await db.close();}
});

test('nomination import is unique across distinct requests and keeps the original nomination intact',async()=>{
 const db=await fixture();try{
  const before=(await db.query('SELECT * FROM speaker_nominations WHERE id=$1',[nomination])).rows[0];
  const first=await mutate(db,member,'import_nomination',{id:nomination,fields:{owner_id:other}});
  const repeat=await mutate(db,other,'import_nomination',{id:nomination,fields:{owner_id:member}});
  assert.equal(repeat.alreadyImported,true);assert.equal(repeat.item.id,first.item.id);assert.equal(repeat.item.owner_id,other);assert.equal((await db.query('SELECT * FROM curation_candidates')).rows.length,1);
  assert.deepEqual((await db.query('SELECT * FROM speaker_nominations WHERE id=$1',[nomination])).rows[0],before);
  assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);
 }finally{await db.close();}
});

test('meeting drafts validate people and prevent direct edits that bypass a managed Google invitation',async()=>{
 const db=await fixture();try{
  const start=new Date(Date.now()+86400000).toISOString(),end=new Date(Date.now()+90000000).toISOString();
  const first=await mutate(db,member,'meeting',{id:randomUUID(),version:0,fields:{title:'Idea review',starts_at:start,ends_at:end,participant_ids:[member,member,other],guests:[{email:'Guest@Example.test',name:'Fixture Guest'}],agenda:'Discuss the key takeaway.'}});
  assert.deepEqual(first.item.participant_ids,[member,other]);assert.deepEqual(first.item.guests,[{email:'guest@example.test',name:'Fixture Guest'}]);assert.equal(first.item.status,'draft');
  await assert.rejects(mutate(db,member,'meeting',{id:first.item.id,version:1,fields:{status:'scheduled'}}));
  await assert.rejects(mutate(db,member,'meeting',{id:first.item.id,version:1,fields:{participant_ids:[outsider]}}));
  await assert.rejects(mutate(db,member,'meeting',{id:first.item.id,version:1,fields:{google_event_id:'do-not-bypass-provider'}}));
  await db.query("UPDATE curation_meetings SET status='scheduled',google_event_id='c0123456789abcdef0123456789abcdef',meeting_url='https://meet.google.com/abc-defg-hij' WHERE id=$1",[first.item.id]);
  await assert.rejects(mutate(db,member,'meeting',{id:first.item.id,version:1,fields:{starts_at:new Date(Date.now()+172800000).toISOString()}}));
  await mutate(db,member,'meeting',{id:first.item.id,version:1,fields:{notes:'Briefing notes are ready.'}});
  assert.equal((await db.query<Item>('SELECT * FROM curation_meetings WHERE id=$1',[first.item.id])).rows[0].version,2);
 }finally{await db.close();}
});

test('provisioning links accepted organizers and preserves management credentials and unrelated accounts',async()=>{
 const db=await fixture();try{
  const hash='$2b$12$'+'A'.repeat(53),request=randomUUID(),input={username:'new.curator',displayName:'New Curator',email:'new@example.test',passwordHash:hash,registrationId:newRegistration};
  const run=()=>db.query<{result:{created:boolean;replayed:boolean;user:{id:string}}}>('SELECT curation_provision_member($1,$2,$3,$4::jsonb) result',[manager,request,newMember,JSON.stringify(input)]);
  assert.equal((await run()).rows[0].result.created,true);assert.equal((await run()).rows[0].result.replayed,true);
  const account=(await db.query<{role:string;page_access:string[];must_change_password:boolean}>('SELECT role,page_access,must_change_password FROM admin_users WHERE id=$1',[newMember])).rows[0];assert.equal(account.role,'Curation Team');assert.deepEqual(account.page_access,['/admin/curation','/admin/speakers']);assert.equal(account.must_change_password,true);
  assert.doesNotMatch(JSON.stringify((await db.query('SELECT input,result FROM curation_requests')).rows),/\$2b\$12\$/);
  const before=(await db.query('SELECT * FROM admin_users WHERE id=$1',[manager])).rows[0];
  await db.query('SELECT curation_provision_member($1,$2,$3,$4::jsonb)',[manager,randomUUID(),manager,JSON.stringify({username:'ahmadnazertedxamman',displayName:'Fixture Management',email:'manager@example.test'})]);
  assert.deepEqual((await db.query('SELECT * FROM admin_users WHERE id=$1',[manager])).rows[0],before);
  await assert.rejects(db.query('SELECT curation_provision_member($1,$2,$3,$4::jsonb)',[manager,randomUUID(),outsider,JSON.stringify({username:'fixture.outsider',displayName:'Outsider',email:'outsider@example.test',passwordHash:hash})]));
  await assert.rejects(db.query('SELECT curation_provision_member($1,$2,$3,$4::jsonb)',[member,randomUUID(),randomUUID(),JSON.stringify(input)]));
 }finally{await db.close();}
});

test('account setup emails are single-use, deduplicated, eligibility checked and activation audits roll back',async()=>{
 const db=await fixture();try{
  const payload=JSON.stringify({version:1,ciphertext:'synthetic-encrypted-fixture'});
  const request=randomUUID(),batch=randomUUID();
  const issue=(hash:string,req=randomUUID(),b=randomUUID())=>db.query<{result:{id:string;jobId:string;replayed:boolean}}>('SELECT curation_issue_invite($1,$2,$3,$4,$5,$6::jsonb) result',[manager,req,member,hash,b,payload]);
  const first=(await issue('a'.repeat(64),request,batch)).rows[0].result;assert.equal((await issue('a'.repeat(64),request,batch)).rows[0].result.replayed,true);assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,1);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_email_eligible($1) ok',[first.jobId])).rows[0].ok,true);
  const second=(await issue('b'.repeat(64))).rows[0].result;assert.equal((await db.query<{ok:boolean}>('SELECT curation_email_eligible($1) ok',[first.jobId])).rows[0].ok,false);assert.equal((await db.query<{status:string}>('SELECT status FROM email_delivery_jobs WHERE id=$1',[first.jobId])).rows[0].status,'CANCELLED');
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_activate_account($1,$2) ok',['b'.repeat(64),'short'])).rows[0].ok,false);
  const previous=(await db.query('SELECT password_hash,session_version FROM admin_users WHERE id=$1',[member])).rows[0];
  await db.exec("CREATE FUNCTION reject_activation_audit() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF NEW.action='CURATION_ACCOUNT_ACTIVATED' THEN RAISE EXCEPTION 'Audit unavailable';END IF;RETURN NEW;END$$;CREATE TRIGGER reject_activation_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_activation_audit();");
  const phrase='Synthetic secure curation fixture phrase.';
  await assert.rejects(db.query('SELECT curation_activate_account($1,$2)',['b'.repeat(64),phrase]));assert.deepEqual((await db.query('SELECT password_hash,session_version FROM admin_users WHERE id=$1',[member])).rows[0],previous);assert.equal((await db.query<{ok:boolean}>('SELECT curation_email_eligible($1) ok',[second.jobId])).rows[0].ok,true);
  await db.exec('DROP TRIGGER reject_activation_audit ON audit_logs');assert.equal((await db.query<{ok:boolean}>('SELECT curation_activate_account($1,$2) ok',['b'.repeat(64),phrase])).rows[0].ok,true);assert.equal((await db.query<{ok:boolean}>('SELECT curation_activate_account($1,$2) ok',['b'.repeat(64),phrase])).rows[0].ok,false);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_verify_password($1,$2) ok',[member,phrase])).rows[0].ok,true);assert.equal((await db.query<{ok:boolean}>('SELECT curation_email_eligible($1) ok',[second.jobId])).rows[0].ok,false);
  const dashboard=(await db.query('SELECT curation_dashboard($1) result',[member])).rows[0];assert.doesNotMatch(JSON.stringify(dashboard),/token_hash|password_hash|ciphertext|fixture phrase/);
 }finally{await db.close();}
});
