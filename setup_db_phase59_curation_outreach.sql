-- Reviewed, recipient-specific speaker outreach. Install after58; no messages are sent by installation.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.curation_outreach_requests(
 request_id uuid PRIMARY KEY,admin_id uuid NOT NULL REFERENCES admin_users(id),candidate_id uuid NOT NULL REFERENCES curation_candidates(id),candidate_version integer NOT NULL,
 recipient text NOT NULL,subject text NOT NULL CHECK(length(subject) BETWEEN 1 AND 180),message_text text NOT NULL CHECK(length(message_text) BETWEEN 1 AND 6000),
 meeting_id uuid REFERENCES curation_meetings(id),meeting_snapshot jsonb NOT NULL DEFAULT 'null',attachment_snapshot jsonb NOT NULL DEFAULT '[]',input jsonb NOT NULL,
 batch_id uuid NOT NULL UNIQUE REFERENCES email_delivery_batches(id),job_id uuid NOT NULL UNIQUE REFERENCES email_delivery_jobs(id),
 created_at timestamptz NOT NULL DEFAULT now(),completed_at timestamptz,delivery_status text NOT NULL DEFAULT 'QUEUED' CHECK(delivery_status IN('QUEUED','SENDING','SENT','FAILED','REVIEW','SKIPPED','CANCELLED'))
);
CREATE INDEX curation_outreach_candidate ON curation_outreach_requests(candidate_id,created_at DESC);
ALTER TABLE curation_outreach_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON curation_outreach_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON curation_outreach_requests TO service_role;
CREATE FUNCTION public.curation_outreach_receipt(p_admin uuid,p_request uuid,p_input jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior curation_outreach_requests;j email_delivery_jobs;BEGIN
 PERFORM curation_require_member(p_admin);
 SELECT * INTO prior FROM curation_outreach_requests WHERE request_id=p_request;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF prior.admin_id<>p_admin OR(prior.input-'review') IS DISTINCT FROM p_input THEN RAISE EXCEPTION 'Reviewed request changed' USING ERRCODE='22023';END IF;
 SELECT * INTO STRICT j FROM email_delivery_jobs WHERE id=prior.job_id;
 RETURN jsonb_build_object('id',prior.request_id,'jobId',prior.job_id,'replayed',true,'status',j.status,'completedAt',j.completed_at);
END $$;
CREATE FUNCTION public.curation_queue_outreach(p_admin uuid,p_request uuid,p_candidate uuid,p_version integer,p_subject text,p_body text,p_meeting uuid,p_resources uuid[],p_batch uuid,p_payload jsonb,p_review jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE c curation_candidates;prior curation_outreach_requests;input jsonb;attachments jsonb;meeting_snapshot jsonb:='null';newjob uuid;result jsonb;BEGIN
 PERFORM curation_require_member(p_admin);
 IF p_request IS NULL OR p_batch IS NULL OR p_subject IS NULL OR p_body IS NULL OR length(trim(p_subject)) NOT BETWEEN 1 AND 180 OR p_subject ~ E'[\r\n]' OR length(trim(p_body)) NOT BETWEEN 1 AND 6000 OR p_payload->>'version'<>'1' OR coalesce(p_payload->>'ciphertext','')='' THEN RAISE EXCEPTION 'Invalid reviewed message' USING ERRCODE='22023';END IF;
 IF jsonb_typeof(p_review) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Reviewed context required' USING ERRCODE='22023';END IF;
 input:=jsonb_build_object('candidate',p_candidate,'version',p_version,'subject',p_subject,'body',p_body,'meeting',p_meeting,'resources',coalesce(p_resources,'{}'),'review',p_review);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,59));SELECT * INTO prior FROM curation_outreach_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Reviewed request changed' USING ERRCODE='22023';END IF;RETURN curation_outreach_receipt(p_admin,p_request,input-'review');END IF;
 -- Serialize recipient/global limits across different speaker prospects.
 PERFORM pg_advisory_xact_lock(59001);
 SELECT * INTO c FROM curation_candidates WHERE id=p_candidate FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Speaker prospect not found' USING ERRCODE='P0002';END IF;
 IF c.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'Speaker prospect changed; preview again' USING ERRCODE='40001';END IF;
 IF c.stage IN('declined','withdrawn') OR c.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Choose an active speaker prospect with a current contact email' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM curation_outreach_requests r JOIN email_delivery_jobs j ON j.id=r.job_id WHERE r.candidate_id=c.id AND j.status IN('QUEUED','SENDING','REVIEW')) THEN RAISE EXCEPTION 'An earlier message is pending or needs review' USING ERRCODE='55P03';END IF;
 IF EXISTS(SELECT 1 FROM curation_outreach_requests r JOIN email_delivery_jobs j ON j.id=r.job_id WHERE r.candidate_id=c.id AND r.subject=p_subject AND r.message_text=p_body AND r.created_at>now()-interval '24 hours' AND j.status NOT IN('FAILED','CANCELLED','SKIPPED')) THEN RAISE EXCEPTION 'An identical message was already queued or sent today' USING ERRCODE='55P03';END IF;
 IF (SELECT count(*) FROM curation_outreach_requests WHERE recipient=lower(c.email) AND created_at>now()-interval '24 hours')>=3 OR (SELECT count(*) FROM curation_outreach_requests WHERE created_at>now()-interval '24 hours')>=40 THEN RAISE EXCEPTION 'Outreach daily limit reached' USING ERRCODE='54000';END IF;
 IF p_meeting IS NOT NULL THEN
  SELECT jsonb_build_object('id',m.id,'version',m.version,'title',m.title,'starts_at',m.starts_at,'ends_at',m.ends_at,'meeting_url',m.meeting_url) INTO meeting_snapshot FROM curation_meetings m WHERE m.id=p_meeting AND m.candidate_id=c.id AND m.status='scheduled' AND m.starts_at>now() AND m.last_synced_at>now()-interval '15 minutes' AND m.error_code IS NULL AND m.meeting_url ~ '^https://meet\.google\.com/[a-zA-Z0-9-]+$' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Choose a confirmed recently synced future meeting for this speaker' USING ERRCODE='22023';END IF;
  IF meeting_snapshot->>'version' IS DISTINCT FROM p_review->>'meetingVersion' THEN RAISE EXCEPTION 'Meeting changed; preview again' USING ERRCODE='40001';END IF;
 ELSIF p_review->>'meetingVersion' IS NOT NULL THEN RAISE EXCEPTION 'Reviewed meeting changed' USING ERRCODE='22023';END IF;
 IF coalesce(cardinality(p_resources),0)>2 OR array_position(p_resources,NULL) IS NOT NULL OR coalesce(cardinality(p_resources),0)<>(SELECT count(DISTINCT x) FROM unnest(coalesce(p_resources,'{}'))x) THEN RAISE EXCEPTION 'Select at most two different files' USING ERRCODE='22023';END IF;
 IF EXISTS(SELECT 1 FROM unnest(coalesce(p_resources,'{}'))x WHERE NOT EXISTS(SELECT 1 FROM curation_resources r WHERE r.id=x AND r.candidate_id=c.id AND r.status='active' AND r.kind='file')) OR (SELECT coalesce(sum(size_bytes),0) FROM curation_resources WHERE id=ANY(coalesce(p_resources,'{}')))>10485760 THEN RAISE EXCEPTION 'Only this speaker’s active files, totaling at most 10 MB, can be attached' USING ERRCODE='22023';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'version',r.version,'sha256',r.sha256,'size_bytes',r.size_bytes) ORDER BY r.id),'[]') INTO attachments FROM curation_resources r WHERE r.id=ANY(coalesce(p_resources,'{}'));
 IF p_review->'attachments' IS DISTINCT FROM attachments THEN RAISE EXCEPTION 'Selected files changed; preview again' USING ERRCODE='40001';END IF;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload) VALUES(p_batch,p_request,p_admin,p_request::text,p_subject,'CURATION_OUTREACH',p_payload);
 INSERT INTO email_delivery_jobs(batch_id,recipient,context) VALUES(p_batch,lower(c.email),jsonb_build_object('kind','CURATION_OUTREACH','requestId',p_request)) RETURNING id INTO newjob;
 INSERT INTO curation_outreach_requests(request_id,admin_id,candidate_id,candidate_version,recipient,subject,message_text,meeting_id,meeting_snapshot,attachment_snapshot,input,batch_id,job_id) VALUES(p_request,p_admin,c.id,c.version,lower(c.email),p_subject,p_body,p_meeting,meeting_snapshot,attachments,input,p_batch,newjob);
 INSERT INTO curation_activity(admin_id,candidate_id,action,body) VALUES(p_admin,c.id,'outreach_queued','Queued reviewed email: '||p_subject);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'CURATION_OUTREACH_QUEUED','CURATION_CANDIDATE',c.id::text,jsonb_build_object('request',p_request,'job',newjob,'attachmentCount',jsonb_array_length(attachments)),'Recipient-specific message previewed and explicitly queued; no bulk or automatic speaker outreach');
 RETURN jsonb_build_object('id',p_request,'jobId',newjob,'replayed',false,'status','QUEUED');
