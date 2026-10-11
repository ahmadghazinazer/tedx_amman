import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {potentialSpeakerInput} from '../netlify/shared/potential-speakers';
const admin='11111111-1111-4111-8111-111111111111';
async function fixture(){
 const db=new PGlite();
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE TABLE admin_users(id uuid PRIMARY KEY,role text,status text,page_access text[]);
 CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,reason text,new_value_json jsonb);
 CREATE FUNCTION admin_has_page(p_admin uuid,p_path text) RETURNS boolean LANGUAGE sql AS $$ SELECT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND (page_access IS NULL OR p_path=ANY(page_access))) $$;
 INSERT INTO admin_users VALUES('${admin}','Content Manager','active',NULL);
 GRANT SELECT ON admin_users TO service_role;GRANT SELECT,INSERT ON audit_logs TO service_role;`);
 await db.exec(readFileSync('setup_db_phase40_potential_speakers.sql','utf8'));
 return db;
}
const input={name:'New Voice',title:'Community builder',bio:'Biography',connection:'From ideas to action',pillars:['yps'],image_key:'',image_url:'https://example.test/photo.webp',is_visible:true,display_order:13};
async function save(db:PGlite,id:string,version:number,data:unknown){return db.query<{profile:Record<string,unknown>}>('SELECT admin_save_potential_speaker($1,$2,$3,$4::jsonb) profile',[admin,id,version,JSON.stringify(data)]);}
test('potential speaker inputs reject missing photos, unsafe URLs and invalid pillars',()=>{
 assert.equal(potentialSpeakerInput(input).name,'New Voice');
 for(const patch of [{name:''},{pillars:[]},{pillars:['unknown']},{image_url:'javascript:alert(1)'},{image_url:'http://example.test/a'},{image_url:'https://user:password@example.test/a'},{image_url:''},{display_order:-1},{is_visible:'true'}])assert.throws(()=>potentialSpeakerInput({...input,...patch}));
});
test('seed is additive, visibility persists across installation, and an empty lineup stays empty',async()=>{
 const db=await fixture();try{
  assert.equal((await db.query('SELECT * FROM potential_speakers_2027')).rows.length,13);
  await db.exec('SET ROLE service_role');
  await save(db,'amjad',1,{visibility_only:true,is_visible:false});
  await db.exec('RESET ROLE');await db.exec(readFileSync('setup_db_phase40_potential_speakers.sql','utf8'));
  assert.equal((await db.query<{is_visible:boolean}>("SELECT is_visible FROM potential_speakers_2027 WHERE id='amjad'")).rows[0].is_visible,false);
  await db.exec('UPDATE potential_speakers_2027 SET is_visible=false');
  assert.equal((await db.query('SELECT * FROM potential_speakers_2027 WHERE is_visible')).rows.length,0);
 }finally{await db.close();}
});
test('create, edit and hide use version checks and cannot duplicate a retried creation',async()=>{
 const db=await fixture();try{
  await db.exec('SET ROLE service_role');
  await save(db,'new-voice',0,input);
  await assert.rejects(save(db,'new-voice',0,input),/changed/);
  await save(db,'new-voice',1,{...input,name:'Updated Voice'});
  await assert.rejects(save(db,'new-voice',1,{visibility_only:true,is_visible:false}),/changed/);
  const hidden=await save(db,'new-voice',2,{visibility_only:true,is_visible:false});
  assert.equal(hidden.rows[0].profile.is_visible,false);
  assert.equal((await db.query("SELECT * FROM audit_logs WHERE entity_id='new-voice'")).rows.length,3);
 }finally{await db.close();}
});
test('anonymous clients cannot read hidden profiles or call the mutation routine',async()=>{
 const db=await fixture();try{
  await db.exec('SET ROLE anon');
  await assert.rejects(db.query('SELECT * FROM potential_speakers_2027'),/permission denied/);
  await assert.rejects(save(db,'new-voice',0,input),/permission denied/);
 }finally{await db.close();}
});
test('database checks active role and page access, even with a server identity',async()=>{
 const db=await fixture();try{
  for(const update of ["role='Read-only Viewer'","role='Content Manager',status='disabled'","status='active',page_access=ARRAY['/admin/tasks']"]){
   await db.exec(`UPDATE admin_users SET ${update} WHERE id='${admin}';SET ROLE service_role`);
   await assert.rejects(save(db,'new-voice',0,input),/Forbidden/);
   await db.exec('RESET ROLE');
  }
 }finally{await db.close();}
});
test('audit failure rolls back the profile change',async()=>{
 const db=await fixture();try{
  await db.exec(`CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_audit();SET ROLE service_role;`);
  await assert.rejects(save(db,'amjad',1,{visibility_only:true,is_visible:false}),/audit unavailable/);
  const record=(await db.query<{is_visible:boolean;version:number}>("SELECT is_visible,version FROM potential_speakers_2027 WHERE id='amjad'")).rows[0];
  assert.equal(record.is_visible,true);assert.equal(record.version,1);
 }finally{await db.close();}
});
