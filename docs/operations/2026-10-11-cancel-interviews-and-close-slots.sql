-- One-off owner-authorized data operation, not a schema migration.
-- Cancel booked interviews on 11 and 12 October 2026 in Asia/Amman.
-- Close every currently available interview slot. Preserve records and history.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '20s';
-- Block concurrent booking/slot creation for this short database transaction.
LOCK TABLE public.interview_slots IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE id = 'a73d1a92-4e6e-4a36-8422-acb372cec45b'::uuid
      AND username = 'ahmadnazertedxamman' AND status = 'active' AND role = 'Super Admin'
  ) THEN RAISE EXCEPTION 'The authorizing administrator must be active'; END IF;
  IF (now() AT TIME ZONE 'Asia/Amman')::date <> DATE '2026-10-11' THEN
    RAISE EXCEPTION 'This date-specific operation must be reviewed again on another day';
  END IF;
  IF (SELECT count(*) FROM public.interview_slots WHERE status = 'available') <> 16 OR
     (SELECT count(*) FROM public.interview_slots WHERE status = 'booked'
      AND datetime >= '2026-10-11T00:00:00+03:00'::timestamptz
      AND datetime < '2026-10-13T00:00:00+03:00'::timestamptz
      AND interview_outcome IS DISTINCT FROM 'completed') <> 8 THEN
    RAISE EXCEPTION 'Interview inventory changed; recheck before cancellation';
  END IF;
END;
$$;

WITH targets AS MATERIALIZED (
  SELECT s.* FROM public.interview_slots s
  WHERE status = 'available'
    OR (status = 'booked'
      AND datetime >= '2026-10-11T00:00:00+03:00'::timestamptz
      AND datetime < '2026-10-13T00:00:00+03:00'::timestamptz
      AND interview_outcome IS DISTINCT FROM 'completed')
  ORDER BY id FOR UPDATE
), changed AS (
  UPDATE public.interview_slots s
  SET status = 'cancelled',
    cancellation_reason = CASE WHEN t.status = 'booked'
      THEN 'Owner requested cancellation of all interviews on 11–12 October 2026 (Asia/Amman).'
      ELSE 'Owner requested closure of all available interview slots on 11 October 2026.' END,
    updated_at = now()
  FROM targets t WHERE s.id = t.id
  RETURNING s.id, s.datetime, s.google_event_id, s.interview_round_id,
    s.cancellation_reason, t.status AS previous_status
), audited AS (
  INSERT INTO public.audit_logs (
    admin_id, action, entity_type, entity_id, old_value_json, new_value_json, reason, user_agent
  )
  SELECT 'a73d1a92-4e6e-4a36-8422-acb372cec45b'::uuid,
    'CANCEL_INTERVIEW_SLOT', 'INTERVIEW_SLOT', c.id::text,
    to_jsonb(t),
    jsonb_build_object('status', 'cancelled', 'datetime', c.datetime,
      'interview_round_id', c.interview_round_id, 'cancellation_reason', c.cancellation_reason,
      'booking_details_preserved', true, 'calendar_reconciliation_pending', c.google_event_id IS NOT NULL),
    c.cancellation_reason, 'Codex: explicit owner-authorized interview cancellation'
  FROM changed c JOIN targets t ON t.id = c.id
  RETURNING entity_id
)
SELECT jsonb_build_object(
  'booked_interviews_cancelled', (SELECT count(*) FROM changed WHERE previous_status = 'booked'),
  'available_slots_closed', (SELECT count(*) FROM changed WHERE previous_status = 'available'),
  'audit_records_created', (SELECT count(*) FROM audited),
  'changed_slots', (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.datetime), '[]'::jsonb) FROM changed c)
) AS result;
COMMIT;
