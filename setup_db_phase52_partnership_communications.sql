-- Apply after phase 51. Private proposal registry and reviewed partner emails.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.partner_proposals(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket text NOT NULL CHECK(bucket='partnership-proposals'),path text NOT NULL UNIQUE,
 filename text NOT NULL,size integer NOT NULL CHECK(size BETWEEN 1 AND 18000000),sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 active boolean NOT NULL DEFAULT true,created_by uuid NOT NULL REFERENCES admin_users(id),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX partner_proposals_active ON partner_proposals((true)) WHERE active;
CREATE TABLE public.partner_email_requests(
 id uuid PRIMARY KEY,admin_id uuid NOT NULL REFERENCES admin_users(id),fingerprint text NOT NULL,
 sponsor_id uuid NOT NULL REFERENCES sponsor_accounts(id),account_version integer NOT NULL,
 mode text NOT NULL CHECK(mode IN('outreach','followup','test')),entity_type text CHECK(entity_type IN('calendar','meeting')),entity_id uuid,entity_version integer,
 proposal_id uuid NOT NULL REFERENCES partner_proposals(id),batch_id uuid NOT NULL UNIQUE REFERENCES email_delivery_batches(id),
 activity_id uuid REFERENCES sponsor_activities(id),created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((mode='followup' AND entity_type IS NOT NULL AND entity_id IS NOT NULL AND entity_version IS NOT NULL) OR(mode<>'followup' AND entity_type IS NULL AND entity_id IS NULL AND entity_version IS NULL))
);
CREATE INDEX partner_email_actor ON partner_email_requests(admin_id,created_at DESC);
CREATE INDEX partner_email_account ON partner_email_requests(sponsor_id,created_at DESC);
CREATE INDEX partner_email_proposal ON partner_email_requests(proposal_id);
CREATE INDEX partner_email_activity ON partner_email_requests(activity_id);
CREATE TABLE public.partner_email_deliveries(
 job_id uuid PRIMARY KEY REFERENCES email_delivery_jobs(id),request_id uuid NOT NULL REFERENCES partner_email_requests(id),recipient text NOT NULL,
 entity_type text,entity_id uuid,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(request_id,recipient)
);
-- One reviewed thank-you per actual meeting/recipient, including uncertain sends.
CREATE UNIQUE INDEX partner_meeting_thank_you_once ON partner_email_deliveries(entity_type,entity_id,recipient) WHERE entity_id IS NOT NULL;
CREATE INDEX partner_email_request_idx ON partner_email_deliveries(request_id);
ALTER TABLE partner_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_email_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_email_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON partner_proposals,partner_email_requests,partner_email_deliveries FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON partner_proposals,partner_email_requests,partner_email_deliveries TO service_role;

CREATE FUNCTION public.partner_require_access(p_admin uuid) RETURNS void LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND role='Communications Lead' AND(page_access IS NULL OR '/admin/sponsor-outreach'=ANY(page_access))) THEN RETURN;END IF;
 PERFORM sponsor_require_member(p_admin);
