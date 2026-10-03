-- ============================================================================
-- Phase 23: official TED.com profile details for organizer onboarding
-- Apply after phases 21 and 22. Existing records remain valid. The updated
-- server and form require the values; the database function remains compatible
-- with the currently deployed form during a staggered rollout.
-- ============================================================================
BEGIN;

ALTER TABLE public.organizer_registrations
  ADD COLUMN IF NOT EXISTS ted_profile_name VARCHAR(160),
  ADD COLUMN IF NOT EXISTS ted_profile_url VARCHAR(600);

CREATE INDEX IF NOT EXISTS organizer_registrations_ted_profile_url_idx
  ON public.organizer_registrations(ted_profile_url)
  WHERE ted_profile_url IS NOT NULL;

CREATE OR REPLACE FUNCTION public.complete_organizer_registration(
  p_registration_id UUID,
  p_access_jti UUID,
  p_registration JSONB,
  p_documents JSONB
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  use_row public.invitation_token_uses%ROWTYPE;
  token_row public.invitation_tokens%ROWTYPE;
  next_use_count INTEGER;
BEGIN
  SELECT * INTO use_row FROM public.invitation_token_uses
  WHERE access_jti = p_access_jti FOR UPDATE;
  IF NOT FOUND OR use_row.completion_status = 'COMPLETED' THEN RETURN NULL; END IF;

  SELECT * INTO token_row FROM public.invitation_tokens
  WHERE id = use_row.token_id FOR UPDATE;
  IF NOT FOUND OR token_row.token_type <> 'organizer'
    OR token_row.status <> 'active' OR token_row.use_count >= token_row.max_uses
    OR (token_row.expires_at IS NOT NULL AND token_row.expires_at <= NOW()) THEN RETURN NULL; END IF;
  IF token_row.invitee_email IS NOT NULL
    AND lower(token_row.invitee_email) <> lower(p_registration->>'email') THEN RETURN NULL; END IF;
  INSERT INTO public.organizer_registrations (
    id, invitation_token_id, invitation_access_jti, first_name, last_name, email,
    phone, address, gender, date_of_birth, tshirt_size, hoodie_size, pants_size,
    shoe_size, attended_tedx, attended_details, organized_tedx,
    organized_event_name, preferred_position, motivation, linkedin,
    ted_profile_name, ted_profile_url, notes, documents
  ) VALUES (
    p_registration_id, token_row.id, p_access_jti,
    p_registration->>'firstName', p_registration->>'lastName', lower(p_registration->>'email'),
    p_registration->>'phone', p_registration->>'address', p_registration->>'gender',
    (p_registration->>'dateOfBirth')::date, p_registration->>'tshirtSize',
    p_registration->>'hoodieSize', p_registration->>'pantsSize', p_registration->>'shoeSize',
    p_registration->>'attendedTedx', nullif(p_registration->>'attendedDetails',''),
    p_registration->>'organizedTedx', nullif(p_registration->>'organizedEventName',''),
    p_registration->>'preferredPosition', p_registration->>'motivation',
    nullif(p_registration->>'linkedin',''), trim(p_registration->>'tedProfileName'),
    trim(p_registration->>'tedProfileUrl'), nullif(p_registration->>'notes',''),
    coalesce(p_documents, '{}'::jsonb)
  );

  next_use_count := token_row.use_count + 1;
  UPDATE public.invitation_tokens SET
    use_count = next_use_count, last_used_at = NOW(), updated_at = NOW(),
    status = CASE WHEN next_use_count >= max_uses THEN 'exhausted' ELSE 'active' END
  WHERE id = token_row.id;

  UPDATE public.invitation_token_uses SET
    participant_name = concat_ws(' ', p_registration->>'firstName', p_registration->>'lastName'),
    participant_email = lower(p_registration->>'email'), completion_status = 'COMPLETED',
    metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
      'registration_id', p_registration_id,
      'preferredPosition', p_registration->>'preferredPosition',
      'tedProfileUrl', p_registration->>'tedProfileUrl',
      'source', 'organizer-invitation-form'
    )
  WHERE id = use_row.id;

  INSERT INTO public.invitation_token_audit (token_id, action, new_value_json, reason)
  VALUES (token_row.id, 'ORGANIZER_REGISTRATION_COMPLETED',
    jsonb_build_object('registration_id', p_registration_id, 'email', lower(p_registration->>'email')),
    'Organizer registration, TED profile, and private documents recorded atomically');
  RETURN p_registration_id;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_organizer_registration(UUID, UUID, JSONB, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_organizer_registration(UUID, UUID, JSONB, JSONB)
  TO service_role;

COMMENT ON COLUMN public.organizer_registrations.ted_profile_name IS
  'Exact public professional name supplied by the organizer for TED Event Manager lookup.';
COMMENT ON COLUMN public.organizer_registrations.ted_profile_url IS
  'Canonical public TED.com profile URL supplied during organizer onboarding.';

NOTIFY pgrst, 'reload schema';
COMMIT;
