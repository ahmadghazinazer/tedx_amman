-- Phase 20: recruitment rounds, interview decisions, and personalized queued email.
-- Apply after phases 18 and 19.
BEGIN;

CREATE TABLE IF NOT EXISTS public.interview_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (length(trim(name)) BETWEEN 2 AND 120),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by_admin_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

INSERT INTO public.interview_rounds(name,status)
VALUES ('2027 Team Recruitment','active')
ON CONFLICT (name) DO NOTHING;

ALTER TABLE public.interview_slots
  ADD COLUMN IF NOT EXISTS interview_round_id uuid REFERENCES public.interview_rounds(id) ON DELETE SET NULL;
ALTER TABLE public.invitation_tokens
  ADD COLUMN IF NOT EXISTS interview_round_id uuid REFERENCES public.interview_rounds(id) ON DELETE SET NULL;

UPDATE public.interview_slots
SET interview_round_id=(SELECT id FROM public.interview_rounds WHERE name='2027 Team Recruitment')
WHERE interview_round_id IS NULL;
UPDATE public.invitation_tokens
SET interview_round_id=(SELECT id FROM public.interview_rounds WHERE name='2027 Team Recruitment')
WHERE token_type='interview' AND interview_round_id IS NULL;

CREATE TABLE IF NOT EXISTS public.interview_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_round_id uuid NOT NULL REFERENCES public.interview_rounds(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 200),
  email text NOT NULL CHECK (email=lower(trim(email)) AND length(email) <= 320),
  invitation_token_id uuid REFERENCES public.invitation_tokens(id) ON DELETE SET NULL,
  decision_status text NOT NULL DEFAULT 'pending' CHECK (decision_status IN ('pending','approved','refused')),
  decision_notes text,
  decided_at timestamptz,
  decided_by_admin_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  notification_status text NOT NULL DEFAULT 'not_sent' CHECK (notification_status IN ('not_sent','queued','sent','failed','review','skipped')),
  notification_job_id uuid,
  notification_sent_at timestamptz,
  invitation_delivery_status text NOT NULL DEFAULT 'not_queued' CHECK (invitation_delivery_status IN ('not_queued','queued','sent','failed','review','skipped')),
  invitation_job_id uuid,
  source text NOT NULL DEFAULT 'dashboard' CHECK (source IN ('dashboard','spreadsheet','legacy')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(interview_round_id,email),
  CHECK ((decision_status='pending' AND decided_at IS NULL) OR (decision_status<>'pending' AND decided_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS interview_candidates_round_decision_idx
  ON public.interview_candidates(interview_round_id,decision_status,created_at DESC);
CREATE INDEX IF NOT EXISTS interview_candidates_email_idx ON public.interview_candidates(email);
CREATE INDEX IF NOT EXISTS interview_slots_round_idx ON public.interview_slots(interview_round_id,datetime);

INSERT INTO public.interview_candidates(
  interview_round_id,name,email,invitation_token_id,source,created_at,updated_at
)
SELECT DISTINCT ON (t.interview_round_id,lower(trim(t.invitee_email)))
  t.interview_round_id,
  coalesce(nullif(trim(t.invitee_name),''),split_part(lower(trim(t.invitee_email)),'@',1)),
  lower(trim(t.invitee_email)),t.id,'legacy',t.created_at,now()
FROM public.invitation_tokens t
WHERE t.token_type='interview' AND t.interview_round_id IS NOT NULL
  AND t.invitee_email IS NOT NULL AND trim(t.invitee_email)<>''
ORDER BY t.interview_round_id,lower(trim(t.invitee_email)),t.created_at DESC
ON CONFLICT (interview_round_id,email) DO UPDATE SET
  name=excluded.name,
  invitation_token_id=excluded.invitation_token_id,
  updated_at=now();

ALTER TABLE public.email_delivery_jobs ADD COLUMN IF NOT EXISTS payload jsonb;
ALTER TABLE public.email_delivery_jobs ADD COLUMN IF NOT EXISTS context jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.enqueue_personalized_email_batch(
  p_id uuid, p_request_key uuid, p_admin uuid, p_fingerprint text,
  p_subject text, p_type text, p_jobs jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE existing public.email_delivery_batches; job_count integer; item jsonb;
BEGIN
  IF jsonb_typeof(p_jobs)<>'array' OR jsonb_array_length(p_jobs) NOT BETWEEN 1 AND 500
     OR length(p_subject) NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'Invalid personalized email batch'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_key::text,0));
  SELECT * INTO existing FROM public.email_delivery_batches WHERE request_key=p_request_key;
  IF FOUND THEN
    IF existing.requested_by<>p_admin OR existing.fingerprint<>p_fingerprint THEN
      RAISE EXCEPTION 'Request key was already used for different email content';
    END IF;
    RETURN jsonb_build_object('batchId',existing.id,'count',(SELECT count(*) FROM public.email_delivery_jobs WHERE batch_id=existing.id),'replayed',true);
  END IF;
  INSERT INTO public.email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
  VALUES(p_id,p_request_key,p_admin,p_fingerprint,p_subject,p_type,NULL);
  FOR item IN SELECT value FROM jsonb_array_elements(p_jobs) LOOP
    IF coalesce(item->>'recipient','') !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+\.[^[:space:]@,;<>]+$'
       OR item->'payload' IS NULL OR coalesce(item->>'id','') !~ '^[0-9a-fA-F-]{36}$' THEN
      RAISE EXCEPTION 'Invalid personalized email job';
    END IF;
    INSERT INTO public.email_delivery_jobs(id,batch_id,recipient,payload,context)
    VALUES ((item->>'id')::uuid,p_id,lower(trim(item->>'recipient')),item->'payload',coalesce(item->'context','{}'::jsonb));
    IF item->'context'->>'kind'='INTERVIEW_DECISION' THEN
      UPDATE public.interview_candidates SET notification_job_id=(item->>'id')::uuid,
        notification_status='queued',notification_sent_at=NULL,updated_at=now()
      WHERE id=(item->'context'->>'candidateId')::uuid
        AND decision_status=item->'context'->>'decisionStatus';
      IF NOT FOUND THEN RAISE EXCEPTION 'Interview decision changed while email was queued'; END IF;
    ELSIF item->'context'->>'kind'='INTERVIEW_INVITATION' THEN
      UPDATE public.interview_candidates SET invitation_job_id=(item->>'id')::uuid,
        invitation_delivery_status='queued',updated_at=now()
      WHERE id=(item->'context'->>'candidateId')::uuid;
      IF NOT FOUND THEN RAISE EXCEPTION 'Interview candidate is unavailable'; END IF;
    END IF;
  END LOOP;
  GET DIAGNOSTICS job_count=ROW_COUNT;
  RETURN jsonb_build_object('batchId',p_id,'count',jsonb_array_length(p_jobs),'replayed',false);
END $$;

CREATE OR REPLACE FUNCTION public.apply_interview_decisions(
  p_admin uuid,p_decisions jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE item jsonb; changed integer:=0; candidate_id uuid; next_status text; next_notes text;
BEGIN
  IF jsonb_typeof(p_decisions)<>'array' OR jsonb_array_length(p_decisions) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'Provide between 1 and 500 decisions';
  END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_decisions) LOOP
    candidate_id:=(item->>'candidateId')::uuid;
    next_status:=lower(item->>'status');
    next_notes:=nullif(left(trim(coalesce(item->>'notes','')),1000),'');
    IF next_status NOT IN ('pending','approved','refused') THEN RAISE EXCEPTION 'Invalid interview decision'; END IF;
    UPDATE public.interview_candidates SET
      decision_status=next_status,
      decision_notes=next_notes,
      decided_at=CASE WHEN next_status='pending' THEN NULL ELSE now() END,
      decided_by_admin_id=CASE WHEN next_status='pending' THEN NULL ELSE p_admin END,
      notification_status=CASE WHEN decision_status IS DISTINCT FROM next_status THEN 'not_sent' ELSE notification_status END,
      notification_job_id=CASE WHEN decision_status IS DISTINCT FROM next_status THEN NULL ELSE notification_job_id END,
      notification_sent_at=CASE WHEN decision_status IS DISTINCT FROM next_status THEN NULL ELSE notification_sent_at END,
      updated_at=now()
    WHERE id=candidate_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Interview candidate was not found'; END IF;
    changed:=changed+1;
  END LOOP;
  RETURN jsonb_build_object('updated',changed);
END $$;

CREATE OR REPLACE FUNCTION public.enqueue_interview_invitation_batch(
  p_id uuid,p_request_key uuid,p_admin uuid,p_fingerprint text,p_round uuid,
  p_subject text,p_jobs jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE existing public.email_delivery_batches; item jsonb; candidate_id uuid; normalized_email text; row_name text;
BEGIN
  IF jsonb_typeof(p_jobs)<>'array' OR jsonb_array_length(p_jobs) NOT BETWEEN 1 AND 500
     OR length(p_subject) NOT BETWEEN 1 AND 180
     OR NOT EXISTS(SELECT 1 FROM public.interview_rounds WHERE id=p_round AND status='active') THEN
    RAISE EXCEPTION 'Invalid interview invitation batch';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_key::text,0));
  SELECT * INTO existing FROM public.email_delivery_batches WHERE request_key=p_request_key;
  IF FOUND THEN
    IF existing.requested_by<>p_admin OR existing.fingerprint<>p_fingerprint THEN
      RAISE EXCEPTION 'Request key was already used for a different invitation upload';
    END IF;
    RETURN jsonb_build_object('batchId',existing.id,'count',(SELECT count(*) FROM public.email_delivery_jobs WHERE batch_id=existing.id),'replayed',true);
  END IF;
  INSERT INTO public.email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
  VALUES(p_id,p_request_key,p_admin,p_fingerprint,p_subject,'INTERVIEW_PHASE2_BULK',NULL);
  FOR item IN SELECT value FROM jsonb_array_elements(p_jobs) LOOP
    normalized_email:=lower(trim(item->>'recipient')); row_name:=trim(item->>'name');
    IF normalized_email !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+\.[^[:space:]@,;<>]+$'
       OR length(row_name) NOT BETWEEN 1 AND 200 OR item->'payload' IS NULL THEN
      RAISE EXCEPTION 'Invalid interview invitation recipient';
    END IF;
    UPDATE public.invitation_tokens SET status='revoked',revoked_at=now(),revoked_by_admin_id=p_admin,
      revocation_reason='Superseded by a newer interview invitation',updated_at=now()
    WHERE token_type='interview' AND status='active' AND interview_round_id=p_round
      AND lower(trim(invitee_email))=normalized_email;
    INSERT INTO public.invitation_tokens(id,token_hash,token_last4,token_type,label,invitee_name,invitee_email,notes,status,
      max_uses,use_count,expires_at,created_by_admin_id,interview_round_id,metadata)
    VALUES ((item->>'tokenId')::uuid,item->>'tokenHash',item->>'tokenLast4','interview','Phase 2 Interview — '||row_name,
      row_name,normalized_email,'Generated by a queued interview invitation upload','active',1,0,
      nullif(item->>'expiresAt','')::timestamptz,p_admin,p_round,jsonb_build_object('recipient_delivery_status','QUEUED'));
    INSERT INTO public.interview_candidates(id,interview_round_id,name,email,invitation_token_id,invitation_delivery_status,
      invitation_job_id,source)
    VALUES ((item->>'candidateId')::uuid,p_round,row_name,normalized_email,(item->>'tokenId')::uuid,'queued',(item->>'id')::uuid,'spreadsheet')
    ON CONFLICT (interview_round_id,email) DO UPDATE SET name=excluded.name,invitation_token_id=excluded.invitation_token_id,
      invitation_delivery_status='queued',invitation_job_id=excluded.invitation_job_id,updated_at=now()
    RETURNING id INTO candidate_id;
    INSERT INTO public.email_delivery_jobs(id,batch_id,recipient,payload,context)
    VALUES ((item->>'id')::uuid,p_id,normalized_email,item->'payload',jsonb_build_object(
      'kind','INTERVIEW_INVITATION','candidateId',candidate_id,'tokenId',item->>'tokenId'));
  END LOOP;
  RETURN jsonb_build_object('batchId',p_id,'count',jsonb_array_length(p_jobs),'replayed',false);
END $$;

ALTER TABLE public.interview_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_candidates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.interview_rounds,public.interview_candidates FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.interview_rounds,public.interview_candidates TO service_role;
REVOKE ALL ON FUNCTION public.enqueue_personalized_email_batch(uuid,uuid,uuid,text,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_personalized_email_batch(uuid,uuid,uuid,text,text,text,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.apply_interview_decisions(uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_interview_decisions(uuid,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.enqueue_interview_invitation_batch(uuid,uuid,uuid,text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_interview_invitation_batch(uuid,uuid,uuid,text,uuid,text,jsonb) TO service_role;

NOTIFY pgrst,'reload schema';
COMMIT;
