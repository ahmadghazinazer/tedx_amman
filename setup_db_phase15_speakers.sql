-- ==============================================================================
-- TEDxAmman Phase 15: Dynamic Speaker Management for 2027 Edition & Beyond
-- ==============================================================================

-- 1. Create speakers table
CREATE TABLE IF NOT EXISTS public.speakers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  badge TEXT,
  description TEXT,
  edition_year INTEGER NOT NULL DEFAULT 2027,
  image_url TEXT NOT NULL,
  is_revealed BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'hidden', 'archived')),
  talk_title TEXT,
  talk_description TEXT,
  talk_language TEXT DEFAULT 'Arabic',
  talk_topic TEXT,
  talk_tags TEXT[] DEFAULT '{}',
  video_url TEXT,
  website TEXT,
  created_by_admin_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Indexes for fast query filtering
CREATE INDEX IF NOT EXISTS idx_speakers_edition_status ON public.speakers (edition_year, status, is_revealed);
CREATE INDEX IF NOT EXISTS idx_speakers_display_order ON public.speakers (display_order ASC);

-- 3. Row-Level Security
ALTER TABLE public.speakers ENABLE ROW LEVEL SECURITY;

-- Allow public read access to active and revealed speakers
DROP POLICY IF EXISTS "Public can view active revealed speakers" ON public.speakers;
CREATE POLICY "Public can view active revealed speakers" ON public.speakers
  FOR SELECT
  USING (status = 'active');

-- Service role full access
DROP POLICY IF EXISTS "Service role full access on speakers" ON public.speakers;
CREATE POLICY "Service role full access on speakers" ON public.speakers
  FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- 4. Create storage bucket for speaker photos if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('speaker_photos', 'speaker_photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Public read access to speaker_photos bucket
DROP POLICY IF EXISTS "Public can read speaker photos" ON storage.objects;
CREATE POLICY "Public can read speaker photos" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'speaker_photos');

-- Service role can upload/manage speaker photos
DROP POLICY IF EXISTS "Service role can manage speaker photos" ON storage.objects;
CREATE POLICY "Service role can manage speaker photos" ON storage.objects
  FOR ALL
  USING (bucket_id = 'speaker_photos')
  WITH CHECK (bucket_id = 'speaker_photos');
