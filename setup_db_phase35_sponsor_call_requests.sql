-- Apply after phases 18, 20 and 34; then apply phase 36 before deploying handlers.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
-- Public confirmations have no admin actor. All other batch types retain one.
ALTER TABLE public.email_delivery_batches ALTER COLUMN requested_by DROP NOT NULL;
ALTER TABLE public.email_delivery_batches ADD CONSTRAINT email_batches_actor_required
 CHECK (requested_by IS NOT NULL OR email_type='SPONSOR_CALL_CONFIRMATION');
CREATE TABLE public.sponsor_call_requests (
 id uuid PRIMARY KEY,
 fingerprint text NOT NULL CHECK(length(fingerprint)=64),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
 phone text NOT NULL CHECK(length(phone) BETWEEN 7 AND 40),
 email text NOT NULL CHECK(length(email) BETWEEN 3 AND 254),
 company text NOT NULL CHECK(length(company) BETWEEN 1 AND 160),
 position text NOT NULL CHECK(length(position) BETWEEN 1 AND 120),
 message text NOT NULL CHECK(length(message) BETWEEN 1 AND 1500),
 confirmation_job_id uuid NOT NULL UNIQUE REFERENCES public.email_delivery_jobs(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sponsor_call_requests_received ON public.sponsor_call_requests(created_at DESC,id DESC);
ALTER TABLE public.sponsor_call_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sponsor_call_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.sponsor_call_requests TO service_role;

CREATE FUNCTION public.submit_sponsor_call_request(p_request uuid,p_fingerprint text,p_name text,p_phone text,p_email text,p_company text,p_position text,p_message text,p_batch uuid,p_subject text,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE previous sponsor_call_requests;job_id uuid := gen_random_uuid();
BEGIN
 IF p_request IS NULL OR p_batch IS NULL OR p_payload IS NULL OR coalesce(p_payload->>'version','')<>'1'
 OR p_payload->>'ciphertext' IS NULL OR p_payload->>'iv' IS NULL OR p_payload->>'tag' IS NULL THEN RAISE EXCEPTION 'Invalid encrypted confirmation';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO previous FROM sponsor_call_requests WHERE id=p_request;
 IF FOUND THEN
  IF previous.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Request reference was already used' USING ERRCODE='22023';END IF;
  RETURN jsonb_build_object('requestId',previous.id,'emailStatus',(SELECT status FROM email_delivery_jobs WHERE id=previous.confirmation_job_id),'replayed',true);
 END IF;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
 VALUES(p_batch,p_request,NULL,p_fingerprint,p_subject,'SPONSOR_CALL_CONFIRMATION',p_payload);
 INSERT INTO email_delivery_jobs(id,batch_id,recipient,context)
 VALUES(job_id,p_batch,p_email,jsonb_build_object('kind','SPONSOR_CALL','requestId',p_request));
 INSERT INTO sponsor_call_requests(id,fingerprint,name,phone,email,company,position,message,confirmation_job_id)
 VALUES(p_request,p_fingerprint,p_name,p_phone,p_email,p_company,p_position,p_message,job_id);
 RETURN jsonb_build_object('requestId',p_request,'emailStatus','QUEUED','replayed',false);
END $$;

CREATE FUNCTION public.admin_sponsor_call_requests(p_admin uuid,p_search text DEFAULT '',p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE total integer;items jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND
 (role='Super Admin' OR (role='Communications Lead' AND (page_access IS NULL OR '/admin/sponsor-call-requests'=ANY(page_access))))) THEN
 RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 IF p_offset<0 OR p_offset>249975 OR length(p_search)>120 THEN RAISE EXCEPTION 'Invalid pagination';END IF;
 SELECT count(*) INTO total FROM sponsor_call_requests WHERE strpos(lower(name || ' ' || email || ' ' || company),lower(p_search))>0;
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC),'[]'::jsonb) INTO items FROM
 (SELECT s.id,s.name,s.phone,s.email,s.company,s.position,s.message,s.created_at,j.status AS email_status,j.completed_at AS confirmation_sent_at
 FROM sponsor_call_requests s JOIN email_delivery_jobs j ON j.id=s.confirmation_job_id
 WHERE strpos(lower(s.name || ' ' || s.email || ' ' || s.company),lower(p_search))>0
 ORDER BY s.created_at DESC,s.id DESC LIMIT 25 OFFSET p_offset) r;
 RETURN jsonb_build_object('items',items,'total',total,'pageSize',25);
END $$;
-- Add the page to the assignable communications permissions without expanding
-- any existing administrator's explicit page_access grant.
CREATE OR REPLACE FUNCTION public.admin_role_pages(p_role text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
SELECT CASE p_role
 WHEN 'Check-in Scanner' THEN ARRAY['/admin/scanner']
 WHEN 'Read-only Viewer' THEN ARRAY['/admin','/admin/registrations','/admin/unpaid','/admin/invoices']
 WHEN 'Ticketing Manager' THEN ARRAY['/admin','/admin/registrations','/admin/unpaid','/admin/promo-codes','/admin/issue-ticket','/admin/invitations','/admin/interview-slots','/admin/team-onboarding']
 WHEN 'Content Manager' THEN ARRAY['/admin','/admin/site-settings','/admin/page-controls','/admin/schedule-builder','/admin/speakers','/admin/team-registry']
 WHEN 'Communications Lead' THEN ARRAY['/admin','/admin/broadcast','/admin/sponsor-outreach','/admin/sponsor-pipeline','/admin/sponsor-call-requests','/admin/newsletter','/admin/contact-messages','/admin/team-communications']
 ELSE ARRAY[]::text[] END;
$$;
REVOKE ALL ON FUNCTION public.submit_sponsor_call_request(uuid,text,text,text,text,text,text,text,uuid,text,jsonb),public.admin_sponsor_call_requests(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_sponsor_call_request(uuid,text,text,text,text,text,text,text,uuid,text,jsonb),public.admin_sponsor_call_requests(uuid,text,integer) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
