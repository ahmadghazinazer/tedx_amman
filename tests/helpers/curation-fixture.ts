import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';

export const manager='53000000-0000-4000-8000-000000000001';
export const member='53000000-0000-4000-8000-000000000002';
export const other='53000000-0000-4000-8000-000000000003';
export const registration='53000000-0000-4000-8000-000000000004';
export const contact='53000000-0000-4000-8000-000000000005';
export const nomination='53000000-0000-4000-8000-000000000006';
export const outsider='53000000-0000-4000-8000-000000000007';
export const newRegistration='53000000-0000-4000-8000-000000000008';
export const newMember='53000000-0000-4000-8000-000000000009';

export async function fixture(){
 const db=new PGlite();
 await db.exec(`
 CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA extensions;
 -- PGlite has no pgcrypto binary; deterministic synthetic crypt preserves the
 -- interface for transaction/one-time-link tests, never a production hash.
 CREATE FUNCTION extensions.gen_salt(text,integer) RETURNS text LANGUAGE sql AS $$SELECT 'fixture'::text$$;
 CREATE FUNCTION extensions.crypt(text,text) RETURNS text LANGUAGE sql AS $$SELECT 'fixture$'||md5($1)$$;
 CREATE TABLE admin_users(id uuid PRIMARY KEY,username text UNIQUE,role text,status text,page_access text[],password_hash text,password_changed_at timestamptz,must_change_password boolean DEFAULT false,session_version integer DEFAULT 1,updated_at timestamptz DEFAULT now(),created_at timestamptz DEFAULT now(),display_name text,email text,recovery_email text,created_by_admin_id uuid,totp_enabled boolean DEFAULT false);
 CREATE TABLE organizer_registrations(id uuid PRIMARY KEY,email text,review_status text,first_name text,last_name text);
 CREATE TABLE interview_candidates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),email text,decision_status text);
 CREATE FUNCTION admin_team_communication_report(uuid) RETURNS jsonb LANGUAGE sql AS $$SELECT coalesce(jsonb_agg(jsonb_build_object('registrationId',r.id,'email',r.email)),'[]') FROM organizer_registrations r WHERE EXISTS(SELECT 1 FROM interview_candidates c WHERE lower(c.email)=lower(r.email) AND c.decision_status='approved')$$;
 CREATE TABLE audit_logs(id serial PRIMARY KEY,admin_id uuid,action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,reason text,created_at timestamptz DEFAULT now());
 CREATE TABLE email_delivery_batches(id uuid PRIMARY KEY,request_key uuid UNIQUE,requested_by uuid,fingerprint text,subject text,email_type text,payload jsonb);
 CREATE TABLE email_delivery_jobs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),batch_id uuid REFERENCES email_delivery_batches(id),recipient text,context jsonb,status text DEFAULT 'QUEUED',last_error text,completed_at timestamptz,created_at timestamptz DEFAULT now());
 CREATE TABLE whatsapp_contacts(id uuid PRIMARY KEY,name text,phone text,category text,registration_id uuid,opted_out boolean DEFAULT false,hold_reason text DEFAULT '');
 CREATE TABLE whatsapp_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid,requested_by uuid,contact_id uuid,direction text,kind text,body text,status text,created_at timestamptz DEFAULT now(),finished_at timestamptz,error text);
 CREATE TABLE whatsapp_devices(id uuid PRIMARY KEY,token_hash text,enabled boolean DEFAULT true);
 CREATE FUNCTION finish_email_job(uuid,uuid,text,text DEFAULT NULL) RETURNS boolean LANGUAGE sql AS $$SELECT true$$;
 CREATE FUNCTION whatsapp_bridge_exchange(text,text,jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;
 CREATE TABLE speaker_nominations(id uuid PRIMARY KEY,reference text,status text DEFAULT 'new',nominee_first_name text,nominee_last_name text,nominee_email text,nominee_phone text,nominee_bio text,unique_idea text,categories text[],created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),review_notes text,reviewed_by_admin_id uuid,reviewed_at timestamptz);
 CREATE TABLE speakers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text,title text,badge text,description text,edition_year integer DEFAULT 2027,image_url text,is_revealed boolean DEFAULT true,display_order integer DEFAULT 0,status text DEFAULT 'active',talk_title text,talk_description text,talk_language text DEFAULT 'Arabic',talk_topic text,talk_tags text[] DEFAULT '{}',video_url text,website text,created_by_admin_id uuid,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
 CREATE TABLE site_settings(id integer PRIMARY KEY,status_speaker_nominations text DEFAULT 'OPEN',updated_at timestamptz DEFAULT now(),updated_by_admin_id uuid);
 INSERT INTO site_settings(id) VALUES(1);
 CREATE FUNCTION admin_role_pages(p_role text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$SELECT CASE p_role WHEN 'Sponsorship Team' THEN ARRAY['/admin/sponsorship'] WHEN 'Content Manager' THEN ARRAY['/admin/speakers','/admin/site-settings'] ELSE ARRAY['/existing-page'] END$$;
 CREATE FUNCTION admin_has_page(p_admin uuid,p_path text) RETURNS boolean LANGUAGE sql STABLE AS $$SELECT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND (role='Super Admin' OR (p_path=ANY(admin_role_pages(role)) AND (page_access IS NULL OR p_path=ANY(page_access)))))$$;
 INSERT INTO admin_users(id,username,role,status,page_access,display_name,email,password_hash) VALUES
 ('${manager}','ahmadnazertedxamman','Super Admin','active',NULL,'Fixture Management','manager@example.test','fixture-existing-management-hash'),
 ('${member}','fixture.curator','Curation Team','active',ARRAY['/admin/curation','/admin/speakers'],'Fixture Curator','curator@example.test','fixture-existing-curator-hash'),
 ('${other}','fixture.other','Curation Team','active',ARRAY['/admin/curation','/admin/speakers'],'Fixture Other','other@example.test','fixture-existing-other-hash'),
 ('${outsider}','fixture.outsider','Communications Lead','active',NULL,'Fixture Outsider','outsider@example.test','fixture-existing-outsider-hash');
 INSERT INTO organizer_registrations(id,email,review_status) VALUES('${registration}','curator@example.test','submitted'),('${newRegistration}','new@example.test','submitted');
 INSERT INTO interview_candidates(email,decision_status) VALUES('curator@example.test','approved'),('new@example.test','approved');
 INSERT INTO whatsapp_contacts(id,name,phone,category,registration_id) VALUES('${contact}','Fixture Curator','962790000001','external','${registration}');
 INSERT INTO speaker_nominations(id,reference,nominee_first_name,nominee_last_name,nominee_email,nominee_phone,nominee_bio,unique_idea,categories) VALUES('${nomination}','NOM-FIXTURE-1','Fixture','Nominee','nominee@example.test','962790000002','Synthetic biography for transaction tests.','A community idea worth exploring.',ARRAY['self']);
 GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
 `);
 try{await db.exec(await readFile('setup_db_phase40_potential_speakers.sql','utf8'));await db.exec(await readFile('setup_db_phase53_curation_workspace.sql','utf8'));await db.exec(await readFile('setup_db_phase56_curation_registered_identity.sql','utf8'));}catch(error){const e=error as {position?:string;internalPosition?:string;internalQuery?:string;where?:string};console.error(JSON.stringify({phase:53,position:e.position,internalPosition:e.internalPosition,where:e.where,internalQuery:e.internalQuery?.slice(0,1000)}));await db.close();throw error;}
 await db.exec(`INSERT INTO curation_members(admin_id,name,email,registration_id,whatsapp_contact_id) VALUES('${manager}','Fixture Management','manager@example.test',NULL,NULL),('${member}','Fixture Curator','curator@example.test','${registration}','${contact}'),('${other}','Fixture Other','other@example.test',NULL,NULL);`);
 return db;
}
