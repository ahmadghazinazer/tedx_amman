-- =========================================================================
-- Phase 8: Central conference website settings
-- =========================================================================

CREATE TABLE IF NOT EXISTS site_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  coming_soon_mode BOOLEAN NOT NULL DEFAULT FALSE,
  conference_date TIMESTAMPTZ NOT NULL DEFAULT '2027-07-10T09:00:00+03:00',
  conference_timezone VARCHAR(80) NOT NULL DEFAULT 'Asia/Amman',
  theme_name VARCHAR(160) NOT NULL DEFAULT 'To Be Announced',
  theme_tagline VARCHAR(240) NOT NULL DEFAULT 'A new idea is taking shape.',
  theme_details TEXT NOT NULL DEFAULT 'The TEDxAmman conference theme will be announced soon.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL
);

INSERT INTO site_settings (
  id,
  coming_soon_mode,
  conference_date,
  conference_timezone,
  theme_name,
  theme_tagline,
  theme_details
)
VALUES (
  1,
  FALSE,
  '2027-07-10T09:00:00+03:00',
  'Asia/Amman',
  'To Be Announced',
  'A new idea is taking shape.',
  'The TEDxAmman conference theme will be announced soon.'
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

-- Settings are read and written through the Netlify function using the
-- service role. No browser client receives direct table access.
DROP POLICY IF EXISTS "site_settings_no_direct_access" ON site_settings;
CREATE POLICY "site_settings_no_direct_access" ON site_settings
  FOR ALL USING (FALSE) WITH CHECK (FALSE);
