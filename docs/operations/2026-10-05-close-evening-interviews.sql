-- One-off, user-authorized availability change; not a schema migration.
-- 2027 Team Recruitment, 5 October 2026, 20:00–21:00 Asia/Amman only.
-- Preserve booked slots, other times, meeting details and all other dates.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';

WITH targets AS MATERIALIZED (
  SELECT id, datetime, duration_minutes, interview_round_id, status
  FROM public.interview_slots
  WHERE interview_round_id = 'ac7b62c5-7dc4-4e26-9c32-b8cd6714fdb8'::uuid
    AND datetime >= '2026-10-05T20:00:00+03:00'::timestamptz
    AND datetime < '2026-10-05T21:00:00+03:00'::timestamptz
    AND duration_minutes = 10
    AND status = 'available'
    AND booked_at IS NULL
    AND booked_by_email IS NULL
    AND token_jti IS NULL
  FOR UPDATE
), changed AS (
  UPDATE public.interview_slots s
  SET status = 'cancelled',
      cancellation_reason = 'User requested no available team interviews on 2026-10-05 from 20:00 to 21:00 Asia/Amman; booked interviews preserved.',
      updated_at = now()
  FROM targets t
  WHERE s.id = t.id AND s.status = 'available'
  RETURNING s.id, s.datetime, s.duration_minutes, s.interview_round_id
), audited AS (
  INSERT INTO public.audit_logs (
    action, entity_type, entity_id, old_value_json, new_value_json, reason, user_agent
  )
  SELECT 'CANCEL_INTERVIEW_SLOT', 'INTERVIEW_SLOT', id::text,
    jsonb_build_object('status', 'available', 'datetime', datetime,
      'duration_minutes', duration_minutes, 'interview_round_id', interview_round_id),
    jsonb_build_object('status', 'cancelled', 'datetime', datetime,
      'duration_minutes', duration_minutes, 'interview_round_id', interview_round_id),
    'Explicit user request: remove only available slots on 2026-10-05, 20:00–21:00 Asia/Amman.',
    'Codex authorized database maintenance'
  FROM changed
  RETURNING entity_id
)
SELECT (SELECT count(*) FROM changed) AS slots_closed,
       (SELECT count(*) FROM audited) AS audit_records_created,
       (SELECT jsonb_agg(to_char(datetime AT TIME ZONE 'Asia/Amman', 'YYYY-MM-DD HH24:MI') ORDER BY datetime)
        FROM changed) AS closed_start_times_amman;

COMMIT;
