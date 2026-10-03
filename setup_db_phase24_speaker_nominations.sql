-- =============================================================================
-- TEDxAmman Phase 24: Supabase-backed speaker nominations
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.speaker_nominations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  edition_year INTEGER NOT NULL DEFAULT 2027,
  nominator_first_name TEXT NOT NULL,
  nominator_last_name TEXT NOT NULL,
  nominator_email TEXT NOT NULL,
  nominator_phone TEXT NOT NULL,
  is_self_nomination BOOLEAN NOT NULL DEFAULT false,
  nominee_first_name TEXT NOT NULL,
  nominee_last_name TEXT NOT NULL,
  nominee_email TEXT NOT NULL,
  nominee_phone TEXT NOT NULL,
  nominee_city TEXT NOT NULL,
  nominee_country TEXT NOT NULL,
  gender TEXT,
  nominee_bio TEXT NOT NULL,
  unique_idea TEXT NOT NULL,
  key_takeaway TEXT NOT NULL,
  categories TEXT[] NOT NULL DEFAULT '{}',
  previous_speaking TEXT,
  video_links TEXT,
  article_links TEXT,
  cv_link TEXT,
  personal_connection TEXT,
  consent BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','under_review','shortlisted','contacted','accepted','declined','spam','archived')),
  review_notes TEXT,
  reviewed_by_admin_id UUID,
  reviewed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'website',
  source_fingerprint TEXT NOT NULL UNIQUE,
  source_submission_id TEXT,
  client_ip TEXT,
  user_agent TEXT,
  referrer TEXT,
  confirmation_delivery_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (confirmation_delivery_status IN ('PENDING','SENT','FAILED','SKIPPED')),
  confirmation_sent_at TIMESTAMPTZ,
  confirmation_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS speaker_nominations_created_idx
  ON public.speaker_nominations(created_at DESC);
CREATE INDEX IF NOT EXISTS speaker_nominations_status_created_idx
  ON public.speaker_nominations(status, created_at DESC);
CREATE INDEX IF NOT EXISTS speaker_nominations_nominee_email_idx
  ON public.speaker_nominations(lower(nominee_email));

ALTER TABLE public.speaker_nominations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.speaker_nominations FROM anon, authenticated;

DROP POLICY IF EXISTS "Service role manages speaker nominations" ON public.speaker_nominations;
CREATE POLICY "Service role manages speaker nominations" ON public.speaker_nominations
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.touch_speaker_nomination_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS speaker_nominations_touch_updated_at ON public.speaker_nominations;
CREATE TRIGGER speaker_nominations_touch_updated_at
BEFORE UPDATE ON public.speaker_nominations
FOR EACH ROW EXECUTE FUNCTION public.touch_speaker_nomination_updated_at();
