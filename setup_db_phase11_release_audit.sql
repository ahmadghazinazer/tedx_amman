-- ============================================================================
-- TEDxAmman 2027 - Phase 11 release hardening and dynamic content migration
-- Date: 2026-08-09
--
-- Run once in the Supabase SQL Editor after phases 1-10. The migration is
-- idempotent and may be re-run safely. It does not store SMTP passwords,
-- plaintext invitation tokens, administrator passwords, or API credentials.
-- ============================================================================

BEGIN;

-- --------------------------------------------------------------------------
-- Public team registry
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  role VARCHAR(200) NOT NULL,
  tier SMALLINT NOT NULL DEFAULT 3,
  image_url TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  bio TEXT,
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS links JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS created_by_admin_id UUID REFERENCES public.admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'team_members_tier_check') THEN
    ALTER TABLE public.team_members
      ADD CONSTRAINT team_members_tier_check CHECK (tier BETWEEN 0 AND 3) NOT VALID;
    ALTER TABLE public.team_members VALIDATE CONSTRAINT team_members_tier_check;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'team_members_status_check') THEN
    ALTER TABLE public.team_members
      ADD CONSTRAINT team_members_status_check CHECK (status IN ('active', 'hidden', 'suspended')) NOT VALID;
    ALTER TABLE public.team_members VALIDATE CONSTRAINT team_members_status_check;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'team_members_links_array_check') THEN
    ALTER TABLE public.team_members
      ADD CONSTRAINT team_members_links_array_check CHECK (jsonb_typeof(links) = 'array') NOT VALID;
    ALTER TABLE public.team_members VALIDATE CONSTRAINT team_members_links_array_check;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS team_members_public_order_idx
  ON public.team_members (status, tier, created_at);

CREATE OR REPLACE FUNCTION public.set_team_member_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS team_members_set_updated_at ON public.team_members;
CREATE TRIGGER team_members_set_updated_at
BEFORE UPDATE ON public.team_members
FOR EACH ROW EXECUTE FUNCTION public.set_team_member_updated_at();

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

-- Remove direct-access policies so multiple permissive policies cannot combine
-- to expose hidden/suspended members or permit browser-side mutations.
DO $$
DECLARE policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'team_members'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.team_members', policy_row.policyname);
  END LOOP;
END $$;

REVOKE ALL ON public.team_members FROM anon, authenticated;
GRANT SELECT ON public.team_members TO anon, authenticated;

CREATE POLICY team_members_public_active_read
ON public.team_members
FOR SELECT
TO anon, authenticated
USING (status = 'active');

-- Public image bucket. Uploads/deletes remain server-only through the service
-- role used by the authenticated Netlify Function.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'team_photos',
  'team_photos',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS team_photos_public_read ON storage.objects;
CREATE POLICY team_photos_public_read
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'team_photos');

-- --------------------------------------------------------------------------
-- Conference settings added during the dynamic-site migration
-- --------------------------------------------------------------------------
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS date_surprise_mode BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS date_surprise_text VARCHAR(240) NOT NULL DEFAULT '2027 · The Countdown Begins',
  ADD COLUMN IF NOT EXISTS venue_name VARCHAR(160) NOT NULL DEFAULT 'Roman Theatre, Downtown Amman',
  ADD COLUMN IF NOT EXISTS venue_url VARCHAR(1000) DEFAULT 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
  ADD COLUMN IF NOT EXISTS contact_email VARCHAR(320) NOT NULL DEFAULT 'info@tedxamman.org',
  ADD COLUMN IF NOT EXISTS livestream_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS livestream_url VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS social_instagram VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS social_x VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS social_linkedin VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS social_facebook VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS social_youtube VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS social_whatsapp VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS status_speaker_nominations VARCHAR(20) NOT NULL DEFAULT 'CLOSED',
  ADD COLUMN IF NOT EXISTS status_sponsorships VARCHAR(20) NOT NULL DEFAULT 'CLOSED',
  ADD COLUMN IF NOT EXISTS status_ticket_sales VARCHAR(20) NOT NULL DEFAULT 'COMING_SOON',
  ADD COLUMN IF NOT EXISTS ted_global_idea_search_video_url VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS announcement_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS announcement_text VARCHAR(240),
  ADD COLUMN IF NOT EXISTS announcement_url VARCHAR(1000);

-- Populate only blank defaults. Existing administrator choices are preserved.
UPDATE public.site_settings SET
  social_instagram = COALESCE(NULLIF(social_instagram, ''), 'https://www.instagram.com/tedx_amman/'),
  social_x = COALESCE(NULLIF(social_x, ''), 'https://x.com/tedx_amman'),
  social_linkedin = COALESCE(NULLIF(social_linkedin, ''), 'https://www.linkedin.com/company/TEDxAmman'),
  social_facebook = COALESCE(NULLIF(social_facebook, ''), 'https://web.facebook.com/TEDxAmman/'),
  social_youtube = COALESCE(NULLIF(social_youtube, ''), 'https://www.youtube.com/@TEDx'),
  social_whatsapp = COALESCE(NULLIF(social_whatsapp, ''), 'https://api.whatsapp.com/send/?phone=96279492074'),
  ted_global_idea_search_video_url = COALESCE(
    NULLIF(ted_global_idea_search_video_url, ''),
    'https://www.youtube-nocookie.com/embed/zj1gx0yrz8o'
  )
WHERE id = 1;

-- --------------------------------------------------------------------------
-- Ticket checkout binding and reconciliation
-- --------------------------------------------------------------------------
ALTER TABLE public.payment_sessions
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(32),
  ADD COLUMN IF NOT EXISTS promo_code_id UUID REFERENCES public.promo_codes(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS payment_sessions_reconciliation_idx
  ON public.payment_sessions (status, expires_at, created_at DESC);

REVOKE ALL ON public.payment_sessions FROM anon, authenticated;

-- --------------------------------------------------------------------------
-- Durable email and administrator audit records
-- --------------------------------------------------------------------------
ALTER TABLE public.email_logs
  ADD COLUMN IF NOT EXISTS error_message TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS email_logs_created_at_idx
  ON public.email_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS email_logs_type_status_idx
  ON public.email_logs (email_type, delivery_status, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx
  ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_entity_time_idx
  ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_admin_time_idx
  ON public.audit_logs (admin_id, created_at DESC);

ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- The custom administrator system does not use Supabase browser sessions.
-- Reads/writes go through role-checked Netlify Functions with the service role.
DO $$
DECLARE policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('email_logs', 'audit_logs')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  END LOOP;
END $$;

REVOKE ALL ON public.email_logs FROM anon, authenticated;
REVOKE ALL ON public.audit_logs FROM anon, authenticated;

COMMENT ON COLUMN public.site_settings.announcement_enabled IS 'Controls the optional public announcement displayed below the website navigation.';
COMMENT ON TABLE public.team_members IS 'Server-managed public TEDxAmman team registry. Browser users may read active records only.';
COMMENT ON TABLE public.email_logs IS 'Durable outbound email delivery lifecycle records.';
COMMENT ON TABLE public.audit_logs IS 'Append-only operational history written by authorized server functions.';
COMMENT ON COLUMN public.payment_sessions.payment_method IS 'Server-bound checkout payment method; compared during final order creation.';
COMMENT ON COLUMN public.payment_sessions.promo_code_id IS 'Server-bound promo code used to calculate the gateway amount.';

NOTIFY pgrst, 'reload schema';
COMMIT;
