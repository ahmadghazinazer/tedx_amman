import test from 'node:test';
import assert from 'node:assert/strict';
import{randomUUID}from'node:crypto';
import{readFile}from'node:fs/promises';
import{fixture,manager,member,other,outsider,nomination}from'./helpers/curation-fixture';
const phase=await readFile('setup_db_phase55_curation_speaker_editing.sql','utf8');
async function setup(){const db=await fixture();await db.exec(phase);return db;}
const profile={name:'Synthetic Curated Speaker',title:'Community researcher',edition_year:2027,image_url:'https://example.test/portrait.webp',status:'active',is_revealed:false,display_order:1,talk_tags:['community']};
async function mutate(db:Awaited<ReturnType<typeof fixture>>,admin:string,request:string,action:string,id:string|null,expected:unknown,data:unknown){const result=await db.query<{result:Record<string,any>}>('select admin_mutate_speaker($1,$2,$3,$4,$5,$6::jsonb) result',[admin,request,action,id,expected,JSON.stringify(data)]);return result.rows[0].result;}
test('curation speaker create/edit/hide are audited, versioned and exact-retry idempotent',async()=>{
 const db=await setup();try{await db.exec('set role service_role');const request=randomUUID();const first=await mutate(db,member,request,'create',null,null,profile);assert.equal(first.speaker.id,request);assert.equal(first.speaker.is_revealed,false);const retry=await mutate(db,member,request,'create',null,null,profile);assert.deepEqual(retry,first);assert.equal((await db.query('select count(*)::int n from audit_logs')).rows[0].n,1);
 await assert.rejects(mutate(db,member,request,'create',null,null,{...profile,name:'Changed retry'}),/Request changed/);
 const hidden=await mutate(db,other,randomUUID(),'set_status',request,first.speaker.updated_at,{status:'hidden'});assert.equal(hidden.speaker.status,'hidden');
 await assert.rejects(mutate(db,member,randomUUID(),'update',request,first.speaker.updated_at,{name:'Stale'}),/changed/);
 await assert.rejects(mutate(db,member,randomUUID(),'delete',request,hidden.speaker.updated_at,{}),/archive instead/);
 await assert.rejects(mutate(db,member,randomUUID(),'create',null,null,{...profile,edition_year:2025}),/2027/);
 }finally{await db.close();}
});
test('audit failure rolls back the speaker, nomination and intake together with request receipts',async()=>{
 const db=await setup();try{
  await db.exec("create function reject_curation_editor_audit() returns trigger language plpgsql as $$ begin raise exception 'audit unavailable';end $$;create trigger reject_curation_editor_audit before insert on audit_logs for each row execute function reject_curation_editor_audit();");
  await assert.rejects(mutate(db,member,randomUUID(),'create',null,null,profile),/audit unavailable/);
  assert.equal((await db.query('select count(*)::int n from speakers')).rows[0].n,0);assert.equal((await db.query('select count(*)::int n from speaker_editor_requests')).rows[0].n,0);
  const row=(await db.query<{updated_at:string}>('select updated_at from speaker_nominations where id=$1',[nomination])).rows[0];
  await assert.rejects(db.query('select admin_review_speaker_nomination($1,$2,$3,$4,$5,$6)',[member,randomUUID(),nomination,row.updated_at,'shortlisted','Synthetic review']),/audit unavailable/);
  assert.equal((await db.query('select status from speaker_nominations where id=$1',[nomination])).rows[0].status,'new');
  await assert.rejects(db.query('select curation_set_nomination_intake($1,$2,$3,$4)',[member,randomUUID(),'OPEN','CLOSED']),/audit unavailable/);
  assert.equal((await db.query('select status_speaker_nominations from site_settings')).rows[0].status_speaker_nominations,'OPEN');
 }finally{await db.close();}
});
test('nomination review and intake support safe replay and reject stale updates',async()=>{
 const db=await setup();try{const initial=(await db.query<{updated_at:string}>('select updated_at from speaker_nominations where id=$1',[nomination])).rows[0];const request=randomUUID();const args=[member,request,nomination,initial.updated_at,'shortlisted','Strong idea; research next.'];const first=await db.query('select admin_review_speaker_nomination($1,$2,$3,$4,$5,$6) result',args);const again=await db.query('select admin_review_speaker_nomination($1,$2,$3,$4,$5,$6) result',args);assert.deepEqual(again.rows,first.rows);
 await assert.rejects(db.query('select admin_review_speaker_nomination($1,$2,$3,$4,$5,$6)',[other,randomUUID(),nomination,initial.updated_at,'declined','Stale decision']),/changed/);
 const intake=randomUUID();await db.query('select curation_set_nomination_intake($1,$2,$3,$4)',[member,intake,'OPEN','CLOSED']);await db.query('select curation_set_nomination_intake($1,$2,$3,$4)',[member,intake,'OPEN','CLOSED']);await assert.rejects(db.query('select curation_set_nomination_intake($1,$2,$3,$4)',[other,randomUUID(),'OPEN','CLOSED']),/changed/);
 }finally{await db.close();}
});
test('speaker editorial routines reject other departments, revoked members and anonymous identities',async()=>{
 const db=await setup();try{await assert.rejects(mutate(db,outsider,randomUUID(),'create',null,null,profile),/access denied/);
 await db.query('update curation_members set active=false where admin_id=$1',[member]);await assert.rejects(mutate(db,member,randomUUID(),'create',null,null,profile),/denied/);
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);await assert.rejects(mutate(db,manager,randomUUID(),'create',null,null,profile),/permission denied/);await assert.rejects(db.query('select * from speaker_editor_requests'),/permission denied/);await db.exec('reset role');}
 }finally{await db.close();}
});
