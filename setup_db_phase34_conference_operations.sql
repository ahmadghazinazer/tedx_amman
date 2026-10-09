-- Apply after phases 32 and 33, before deploying updated handlers.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS page_access text[];
CREATE TABLE IF NOT EXISTS public.admin_account_requests(request_key uuid PRIMARY KEY,admin_id uuid NOT NULL,fingerprint text NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.admin_account_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_account_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.admin_account_requests TO service_role;
CREATE OR REPLACE FUNCTION public.admin_role_pages(p_role text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
SELECT CASE p_role
 WHEN 'Check-in Scanner' THEN ARRAY['/admin/scanner']
 WHEN 'Read-only Viewer' THEN ARRAY['/admin','/admin/registrations','/admin/unpaid','/admin/invoices']
 WHEN 'Ticketing Manager' THEN ARRAY['/admin','/admin/registrations','/admin/unpaid','/admin/promo-codes','/admin/issue-ticket','/admin/invitations','/admin/interview-slots','/admin/team-onboarding']
 WHEN 'Content Manager' THEN ARRAY['/admin','/admin/site-settings','/admin/page-controls','/admin/schedule-builder','/admin/speakers','/admin/team-registry']
 WHEN 'Communications Lead' THEN ARRAY['/admin','/admin/broadcast','/admin/sponsor-outreach','/admin/sponsor-pipeline','/admin/newsletter','/admin/contact-messages','/admin/team-communications']
 ELSE ARRAY[]::text[] END;
$$;
CREATE OR REPLACE FUNCTION public.admin_manage_account(p_admin uuid,p_request uuid,p_fingerprint text,p_target uuid,p_action text,p_previous integer,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE u public.admin_users;result jsonb;previous public.admin_account_requests;pages text[];newrole text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND role='Super Admin' AND status='active' AND lower(username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman')) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO previous FROM admin_account_requests WHERE request_key=p_request;
 IF FOUND THEN IF previous.admin_id<>p_admin OR previous.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Request changed';END IF;RETURN previous.result || '{"replayed":true}'::jsonb;END IF;
 IF p_action='create' THEN
  newrole=p_data->>'role';SELECT array_agg(value) INTO pages FROM jsonb_array_elements_text(p_data->'pages');
  IF coalesce(cardinality(pages),0)=0 OR NOT pages <@ admin_role_pages(newrole) THEN RAISE EXCEPTION 'Invalid page access';END IF;
  INSERT INTO admin_users(id,username,display_name,email,recovery_email,password_hash,role,status,must_change_password,session_version,created_by_admin_id,page_access)
  VALUES(p_target,lower(p_data->>'username'),p_data->>'displayName',lower(p_data->>'email'),lower(p_data->>'email'),p_data->>'passwordHash',newrole,'active',false,1,p_admin,pages) RETURNING * INTO u;
 ELSE
  SELECT * INTO u FROM admin_users WHERE id=p_target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Account not found';END IF;
  IF u.role='Super Admin' OR lower(u.username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman') THEN RAISE EXCEPTION 'Protected account' USING ERRCODE='42501';END IF;
  IF u.session_version<>p_previous THEN RAISE EXCEPTION 'Account changed; refresh first';END IF;
  IF p_action='set_access' THEN
   newrole=p_data->>'role';SELECT array_agg(DISTINCT value) INTO pages FROM jsonb_array_elements_text(p_data->'pages');
   IF coalesce(cardinality(pages),0)=0 OR NOT pages <@ admin_role_pages(newrole) THEN RAISE EXCEPTION 'Invalid page access';END IF;
   UPDATE admin_users SET role=newrole,page_access=pages,session_version=session_version+1,updated_at=now() WHERE id=p_target RETURNING * INTO u;
  ELSIF p_action='set_status' THEN
   IF p_data->>'status' NOT IN ('active','inactive') THEN RAISE EXCEPTION 'Invalid status';END IF;
   UPDATE admin_users SET status=p_data->>'status',session_version=session_version+1,updated_at=now() WHERE id=p_target RETURNING * INTO u;
  ELSIF p_action='reset_password' THEN
   UPDATE admin_users SET password_hash=p_data->>'passwordHash',password_changed_at=now(),session_version=session_version+1,updated_at=now() WHERE id=p_target RETURNING * INTO u;
  ELSE RAISE EXCEPTION 'Invalid account action';END IF;
 END IF;
 result=jsonb_build_object('user',jsonb_build_object('id',u.id,'username',u.username,'display_name',u.display_name,'email',u.email,'role',u.role,'status',u.status,'session_version',u.session_version,'page_access',u.page_access));
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'ADMIN_ACCOUNT_'||upper(p_action),'ADMIN_USER',p_target::text,result->'user','Account governance: page access and session revocation');
 INSERT INTO admin_account_requests VALUES(p_request,p_admin,p_fingerprint,result,now());RETURN result;
END $$;

CREATE TABLE IF NOT EXISTS public.team_reminder_rules(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),audience text NOT NULL CHECK(audience IN ('unregistered','incomplete','ted_profile','formalPhoto','cvResume','signedNdaEnglish','signedNdaArabic','corrections')),
 enabled boolean NOT NULL DEFAULT false,minimum_age_days integer NOT NULL DEFAULT 2 CHECK(minimum_age_days BETWEEN 2 AND 30),daily_limit integer NOT NULL DEFAULT 20 CHECK(daily_limit BETWEEN 1 AND 50),max_reminders integer NOT NULL DEFAULT 3 CHECK(max_reminders BETWEEN 1 AND 5),
 created_by uuid NOT NULL REFERENCES admin_users(id),updated_at timestamptz NOT NULL DEFAULT now(),last_run_at timestamptz,lease_until timestamptz,lease_token uuid,last_result jsonb
);
CREATE TABLE IF NOT EXISTS public.team_communication_contacts(email text PRIMARY KEY,last_reminder_at timestamptz,reminder_job_id uuid REFERENCES email_delivery_jobs(id),reminder_count integer NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS team_reminder_rules_admin_idx ON public.team_reminder_rules(created_by);
CREATE INDEX IF NOT EXISTS team_communication_contacts_job_idx ON public.team_communication_contacts(reminder_job_id);
CREATE INDEX IF NOT EXISTS team_communication_rule_jobs ON public.email_delivery_jobs((context->>'ruleId'),batch_id) WHERE context->>'kind'='TEAM_COMMUNICATION';
CREATE INDEX IF NOT EXISTS team_registration_reminder_history ON public.email_delivery_jobs((context->>'tokenId')) WHERE context->>'kind'='ORGANIZER_REMINDER';
ALTER TABLE public.team_reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_communication_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_reminder_rules,public.team_communication_contacts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.team_reminder_rules,public.team_communication_contacts TO service_role;

CREATE OR REPLACE FUNCTION public.team_communication_rows() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 WITH latest AS(SELECT DISTINCT ON(lower(trim(email))) * FROM organizer_registrations ORDER BY lower(trim(email)),submitted_at DESC,id),
 accepted AS(SELECT DISTINCT ON(lower(trim(email))) * FROM interview_candidates WHERE decision_status='approved' ORDER BY lower(trim(email)),decided_at DESC NULLS LAST,id),
 contacts AS(
 SELECT lower(trim(r.email)) email,concat_ws(' ',r.first_name,r.last_name) name,r.id registration_id,c.id candidate_id,r.review_status,r.submitted_at,c.decided_at,
 r.review_status='verified' AND r.nda_english_status='verified' AND r.nda_arabic_status='verified' AND nullif(trim(r.ted_profile_url),'') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM unnest(ARRAY['formalPhoto','cvResume','signedNdaEnglish','signedNdaArabic']) k WHERE nullif(r.documents->k->>'path','') IS NULL) ready,
 array_remove(ARRAY[
 CASE WHEN nullif(trim(r.ted_profile_url),'') IS NULL THEN 'ted_profile' END,
 CASE WHEN nullif(r.documents->'formalPhoto'->>'path','') IS NULL THEN 'formalPhoto' END,
 CASE WHEN nullif(r.documents->'cvResume'->>'path','') IS NULL THEN 'cvResume' END,
 CASE WHEN nullif(r.documents->'signedNdaEnglish'->>'path','') IS NULL OR r.nda_english_status='rejected' THEN 'signedNdaEnglish' END,
 CASE WHEN nullif(r.documents->'signedNdaArabic'->>'path','') IS NULL OR r.nda_arabic_status='rejected' THEN 'signedNdaArabic' END],NULL) missing
 FROM latest r LEFT JOIN accepted c ON lower(trim(c.email))=lower(trim(r.email)) WHERE r.review_status<>'archived' AND (c.id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM interview_candidates h WHERE lower(trim(h.email))=lower(trim(r.email))))
 UNION ALL SELECT lower(trim(c.email)),c.name,NULL::uuid,c.id,NULL::text,NULL::timestamptz,c.decided_at,false,ARRAY['registration'] FROM accepted c WHERE NOT EXISTS(SELECT 1 FROM latest r WHERE lower(trim(r.email))=lower(trim(c.email)))
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('email',c.email,'name',c.name,'registrationId',c.registration_id,'candidateId',c.candidate_id,'reviewStatus',c.review_status,'submittedAt',c.submitted_at,'decidedAt',c.decided_at,'ready',c.ready,'missing',to_jsonb(c.missing),'lastReminderAt',t.last_reminder_at,'reminderStatus',j.status,'reminderCount',coalesce(t.reminder_count,0)) ORDER BY c.name,c.email),'[]'::jsonb)
 FROM contacts c LEFT JOIN team_communication_contacts t ON t.email=c.email LEFT JOIN email_delivery_jobs j ON j.id=t.reminder_job_id;
$$;
CREATE OR REPLACE FUNCTION public.team_communication_matches(p_person jsonb,p_audience text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
 SELECT CASE p_audience WHEN 'all' THEN true WHEN 'verified' THEN (p_person->>'ready')::boolean
 WHEN 'unregistered' THEN p_person->>'registrationId' IS NULL AND p_person->>'candidateId' IS NOT NULL
 WHEN 'incomplete' THEN jsonb_array_length(p_person->'missing')>0 WHEN 'corrections' THEN p_person->>'reviewStatus'='needs_update'
 ELSE coalesce((p_person->'missing') ? p_audience,false) END;
$$;
CREATE OR REPLACE FUNCTION public.admin_team_communication_report(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND (role='Super Admin' OR (role='Communications Lead' AND (page_access IS NULL OR '/admin/team-communications'=ANY(page_access))))) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 RETURN team_communication_rows();END $$;

CREATE OR REPLACE FUNCTION public.admin_queue_team_communication(p_admin uuid,p_request uuid,p_fingerprint text,p_batch uuid,p_subject text,p_audience text,p_mode text,p_scheduled timestamptz,p_jobs jsonb,p_rule uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE existing public.email_delivery_batches;rows jsonb;person jsonb;item jsonb;contact public.team_communication_contacts;counted integer:=0;rule public.team_reminder_rules;
BEGIN
 rows=admin_team_communication_report(p_admin);
 IF p_audience NOT IN ('all','verified','unregistered','incomplete','ted_profile','formalPhoto','cvResume','signedNdaEnglish','signedNdaArabic','corrections') OR p_mode NOT IN ('announcement','reminder') OR length(p_subject) NOT BETWEEN 1 AND 180 OR jsonb_array_length(p_jobs) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid campaign';END IF;
 IF p_scheduled<now()-interval '1 minute' OR p_scheduled>now()+interval '30 days' THEN RAISE EXCEPTION 'Invalid scheduled time';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO existing FROM email_delivery_batches WHERE request_key=p_request;
 IF FOUND THEN IF existing.requested_by<>p_admin OR existing.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Request changed';END IF;RETURN jsonb_build_object('batchId',existing.id,'count',(SELECT count(*) FROM email_delivery_jobs WHERE batch_id=existing.id),'replayed',true);END IF;
 IF p_rule IS NOT NULL THEN SELECT * INTO rule FROM team_reminder_rules WHERE id=p_rule FOR UPDATE;IF NOT FOUND OR NOT rule.enabled OR rule.created_by<>p_admin OR rule.audience<>p_audience THEN RAISE EXCEPTION 'Reminder rule changed';END IF;END IF;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type) VALUES(p_batch,p_request,p_admin,p_fingerprint,p_subject,CASE WHEN p_mode='reminder' THEN 'TEAM_REQUIREMENT_REMINDER' ELSE 'TEAM_ANNOUNCEMENT' END);
 FOR item IN SELECT value FROM jsonb_array_elements(p_jobs) ORDER BY value->>'recipient' LOOP
  SELECT value INTO person FROM jsonb_array_elements(rows) WHERE value->>'email'=lower(item->>'recipient');
  IF person IS NULL OR NOT team_communication_matches(person,p_audience) THEN CONTINUE;END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('team-contact:'||(person->>'email'),0));
  IF p_mode='reminder' THEN
   IF person->>'registrationId' IS NULL OR (jsonb_array_length(person->'missing')=0 AND person->>'reviewStatus'<>'needs_update') THEN CONTINUE;END IF;
   SELECT * INTO contact FROM team_communication_contacts WHERE email=person->>'email' FOR UPDATE;
   IF contact.last_reminder_at>now()-interval '48 hours' OR EXISTS(SELECT 1 FROM email_delivery_jobs WHERE id=contact.reminder_job_id AND status IN ('QUEUED','SENDING','REVIEW')) THEN CONTINUE;END IF;
   IF p_rule IS NOT NULL AND (coalesce(contact.reminder_count,0)>=rule.max_reminders OR coalesce((person->>'submittedAt')::timestamptz,(person->>'decidedAt')::timestamptz)>now()-make_interval(days=>rule.minimum_age_days)) THEN CONTINUE;END IF;
   IF p_rule IS NOT NULL AND (SELECT count(*) FROM email_delivery_jobs j JOIN email_delivery_batches b ON b.id=j.batch_id WHERE j.context->>'ruleId'=p_rule::text AND b.created_at>=date_trunc('day',now() AT TIME ZONE 'Asia/Amman') AT TIME ZONE 'Asia/Amman')>=rule.daily_limit THEN EXIT;END IF;
  END IF;
  INSERT INTO email_delivery_jobs(id,batch_id,recipient,payload,context,next_attempt_at) VALUES((item->>'id')::uuid,p_batch,person->>'email',item->'payload',jsonb_build_object('kind','TEAM_COMMUNICATION','audience',p_audience,'mode',p_mode,'ruleId',p_rule,'missingRequirements',person->'missing'),coalesce(p_scheduled,now()));
  IF p_mode='reminder' THEN INSERT INTO team_communication_contacts(email,last_reminder_at,reminder_job_id,reminder_count) VALUES(person->>'email',now(),(item->>'id')::uuid,1) ON CONFLICT(email) DO UPDATE SET last_reminder_at=now(),reminder_job_id=EXCLUDED.reminder_job_id,reminder_count=team_communication_contacts.reminder_count+1;END IF;
  counted=counted+1;
 END LOOP;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'TEAM_COMMUNICATION_QUEUED','EMAIL_BATCH',p_batch::text,jsonb_build_object('audience',p_audience,'mode',p_mode,'count',counted,'scheduledAt',p_scheduled),'Confirmed targeted team communication');
 RETURN jsonb_build_object('batchId',p_batch,'count',counted,'replayed',false);