END $$;
CREATE FUNCTION public.partner_meeting_context(p_admin uuid,p_source text,p_id uuid,p_version integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE e jsonb;partner uuid;BEGIN
 PERFORM sponsor_require_member(p_admin);
 IF p_source='calendar' THEN
  SELECT to_jsonb(c) INTO e FROM sponsor_calendar_events c WHERE id=p_id AND review_state='approved' AND status='scheduled' AND NOT all_day;
  IF NOT EXISTS(SELECT 1 FROM sponsor_calendar_state WHERE id=true AND enabled AND error_code IS NULL AND last_success_at>now()-interval '15 minutes') THEN RAISE EXCEPTION 'Calendar needs a fresh sync' USING ERRCODE='55000';END IF;
 ELSIF p_source='meeting' THEN SELECT to_jsonb(m) INTO e FROM sponsor_meetings m WHERE id=p_id AND status IN('scheduled','completed');
 ELSE RAISE EXCEPTION 'Invalid meeting source' USING ERRCODE='22023';END IF;
 IF e IS NULL THEN RAISE EXCEPTION 'Meeting unavailable' USING ERRCODE='22023';END IF;
 IF (e->>'version')::integer IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'Meeting changed' USING ERRCODE='40001';END IF;
 IF(e->>'ends_at')::timestamptz>now() OR(e->>'ends_at')::timestamptz<now()-interval '90 days' THEN RAISE EXCEPTION 'Follow-up is available after the meeting ends, for 90 days' USING ERRCODE='22023';END IF;
 partner:=(e->>'sponsor_id')::uuid;
 IF partner IS NULL THEN RAISE EXCEPTION 'Link a partner before sending a thank-you' USING ERRCODE='22023';END IF;
 RETURN jsonb_build_object('event',e,'account',(SELECT to_jsonb(a) FROM sponsor_accounts a WHERE id=partner),'teamEmails',(SELECT coalesce(jsonb_agg(lower(email)),'[]') FROM sponsor_members));
END $$;
CREATE FUNCTION public.partner_communication_report(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 PERFORM partner_require_access(p_admin);
 RETURN jsonb_build_object('selfEmail',(SELECT lower(email) FROM admin_users WHERE id=p_admin),'accounts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'company_name',company_name,'contact_name',contact_name,'contact_email',contact_email,'industry',industry,'owner_id',owner_id,'version',version) ORDER BY company_name),'[]') FROM sponsor_accounts),
 'proposal',(SELECT jsonb_build_object('id',id,'filename',filename,'size',size,'sha256',sha256) FROM partner_proposals WHERE active),
 'history',(SELECT coalesce(jsonb_agg(row),'[]') FROM(SELECT r.id,r.sponsor_id,a.company_name,r.mode,r.entity_type,r.entity_id,r.created_at,m.name sender,d.recipient,j.status,j.completed_at FROM partner_email_requests r JOIN partner_email_deliveries d ON d.request_id=r.id JOIN email_delivery_jobs j ON j.id=d.job_id JOIN sponsor_accounts a ON a.id=r.sponsor_id LEFT JOIN sponsor_members m ON m.admin_id=r.admin_id ORDER BY r.created_at DESC,d.recipient LIMIT 100)row));
END $$;
CREATE FUNCTION public.partner_queue_email(p_admin uuid,p_request uuid,p_fingerprint text,p_batch uuid,p_subject text,p_data jsonb,p_items jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior partner_email_requests;account sponsor_accounts;proposal partner_proposals;ctx jsonb;item jsonb;recipient text;counted integer:=0;mode text:=p_data->>'mode';source text:=p_data->>'source';event_id uuid:=nullif(p_data->>'eventId','')::uuid;event_version integer:=nullif(p_data->>'eventVersion','')::integer;BEGIN
 PERFORM partner_require_access(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,52));
 SELECT * INTO prior FROM partner_email_requests WHERE id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN jsonb_build_object('batchId',prior.batch_id,'count',(SELECT count(*) FROM partner_email_deliveries WHERE request_id=prior.id),'replayed',true);END IF;
 IF mode NOT IN('outreach','followup','test') OR mode IS NULL OR p_fingerprint IS NULL OR length(p_fingerprint)<>64 OR length(p_subject) NOT BETWEEN 1 AND 180 OR coalesce(jsonb_array_length(p_items),0) NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Invalid email request' USING ERRCODE='22023';END IF;
 SELECT * INTO STRICT account FROM sponsor_accounts WHERE id=(p_data->>'sponsorId')::uuid FOR UPDATE;
 IF account.version IS DISTINCT FROM(p_data->>'accountVersion')::integer THEN RAISE EXCEPTION 'Partner changed' USING ERRCODE='40001';END IF;
 SELECT * INTO STRICT proposal FROM partner_proposals WHERE id=(p_data->>'proposalId')::uuid AND active;
 IF mode='followup' THEN
  IF(p_data->>'meetingHeld') IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Confirm the meeting took place' USING ERRCODE='22023';END IF;
  ctx:=partner_meeting_context(p_admin,source,event_id,event_version);
  IF(ctx->'account'->>'id')::uuid<>account.id THEN RAISE EXCEPTION 'Partner does not match meeting' USING ERRCODE='22023';END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(source||event_id::text,52));
 ELSE source:=NULL;event_id:=NULL;event_version:=NULL;END IF;
 IF (SELECT count(*) FROM partner_email_requests WHERE admin_id=p_admin AND created_at>now()-interval '24 hours')>=40 OR(SELECT count(*) FROM partner_email_requests WHERE created_at>now()-interval '24 hours')>=150 THEN RAISE EXCEPTION 'Daily outreach limit reached' USING ERRCODE='54000';END IF;
 -- A different click/request key must not silently re-send the same outreach.
 IF mode='outreach' AND EXISTS(SELECT 1 FROM partner_email_requests r JOIN partner_email_deliveries d ON d.request_id=r.id JOIN email_delivery_jobs j ON j.id=d.job_id WHERE r.sponsor_id=account.id AND r.mode='outreach' AND r.created_at>now()-interval '1 day' AND j.status IN('QUEUED','SENDING','REVIEW','SENT') AND d.recipient IN(SELECT lower(value->>'recipient') FROM jsonb_array_elements(p_items))) THEN RAISE EXCEPTION 'A recent outreach to this partner is already recorded; check history' USING ERRCODE='23505';END IF;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type)VALUES(p_batch,p_request,p_admin,p_fingerprint,p_subject,'PARTNERSHIP_EMAIL');
 INSERT INTO partner_email_requests(id,admin_id,fingerprint,sponsor_id,account_version,mode,entity_type,entity_id,entity_version,proposal_id,batch_id)VALUES(p_request,p_admin,p_fingerprint,account.id,account.version,mode,source,event_id,event_version,proposal.id,p_batch);
 FOR item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'recipient' LOOP
  recipient:=lower(trim(item->>'recipient'));
  IF recipient IS NULL OR recipient !~ '^[^[:space:]@,;]+@[^[:space:]@,;]+\.[^[:space:]@,;]+$' OR length(recipient)>254 OR(item->'payload'->>'version') IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Invalid recipient or encrypted payload' USING ERRCODE='22023';END IF;
  IF mode='test' AND recipient IS DISTINCT FROM(SELECT lower(email) FROM admin_users WHERE id=p_admin) AND recipient IS DISTINCT FROM(SELECT lower(email) FROM sponsor_members WHERE admin_id=p_admin) THEN RAISE EXCEPTION 'Tests go only to your own account email' USING ERRCODE='42501';END IF;
  IF mode='followup' AND(source='calendar' AND NOT coalesce((ctx->'event'->'guest_hashes') ? encode(sha256(convert_to(recipient,'UTF8')),'hex'),false) OR source='meeting' AND recipient<>lower(account.contact_email) OR recipient LIKE '%@tedxamman.org' OR(ctx->'teamEmails') ? recipient) THEN RAISE EXCEPTION 'Only current external partner attendees may receive the thank-you' USING ERRCODE='22023';END IF;
  INSERT INTO email_delivery_jobs(id,batch_id,recipient,payload,context)VALUES((item->>'id')::uuid,p_batch,recipient,item->'payload',jsonb_build_object('kind','PARTNERSHIP_EMAIL','requestId',p_request,'proposalId',proposal.id));
  INSERT INTO partner_email_deliveries(job_id,request_id,recipient,entity_type,entity_id)VALUES((item->>'id')::uuid,p_request,recipient,source,event_id);counted:=counted+1;
 END LOOP;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason)VALUES(p_admin,'PARTNERSHIP_EMAIL_QUEUED','PARTNERSHIP_EMAIL',p_request::text,jsonb_build_object('partnerId',account.id,'mode',mode,'count',counted,'proposalId',proposal.id,'meetingId',event_id),'User reviewed recipients, exact message and proposal; meeting attendance explicitly confirmed for thank-you emails');
 RETURN jsonb_build_object('batchId',p_batch,'count',counted,'replayed',false);
