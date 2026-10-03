-- Apply after phase 16 and before deploying the accompanying functions.
-- This migration follows the implemented single-capacity interview workflow.
BEGIN;
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL,
  email TEXT NOT NULL, subject TEXT NOT NULL DEFAULT '', message TEXT NOT NULL,
  ai_response TEXT, status TEXT NOT NULL DEFAULT 'unread', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.interview_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), datetime TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes IN (10,15,20,30,45,60,90)),
  meet_link TEXT NOT NULL, label TEXT,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','booked','cancelled')),
  booked_by_name TEXT, booked_by_email TEXT, booked_at TIMESTAMPTZ,
  token_jti UUID, candidate_phone TEXT, candidate_notes TEXT, cancellation_reason TEXT,
  created_by_admin_id UUID REFERENCES public.admin_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.interview_slots ADD COLUMN IF NOT EXISTS google_event_id TEXT;
CREATE INDEX IF NOT EXISTS interview_slots_future_idx ON public.interview_slots (status, datetime);
ALTER TABLE public.invitation_tokens DROP CONSTRAINT IF EXISTS invitation_tokens_token_type_check;
ALTER TABLE public.invitation_tokens ADD CONSTRAINT invitation_tokens_token_type_check CHECK (token_type IN ('free_ticket','organizer','interview'));
ALTER TABLE public.invitation_access_attempts DROP CONSTRAINT IF EXISTS invitation_access_attempts_token_type_check;
ALTER TABLE public.invitation_access_attempts ADD CONSTRAINT invitation_access_attempts_token_type_check CHECK (token_type IN ('free_ticket','organizer','interview'));

-- Deny direct REST access even if an earlier permissive policy still exists.
-- These tables are accessed through authenticated or validated server functions.
DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['admin_users','orders','tickets','invoices','promo_codes',
    'ticket_inventory','email_logs','audit_logs','smtp_profiles','invitation_tokens',
    'invitation_token_uses','invitation_access_attempts','invitation_token_audit',
    'admin_login_attempts','admin_password_reset_requests','contact_messages',
    'newsletter_subscribers','interview_slots'] LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
      EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', table_name);
      EXECUTE format('GRANT ALL ON public.%I TO service_role', table_name);
    END IF;
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.public_rate_limits (
  key TEXT PRIMARY KEY, window_start TIMESTAMPTZ NOT NULL, requests INTEGER NOT NULL
);
ALTER TABLE public.public_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.public_rate_limits TO service_role;
CREATE OR REPLACE FUNCTION public.consume_public_rate_limit(p_key TEXT, p_limit INTEGER, p_window_seconds INTEGER)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE count_now INTEGER; current_window TIMESTAMPTZ;
BEGIN
  IF length(p_key) <> 64 OR p_limit NOT BETWEEN 1 AND 10000 OR p_window_seconds NOT BETWEEN 1 AND 86400 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters';
  END IF;
  current_window := to_timestamp(floor(extract(epoch FROM now()) / p_window_seconds) * p_window_seconds);
  INSERT INTO public_rate_limits AS bucket (key, window_start, requests) VALUES (p_key, current_window, 1)
  ON CONFLICT (key) DO UPDATE SET window_start = EXCLUDED.window_start,
    requests = CASE WHEN bucket.window_start = EXCLUDED.window_start THEN LEAST(bucket.requests + 1, p_limit + 1) ELSE 1 END
  RETURNING requests INTO count_now;
  RETURN count_now <= p_limit;
END $$;
REVOKE ALL ON FUNCTION public.consume_public_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_public_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;

-- One transaction holds both invitation and slot locks; no consumed invitation
-- survives a failed slot reservation. A repeated successful request is read-only.
CREATE OR REPLACE FUNCTION public.book_interview_slot(
  p_access_jti UUID, p_token_id UUID, p_slot_id UUID,
  p_name TEXT, p_email TEXT, p_phone TEXT, p_notes TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE use_row invitation_token_uses%ROWTYPE; token_row invitation_tokens%ROWTYPE;
  slot_row interview_slots%ROWTYPE;
BEGIN
  SELECT * INTO use_row FROM invitation_token_uses WHERE access_jti = p_access_jti FOR UPDATE;
  IF NOT FOUND OR use_row.token_id <> p_token_id THEN RETURN jsonb_build_object('error','invalid_invitation'); END IF;
  SELECT * INTO token_row FROM invitation_tokens WHERE id = use_row.token_id FOR UPDATE;
  IF NOT FOUND OR token_row.token_type <> 'interview' THEN RETURN jsonb_build_object('error','invalid_invitation'); END IF;
  IF use_row.completion_status = 'COMPLETED' THEN
    SELECT * INTO slot_row FROM interview_slots WHERE id = p_slot_id AND token_jti = p_access_jti AND status = 'booked';
    IF FOUND THEN RETURN jsonb_build_object('slot',to_jsonb(slot_row),'replayed',true); END IF;
    RETURN jsonb_build_object('error','invitation_used');
  END IF;
  IF token_row.status <> 'active' OR token_row.use_count >= token_row.max_uses
    OR token_row.expires_at <= now() OR use_row.used_at <= now() - interval '2 hours' THEN
    RETURN jsonb_build_object('error','invalid_invitation');
  END IF;
  SELECT * INTO slot_row FROM interview_slots WHERE id = p_slot_id FOR UPDATE;
  IF NOT FOUND OR slot_row.status <> 'available' OR slot_row.datetime <= now() THEN
    RETURN jsonb_build_object('error','slot_unavailable');
  END IF;
  UPDATE interview_slots SET status='booked', booked_by_name=p_name, booked_by_email=lower(p_email),
    candidate_phone=p_phone, candidate_notes=p_notes, booked_at=now(), updated_at=now(), token_jti=p_access_jti
    WHERE id=p_slot_id RETURNING * INTO slot_row;
  UPDATE invitation_tokens SET use_count=use_count+1, last_used_at=now(), updated_at=now(),
    status=CASE WHEN use_count+1 >= max_uses THEN 'exhausted' ELSE 'active' END WHERE id=p_token_id;
  UPDATE invitation_token_uses SET completion_status='COMPLETED', participant_name=p_name,
    participant_email=lower(p_email), metadata=coalesce(metadata,'{}'::jsonb) || jsonb_build_object('slot_id',p_slot_id)
    WHERE id=use_row.id;
  INSERT INTO invitation_token_audit(token_id,action,new_value_json,reason)
    VALUES(p_token_id,'INTERVIEW_BOOKED',jsonb_build_object('slot_id',p_slot_id),'Interview reserved atomically');
  RETURN jsonb_build_object('slot',to_jsonb(slot_row),'replayed',false);
END $$;
REVOKE ALL ON FUNCTION public.book_interview_slot(UUID,UUID,UUID,TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.book_interview_slot(UUID,UUID,UUID,TEXT,TEXT,TEXT,TEXT) TO service_role;
-- A backup code must not succeed twice under concurrent login attempts.
CREATE OR REPLACE FUNCTION public.consume_admin_backup_code(p_admin_id UUID, p_code_hash TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE consumed UUID;
BEGIN
  UPDATE admin_users SET totp_backup_codes = totp_backup_codes - p_code_hash
  WHERE id = p_admin_id AND totp_backup_codes ? p_code_hash
  RETURNING id INTO consumed;
  RETURN consumed IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION public.consume_admin_backup_code(UUID,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_admin_backup_code(UUID,TEXT) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
