-- Phase 33: approval-to-registration onboarding.
-- Apply after phases 18, 20, 21, and 32 (after the existing project migrations).
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
-- Match the normalized-email joins used in the report and transaction.
CREATE INDEX IF NOT EXISTS invitation_tokens_organizer_email_created_idx
  ON public.invitation_tokens(lower(trim(invitee_email)),created_at DESC) WHERE token_type='organizer';
CREATE INDEX IF NOT EXISTS organizer_registrations_normalized_email_idx
  ON public.organizer_registrations(lower(trim(email)));
CREATE TABLE IF NOT EXISTS public.team_onboarding (
  candidate_id uuid PRIMARY KEY REFERENCES public.interview_candidates(id) ON DELETE RESTRICT,
  token_id uuid NOT NULL REFERENCES public.invitation_tokens(id) ON DELETE RESTRICT,
  encrypted_code jsonb,
  invitation_job_id uuid REFERENCES public.email_delivery_jobs(id) ON DELETE SET NULL,
  reminder_job_id uuid REFERENCES public.email_delivery_jobs(id) ON DELETE SET NULL,
  last_reminded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS team_onboarding_token_idx ON public.team_onboarding(token_id);
CREATE INDEX IF NOT EXISTS team_onboarding_invitation_job_idx ON public.team_onboarding(invitation_job_id);
CREATE INDEX IF NOT EXISTS team_onboarding_reminder_job_idx ON public.team_onboarding(reminder_job_id);
CREATE TABLE IF NOT EXISTS public.team_onboarding_requests (
  request_key uuid PRIMARY KEY, admin_id uuid NOT NULL REFERENCES public.admin_users(id),
  fingerprint text NOT NULL, result jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.team_onboarding_followups (
  candidate_id uuid PRIMARY KEY REFERENCES public.interview_candidates(id) ON DELETE RESTRICT,
  owner text NOT NULL DEFAULT '' CHECK (length(owner)<=120),
  team text NOT NULL DEFAULT '' CHECK (length(team)<=120),
  due_date date, notes text NOT NULL DEFAULT '' CHECK (length(notes)<=1000),
  updated_at timestamptz, updated_by uuid REFERENCES public.admin_users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS team_onboarding_requests_admin_idx ON public.team_onboarding_requests(admin_id);
CREATE INDEX IF NOT EXISTS team_onboarding_followups_admin_idx ON public.team_onboarding_followups(updated_by);
ALTER TABLE public.team_onboarding_followups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_onboarding_followups FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.team_onboarding_followups TO service_role;

CREATE OR REPLACE FUNCTION public.admin_create_interview_round(p_admin uuid,p_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE round public.interview_rounds;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND status='active'
    AND role IN ('Super Admin','Ticketing Manager')) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Invalid round name'; END IF;
  INSERT INTO public.interview_rounds(name,created_by_admin_id) VALUES(trim(p_name),p_admin) RETURNING * INTO round;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason)
    VALUES(p_admin,'INTERVIEW_ROUND_CREATED','INTERVIEW_ROUND',round.id::text,jsonb_build_object('name',round.name),'Administrator created recruitment round');
  RETURN jsonb_build_object('id',round.id,'name',round.name,'status',round.status,'created_at',round.created_at);
END $$;
REVOKE ALL ON FUNCTION public.admin_create_interview_round(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_interview_round(uuid,text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_team_onboarding_followup(
  p_admin uuid,p_candidate uuid,p_previous timestamptz,p_owner text,p_team text,p_due date,p_notes text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE record public.team_onboarding_followups;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND status='active'
    AND role IN ('Super Admin','Ticketing Manager')) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.interview_candidates WHERE id=p_candidate AND decision_status='approved') THEN
    RAISE EXCEPTION 'Approved candidate not found'; END IF;
  IF p_owner IS NULL OR p_team IS NULL OR p_notes IS NULL OR length(p_owner)>120 OR length(p_team)>120 OR length(p_notes)>1000 THEN
    RAISE EXCEPTION 'Invalid follow-up details'; END IF;
  INSERT INTO public.team_onboarding_followups(candidate_id) VALUES(p_candidate) ON CONFLICT DO NOTHING;
  SELECT * INTO record FROM public.team_onboarding_followups WHERE candidate_id=p_candidate FOR UPDATE;
  IF record.updated_at IS DISTINCT FROM p_previous THEN RAISE EXCEPTION 'Follow-up changed. Refresh before saving'; END IF;
  UPDATE public.team_onboarding_followups SET owner=trim(p_owner),team=trim(p_team),due_date=p_due,notes=trim(p_notes),
    updated_at=clock_timestamp(),updated_by=p_admin WHERE candidate_id=p_candidate RETURNING * INTO record;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason)
    VALUES(p_admin,'TEAM_ONBOARDING_FOLLOWUP','INTERVIEW_CANDIDATE',p_candidate::text,
      jsonb_build_object('owner',record.owner,'team',record.team,'dueDate',record.due_date),'Leader updated onboarding follow-up');
  RETURN jsonb_build_object('success',true,'updatedAt',record.updated_at);
END $$;
REVOKE ALL ON FUNCTION public.admin_team_onboarding_followup(uuid,uuid,timestamptz,text,text,date,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_team_onboarding_followup(uuid,uuid,timestamptz,text,text,date,text) TO service_role;

ALTER TABLE public.team_onboarding ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_onboarding_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_onboarding,public.team_onboarding_requests FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.team_onboarding,public.team_onboarding_requests TO service_role;

CREATE OR REPLACE FUNCTION public.clear_team_onboarding_secret() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NEW.token_type='organizer' AND (NEW.status<>'active' OR NEW.use_count>=NEW.max_uses) THEN
    UPDATE public.team_onboarding SET encrypted_code=NULL WHERE token_id=NEW.id AND encrypted_code IS NOT NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS clear_team_onboarding_secret ON public.invitation_tokens;
CREATE TRIGGER clear_team_onboarding_secret AFTER UPDATE OF status,use_count ON public.invitation_tokens
  FOR EACH ROW EXECUTE FUNCTION public.clear_team_onboarding_secret();
REVOKE ALL ON FUNCTION public.clear_team_onboarding_secret() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.purge_team_onboarding_secrets() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE purged integer;
BEGIN
  UPDATE public.team_onboarding o SET encrypted_code=NULL FROM public.invitation_tokens t
    WHERE t.id=o.token_id AND o.encrypted_code IS NOT NULL
      AND (t.status<>'active' OR t.use_count>=t.max_uses OR (t.expires_at IS NOT NULL AND t.expires_at<=now()));
  GET DIAGNOSTICS purged=ROW_COUNT;
  -- Keep delivery history; drop old recipient-specific message content.
  UPDATE public.email_delivery_jobs j SET payload=NULL FROM public.email_delivery_batches b
    WHERE j.batch_id=b.id AND b.email_type IN ('TEAM_ONBOARDING','ORGANIZER_ONBOARDING_REMINDER')
      AND b.created_at<now()-interval '30 days' AND j.status NOT IN ('QUEUED','SENDING') AND j.payload IS NOT NULL;
  RETURN purged;
END $$;
REVOKE ALL ON FUNCTION public.purge_team_onboarding_secrets() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.purge_team_onboarding_secrets() TO service_role;

CREATE OR REPLACE FUNCTION public.team_onboarding_token(p_email text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT t.id FROM public.invitation_tokens t
  WHERE t.token_type='organizer' AND lower(trim(t.invitee_email))=lower(trim(p_email))
  ORDER BY CASE WHEN t.status='active' AND t.use_count<t.max_uses
    AND (t.expires_at IS NULL OR t.expires_at>now()) THEN 0 ELSE 1 END,t.created_at DESC,t.id DESC LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.admin_team_onboarding_report(p_admin uuid,p_round uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND status='active'
    AND role IN ('Super Admin','Ticketing Manager')) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'round_id',c.interview_round_id,'name',c.name,'email',c.email,'decided_at',c.decided_at,
    'token_id',t.id,'token_last4',t.token_last4,'token_status',t.status,'token_expires_at',t.expires_at,
    'token_use_count',t.use_count,'token_max_uses',t.max_uses,
    'code_available',EXISTS(SELECT 1 FROM public.team_onboarding WHERE token_id=t.id AND encrypted_code IS NOT NULL),
    'delivery_status',coalesce(j.status,t.metadata->>'recipient_delivery_status','NOT_SENT'),
    'invitation_job_id',j.id,'reminder_status',rj.status,'last_reminded_at',(SELECT max(last_reminded_at) FROM public.team_onboarding WHERE token_id=t.id),
    'reminder_count',(SELECT count(*) FROM public.email_delivery_jobs WHERE context->>'kind'='ORGANIZER_REMINDER' AND context->>'tokenId'=t.id::text),
    'registration_id',r.id,'review_status',r.review_status,'submitted_at',r.submitted_at,
    'nda_english_status',r.nda_english_status,'nda_arabic_status',r.nda_arabic_status,
    'preferred_position',r.preferred_position,'followup_owner',f.owner,'followup_team',f.team,
    'followup_due_date',f.due_date,'followup_notes',f.notes,'followup_updated_at',f.updated_at
  ) ORDER BY c.decided_at,c.id),'[]'::jsonb) INTO result
  FROM public.interview_candidates c
  LEFT JOIN public.team_onboarding_followups f ON f.candidate_id=c.id
  LEFT JOIN public.invitation_tokens t ON t.id=public.team_onboarding_token(c.email)
  LEFT JOIN public.team_onboarding o ON o.candidate_id=c.id AND o.token_id=t.id
  LEFT JOIN public.email_delivery_jobs j ON j.id=(SELECT invitation_job_id FROM public.team_onboarding WHERE token_id=t.id AND invitation_job_id IS NOT NULL ORDER BY updated_at DESC,candidate_id LIMIT 1)
  LEFT JOIN public.email_delivery_jobs rj ON rj.id=(SELECT reminder_job_id FROM public.team_onboarding WHERE token_id=t.id AND reminder_job_id IS NOT NULL ORDER BY last_reminded_at DESC LIMIT 1)
  LEFT JOIN LATERAL (SELECT x.* FROM public.organizer_registrations x
    WHERE lower(trim(x.email))=c.email OR x.invitation_token_id=t.id
    ORDER BY (x.review_status='verified') DESC,x.submitted_at DESC,x.id DESC LIMIT 1) r ON true
  WHERE c.decision_status='approved' AND (p_round IS NULL OR c.interview_round_id=p_round);
  RETURN jsonb_build_object('candidates',result);
END $$;

-- This preparation routine is consumed only inside authenticated server functions.
-- It contains encrypted access material and must never be forwarded to a browser.
CREATE OR REPLACE FUNCTION public.admin_team_onboarding_prepare(p_admin uuid,p_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND status='active'
    AND role IN ('Super Admin','Ticketing Manager')) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF coalesce(cardinality(p_ids),0) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid selection'; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'token_id',t.id,'token_hash',t.token_hash,
    'encrypted_code',o.encrypted_code,'decided_at',c.decided_at)),'[]'::jsonb) INTO result
  FROM public.interview_candidates c
  LEFT JOIN public.invitation_tokens t ON t.id=public.team_onboarding_token(c.email)
  LEFT JOIN LATERAL (SELECT x.encrypted_code FROM public.team_onboarding x WHERE x.token_id=t.id
    AND x.encrypted_code IS NOT NULL ORDER BY x.created_at LIMIT 1) o ON true
  WHERE c.id=ANY(p_ids);
  RETURN result;
