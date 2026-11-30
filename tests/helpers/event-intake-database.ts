import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';

export const migration = await readFile('setup_db_phase67_public_intake_programme.sql', 'utf8');
export const curator = '67000000-0000-4000-8000-000000000001';
export const director = '67000000-0000-4000-8000-000000000002';
export const restricted = '67000000-0000-4000-8000-000000000003';

export async function intakeDatabase() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE site_settings(id int PRIMARY KEY,coming_soon_mode boolean,status_volunteer_applications text);
    INSERT INTO site_settings VALUES(1,false,'OPEN');
    CREATE TABLE page_controls(path text PRIMARY KEY,state text);
    INSERT INTO page_controls VALUES('/gathering','live'),('/join-team','live'),('/publishtalk','live');
    CREATE TABLE admin_users(id uuid PRIMARY KEY,role text,status text,page_access text[],username text,
      totp_enabled boolean DEFAULT true,session_version int DEFAULT 1,revoked_session_ids jsonb DEFAULT '{}');
    INSERT INTO admin_users(id,role,status,page_access,username) VALUES
      ('${curator}','Curation Team','active',array['/admin/curation','/admin/speakers'],'fixture.curator'),
      ('${director}','Super Admin','active',NULL,'ahmadnazertedxamman'),
      ('${restricted}','Content Manager','active',array['/admin/speakers'],'fixture.content');
    CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,reason text);
    CREATE FUNCTION admin_has_page(actor uuid, path text) RETURNS boolean LANGUAGE sql AS $$
      SELECT EXISTS (SELECT 1 FROM public.admin_users WHERE id=actor AND status='active' AND (role='Super Admin' OR path=any(page_access))) $$;
    CREATE FUNCTION curation_require_member(actor uuid) RETURNS void LANGUAGE plpgsql AS $$
      BEGIN IF NOT EXISTS (SELECT 1 FROM public.admin_users WHERE id=actor AND role='Curation Team' AND status='active' AND '/admin/curation'=any(page_access))
        THEN RAISE EXCEPTION 'Curation access denied' USING ERRCODE='42501'; END IF; END $$;
    CREATE TABLE event_schedule(title text);
    INSERT INTO event_schedule VALUES('Archived 2025 talk');
    GRANT SELECT,UPDATE ON site_settings,page_controls,admin_users TO service_role;
    GRANT INSERT ON audit_logs TO service_role;
  `);
  await db.exec(migration);
  return db;
}