END $$;
CREATE FUNCTION public.curation_outreach_eligible(p_job uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r curation_outreach_requests;c curation_candidates;item jsonb;BEGIN
 SELECT * INTO r FROM curation_outreach_requests WHERE job_id=p_job;IF NOT FOUND OR r.created_at<now()-interval '24 hours' OR NOT curation_member_active(r.admin_id) THEN RETURN false;END IF;
 SELECT * INTO c FROM curation_candidates WHERE id=r.candidate_id;
 IF c.id IS NULL OR c.version<>r.candidate_version OR c.stage IN('declined','withdrawn') OR lower(c.email)<>r.recipient OR NOT EXISTS(SELECT 1 FROM email_delivery_jobs j JOIN email_delivery_batches b ON b.id=j.batch_id WHERE j.id=p_job AND j.batch_id=r.batch_id AND b.email_type='CURATION_OUTREACH' AND b.requested_by=r.admin_id AND j.recipient=r.recipient AND j.context->>'kind'='CURATION_OUTREACH' AND j.context->>'requestId'=r.request_id::text) THEN RETURN false;END IF;
 IF r.meeting_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM curation_meetings m WHERE m.id=r.meeting_id AND m.candidate_id=c.id AND m.status='scheduled' AND m.starts_at>now() AND m.last_synced_at>now()-interval '15 minutes' AND m.error_code IS NULL AND m.version=(r.meeting_snapshot->>'version')::integer AND m.title=r.meeting_snapshot->>'title' AND m.starts_at=(r.meeting_snapshot->>'starts_at')::timestamptz AND m.ends_at=(r.meeting_snapshot->>'ends_at')::timestamptz AND m.meeting_url=r.meeting_snapshot->>'meeting_url') THEN RETURN false;END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(r.attachment_snapshot) LOOP
  IF NOT EXISTS(SELECT 1 FROM curation_resources a WHERE a.id=(item->>'id')::uuid AND a.candidate_id=c.id AND a.status='active' AND a.kind='file' AND a.version=(item->>'version')::integer AND a.sha256=item->>'sha256' AND a.size_bytes=(item->>'size_bytes')::bigint) THEN RETURN false;END IF;
 END LOOP;RETURN true;
