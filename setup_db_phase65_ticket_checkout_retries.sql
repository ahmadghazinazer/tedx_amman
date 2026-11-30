-- Add after phase 64. Existing orders and payment sessions require no backfill.
BEGIN;

CREATE TABLE public.ticket_checkout_requests (
  request_id uuid PRIMARY KEY,
  input_hash text NOT NULL CHECK (input_hash ~ '^[0-9a-f]{64}$'),
  order_id text NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  ticket_count integer NOT NULL CHECK (ticket_count BETWEEN 1 AND 10),
  confirmation_email_status text NOT NULL DEFAULT 'unconfirmed'
    CHECK (confirmation_email_status IN ('sent','unconfirmed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ticket_checkout_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ticket_checkout_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.ticket_checkout_requests TO service_role;
GRANT UPDATE (confirmation_email_status) ON public.ticket_checkout_requests TO service_role;

-- A retry can recover only the original receipt for the same normalized checkout.
-- No names, email addresses, payment tokens or ticket QR identifiers are returned.
CREATE FUNCTION public.public_ticket_checkout_receipt(p_request_id uuid, p_input_hash text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE previous public.ticket_checkout_requests%ROWTYPE;
BEGIN
  IF p_request_id IS NULL OR p_input_hash IS NULL OR p_input_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid checkout request.' USING ERRCODE='22023';
  END IF;
  SELECT * INTO previous FROM public.ticket_checkout_requests WHERE request_id=p_request_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF previous.input_hash <> p_input_hash THEN
    RAISE EXCEPTION 'This checkout request has already been used for different details.' USING ERRCODE='22023';
  END IF;
  RETURN jsonb_build_object('success', true, 'replayed', true, 'orderId', previous.order_id,
    'count', previous.ticket_count, 'paymentStatus', 'PENDING', 'confirmationEmailStatus', previous.confirmation_email_status);
END;
$$;

CREATE FUNCTION public.create_public_ticket_checkout(
  p_request_id uuid, p_input_hash text, p_order jsonb, p_tickets jsonb, p_session_id text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE receipt jsonb; saved_order text; ticket_count integer; page_state text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_id::text,65));
  receipt := public.public_ticket_checkout_receipt(p_request_id,p_input_hash);
  IF receipt IS NOT NULL THEN RETURN receipt; END IF;

  SELECT state INTO page_state FROM public.page_controls WHERE path='/tickets' FOR SHARE;
  IF FOUND AND page_state IS DISTINCT FROM 'live' THEN
    RAISE EXCEPTION 'Ticket sales are currently closed.' USING ERRCODE='P0001';
  END IF;

  -- Phase 28 locks sales settings, class capacity, promo and session, and audits
  -- the order. The retry receipt is committed or rolled back in that transaction.
  saved_order := public.create_public_ticket_order(p_order,p_tickets,p_session_id);
  ticket_count := jsonb_array_length(p_tickets);
  INSERT INTO public.ticket_checkout_requests(request_id,input_hash,order_id,ticket_count)
    VALUES(p_request_id,p_input_hash,saved_order,ticket_count);
  RETURN jsonb_build_object('success', true, 'replayed', false, 'orderId', saved_order,
    'count', ticket_count, 'paymentStatus', 'PENDING', 'confirmationEmailStatus', 'unconfirmed');
END;
$$;
REVOKE ALL ON FUNCTION public.public_ticket_checkout_receipt(uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_public_ticket_checkout(uuid,text,jsonb,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_ticket_checkout_receipt(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_public_ticket_checkout(uuid,text,jsonb,jsonb,text) TO service_role;
COMMIT;
