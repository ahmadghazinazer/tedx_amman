-- Apply to an existing installation with phases 1–26 (including both phase 7 files).
-- No event, payment, user or ticket records are deleted. Keep changes transactional.
BEGIN;

ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS doors_open TEXT NOT NULL DEFAULT '12:00 PM';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS doors_close TEXT NOT NULL DEFAULT '11:45 PM';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS status_volunteer_applications TEXT NOT NULL DEFAULT 'CLOSED'
  CHECK (status_volunteer_applications IN ('OPEN', 'CLOSED'));

CREATE OR REPLACE FUNCTION public.admin_patch_site_setting(p_patch JSONB, p_admin_id UUID)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE previous public.site_settings%ROWTYPE; updated public.site_settings%ROWTYPE;
BEGIN
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p_patch)) <> 1
    OR NOT (p_patch ? 'coming_soon_mode' OR p_patch ? 'status_speaker_nominations') THEN
    RAISE EXCEPTION 'Invalid settings update' USING ERRCODE = '22023';
  END IF;
  IF (p_patch ? 'coming_soon_mode' AND jsonb_typeof(p_patch->'coming_soon_mode') IS DISTINCT FROM 'boolean')
    OR (p_patch ? 'status_speaker_nominations' AND (p_patch->>'status_speaker_nominations' IS NULL OR p_patch->>'status_speaker_nominations' NOT IN ('OPEN','CLOSED'))) THEN
    RAISE EXCEPTION 'Invalid settings value' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO previous FROM public.site_settings WHERE id=1 FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Settings not found' USING ERRCODE = 'P0002'; END IF;
  UPDATE public.site_settings SET
    coming_soon_mode = CASE WHEN p_patch ? 'coming_soon_mode' THEN (p_patch->>'coming_soon_mode')::boolean ELSE coming_soon_mode END,
    status_speaker_nominations = CASE WHEN p_patch ? 'status_speaker_nominations' THEN p_patch->>'status_speaker_nominations' ELSE status_speaker_nominations END,
    updated_at = now(), updated_by_admin_id = p_admin_id
    WHERE id=1 RETURNING * INTO updated;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason)
    VALUES(p_admin_id,'UPDATE_SITE_SETTING','SITE_SETTINGS','1',to_jsonb(previous),to_jsonb(updated),'Administrator changed a website control');
  RETURN to_jsonb(updated);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_patch_site_setting(JSONB,UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_patch_site_setting(JSONB,UUID) TO service_role;

-- Browser Supabase identities do not represent our custom JWT admin sessions.
DROP POLICY IF EXISTS "Allow admin full access to event_schedule" ON public.event_schedule;
DROP POLICY IF EXISTS "Allow admin full access to webhooks" ON public.webhooks;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.event_schedule FROM anon, authenticated;
REVOKE ALL ON public.webhooks FROM anon, authenticated;
GRANT ALL ON public.event_schedule, public.webhooks TO service_role;

CREATE OR REPLACE FUNCTION public.reorder_event_schedule(p_items JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE item_count INTEGER;
BEGIN
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) > 500 THEN
    RAISE EXCEPTION 'Invalid schedule order' USING ERRCODE = '22023';
  END IF;
  -- Serialize against creates/deletes as well as other reorders.
  LOCK TABLE public.event_schedule IN SHARE ROW EXCLUSIVE MODE;
  item_count := jsonb_array_length(p_items);
  IF item_count <> (SELECT count(*) FROM public.event_schedule)
     OR item_count <> (SELECT count(DISTINCT id) FROM jsonb_to_recordset(p_items) AS x(id UUID, order_index INTEGER))
     OR item_count <> (SELECT count(DISTINCT order_index) FROM jsonb_to_recordset(p_items) AS x(id UUID, order_index INTEGER))
     OR EXISTS (SELECT 1 FROM jsonb_to_recordset(p_items) AS x(id UUID, order_index INTEGER)
       WHERE x.order_index IS NULL OR x.order_index < 0 OR x.order_index >= item_count
          OR x.id IS NULL OR NOT EXISTS (SELECT 1 FROM public.event_schedule s WHERE s.id = x.id)) THEN
    RAISE EXCEPTION 'Schedule changed or order is invalid' USING ERRCODE = '22023';
  END IF;
  UPDATE public.event_schedule AS s SET order_index = x.order_index, updated_at = now()
    FROM jsonb_to_recordset(p_items) AS x(id UUID, order_index INTEGER) WHERE s.id = x.id;
END;
$$;
REVOKE ALL ON FUNCTION public.reorder_event_schedule(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_event_schedule(JSONB) TO service_role;

-- The order, all tickets and the required audit entry commit together.
CREATE OR REPLACE FUNCTION public.admin_set_order_payment(
  p_order_id TEXT, p_status TEXT, p_admin_id UUID, p_note TEXT,
  p_method TEXT DEFAULT NULL, p_reference TEXT DEFAULT NULL, p_paid_at TIMESTAMPTZ DEFAULT NULL
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE previous_status TEXT; updated_order public.orders%ROWTYPE;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('PAID','WAIVED','UNPAID','PENDING','FAILED','REFUNDED','VOIDED','CANCELLED','ABANDONED')
    OR p_note IS NULL OR length(trim(p_note)) = 0 OR length(p_note) > 2000 THEN
    RAISE EXCEPTION 'Invalid payment status or audit reason' USING ERRCODE = '22023';
  END IF;
  SELECT payment_status INTO previous_status FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002'; END IF;
  UPDATE public.orders SET payment_status = p_status, manually_updated_by_admin_id = p_admin_id,
    admin_note = p_note, payment_method = COALESCE(p_method, payment_method),
    payment_reference = COALESCE(p_reference, payment_reference),
    paid_at = CASE WHEN p_status = 'PAID' THEN COALESCE(p_paid_at, now()) ELSE NULL END
    WHERE id = p_order_id RETURNING * INTO updated_order;
  UPDATE public.tickets SET payment_status = p_status WHERE order_id = p_order_id;
  INSERT INTO public.audit_logs(admin_id, action, entity_type, entity_id, old_value_json, new_value_json, reason, admin_note)
    VALUES(p_admin_id, 'UPDATE_PAYMENT_STATUS', 'ORDER', p_order_id,
      jsonb_build_object('payment_status', previous_status), jsonb_build_object('payment_status', p_status),
      'Admin changed order and ticket payment statuses', p_note);
  RETURN jsonb_build_object('order', to_jsonb(updated_order), 'previousStatus', previous_status);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_order_payment(TEXT,TEXT,UUID,TEXT,TEXT,TEXT,TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_order_payment(TEXT,TEXT,UUID,TEXT,TEXT,TEXT,TIMESTAMPTZ) TO service_role;

-- Payment eligibility, one-time admission and the scan audit are one transaction.
CREATE OR REPLACE FUNCTION public.admin_check_in_ticket(p_ticket_id UUID, p_admin_id UUID, p_scanner_name TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ticket_row public.tickets%ROWTYPE; linked_order TEXT; order_status TEXT;
BEGIN
  SELECT order_id INTO linked_order FROM public.tickets WHERE id = p_ticket_id;
  IF linked_order IS NOT NULL THEN
    SELECT payment_status INTO order_status FROM public.orders WHERE id = linked_order FOR UPDATE;
  END IF;
  SELECT * INTO ticket_row FROM public.tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success',false,'statusCode',404,'error','Ticket not found.'); END IF;
  IF ticket_row.status IS DISTINCT FROM 'VALID' OR ticket_row.payment_status NOT IN ('PAID','WAIVED')
    OR ticket_row.payment_status IS NULL OR (linked_order IS NOT NULL AND (order_status IS NULL OR order_status NOT IN ('PAID','WAIVED'))) THEN
    RETURN jsonb_build_object('success',false,'statusCode',403,'error','Ticket is cancelled, unpaid, or awaiting payment verification. Entry is not allowed.','ticket',to_jsonb(ticket_row));
  END IF;
  IF ticket_row.scan_status = 'SCANNED' THEN
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason)
      VALUES(p_admin_id,'DUPLICATE_SCAN','TICKET',p_ticket_id::text,'Duplicate scan attempted by ' || left(p_scanner_name,100));
    RETURN jsonb_build_object('success',false,'statusCode',409,'error','This ticket has already been checked in.','ticket',to_jsonb(ticket_row));
  END IF;
  UPDATE public.tickets SET scan_status='SCANNED', scanned_at=now(), scanned_by_admin_id=p_admin_id
    WHERE id=p_ticket_id RETURNING * INTO ticket_row;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason)
    VALUES(p_admin_id,'TICKET_CHECKED_IN','TICKET',p_ticket_id::text,'Ticket checked in by ' || left(p_scanner_name,100));
  RETURN jsonb_build_object('success',true,'statusCode',200,'message','Ticket checked in successfully.','ticket',to_jsonb(ticket_row));
END;
$$;
REVOKE ALL ON FUNCTION public.admin_check_in_ticket(UUID,UUID,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_check_in_ticket(UUID,UUID,TEXT) TO service_role;

COMMIT;