END $$;
CREATE FUNCTION public.curation_cancel_outreach(p_admin uuid,p_request uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r curation_outreach_requests;j email_delivery_jobs;BEGIN
 PERFORM curation_require_member(p_admin);SELECT * INTO r FROM curation_outreach_requests WHERE request_id=p_request FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Message not found' USING ERRCODE='P0002';END IF;
 SELECT * INTO j FROM email_delivery_jobs WHERE id=r.job_id FOR UPDATE;IF j.status='CANCELLED' THEN RETURN jsonb_build_object('cancelled',true,'replayed',true);END IF;
 IF j.status<>'QUEUED' THEN RAISE EXCEPTION 'Message already sending or completed' USING ERRCODE='40001';END IF;
 UPDATE email_delivery_jobs SET status='CANCELLED',completed_at=now(),last_error='Cancelled by Curation before delivery' WHERE id=j.id;
 UPDATE curation_outreach_requests SET delivery_status='CANCELLED',completed_at=now() WHERE request_id=r.request_id;
 INSERT INTO curation_activity(admin_id,candidate_id,action,body) VALUES(p_admin,r.candidate_id,'outreach_cancelled','Cancelled queued email: '||r.subject);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,'CURATION_OUTREACH_CANCELLED','CURATION_CANDIDATE',r.candidate_id::text,'Explicitly cancelled a queued message before an SMTP attempt');RETURN jsonb_build_object('cancelled',true,'replayed',false);
