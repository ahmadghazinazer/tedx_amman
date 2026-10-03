-- ============================================================================
-- Phase 22: verified-organizer communications and transactional corrections
-- Apply after phases 18, 20, and 21. Safe to re-run.
-- ============================================================================
BEGIN;

ALTER TABLE public.organizer_registrations
  ADD COLUMN IF NOT EXISTS supersedes_registration_id UUID REFERENCES public.organizer_registrations(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS correction_token_id UUID REFERENCES public.invitation_tokens(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS correction_request_key UUID,
  ADD COLUMN IF NOT EXISTS correction_notification_batch_id UUID REFERENCES public.email_delivery_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS correction_notification_job_id UUID REFERENCES public.email_delivery_jobs(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS correction_notification_status VARCHAR(20) NOT NULL DEFAULT 'not_sent',
  ADD COLUMN IF NOT EXISTS correction_notification_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS correction_requested_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS organizer_registrations_correction_token_unique
  ON public.organizer_registrations(correction_token_id) WHERE correction_token_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS organizer_registrations_correction_request_unique
  ON public.organizer_registrations(correction_request_key) WHERE correction_request_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS organizer_registrations_verified_email_idx
  ON public.organizer_registrations(lower(email)) WHERE review_status='verified';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='organizer_correction_notification_status_check') THEN
    ALTER TABLE public.organizer_registrations ADD CONSTRAINT organizer_correction_notification_status_check
      CHECK (correction_notification_status IN ('not_sent','queued','sent','failed','review','skipped')) NOT VALID;
    ALTER TABLE public.organizer_registrations VALIDATE CONSTRAINT organizer_correction_notification_status_check;
  END IF;
END $$;

-- Link a corrected submission to the record it replaces. The rejected record is
-- kept for audit history and archived only after a replacement is submitted.
CREATE OR REPLACE FUNCTION public.link_organizer_registration_revision()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
  SELECT id INTO NEW.supersedes_registration_id
  FROM public.organizer_registrations
  WHERE correction_token_id=NEW.invitation_token_id AND review_status='needs_update'
  ORDER BY correction_requested_at DESC NULLS LAST
  LIMIT 1;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS organizer_registration_link_revision ON public.organizer_registrations;
CREATE TRIGGER organizer_registration_link_revision
BEFORE INSERT ON public.organizer_registrations
FOR EACH ROW EXECUTE FUNCTION public.link_organizer_registration_revision();

CREATE OR REPLACE FUNCTION public.archive_replaced_organizer_registration()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
  IF NEW.supersedes_registration_id IS NOT NULL THEN
    UPDATE public.organizer_registrations
    SET review_status='archived',updated_at=now()
    WHERE id=NEW.supersedes_registration_id AND review_status='needs_update';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS organizer_registration_archive_revision ON public.organizer_registrations;
CREATE TRIGGER organizer_registration_archive_revision
AFTER INSERT ON public.organizer_registrations
FOR EACH ROW EXECUTE FUNCTION public.archive_replaced_organizer_registration();

CREATE OR REPLACE FUNCTION public.request_organizer_registration_correction(
  p_registration_id UUID,
  p_admin UUID,
  p_request_key UUID,
  p_reason TEXT,
  p_english_status TEXT,
  p_arabic_status TEXT,
  p_token_id UUID,
  p_token_hash TEXT,
  p_token_last4 TEXT,
  p_expires_at TIMESTAMPTZ,
  p_batch_id UUID,
  p_job_id UUID,
  p_fingerprint TEXT,
  p_subject TEXT,
  p_payload JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public,pg_temp AS $$
DECLARE
  registration_row public.organizer_registrations%ROWTYPE;
  actor_name TEXT;
BEGIN
  IF length(trim(coalesce(p_reason,''))) < 3 OR length(p_reason) > 4000
    OR p_english_status NOT IN ('pending','verified','rejected')
    OR p_arabic_status NOT IN ('pending','verified','rejected')
    OR length(p_token_hash)<>64 OR length(p_token_last4)<>4
    OR p_expires_at <= now() + interval '1 hour'
    OR length(p_subject) NOT BETWEEN 1 AND 180 OR p_payload IS NULL THEN
    RAISE EXCEPTION 'Invalid organizer correction request';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_registration_id::text,0));
  SELECT * INTO registration_row FROM public.organizer_registrations
  WHERE id=p_registration_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organizer registration was not found'; END IF;

  -- A browser retry returns the first transaction instead of issuing another token.
  IF registration_row.correction_token_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'registrationId',registration_row.id,
      'tokenId',registration_row.correction_token_id,
      'batchId',registration_row.correction_notification_batch_id,
      'jobId',registration_row.correction_notification_job_id,
      'replayed',true
    );
  END IF;

  IF registration_row.review_status='archived' THEN RAISE EXCEPTION 'Archived registrations cannot be reopened'; END IF;
  SELECT username INTO actor_name FROM public.admin_users WHERE id=p_admin AND status='active';
  IF actor_name IS NULL THEN RAISE EXCEPTION 'Authorized administrator was not found'; END IF;

  -- Cancel the prior credential and any other active organizer credential for
  -- this registered address before creating exactly one replacement.
  UPDATE public.invitation_tokens SET
    status='revoked',revoked_at=now(),revoked_by_admin_id=p_admin,
    revocation_reason='Replaced after organizer registration review',updated_at=now()
  WHERE token_type='organizer' AND (
    id=registration_row.invitation_token_id OR
    (status='active' AND lower(trim(invitee_email))=lower(trim(registration_row.email)))
  ) AND status<>'deleted';

  INSERT INTO public.invitation_tokens(
    id,token_hash,token_last4,token_type,label,invitee_name,invitee_email,notes,
    status,max_uses,use_count,expires_at,created_by_admin_id,metadata
  ) VALUES (
    p_token_id,p_token_hash,p_token_last4,'organizer',
    'Organizer registration correction — '||trim(registration_row.first_name||' '||registration_row.last_name),
    trim(registration_row.first_name||' '||registration_row.last_name),lower(trim(registration_row.email)),
    'Replacement issued after a private organizer record review','active',1,0,p_expires_at,p_admin,
    jsonb_build_object('purpose','organizer_registration_correction','source_registration_id',registration_row.id,'recipient_delivery_status','QUEUED')
  );

  INSERT INTO public.email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
  VALUES(p_batch_id,p_request_key,p_admin,p_fingerprint,p_subject,'ORGANIZER_REGISTRATION_CORRECTION',NULL);
  INSERT INTO public.email_delivery_jobs(id,batch_id,recipient,payload,context)
  VALUES(p_job_id,p_batch_id,lower(trim(registration_row.email)),p_payload,jsonb_build_object(
    'kind','ORGANIZER_CORRECTION','registrationId',registration_row.id,'tokenId',p_token_id
  ));

  UPDATE public.organizer_registrations SET
    review_status='needs_update',review_notes=trim(p_reason),
    nda_english_status=p_english_status,nda_arabic_status=p_arabic_status,
    reviewed_by_admin_id=p_admin,reviewed_at=now(),updated_at=now(),
    correction_token_id=p_token_id,correction_request_key=p_request_key,
    correction_notification_batch_id=p_batch_id,correction_notification_job_id=p_job_id,
    correction_notification_status='queued',correction_notification_sent_at=NULL,
    correction_requested_at=now()
  WHERE id=registration_row.id;

  INSERT INTO public.invitation_token_audit(token_id,action,admin_id,actor_username,new_value_json,reason)
  VALUES(p_token_id,'ORGANIZER_CORRECTION_TOKEN_CREATED',p_admin,actor_name,
    jsonb_build_object('registration_id',registration_row.id,'recipient',registration_row.email,'token_hash','[HMAC-SHA256]'),
    trim(p_reason));
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason)
  VALUES(p_admin,'ORGANIZER_CORRECTION_REQUESTED','ORGANIZER_REGISTRATION',registration_row.id::text,
    jsonb_build_object('review_status',registration_row.review_status,'english_nda',registration_row.nda_english_status,'arabic_nda',registration_row.nda_arabic_status),
    jsonb_build_object('review_status','needs_update','english_nda',p_english_status,'arabic_nda',p_arabic_status,'replacement_token_id',p_token_id,'email_job_id',p_job_id),
    trim(p_reason));

  RETURN jsonb_build_object('registrationId',registration_row.id,'tokenId',p_token_id,'batchId',p_batch_id,'jobId',p_job_id,'replayed',false);
END $$;

REVOKE ALL ON FUNCTION public.request_organizer_registration_correction(
  UUID,UUID,UUID,TEXT,TEXT,TEXT,UUID,TEXT,TEXT,TIMESTAMPTZ,UUID,UUID,TEXT,TEXT,JSONB
) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.request_organizer_registration_correction(
  UUID,UUID,UUID,TEXT,TEXT,TEXT,UUID,TEXT,TEXT,TIMESTAMPTZ,UUID,UUID,TEXT,TEXT,JSONB
) TO service_role;

NOTIFY pgrst,'reload schema';
COMMIT;
