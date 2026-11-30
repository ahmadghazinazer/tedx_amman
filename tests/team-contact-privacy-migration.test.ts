import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

const migration=await readFile('setup_db_phase61_team_contact_privacy.sql','utf8');
const privateLinks=[{icon:'mail',href:'mailto:private@example.test'},{icon:'ted',href:'https://www.ted.com/profiles/12345'}];
async function fixture(){
 const db=new PGlite();
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
  CREATE TABLE public.team_members(id integer PRIMARY KEY,name text,status text,links jsonb);
  CREATE TABLE public.audit_logs(action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,reason text);
  INSERT INTO public.team_members VALUES(1,'Example Member','active','${JSON.stringify(privateLinks)}');
  ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
  CREATE POLICY team_members_public_active_read ON public.team_members FOR SELECT TO anon,authenticated USING(status='active');
  GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
  GRANT SELECT ON public.team_members TO PUBLIC,anon,authenticated;
  GRANT SELECT(links) ON public.team_members TO anon,authenticated;`);
 return db;
}
test('raw browser reads are blocked while private contacts, service reads and RLS remain intact',async()=>{
 const db=await fixture();try{
  await db.exec(migration);await db.exec(migration);
  assert.deepEqual((await db.query('SELECT links FROM public.team_members WHERE id=1')).rows,[{links:privateLinks}]);
  for(const role of ['anon','authenticated']){
   await db.exec(`SET ROLE ${role}`);
   try{await assert.rejects(db.query('SELECT links FROM public.team_members'));await assert.rejects(db.query("UPDATE public.team_members SET name='Changed' WHERE id=1"));}finally{await db.exec('RESET ROLE');}
  }
  await db.exec('SET ROLE service_role');
  assert.deepEqual((await db.query('SELECT links FROM public.team_members WHERE id=1')).rows,[{links:privateLinks}]);
  await db.exec('RESET ROLE');
  assert.equal((await db.query<{enabled:boolean}>("SELECT relrowsecurity AS enabled FROM pg_class WHERE oid='public.team_members'::regclass")).rows[0].enabled,true);
  assert.equal((await db.query<{count:number}>("SELECT count(*)::int AS count FROM pg_policies WHERE schemaname='public' AND tablename='team_members'")).rows[0].count,1);
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM audit_logs')).rows[0].count,1);
 }finally{await db.close();}
});
test('required audit failure restores prior table and column permissions atomically',async()=>{
 const db=await fixture();try{
  await db.exec("CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_audit();");
  await assert.rejects(db.exec(migration),/audit unavailable/);await db.exec('ROLLBACK');
  for(const role of ['anon','authenticated']){
   assert.equal((await db.query<{allowed:boolean}>(`SELECT has_column_privilege('${role}','public.team_members','links','SELECT') AS allowed`)).rows[0].allowed,true);
   await db.exec(`SET ROLE ${role}`);try{assert.deepEqual((await db.query('SELECT links FROM team_members')).rows,[{links:privateLinks}]);}finally{await db.exec('RESET ROLE');}
  }
  assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM audit_logs')).rows[0].count,0);
 }finally{await db.close();}
});
