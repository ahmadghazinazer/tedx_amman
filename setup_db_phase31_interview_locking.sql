-- Apply after phase 30. Refine overlap locking without changing slots or bookings.
BEGIN;

CREATE OR REPLACE FUNCTION public.guard_interview_slot_overlap()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status NOT IN ('available', 'booked') OR NEW.interview_round_id IS NULL THEN RETURN NEW; END IF;
  -- Booking changes availability to booked without changing the occupied interval.
  IF TG_OP = 'UPDATE' AND OLD.status IN ('available', 'booked')
    AND NEW.datetime IS NOT DISTINCT FROM OLD.datetime
    AND NEW.duration_minutes IS NOT DISTINCT FROM OLD.duration_minutes
    AND NEW.interview_round_id IS NOT DISTINCT FROM OLD.interview_round_id THEN RETURN NEW; END IF;
  -- Keep overlap serialization separate from round/token locks used by invitation queues.
  PERFORM pg_advisory_xact_lock(hashtextextended('public.interview_slots:' || NEW.interview_round_id::text, 0));
  IF EXISTS (
    SELECT 1 FROM public.interview_slots existing
    WHERE existing.interview_round_id = NEW.interview_round_id AND existing.id IS DISTINCT FROM NEW.id
      AND existing.status IN ('available', 'booked')
      AND existing.datetime < NEW.datetime + make_interval(mins => NEW.duration_minutes)
      AND existing.datetime + make_interval(mins => existing.duration_minutes) > NEW.datetime
  ) THEN
    RAISE EXCEPTION 'The requested time overlaps an existing interview slot' USING ERRCODE = '23P01';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_interview_slots(
  p_round_id UUID, p_admin_id UUID, p_slots JSONB
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  round_status TEXT;
  item JSONB;
  slot_start TIMESTAMPTZ;
  slot_duration INTEGER;
  meeting_url TEXT;
  slot_label TEXT;
  inserted_slot public.interview_slots%ROWTYPE;
  created_slots JSONB := '[]'::jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.admin_users WHERE id = p_admin_id
      AND status = 'active' AND role IN ('Super Admin', 'Ticketing Manager')
  ) THEN
    RAISE EXCEPTION 'An active interview administrator is required' USING ERRCODE = '42501';
  END IF;
  IF p_slots IS NULL OR jsonb_typeof(p_slots) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Interview slots must be an array' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_slots) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Provide between 1 and 100 interview slots' USING ERRCODE = '22023';
  END IF;

  -- Hold the round active during creation; serialize intervals with the dedicated
  -- advisory lock below, avoiding the exclusive round locks used by invitation queues.
  SELECT status INTO round_status FROM public.interview_rounds WHERE id = p_round_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Interview round not found' USING ERRCODE = 'P0002'; END IF;
  IF round_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'Interview round is not active' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('public.interview_slots:' || p_round_id::text, 0));

  FOR item IN SELECT value FROM jsonb_array_elements(p_slots) LOOP
    IF jsonb_typeof(item) IS DISTINCT FROM 'object'
      OR jsonb_typeof(item->'datetime') IS DISTINCT FROM 'string'
      OR jsonb_typeof(item->'duration_minutes') IS DISTINCT FROM 'number'
      OR (item->>'duration_minutes') !~ '^[0-9]+$'
      OR jsonb_typeof(item->'meet_link') IS DISTINCT FROM 'string'
      OR (item ? 'label' AND jsonb_typeof(item->'label') NOT IN ('string', 'null')) THEN
      RAISE EXCEPTION 'Invalid interview slot' USING ERRCODE = '22023';
    END IF;
    BEGIN
      slot_start := (item->>'datetime')::timestamptz;
      slot_duration := (item->>'duration_minutes')::integer;
    EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Invalid interview datetime or duration' USING ERRCODE = '22023';
    END;
    meeting_url := btrim(item->>'meet_link');
    slot_label := NULLIF(btrim(item->>'label'), '');
    IF slot_start IS NULL OR NOT isfinite(slot_start) OR slot_start <= clock_timestamp()
      OR slot_duration IS NULL OR slot_duration NOT IN (10,15,20,30,45,60,90)
      OR meeting_url !~ '^https://[^[:space:]/?#]+([/?#][^[:space:]]*)?$'
      OR length(meeting_url) > 2000 OR length(slot_label) > 200 THEN
      RAISE EXCEPTION 'Invalid interview datetime, duration, meeting link, or label' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.interview_slots existing
      WHERE existing.interview_round_id = p_round_id AND existing.status IN ('available', 'booked')
        AND existing.datetime < slot_start + make_interval(mins => slot_duration)
        AND existing.datetime + make_interval(mins => existing.duration_minutes) > slot_start
    ) THEN
      RAISE EXCEPTION 'The requested time overlaps an existing interview slot' USING ERRCODE = '23P01';
    END IF;

    INSERT INTO public.interview_slots (
      datetime, duration_minutes, meet_link, label, status, interview_round_id, created_by_admin_id
    ) VALUES (slot_start, slot_duration, meeting_url, slot_label, 'available', p_round_id, p_admin_id)
    RETURNING * INTO inserted_slot;
    created_slots := created_slots || jsonb_build_array(to_jsonb(inserted_slot));
  END LOOP;

  INSERT INTO public.audit_logs(admin_id, action, entity_type, entity_id, new_value_json, reason)
    VALUES(p_admin_id,
      CASE WHEN jsonb_array_length(created_slots) = 1 THEN 'CREATE_INTERVIEW_SLOT' ELSE 'CREATE_BATCH_INTERVIEW_SLOTS' END,
      'INTERVIEW_SLOT',
      CASE WHEN jsonb_array_length(created_slots) = 1 THEN created_slots->0->>'id' ELSE p_round_id::text END,
      jsonb_build_object('count', jsonb_array_length(created_slots), 'round_id', p_round_id, 'slots', created_slots),
      'Interview availability created from the admin panel');
  RETURN jsonb_build_object('count', jsonb_array_length(created_slots), 'slots', created_slots);
END;
$$;

REVOKE ALL ON FUNCTION public.guard_interview_slot_overlap() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_create_interview_slots(UUID,UUID,JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_interview_slots(UUID,UUID,JSONB) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
