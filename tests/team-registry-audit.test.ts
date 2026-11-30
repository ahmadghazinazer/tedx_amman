import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('team registry changes and audits commit together and stale edits preserve the current profile', async () => {
  const db = new PGlite();
  const actor = '00000000-0000-4000-8000-000000000001';
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
      CREATE TABLE admin_users (id uuid PRIMARY KEY, username text, status text, role text, page_access text[]);
      CREATE TABLE team_members (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, role text NOT NULL, tier integer,
        status text, image_url text, links jsonb, bio text, reports_to_id uuid, tier_title text, department text,
        created_by_admin_id uuid, updated_at timestamptz DEFAULT now()
      );
      CREATE FUNCTION update_registry_timestamp() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;
      CREATE TRIGGER registry_timestamp BEFORE UPDATE ON team_members FOR EACH ROW EXECUTE FUNCTION update_registry_timestamp();
      CREATE TABLE audit_logs(admin_id uuid, action text, entity_type text, entity_id text, old_value_json jsonb,
        new_value_json jsonb, reason text, ip_address text, user_agent text);
    `);
    await db.query('INSERT INTO admin_users VALUES ($1,$2,$3,$4,NULL)', [actor,'fixture.editor','active','Content Manager']);
    await db.exec(await readFile('setup_db_phase63_team_registry_audit.sql', 'utf8'));
    const mutation = async (action: string, id: string | null, fields: object, version: string | null) =>
      (await db.query<{ member: { id: string; updated_at: string; status: string } }>(
        'SELECT admin_mutate_team_member($1,$2,$3,$4,$5,NULL,NULL) AS member',
        [actor, action, id, JSON.stringify(fields), version])).rows[0].member;
    const created = await mutation('create', null, {name:'Test Member',role:'Advisor',tier:3,status:'active',links:[],image_url:'photo'}, null);
    const edited = await mutation('update_details',created.id,{ bio:'Revised bio' },created.updated_at);
    await assert.rejects(mutation('update_details',created.id,{ bio:'Old draft' },created.updated_at), /changed/i);
    await db.exec("ALTER TABLE audit_logs ADD CONSTRAINT synthetic_failure CHECK (action <> 'UPDATE_TEAM_MEMBER_STATUS')");
    await assert.rejects(mutation('set_status',created.id,{status:'hidden'},edited.updated_at));
    assert.deepEqual((await db.query('SELECT bio,status FROM team_members')).rows,[{bio:'Revised bio',status:'active'}]);
    await db.exec('ALTER TABLE audit_logs DROP CONSTRAINT synthetic_failure');
    const hidden = await mutation('set_status',created.id,{status:'hidden'},edited.updated_at);
    const promoted = await mutation('update_hierarchy',created.id,{role:'Lead',tier:2},hidden.updated_at);
    await mutation('delete',created.id,{},promoted.updated_at);
    assert.deepEqual((await db.query('SELECT * FROM team_members')).rows,[]);
    assert.deepEqual((await db.query<{action:string}>('SELECT action FROM audit_logs')).rows.map(r => r.action),
      ['CREATE_TEAM_MEMBER','UPDATE_TEAM_MEMBER_DETAILS','UPDATE_TEAM_MEMBER_STATUS','UPDATE_TEAM_MEMBER_HIERARCHY','DELETE_TEAM_MEMBER_COMPLETED']);
    assert.deepEqual((await db.query("SELECT has_function_privilege('anon', oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', oid, 'EXECUTE') AS authenticated, has_function_privilege('service_role', oid, 'EXECUTE') AS service FROM pg_proc WHERE proname = 'admin_mutate_team_member'")).rows,
      [{anon:false,authenticated:false,service:true}]);
  } finally { await db.close(); }
});