END $$;
REVOKE ALL ON FUNCTION public.curation_cancel_outreach(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_cancel_outreach(uuid,uuid) TO service_role;
ALTER FUNCTION public.finish_email_job(uuid,uuid,text,text) RENAME TO finish_email_job_before_curation_outreach;
CREATE FUNCTION public.finish_email_job(p_id uuid,p_lease uuid,p_status text,p_error text DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE finished boolean;r curation_outreach_requests;changed uuid;BEGIN
 finished:=finish_email_job_before_curation_outreach(p_id,p_lease,p_status,p_error);
 IF finished THEN
  UPDATE curation_outreach_requests SET delivery_status=CASE WHEN p_status IN('QUEUED','SENDING','SENT','FAILED','REVIEW','SKIPPED','CANCELLED') THEN p_status ELSE delivery_status END,completed_at=CASE WHEN p_status IN('SENT','FAILED','REVIEW','SKIPPED','CANCELLED') THEN now() ELSE completed_at END WHERE job_id=p_id RETURNING * INTO r;
  IF FOUND AND p_status='SENT' THEN
   UPDATE curation_candidates SET stage='contacted',version=version+1,updated_at=clock_timestamp() WHERE id=r.candidate_id AND version=r.candidate_version AND stage IN('new','researching') RETURNING id INTO changed;
   INSERT INTO curation_activity(admin_id,candidate_id,action,body) VALUES(r.admin_id,r.candidate_id,'outreach_sent','Email delivery confirmed: '||r.subject);
   INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(r.admin_id,'CURATION_OUTREACH_SENT','CURATION_CANDIDATE',r.candidate_id::text,jsonb_build_object('request',r.request_id,'stageAdvanced',changed IS NOT NULL),'Queued speaker email confirmed by provider; newer workflow changes preserved');
  END IF;
 END IF;RETURN finished;
END $$;
REVOKE ALL ON FUNCTION public.curation_queue_outreach(uuid,uuid,uuid,integer,text,text,uuid,uuid[],uuid,jsonb,jsonb),public.curation_outreach_receipt(uuid,uuid,jsonb),public.curation_outreach_eligible(uuid),public.finish_email_job(uuid,uuid,text,text),public.finish_email_job_before_curation_outreach(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_queue_outreach(uuid,uuid,uuid,integer,text,text,uuid,uuid[],uuid,jsonb,jsonb),public.curation_outreach_receipt(uuid,uuid,jsonb),public.curation_outreach_eligible(uuid),public.finish_email_job(uuid,uuid,text,text),public.finish_email_job_before_curation_outreach(uuid,uuid,text,text) TO service_role;
COMMIT;
