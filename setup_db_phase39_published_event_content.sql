-- Phase 39: published 2027 editorial defaults and regression protection.
-- Apply after phases 8, 11, 14 and 27. PREPARED LOCALLY; NOT APPLIED TO PRODUCTION.
-- Preserves 2025, custom editorial content, dates, intake, ticketing and access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';

ALTER TABLE public.site_settings
  ALTER COLUMN theme_name SET DEFAULT 'BEYOND WHY',
  ALTER COLUMN theme_tagline SET DEFAULT 'The question was only the beginning.',
  ALTER COLUMN theme_details SET DEFAULT $event$TEDxAmman 2027 — Event Details
Theme: Beyond Why
We spent 2025 asking why. In 2027, we explore what we do with the answer.
The theme explores how curiosity becomes action, how ideas shape our communities, and how understanding changes who we become.

The three pillars
1. BEYOND YPS — Youth, Peace & Security
The primary pillar: youth participation, peacebuilding, resilience and stronger communities.
2. BEYOND INTELLIGENCE — AI, Technology & the Future
Practical innovation, future skills, responsible technology, and science and climate solutions.
3. BEYOND SELF — People, Identity & Community
Belonging, mental health, creativity, leadership and personal growth that contributes to others.

Planned date: 10 July 2027
Location: Amman, Jordan
Expected attendance: 4,000+ people

Planned venues
Roman Theatre: Main TEDx Talks, musical performances and evening light show.
Hashemite Square: Partners Village, interactive experiences, technology demonstrations and cultural activities.
Odeon Theatre: VIP lounge, partner hospitality and networking.

Programme
Idea-led talks by potential Jordanian, regional and international speakers; a dedicated YPS session; an innovation session; practical activations; and live musical and artistic performances. Speakers and performing artists remain subject to confirmation.

The Afters
A proposed gala dinner featuring conversation, dining, networking and live entertainment. Inclusion and venue for 2027 remain subject to confirmation.

Content and lasting impact
Professional multi-camera recording, digital knowledge content and a post-event impact report. Eligible talks will be submitted through TED’s official publication process.$event$,
  ALTER COLUMN pillars_json SET DEFAULT $pillars$[{"id":"yps","title":"BEYOND YPS","editorialWord":"SHAPE","question":"What role will young people play in shaping peace and security?","description":"Youth, Peace & Security is our primary focus: youth leadership, peacebuilding and meaningful participation. Stories of resilience, social cohesion and safer communities put young people at the heart of change."},{"id":"tech","title":"BEYOND INTELLIGENCE","editorialWord":"BUILD","question":"How do we turn technology into opportunity, not exclusion?","description":"AI, technology and the future. We explore innovation, automation, science, climate solutions and the future of work, with a focus on responsible technology and what people in our region can build today."},{"id":"self","title":"BEYOND SELF","editorialWord":"BECOME","question":"Who do we become, and what do we owe our communities?","description":"People, identity and community. Through wellbeing, culture, creativity and belonging, we explore how personal resilience and leadership can become shared progress."}]$pillars$::jsonb,
  ALTER COLUMN conference_date SET DEFAULT '2027-07-10T00:00:00+03:00',
  ALTER COLUMN date_surprise_mode SET DEFAULT false,
  ALTER COLUMN doors_open SET DEFAULT '',
  ALTER COLUMN doors_close SET DEFAULT '';