END $$;
CREATE OR REPLACE FUNCTION public.team_communication_eligible(p_job uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE j public.email_delivery_jobs;b public.email_delivery_batches;person jsonb;
BEGIN
 SELECT * INTO j FROM email_delivery_jobs WHERE id=p_job;IF NOT FOUND OR j.context->>'kind'<>'TEAM_COMMUNICATION' THEN RETURN false;END IF;
 SELECT * INTO b FROM email_delivery_batches WHERE id=j.batch_id;
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=b.requested_by AND status='active' AND (role='Super Admin' OR (role='Communications Lead' AND (page_access IS NULL OR '/admin/team-communications'=ANY(page_access))))) THEN RETURN false;END IF;
 IF nullif(j.context->>'ruleId','') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM team_reminder_rules WHERE id=(j.context->>'ruleId')::uuid AND enabled) THEN RETURN false;END IF;
 SELECT value INTO person FROM jsonb_array_elements(team_communication_rows()) WHERE value->>'email'=j.recipient;
 IF person IS NULL OR NOT team_communication_matches(person,j.context->>'audience') THEN RETURN false;END IF;
 IF j.context->>'mode'='reminder' THEN RETURN person->'missing'=j.context->'missingRequirements' AND person->>'registrationId' IS NOT NULL AND (jsonb_array_length(person->'missing')>0 OR person->>'reviewStatus'='needs_update') AND EXISTS(SELECT 1 FROM team_communication_contacts WHERE email=j.recipient AND reminder_job_id=p_job);END IF;
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.admin_save_team_reminder_rule(p_admin uuid,p_id uuid,p_previous timestamptz,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r public.team_reminder_rules;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND role='Super Admin' AND status='active') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 SELECT * INTO r FROM team_reminder_rules WHERE id=p_id FOR UPDATE;
 IF FOUND AND r.updated_at IS DISTINCT FROM p_previous THEN RAISE EXCEPTION 'Rule changed; refresh first';END IF;
 INSERT INTO team_reminder_rules(id,name,audience,enabled,minimum_age_days,daily_limit,max_reminders,created_by) VALUES(p_id,p_data->>'name',p_data->>'audience',(p_data->>'enabled')::boolean,(p_data->>'minimumAgeDays')::int,(p_data->>'dailyLimit')::int,(p_data->>'maxReminders')::int,p_admin)
 ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,audience=EXCLUDED.audience,enabled=EXCLUDED.enabled,minimum_age_days=EXCLUDED.minimum_age_days,daily_limit=EXCLUDED.daily_limit,max_reminders=EXCLUDED.max_reminders,updated_at=clock_timestamp() RETURNING * INTO r;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'TEAM_REMINDER_RULE_SAVED','AUTOMATION',p_id::text,to_jsonb(r),'Reminder automation configuration');RETURN to_jsonb(r);