END $$;

-- Decisions, single-use tokens, encrypted original codes, queue jobs and audit
-- either commit together or roll back together. No raw codes leave this routine.
CREATE OR REPLACE FUNCTION public.admin_apply_team_onboarding(
  p_admin uuid,p_round uuid,p_request uuid,p_fingerprint text,p_batch uuid,
  p_action text,p_send boolean,p_items jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb; c public.interview_candidates; t public.invitation_tokens;
  o public.team_onboarding; old_request public.team_onboarding_requests;
  chosen uuid; next_status text; next_notes text; generated int:=0; queued int:=0;
  changed int:=0; skipped int:=0; batch_created boolean:=false; result jsonb; actor_role text;
  job_id uuid; job_context jsonb; has_registration boolean; delivery text;
BEGIN
  SELECT role INTO actor_role FROM public.admin_users WHERE id=p_admin AND status='active' FOR SHARE;
  IF actor_role IS NULL OR actor_role NOT IN ('Super Admin','Ticketing Manager') THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF p_action NOT IN ('decide','prepare','remind') OR p_send IS NULL OR p_request IS NULL
    OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Invalid onboarding request'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  SELECT * INTO old_request FROM public.team_onboarding_requests WHERE request_key=p_request;
  IF FOUND THEN
    IF old_request.admin_id<>p_admin OR old_request.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'Request key conflicts with another operation'; END IF;
    RETURN old_request.result || '{"replayed":true}'::jsonb;
  END IF;
  IF (SELECT count(DISTINCT x->>'candidateId') FROM jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'Duplicate candidate'; END IF;
  -- Consistent email lock order serializes approvals across different rounds.
  FOR c IN SELECT x.* FROM public.interview_candidates x
    WHERE x.id IN (SELECT (v->>'candidateId')::uuid FROM jsonb_array_elements(p_items) v)
    ORDER BY x.email,x.id LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended('team-onboarding:'||c.email,0));
  END LOOP;
  FOR item IN SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'candidateId' LOOP
    SELECT * INTO c FROM public.interview_candidates WHERE id=(item->>'candidateId')::uuid FOR UPDATE;
    IF NOT FOUND OR (p_round IS NOT NULL AND c.interview_round_id<>p_round) OR c.email IS DISTINCT FROM item->>'email' THEN RAISE EXCEPTION 'Candidate not in this round'; END IF;
    IF p_action='decide' AND c.decision_status IS DISTINCT FROM item->>'expectedStatus' THEN
      RAISE EXCEPTION 'Decision changed. Refresh before saving'; END IF;
    next_status:=CASE WHEN p_action='decide' THEN item->>'status' ELSE c.decision_status END;
    IF next_status NOT IN ('pending','approved','refused') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
    IF p_action<>'decide' AND next_status<>'approved' THEN skipped:=skipped+1; CONTINUE; END IF;
    IF p_action='decide' THEN
      next_notes:=nullif(left(trim(coalesce(item->>'notes','')),1000),'');
      UPDATE public.interview_candidates SET decision_status=next_status,decision_notes=next_notes,
        decided_at=CASE WHEN next_status='pending' THEN NULL WHEN decision_status IS DISTINCT FROM next_status THEN now() ELSE decided_at END,
        decided_by_admin_id=CASE WHEN next_status='pending' THEN NULL ELSE p_admin END,
        notification_job_id=CASE WHEN decision_status IS DISTINCT FROM next_status THEN NULL ELSE notification_job_id END,
        notification_status=CASE WHEN decision_status IS DISTINCT FROM next_status THEN 'not_sent' ELSE notification_status END,
        notification_sent_at=CASE WHEN decision_status IS DISTINCT FROM next_status THEN NULL ELSE notification_sent_at END,updated_at=now()
      WHERE id=c.id;
      changed:=changed+1;
    END IF;
    IF p_action='decide' AND next_status<>'approved' THEN
      -- Reversing approval invalidates only tokens created by this workflow;
      -- submitted files and unrelated manual invitations remain intact.
      UPDATE public.invitation_tokens withdrawn_token SET status='revoked',revoked_at=now(),revoked_by_admin_id=p_admin,
        revocation_reason='Team approval withdrawn',updated_at=now()
      WHERE withdrawn_token.id IN (SELECT token_id FROM public.team_onboarding WHERE candidate_id=c.id)
        AND withdrawn_token.status='active' AND withdrawn_token.metadata->>'source'='TEAM_ONBOARDING'
        AND NOT EXISTS(SELECT 1 FROM public.interview_candidates x WHERE x.email=c.email AND x.decision_status='approved')
        AND NOT EXISTS(SELECT 1 FROM public.organizer_registrations r WHERE r.invitation_token_id=withdrawn_token.id OR lower(trim(r.email))=c.email);
    END IF;
    IF next_status='pending' THEN CONTINUE; END IF;
    SELECT EXISTS(SELECT 1 FROM public.organizer_registrations r WHERE lower(trim(r.email))=c.email) INTO has_registration;
    IF next_status='approved' THEN
      chosen:=public.team_onboarding_token(c.email);
      IF chosen IS DISTINCT FROM nullif(item->>'existingTokenId','')::uuid THEN RAISE EXCEPTION 'Invitation changed. Refresh and try again'; END IF;
      IF has_registration THEN skipped:=skipped+1; CONTINUE; END IF;
      IF chosen IS NULL THEN
        IF p_action='remind' THEN skipped:=skipped+1; CONTINUE; END IF;
        IF coalesce(item->>'tokenHash','') !~ '^[0-9a-f]{64}$' OR length(coalesce(item->>'tokenLast4',''))<>4
          OR item->'encryptedCode' IS NULL THEN RAISE EXCEPTION 'Secure invitation content missing'; END IF;
        chosen:=(item->>'tokenId')::uuid;
        INSERT INTO public.invitation_tokens(id,token_hash,token_last4,token_type,label,invitee_name,invitee_email,
          status,max_uses,use_count,created_by_admin_id,expires_at,metadata)
        VALUES(chosen,item->>'tokenHash',item->>'tokenLast4','organizer','Team onboarding — '||c.name,c.name,c.email,
          'active',1,0,p_admin,now()+interval '14 days','{"source":"TEAM_ONBOARDING"}'::jsonb);
        generated:=generated+1;
      END IF;
      SELECT * INTO t FROM public.invitation_tokens WHERE id=chosen FOR UPDATE;
      -- Registration completion locks the same token. Recheck after waiting.
      IF EXISTS(SELECT 1 FROM public.organizer_registrations r WHERE lower(trim(r.email))=c.email OR r.invitation_token_id=chosen) THEN
        skipped:=skipped+1; CONTINUE; END IF;
      INSERT INTO public.team_onboarding(candidate_id,token_id,encrypted_code)
      VALUES(c.id,chosen,CASE WHEN chosen=(item->>'tokenId')::uuid THEN item->'encryptedCode' ELSE NULL END)
      ON CONFLICT(candidate_id) DO UPDATE SET token_id=excluded.token_id,
        encrypted_code=CASE WHEN team_onboarding.token_id=excluded.token_id THEN team_onboarding.encrypted_code ELSE excluded.encrypted_code END,
        invitation_job_id=CASE WHEN team_onboarding.token_id=excluded.token_id THEN team_onboarding.invitation_job_id ELSE NULL END,
        reminder_job_id=CASE WHEN team_onboarding.token_id=excluded.token_id THEN team_onboarding.reminder_job_id ELSE NULL END,
        last_reminded_at=CASE WHEN team_onboarding.token_id=excluded.token_id THEN team_onboarding.last_reminded_at ELSE NULL END,updated_at=now();
      SELECT * INTO o FROM public.team_onboarding WHERE candidate_id=c.id;
      IF t.status<>'active' OR t.use_count>=t.max_uses OR (t.expires_at IS NOT NULL AND t.expires_at<=now()) THEN
        skipped:=skipped+1; CONTINUE; END IF;
      SELECT coalesce((SELECT status FROM public.email_delivery_jobs WHERE id=(SELECT invitation_job_id FROM public.team_onboarding WHERE token_id=chosen AND invitation_job_id IS NOT NULL ORDER BY updated_at DESC,candidate_id LIMIT 1)),
        t.metadata->>'recipient_delivery_status','NOT_SENT') INTO delivery;
      IF p_action='remind' THEN
        IF delivery<>'SENT' OR EXISTS(SELECT 1 FROM public.team_onboarding WHERE token_id=chosen AND last_reminded_at>now()-interval '48 hours')
          OR EXISTS(SELECT 1 FROM public.email_delivery_jobs WHERE id IN (SELECT reminder_job_id FROM public.team_onboarding WHERE token_id=chosen) AND status IN ('QUEUED','SENDING','REVIEW')) THEN
          skipped:=skipped+1; CONTINUE; END IF;
      ELSIF (coalesce(item->>'hasOriginalCode','false')<>'true' AND delivery<>'SENT')
        OR delivery IN ('QUEUED','SENDING','REVIEW')
        OR (delivery='SENT' AND EXISTS(SELECT 1 FROM public.team_onboarding WHERE token_id=chosen AND invitation_job_id IS NOT NULL))
        OR (p_action='decide' AND c.decision_status='approved') THEN
        skipped:=skipped+1; CONTINUE;
      END IF;
      -- Automatic registration reminders use phase 34 limits under the same rule lock.
      -- Manual workflows do not reference phase 34 tables and still work after phase 33.
      IF nullif(item->>'ruleId','') IS NOT NULL THEN
        IF p_action<>'remind' OR actor_role<>'Super Admin' THEN RAISE EXCEPTION 'Invalid automatic reminder'; END IF;
        PERFORM 1 FROM public.team_reminder_rules WHERE id=(item->>'ruleId')::uuid FOR UPDATE;
        IF NOT EXISTS(SELECT 1 FROM public.team_reminder_rules r WHERE r.id=(item->>'ruleId')::uuid AND r.enabled AND r.created_by=p_admin AND r.audience='unregistered'
          AND c.decided_at<=now()-make_interval(days=>r.minimum_age_days)
          AND (SELECT count(*) FROM public.email_delivery_jobs j WHERE j.context->>'kind'='ORGANIZER_REMINDER' AND j.context->>'tokenId'=chosen::text)<r.max_reminders
          AND (SELECT count(*) FROM public.email_delivery_jobs j JOIN public.email_delivery_batches b ON b.id=j.batch_id WHERE j.context->>'ruleId'=r.id::text AND b.created_at>=date_trunc('day',now() AT TIME ZONE 'Asia/Amman') AT TIME ZONE 'Asia/Amman')<r.daily_limit) THEN
          skipped:=skipped+1; CONTINUE;
        END IF;
      END IF;
      job_context:=jsonb_build_object('kind',CASE WHEN p_action='remind' THEN 'ORGANIZER_REMINDER' ELSE 'ORGANIZER_ONBOARDING' END,'candidateId',c.id,'tokenId',chosen,'ruleId',item->>'ruleId');
    ELSE
      IF c.decision_status=next_status THEN skipped:=skipped+1; CONTINUE; END IF;
      job_context:=jsonb_build_object('kind','INTERVIEW_DECISION','candidateId',c.id,'decisionStatus',next_status);
    END IF;
    IF NOT p_send THEN CONTINUE; END IF;
    IF item->'payload' IS NULL THEN RAISE EXCEPTION 'Encrypted email content missing'; END IF;
    IF NOT batch_created THEN
      INSERT INTO public.email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
      VALUES(p_batch,p_request,p_admin,p_fingerprint,CASE WHEN p_action='remind' THEN 'Organizer registration reminders' ELSE 'Team decisions and onboarding' END,
        CASE WHEN p_action='remind' THEN 'ORGANIZER_ONBOARDING_REMINDER' ELSE 'TEAM_ONBOARDING' END,NULL);
      batch_created:=true;
    END IF;
    IF next_status='approved' THEN
      UPDATE public.email_delivery_jobs SET status='CANCELLED',last_error='Superseded by a new onboarding follow-up'
      WHERE id IN (SELECT CASE WHEN p_action='remind' THEN reminder_job_id ELSE invitation_job_id END FROM public.team_onboarding WHERE token_id=chosen) AND status='FAILED';
    END IF;
    job_id:=(item->>'jobId')::uuid;
    INSERT INTO public.email_delivery_jobs(id,batch_id,recipient,payload,context) VALUES(job_id,p_batch,c.email,item->'payload',job_context);
    IF next_status='approved' THEN
      IF p_action='remind' THEN
        UPDATE public.team_onboarding SET reminder_job_id=job_id,last_reminded_at=now(),updated_at=now() WHERE candidate_id=c.id;
      ELSE
        UPDATE public.team_onboarding SET invitation_job_id=job_id,updated_at=now() WHERE candidate_id=c.id;
        UPDATE public.interview_candidates SET notification_job_id=job_id,notification_status='queued',notification_sent_at=NULL WHERE id=c.id;
      END IF;
    ELSE
      UPDATE public.interview_candidates SET notification_job_id=job_id,notification_status='queued',notification_sent_at=NULL WHERE id=c.id;
    END IF;
    queued:=queued+1;
  END LOOP;
  result:=jsonb_build_object('success',true,'updated',changed,'tokensGenerated',generated,'emailQueued',queued,
    'skipped',skipped,'batchId',CASE WHEN batch_created THEN p_batch ELSE NULL END,'replayed',false);
  INSERT INTO public.audit_logs(admin_id,action,entity_type,new_value_json,reason)
    VALUES(p_admin,'TEAM_ONBOARDING_'||upper(p_action),'INTERVIEW_CANDIDATE',result||jsonb_build_object('candidateIds',
      (SELECT jsonb_agg(x->>'candidateId') FROM jsonb_array_elements(p_items) x),'roundId',p_round),
      'Team onboarding updated with secure tokens and queued delivery');
  INSERT INTO public.team_onboarding_requests(request_key,admin_id,fingerprint,result) VALUES(p_request,p_admin,p_fingerprint,result);
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.team_onboarding_token(text),public.admin_team_onboarding_report(uuid,uuid),public.admin_team_onboarding_prepare(uuid,uuid[]),
  public.admin_apply_team_onboarding(uuid,uuid,uuid,text,uuid,text,boolean,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.team_onboarding_token(text),public.admin_team_onboarding_report(uuid,uuid),public.admin_team_onboarding_prepare(uuid,uuid[]),
  public.admin_apply_team_onboarding(uuid,uuid,uuid,text,uuid,text,boolean,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_email_queue_action(p_batch uuid,p_admin uuid,p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  selected_batch public.email_delivery_batches;
  actor_role text;
  changed integer;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('retry','cancel') THEN
    RAISE EXCEPTION 'Invalid queue action' USING ERRCODE='22023';
  END IF;
  SELECT role INTO actor_role FROM public.admin_users WHERE id=p_admin AND status='active' FOR SHARE;
  IF actor_role IS NULL OR actor_role NOT IN ('Super Admin','Communications Lead','Ticketing Manager') THEN
    RAISE EXCEPTION 'Not authorized to manage email delivery' USING ERRCODE='42501';
  END IF;
  SELECT * INTO selected_batch FROM public.email_delivery_batches WHERE id=p_batch FOR UPDATE;
  IF NOT FOUND OR (actor_role <> 'Super Admin' AND selected_batch.requested_by <> p_admin)
    OR (actor_role='Ticketing Manager' AND selected_batch.email_type NOT IN ('INTERVIEW_PHASE2_BULK','INTERVIEW_DECISION','INTERVIEW_REMINDER','INTERVIEW_SCHEDULING_REMINDER','TEAM_ONBOARDING','ORGANIZER_ONBOARDING_REMINDER')) THEN
    RAISE EXCEPTION 'Batch not found' USING ERRCODE='P0002';
  END IF;
  -- Lock only eligible jobs. A message already claimed by a worker cannot be recalled.
  -- Serializing identical actions prevents a double click from retrying a job twice.
  PERFORM id FROM public.email_delivery_jobs WHERE batch_id=p_batch
    AND status=CASE WHEN p_action='retry' THEN 'FAILED' ELSE 'QUEUED' END
    ORDER BY id FOR UPDATE;
  IF p_action='retry' THEN
    IF selected_batch.created_at < now()-interval '7 days' THEN
      RAISE EXCEPTION 'This batch has expired. Compose a new message.' USING ERRCODE='22023';
    END IF;
    IF selected_batch.payload IS NULL AND EXISTS(SELECT 1 FROM public.email_delivery_jobs
      WHERE batch_id=p_batch AND status='FAILED' AND payload IS NULL) THEN
      RAISE EXCEPTION 'Retry content has expired. Compose a new message.' USING ERRCODE='22023';
    END IF;
    -- Keep the original encrypted payload and interview token unchanged.
    UPDATE public.email_delivery_jobs SET status='QUEUED',attempts=0,next_attempt_at=now(),last_error=NULL,
      claimed_at=NULL,lease_token=NULL,completed_at=NULL WHERE batch_id=p_batch AND status='FAILED';
  ELSE
    UPDATE public.email_delivery_jobs SET status='CANCELLED' WHERE batch_id=p_batch AND status='QUEUED';
  END IF;
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed>0 THEN
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json)
    VALUES(p_admin,CASE WHEN p_action='retry' THEN 'EMAIL_QUEUE_RETRY' ELSE 'EMAIL_QUEUE_CANCEL' END,
      'SYSTEM',p_batch::text,'Administrator requested email queue action',jsonb_build_object('changed',changed));
  END IF;
  -- Audit failure rolls back the entire action; REVIEW/SENT/SENDING are never retried.
  RETURN jsonb_build_object('success',true,'changed',changed);
END $$;
REVOKE ALL ON FUNCTION public.admin_email_queue_action(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_queue_action(uuid,uuid,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