END $$;
CREATE FUNCTION public.partner_email_eligible(p_job uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r partner_email_requests;j email_delivery_jobs;ctx jsonb;BEGIN
 SELECT * INTO j FROM email_delivery_jobs WHERE id=p_job;
 SELECT q.* INTO r FROM partner_email_requests q JOIN partner_email_deliveries d ON d.request_id=q.id WHERE d.job_id=p_job AND d.recipient=j.recipient;
 IF r.id IS NULL OR r.batch_id<>j.batch_id OR r.created_at<now()-interval '24 hours' OR j.context->>'kind'<>'PARTNERSHIP_EMAIL' OR j.context->>'requestId'<>r.id::text OR j.context->>'proposalId'<>r.proposal_id::text THEN RETURN false;END IF;
 BEGIN PERFORM partner_require_access(r.admin_id);EXCEPTION WHEN insufficient_privilege THEN RETURN false;END;
 IF NOT EXISTS(SELECT 1 FROM partner_proposals WHERE id=r.proposal_id AND active) OR NOT EXISTS(SELECT 1 FROM sponsor_accounts WHERE id=r.sponsor_id AND version=r.account_version) THEN RETURN false;END IF;
 IF r.mode='followup' THEN
  BEGIN ctx:=partner_meeting_context(r.admin_id,r.entity_type,r.entity_id,r.entity_version);EXCEPTION WHEN OTHERS THEN RETURN false;END;
  IF(ctx->'account'->>'id')::uuid<>r.sponsor_id OR j.recipient LIKE '%@tedxamman.org' OR(ctx->'teamEmails') ? j.recipient THEN RETURN false;END IF;
  IF r.entity_type='calendar' THEN RETURN coalesce((ctx->'event'->'guest_hashes') ? encode(sha256(convert_to(j.recipient,'UTF8')),'hex'),false);ELSE RETURN j.recipient=lower(ctx->'account'->>'contact_email');END IF;
 END IF;RETURN true;
END $$;
-- Record successful outreach in weekly activity only once, when SMTP accepts it.
ALTER FUNCTION public.finish_email_job(uuid,uuid,text,text) RENAME TO finish_email_job_before_partnerships;
CREATE FUNCTION public.finish_email_job(p_id uuid,p_lease uuid,p_status text,p_error text DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE finished boolean;r partner_email_requests;activity uuid;BEGIN
 finished:=finish_email_job_before_partnerships(p_id,p_lease,p_status,p_error);
 IF finished AND p_status='SENT' THEN
  SELECT q.* INTO r FROM partner_email_requests q JOIN partner_email_deliveries d ON d.request_id=q.id WHERE d.job_id=p_id FOR UPDATE OF q;
  IF FOUND THEN
   IF r.mode<>'test' AND r.activity_id IS NULL THEN
    INSERT INTO sponsor_activities(sponsor_id,actor_id,kind,summary,occurred_at)VALUES(r.sponsor_id,r.admin_id,'email',CASE WHEN r.mode='followup' THEN 'Post-meeting thank-you email with partnership proposal accepted by SMTP.' ELSE 'Partnership introduction with proposal accepted by SMTP.' END,now())RETURNING id INTO activity;
    UPDATE partner_email_requests SET activity_id=activity WHERE id=r.id;
   END IF;
   INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason)VALUES(r.admin_id,'PARTNERSHIP_EMAIL_SENT','EMAIL_JOB',p_id::text,jsonb_build_object('requestId',r.id,'partnerId',r.sponsor_id,'mode',r.mode),'SMTP accepted the reviewed email; inbox delivery and reading are not established');
  END IF;
 END IF;RETURN finished;
END $$;
DO $$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND(p.proname IN('partner_require_access','partner_meeting_context','partner_communication_report','partner_queue_email','partner_email_eligible','finish_email_job','finish_email_job_before_partnerships')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);END LOOP;END $$;
COMMIT;
