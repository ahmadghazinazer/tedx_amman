-- Apply after phase 17 in staging. Queue operations are service-role only.
BEGIN;

CREATE TABLE IF NOT EXISTS public.email_delivery_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_key uuid NOT NULL UNIQUE,
  requested_by uuid NOT NULL,
  fingerprint text NOT NULL,
  subject text NOT NULL,
  email_type text NOT NULL,
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.email_delivery_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.email_delivery_batches(id) ON DELETE CASCADE,
  recipient text NOT NULL,
  status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','SENDING','SENT','FAILED','REVIEW','CANCELLED','SKIPPED')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  lease_token uuid,
  last_error text,
  completed_at timestamptz,
  UNIQUE(batch_id, recipient)
);
CREATE INDEX IF NOT EXISTS email_jobs_ready ON public.email_delivery_jobs(next_attempt_at) WHERE status = 'QUEUED';
CREATE INDEX IF NOT EXISTS email_jobs_batch ON public.email_delivery_jobs(batch_id, status);
CREATE INDEX IF NOT EXISTS email_jobs_claimed ON public.email_delivery_jobs(claimed_at) WHERE claimed_at IS NOT NULL;
ALTER TABLE public.email_delivery_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_delivery_batches, public.email_delivery_jobs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.email_delivery_batches, public.email_delivery_jobs TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_email_batch(
  p_id uuid, p_request_key uuid, p_admin uuid, p_fingerprint text,
  p_subject text, p_type text, p_payload jsonb, p_recipients jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE existing public.email_delivery_batches; recipient_count integer;
BEGIN
  IF jsonb_typeof(p_recipients) <> 'array' OR jsonb_array_length(p_recipients) NOT BETWEEN 1 AND 5000
     OR p_payload IS NULL OR length(p_subject) NOT BETWEEN 1 AND 180 THEN
    RAISE EXCEPTION 'Invalid email batch';
  END IF;
  -- Serialize identical request keys, including simultaneous network retries.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_key::text, 0));
  SELECT * INTO existing FROM public.email_delivery_batches WHERE request_key = p_request_key;
  IF FOUND THEN
    IF existing.requested_by <> p_admin OR existing.fingerprint <> p_fingerprint THEN
      RAISE EXCEPTION 'Request key was already used for a different broadcast';
    END IF;
    RETURN jsonb_build_object('batchId', existing.id, 'count', (SELECT count(*) FROM public.email_delivery_jobs WHERE batch_id = existing.id), 'replayed', true);
  END IF;
  INSERT INTO public.email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
  VALUES(p_id,p_request_key,p_admin,p_fingerprint,p_subject,p_type,p_payload);
  INSERT INTO public.email_delivery_jobs(batch_id,recipient)
  SELECT p_id, lower(trim(value)) FROM jsonb_array_elements_text(p_recipients)
  WHERE value ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+\.[^[:space:]@,;<>]+$'
  GROUP BY lower(trim(value));
  GET DIAGNOSTICS recipient_count = ROW_COUNT;
  IF recipient_count = 0 THEN RAISE EXCEPTION 'No valid email recipients'; END IF;
  RETURN jsonb_build_object('batchId',p_id,'count',recipient_count,'replayed',false);
END $$;

CREATE OR REPLACE FUNCTION public.claim_email_jobs() RETURNS SETOF public.email_delivery_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE recent integer;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtextextended('tedx-email-dispatch', 0)) THEN RETURN; END IF;
  -- A crashed process may have already sent its message. Never automatically resend.
  UPDATE public.email_delivery_jobs SET status='REVIEW', last_error='Worker stopped before delivery was recorded. Check SMTP before resending.'
  WHERE status='SENDING' AND claimed_at < now() - interval '2 minutes';
  UPDATE public.email_delivery_jobs j SET status='FAILED',last_error='Queued message expired after seven days.'
  FROM public.email_delivery_batches b WHERE j.batch_id=b.id AND j.status='QUEUED' AND b.created_at < now() - interval '7 days';
  -- Remove message content after 30 days, preserving delivery audit records.
  UPDATE public.email_delivery_batches b SET payload=NULL WHERE b.payload IS NOT NULL AND b.created_at < now() - interval '30 days'
  AND NOT EXISTS(SELECT 1 FROM public.email_delivery_jobs j WHERE j.batch_id=b.id AND j.status IN ('QUEUED','SENDING'));
  SELECT count(*) INTO recent FROM public.email_delivery_jobs WHERE claimed_at > now() - interval '60 seconds';
  RETURN QUERY
  UPDATE public.email_delivery_jobs j SET status='SENDING',attempts=attempts+1,claimed_at=now(),lease_token=gen_random_uuid()
  WHERE id IN (SELECT q.id FROM public.email_delivery_jobs q WHERE q.status='QUEUED' AND q.next_attempt_at <= now() AND q.attempts < 5
    ORDER BY q.next_attempt_at,q.id FOR UPDATE SKIP LOCKED LIMIT greatest(0,3-recent))
  RETURNING j.*;
END $$;

CREATE OR REPLACE FUNCTION public.finish_email_job(p_id uuid,p_lease uuid,p_status text,p_error text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE updated integer;
BEGIN
  IF p_status NOT IN ('QUEUED','SENT','FAILED','REVIEW','SKIPPED') THEN RAISE EXCEPTION 'Invalid delivery state'; END IF;
  UPDATE public.email_delivery_jobs SET
    status=CASE WHEN p_status='QUEUED' AND attempts>=5 THEN 'FAILED' ELSE p_status END,
    next_attempt_at=now() + make_interval(secs => least(3600,60 * (2 ^ attempts)::integer)),
    last_error=left(p_error,500),
    completed_at=CASE WHEN p_status IN ('SENT','SKIPPED') THEN now() ELSE NULL END,
    lease_token=NULL
  WHERE id=p_id AND lease_token=p_lease AND status='SENDING';
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated=1;
END $$;

CREATE OR REPLACE FUNCTION public.email_batch_status(p_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(jsonb_object_agg(status,total),'{}'::jsonb) FROM
  (SELECT status,count(*) AS total FROM public.email_delivery_jobs WHERE batch_id=p_id GROUP BY status) counts;
$$;

REVOKE ALL ON FUNCTION public.enqueue_email_batch(uuid,uuid,uuid,text,text,text,jsonb,jsonb),
  public.claim_email_jobs(),public.finish_email_job(uuid,uuid,text,text),public.email_batch_status(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_email_batch(uuid,uuid,uuid,text,text,text,jsonb,jsonb),
  public.claim_email_jobs(),public.finish_email_job(uuid,uuid,text,text),public.email_batch_status(uuid) TO service_role;
COMMIT;