END $$;
CREATE OR REPLACE FUNCTION public.claim_team_reminder_rules() RETURNS SETOF public.team_reminder_rules LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 -- 09:00–20:00 Asia/Amman only. A ten-minute lease prevents overlapping scheduled workers.
 IF extract(hour FROM now() AT TIME ZONE 'Asia/Amman') NOT BETWEEN 9 AND 19 THEN RETURN;END IF;
 RETURN QUERY UPDATE team_reminder_rules SET lease_until=now()+interval '10 minutes',lease_token=gen_random_uuid(),last_run_at=now()
 WHERE id IN(SELECT r.id FROM team_reminder_rules r JOIN admin_users a ON a.id=r.created_by WHERE r.enabled AND a.status='active' AND a.role='Super Admin' AND (r.lease_until IS NULL OR r.lease_until<now()) AND (r.last_run_at IS NULL OR r.last_run_at<now()-interval '55 minutes') ORDER BY r.id FOR UPDATE OF r SKIP LOCKED LIMIT 5) RETURNING *;
END $$;
CREATE OR REPLACE FUNCTION public.finish_team_reminder_rule(p_id uuid,p_lease uuid,p_result jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r public.team_reminder_rules;
BEGIN
 UPDATE team_reminder_rules SET lease_until=NULL,lease_token=NULL,last_result=p_result WHERE id=p_id AND lease_token=p_lease RETURNING * INTO r;
 IF NOT FOUND THEN RETURN false;END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(r.created_by,'TEAM_REMINDER_RULE_RUN','AUTOMATION',r.id::text,p_result,'Scheduled reminder result');RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.admin_role_pages(text),public.admin_manage_account(uuid,uuid,text,uuid,text,integer,jsonb),public.team_communication_rows(),public.team_communication_matches(jsonb,text),public.admin_team_communication_report(uuid),public.admin_queue_team_communication(uuid,uuid,text,uuid,text,text,text,timestamptz,jsonb,uuid),public.team_communication_eligible(uuid),public.admin_save_team_reminder_rule(uuid,uuid,timestamptz,jsonb),public.claim_team_reminder_rules(),public.finish_team_reminder_rule(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_role_pages(text),public.admin_manage_account(uuid,uuid,text,uuid,text,integer,jsonb),public.team_communication_rows(),public.team_communication_matches(jsonb,text),public.admin_team_communication_report(uuid),public.admin_queue_team_communication(uuid,uuid,text,uuid,text,text,text,timestamptz,jsonb,uuid),public.team_communication_eligible(uuid),public.admin_save_team_reminder_rule(uuid,uuid,timestamptz,jsonb),public.claim_team_reminder_rules(),public.finish_team_reminder_rule(uuid,uuid,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.team_reminder_daily_count(p_rule uuid) RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT count(*)::integer FROM email_delivery_jobs j JOIN email_delivery_batches b ON b.id=j.batch_id WHERE j.context->>'ruleId'=p_rule::text AND b.created_at >= date_trunc('day',now() AT TIME ZONE 'Asia/Amman') AT TIME ZONE 'Asia/Amman';
$$;
REVOKE ALL ON FUNCTION public.team_reminder_daily_count(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.team_reminder_daily_count(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_review_organizer_file(p_admin uuid,p_id uuid,p_previous timestamptz,p_status text,p_english text,p_arabic text,p_notes text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r public.organizer_registrations;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND role='Super Admin') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 IF p_status NOT IN ('submitted','under_review','verified','archived') OR p_english NOT IN ('pending','verified') OR p_arabic NOT IN ('pending','verified') OR length(p_notes)>4000 THEN RAISE EXCEPTION 'Use the correction workflow for rejected documents';END IF;
 SELECT * INTO r FROM organizer_registrations WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR r.correction_token_id IS NOT NULL OR r.updated_at IS DISTINCT FROM p_previous THEN RAISE EXCEPTION 'File changed; refresh first';END IF;
 IF p_status='verified' AND (p_english<>'verified' OR p_arabic<>'verified' OR EXISTS(SELECT 1 FROM unnest(ARRAY['formalPhoto','cvResume','signedNdaEnglish','signedNdaArabic']) key WHERE nullif(r.documents->key->>'path','') IS NULL)) THEN RAISE EXCEPTION 'Required files and both NDA reviews must be complete';END IF;
 UPDATE organizer_registrations SET review_status=p_status,nda_english_status=p_english,nda_arabic_status=p_arabic,review_notes=nullif(p_notes,''),reviewed_by_admin_id=p_admin,reviewed_at=now(),updated_at=clock_timestamp() WHERE id=p_id RETURNING * INTO r;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'ORGANIZER_REGISTRATION_REVIEWED','ORGANIZER_REGISTRATION',p_id::text,jsonb_build_object('reviewStatus',p_status,'englishStatus',p_english,'arabicStatus',p_arabic),'Organizer file review');
 RETURN to_jsonb(r);
END $$;
REVOKE ALL ON FUNCTION public.admin_review_organizer_file(uuid,uuid,timestamptz,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_organizer_file(uuid,uuid,timestamptz,text,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_export_team_communication(p_admin uuid,p_audience text,p_query text,p_emails jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE rows jsonb;filtered jsonb;
BEGIN
 rows=admin_team_communication_report(p_admin);
 IF p_audience NOT IN ('all','verified','unregistered','incomplete','ted_profile','formalPhoto','cvResume','signedNdaEnglish','signedNdaArabic','corrections') OR length(p_query)>200 THEN RAISE EXCEPTION 'Invalid export';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO filtered FROM jsonb_array_elements(rows) WHERE team_communication_matches(value,p_audience) AND (p_query='' OR strpos(lower((value->>'name')||' '||(value->>'email')),lower(p_query))>0) AND (p_emails IS NULL OR p_emails ? (value->>'email'));
 INSERT INTO audit_logs(admin_id,action,entity_type,new_value_json,reason) VALUES(p_admin,'TEAM_DIRECTORY_EXPORTED','TEAM_COMMUNICATION',jsonb_build_object('audience',p_audience,'count',jsonb_array_length(filtered)),'Authorized Excel export; no private files or access codes');
 RETURN filtered;
END $$;
REVOKE ALL ON FUNCTION public.admin_export_team_communication(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_export_team_communication(uuid,text,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
