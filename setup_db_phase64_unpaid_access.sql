-- Read and update the unpaid workspace through the same eligibility rules.
BEGIN;

CREATE OR REPLACE VIEW public.admin_unpaid_registrations
WITH (security_invoker = true) AS
SELECT t.id, t.full_name, t.email, t.phone_number, t.ticket_type, t.created_at, o.id AS order_id,
       jsonb_build_object('id', o.id, 'net_amount', o.net_amount,
         'payment_status', coalesce(nullif(o.payment_status, ''), t.payment_status),
         'promo_codes', CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object('code', p.code) END) AS orders
FROM public.tickets t
JOIN public.orders o ON o.id = t.order_id
LEFT JOIN public.promo_codes p ON p.id = o.promo_code_id
WHERE o.net_amount > 0
  AND upper(coalesce(nullif(o.payment_status, ''), nullif(t.payment_status, ''), 'UNPAID')) IN ('UNPAID','PENDING','FAILED','ABANDONED')
  AND lower(coalesce(t.issue_type, '')) NOT IN ('gifted','complimentary','speaker_guest','staff_team','sponsor_allocation');
REVOKE ALL ON public.admin_unpaid_registrations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.admin_unpaid_registrations TO service_role;

CREATE OR REPLACE FUNCTION public.admin_set_unpaid_order_payment(
  p_order_id text, p_status text, p_admin_id uuid, p_note text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE result jsonb;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('PAID','VOIDED') THEN
    RAISE EXCEPTION 'Invalid unpaid workspace payment action' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.admin_unpaid_registrations WHERE order_id = p_order_id) THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE='P0002';
  END IF;
  result := public.admin_set_order_payment(p_order_id, p_status, p_admin_id, p_note);
  RETURN jsonb_build_object('order',jsonb_build_object('id',p_order_id,'payment_status',p_status),
                            'previousStatus',result->'previousStatus');
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_unpaid_order_payment(text,text,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_unpaid_order_payment(text,text,uuid,text) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