WITH previous AS (
  SELECT s.*,
    (trim(coalesce(s.theme_name,'')) = '' OR trim(s.theme_name) ~* '^(theme[[:space:]]+)?(to be announced|tba|coming soon|will be announced( soon)?)$|^beyond why coming soon$') AS retired,
    (CASE WHEN jsonb_typeof(s.pillars_json) = 'array' THEN jsonb_array_length(s.pillars_json) = 0 ELSE true END) AS missing_pillars,
    jsonb_build_object('theme_name',s.theme_name,'theme_tagline',s.theme_tagline,'theme_details',s.theme_details,'pillars_json',s.pillars_json) AS old_values
  FROM public.site_settings s WHERE s.active_edition = '2027' FOR UPDATE
), repaired AS (
  UPDATE public.site_settings s SET
    theme_name = CASE WHEN p.retired THEN 'BEYOND WHY' ELSE s.theme_name END,
    theme_tagline = CASE WHEN p.retired OR trim(coalesce(s.theme_tagline,'')) = '' OR s.theme_tagline ~* '^a new (idea|chapter) is taking shape[.]?$' THEN 'The question was only the beginning.' ELSE s.theme_tagline END,
    theme_details = CASE WHEN p.retired OR trim(coalesce(s.theme_details,'')) = '' OR s.theme_details ~* 'theme (will be announced|to be announced|is being kept private)' THEN $event$TEDxAmman 2027 — Event Details
Theme: Beyond Why
We spent 2025 asking why. In 2027, we explore what we do with the answer.
The theme explores how curiosity becomes action, how ideas shape our communities, and how understanding changes who we become.

The three pillars
1. BEYOND YPS — Youth, Peace & Security
The primary pillar: youth participation, peacebuilding, resilience and stronger communities.
2. BEYOND INTELLIGENCE — AI, Technology & the Future
Practical innovation, future skills, responsible technology, and science and climate solutions.
3. BEYOND SELF — People, Identity & Community
Belonging, mental health, creativity, leadership and personal growth that contributes to others.

Planned date: 10 July 2027
Location: Amman, Jordan
Expected attendance: 4,000+ people

Planned venues
Roman Theatre: Main TEDx Talks, musical performances and evening light show.
Hashemite Square: Partners Village, interactive experiences, technology demonstrations and cultural activities.
Odeon Theatre: VIP lounge, partner hospitality and networking.

Programme
Idea-led talks by potential Jordanian, regional and international speakers; a dedicated YPS session; an innovation session; practical activations; and live musical and artistic performances. Speakers and performing artists remain subject to confirmation.

The Afters
A proposed gala dinner featuring conversation, dining, networking and live entertainment. Inclusion and venue for 2027 remain subject to confirmation.

Content and lasting impact
Professional multi-camera recording, digital knowledge content and a post-event impact report. Eligible talks will be submitted through TED’s official publication process.$event$ ELSE s.theme_details END,
    pillars_json = CASE WHEN p.missing_pillars THEN $pillars$[{"id":"yps","title":"BEYOND YPS","editorialWord":"SHAPE","question":"What role will young people play in shaping peace and security?","description":"Youth, Peace & Security is our primary focus: youth leadership, peacebuilding and meaningful participation. Stories of resilience, social cohesion and safer communities put young people at the heart of change."},{"id":"tech","title":"BEYOND INTELLIGENCE","editorialWord":"BUILD","question":"How do we turn technology into opportunity, not exclusion?","description":"AI, technology and the future. We explore innovation, automation, science, climate solutions and the future of work, with a focus on responsible technology and what people in our region can build today."},{"id":"self","title":"BEYOND SELF","editorialWord":"BECOME","question":"Who do we become, and what do we owe our communities?","description":"People, identity and community. Through wellbeing, culture, creativity and belonging, we explore how personal resilience and leadership can become shared progress."}]$pillars$::jsonb ELSE s.pillars_json END,
    updated_at = now()
  FROM previous p WHERE s.id = p.id AND (
    p.retired OR p.missing_pillars OR trim(coalesce(s.theme_tagline,'')) = '' OR s.theme_tagline ~* '^a new (idea|chapter) is taking shape[.]?$'
    OR trim(coalesce(s.theme_details,'')) = '' OR s.theme_details ~* 'theme (will be announced|to be announced|is being kept private)'
  )
  RETURNING s.id,p.old_values,jsonb_build_object('theme_name',s.theme_name,'theme_tagline',s.theme_tagline,'theme_details',s.theme_details,'pillars_json',s.pillars_json) AS new_values
)
INSERT INTO public.audit_logs(action,entity_type,entity_id,old_value_json,new_value_json,reason)
SELECT 'PUBLISHED_EVENT_CONTENT_REPAIRED','SYSTEM',id::text,old_values,new_values,
  'Phase 39: replace retired 2027 theme placeholders and missing editorial pillars with published content; operational settings preserved.' FROM repaired;

ALTER TABLE public.site_settings DROP CONSTRAINT IF EXISTS site_settings_published_2027_theme;
ALTER TABLE public.site_settings ADD CONSTRAINT site_settings_published_2027_theme CHECK (
  active_edition <> '2027' OR (
    trim(coalesce(theme_name,'')) <> ''
    AND trim(theme_name) !~* '^(theme[[:space:]]+)?(to be announced|tba|coming soon|will be announced( soon)?)$|^beyond why coming soon$'
    AND coalesce(theme_details,'') !~* 'theme (will be announced|to be announced|is being kept private)'
  )
);
-- Existing RLS, grants and audit protections are intentionally unchanged.
COMMIT;
