-- Publish the approved BEYOND WHY announcement; operational controls remain unchanged.
-- Date and venues remain planned, as rendered by the 2027 conference components.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';
WITH previous AS MATERIALIZED (
  SELECT s.id, jsonb_build_object('active_edition', s.active_edition, 'conference_date', s.conference_date, 'conference_timezone', s.conference_timezone, 'date_surprise_mode', s.date_surprise_mode, 'theme_name', s.theme_name, 'theme_tagline', s.theme_tagline, 'theme_details', s.theme_details, 'venue_name', s.venue_name, 'venue_url', s.venue_url, 'pillars_json', s.pillars_json) AS old_values
  FROM public.site_settings s
  WHERE s.id = 1 AND s.updated_at IS NOT DISTINCT FROM '2026-09-16T11:39:21.139+00:00'::timestamptz
  FOR UPDATE
), changed AS (
  UPDATE public.site_settings s
  SET active_edition = '2027',
      conference_date = '2027-07-10T00:00:00+03:00',
      conference_timezone = 'Asia/Amman',
      date_surprise_mode = false,
      theme_name = 'BEYOND WHY',
      theme_tagline = 'The question was only the beginning.',
      theme_details = 'In 2025, TEDxAmman explored The Power of Why. In 2027, we move from asking questions to imagining what comes next: how we shape peace, build opportunity and grow together.

BEYOND WHY brings three conversations into one conference: BEYOND YPS — Youth, Peace & Security, our primary pillar; BEYOND INTELLIGENCE — AI, technology and the future; and BEYOND SELF — people, identity and community.

Planned for July 10, 2027, across the Roman Theatre, Odeon Theatre & Hashemite Square in downtown Amman, with 4,000+ expected attendees. The date, venues and proposed programme remain subject to confirmation.',
      venue_name = 'Roman Theatre, Odeon Theatre & Hashemite Square, downtown Amman',
      venue_url = 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
      pillars_json = '[{"id": "yps", "title": "BEYOND YPS", "editorialWord": "SHAPE", "question": "What role will young people play in shaping peace and security?", "description": "Youth, Peace & Security is our primary focus: youth leadership, peacebuilding and meaningful participation. Stories of resilience, social cohesion and safer communities put young people at the heart of change."}, {"id": "tech", "title": "BEYOND INTELLIGENCE", "editorialWord": "BUILD", "question": "How do we turn technology into opportunity, not exclusion?", "description": "AI, technology and the future. We explore innovation, automation, science, climate solutions and the future of work, with a focus on responsible technology and what people in our region can build today."}, {"id": "self", "title": "BEYOND SELF", "editorialWord": "BECOME", "question": "Who do we become, and what do we owe our communities?", "description": "People, identity and community. Through wellbeing, culture, creativity and belonging, we explore how personal resilience and leadership can become shared progress."}]'::jsonb,
      updated_at = now(), updated_by_admin_id = NULL
  FROM previous p WHERE s.id = p.id
  RETURNING s.*, p.old_values
), audited AS (
  INSERT INTO public.audit_logs(action, entity_type, entity_id, old_value_json, new_value_json, reason, user_agent)
  SELECT 'PUBLISH_CONFERENCE_2027', 'SITE_SETTINGS', id::text, old_values,
    jsonb_build_object('active_edition', active_edition, 'conference_date', conference_date, 'conference_timezone', conference_timezone, 'date_surprise_mode', date_surprise_mode, 'theme_name', theme_name, 'theme_tagline', theme_tagline, 'theme_details', theme_details, 'venue_name', venue_name, 'venue_url', venue_url, 'pillars_json', pillars_json),
    'User explicitly requested deploying all local TEDxAmman updates to Netlify, including the approved BEYOND WHY announcement. Date and venues remain planned.',
    'Codex authorized publication'
  FROM changed RETURNING entity_id
)
SELECT (SELECT count(*) FROM changed) AS settings_rows_updated,
       (SELECT count(*) FROM audited) AS audit_records_created;
COMMIT;
