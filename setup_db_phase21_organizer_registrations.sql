-- ============================================================================
-- Phase 21: Organizer registration records, private documents, and NDA review
-- Apply after phases 1-20. This migration is intentionally idempotent.
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.organizer_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invitation_token_id UUID NOT NULL UNIQUE REFERENCES public.invitation_tokens(id) ON DELETE RESTRICT,
  invitation_access_jti UUID NOT NULL UNIQUE REFERENCES public.invitation_token_uses(access_jti) ON DELETE RESTRICT,
  first_name VARCHAR(120) NOT NULL,
  last_name VARCHAR(120) NOT NULL,
  email VARCHAR(320) NOT NULL,
  phone VARCHAR(80) NOT NULL,
  address VARCHAR(500) NOT NULL,
  gender VARCHAR(40) NOT NULL,
  date_of_birth DATE NOT NULL,
  tshirt_size VARCHAR(20) NOT NULL,
  hoodie_size VARCHAR(20) NOT NULL,
  pants_size VARCHAR(20) NOT NULL,
  shoe_size VARCHAR(20) NOT NULL,
  attended_tedx VARCHAR(20) NOT NULL,
  attended_details TEXT,
  organized_tedx VARCHAR(20) NOT NULL,
  organized_event_name VARCHAR(300),
  preferred_position VARCHAR(120) NOT NULL,
  motivation TEXT NOT NULL,
  linkedin VARCHAR(600),
  ted_profile_name VARCHAR(160),
  ted_profile_url VARCHAR(600),
  notes TEXT,
  documents JSONB NOT NULL DEFAULT '{}'::jsonb,
  nda_english_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (nda_english_status IN ('pending','verified','rejected')),
  nda_arabic_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (nda_arabic_status IN ('pending','verified','rejected')),
  review_status VARCHAR(24) NOT NULL DEFAULT 'submitted' CHECK (review_status IN ('submitted','under_review','verified','needs_update','archived')),
  review_notes TEXT,
  reviewed_by_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  participant_email_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (participant_email_status IN ('pending','sent','failed')),
  admin_email_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (admin_email_status IN ('pending','sent','failed')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (email = lower(email)),
  CHECK (jsonb_typeof(documents) = 'object')
);

CREATE INDEX IF NOT EXISTS organizer_registrations_submitted_idx
  ON public.organizer_registrations (submitted_at DESC);
CREATE INDEX IF NOT EXISTS organizer_registrations_review_idx
  ON public.organizer_registrations (review_status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS organizer_registrations_email_idx
  ON public.organizer_registrations (email);

ALTER TABLE public.organizer_registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.organizer_registrations FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.organizer_registrations TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'organizer-documents',
  'organizer-documents',
  FALSE,
  5242880,
  ARRAY[
    'image/jpeg','image/png','image/webp','application/pdf','application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- No browser policy is created for this bucket. The service-role functions are
-- the only access path; administrators receive five-minute signed URLs.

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
  SELECT * INTO use_row
  FROM public.invitation_token_uses
  WHERE access_jti = p_access_jti
  FOR UPDATE;

  IF NOT FOUND OR use_row.completion_status = 'COMPLETED' THEN RETURN NULL; END IF;

  SELECT * INTO token_row
  FROM public.invitation_tokens
  WHERE id = use_row.token_id
  FOR UPDATE;

  IF NOT FOUND OR token_row.token_type <> 'organizer'
    OR token_row.status <> 'active'
    OR token_row.use_count >= token_row.max_uses
    OR (token_row.expires_at IS NOT NULL AND token_row.expires_at <= NOW()) THEN
    RETURN NULL;
  END IF;

  IF token_row.invitee_email IS NOT NULL
    AND lower(token_row.invitee_email) <> lower(p_registration->>'email') THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.organizer_registrations (
    id, invitation_token_id, invitation_access_jti, first_name, last_name, email,
    phone, address, gender, date_of_birth, tshirt_size, hoodie_size, pants_size,
    shoe_size, attended_tedx, attended_details, organized_tedx,
    organized_event_name, preferred_position, motivation, linkedin, ted_profile_name, ted_profile_url, notes, documents
  ) VALUES (
    p_registration_id, token_row.id, p_access_jti,
    p_registration->>'firstName', p_registration->>'lastName', lower(p_registration->>'email'),
    p_registration->>'phone', p_registration->>'address', p_registration->>'gender',
    (p_registration->>'dateOfBirth')::date, p_registration->>'tshirtSize',
    p_registration->>'hoodieSize', p_registration->>'pantsSize', p_registration->>'shoeSize',
    p_registration->>'attendedTedx', nullif(p_registration->>'attendedDetails',''),
    p_registration->>'organizedTedx', nullif(p_registration->>'organizedEventName',''),
    p_registration->>'preferredPosition', p_registration->>'motivation',
    nullif(p_registration->>'linkedin',''), nullif(p_registration->>'tedProfileName',''),
    nullif(p_registration->>'tedProfileUrl',''), nullif(p_registration->>'notes',''),
    coalesce(p_documents, '{}'::jsonb)
  );

  next_use_count := token_row.use_count + 1;
  UPDATE public.invitation_tokens
  SET use_count = next_use_count, last_used_at = NOW(), updated_at = NOW(),
      status = CASE WHEN next_use_count >= max_uses THEN 'exhausted' ELSE 'active' END
  WHERE id = token_row.id;

  UPDATE public.invitation_token_uses
  SET participant_name = concat_ws(' ', p_registration->>'firstName', p_registration->>'lastName'),
      participant_email = lower(p_registration->>'email'), completion_status = 'COMPLETED',
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'registration_id', p_registration_id,
        'preferredPosition', p_registration->>'preferredPosition',
        'source', 'organizer-invitation-form'
      )
  WHERE id = use_row.id;

  INSERT INTO public.invitation_token_audit (token_id, action, new_value_json, reason)
  VALUES (token_row.id, 'ORGANIZER_REGISTRATION_COMPLETED',
    jsonb_build_object('registration_id', p_registration_id, 'email', lower(p_registration->>'email')),
    'Organizer registration and private documents recorded atomically');

  RETURN p_registration_id;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_organizer_registration(UUID, UUID, JSONB, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_organizer_registration(UUID, UUID, JSONB, JSONB)
  TO service_role;

COMMENT ON TABLE public.organizer_registrations IS
  'Private organizer submissions and document metadata. Access is limited to authorized server functions.';
COMMENT ON COLUMN public.organizer_registrations.documents IS
  'Private storage metadata only. Never store document content or signed URLs in this column.';

NOTIFY pgrst, 'reload schema';
COMMIT;
