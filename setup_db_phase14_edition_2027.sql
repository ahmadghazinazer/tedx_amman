-- =========================================================================
-- Phase 14: TEDxAmman 2027 conference edition awareness
-- Run this migration against your Supabase database.
-- =========================================================================

-- 1. Add active_edition column: controls which conference year the public
--    website presents as the "current" edition.
ALTER TABLE site_settings
  ADD COLUMN IF NOT EXISTS active_edition VARCHAR(10) NOT NULL DEFAULT '2027'
    CHECK (active_edition IN ('2025', '2027'));

-- 2. Add optional label for the TED Global Idea Search homepage section.
--    When NULL the frontend uses its own default label based on active_edition.
ALTER TABLE site_settings
  ADD COLUMN IF NOT EXISTS ted_global_idea_search_label VARCHAR(240) DEFAULT NULL;

-- 3. Add pillars_json: stores the three Beyond Why theme pillars so admins
--    can edit their copy without a code deployment.
--    Schema: [{ "id": "tech"|"yps"|"self", "title": string, "editorialWord": string,
--              "question": string, "description": string }]
--    When NULL the frontend uses the approved 2027 defaults from the spec.
ALTER TABLE site_settings
  ADD COLUMN IF NOT EXISTS pillars_json JSONB DEFAULT NULL;

-- 4. Seed approved 2027 defaults into the existing row so the site is
--    immediately conference-edition aware after the migration.
UPDATE site_settings
SET
  active_edition = '2027',
  theme_name = CASE WHEN theme_name = 'To Be Announced' THEN 'BEYOND WHY' ELSE theme_name END,
  theme_tagline = CASE WHEN theme_tagline = 'A new idea is taking shape.' THEN 'The question was only the beginning.' ELSE theme_tagline END,
  date_surprise_mode = CASE WHEN date_surprise_mode = TRUE AND conference_date = '2027-07-10T09:00:00+03:00'::TIMESTAMPTZ THEN FALSE ELSE date_surprise_mode END
WHERE id = 1;

-- No changes to RLS: the table is already locked to service-role only.
