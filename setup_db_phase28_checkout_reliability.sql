-- Apply after phase 27 on the existing database. No records are deleted.
BEGIN;

CREATE INDEX IF NOT EXISTS tickets_active_inventory_idx ON public.tickets(ticket_type, payment_status) WHERE status='VALID';

-- Return only public availability; no buyer details or financial records.
CREATE OR REPLACE FUNCTION public.public_ticket_availability()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inventory JSONB; sales_open BOOLEAN;
BEGIN
  SELECT NOT coming_soon_mode AND status_ticket_sales='OPEN' INTO sales_open FROM public.site_settings WHERE id=1;
  SELECT jsonb_agg(jsonb_build_object('name',i.ticket_type,'status',i.status,
    'remaining',CASE WHEN i.total_capacity>0 THEN greatest(0,i.total_capacity-COALESCE(i.reserved,0)-(
      SELECT count(*) FROM public.tickets t WHERE t.ticket_type=i.ticket_type AND t.status='VALID'
        AND COALESCE(t.payment_status,'PENDING') NOT IN ('FAILED','REFUNDED','VOIDED','CANCELLED','ABANDONED')
    )) ELSE NULL END,
    'available',i.status='active' AND (i.start_at IS NULL OR i.start_at<=now()) AND (i.end_at IS NULL OR i.end_at>now())
  ) ORDER BY i.ticket_type) INTO inventory FROM public.ticket_inventory i WHERE i.visibility='public';
  RETURN jsonb_build_object('salesOpen',COALESCE(sales_open,false),'inventory',COALESCE(inventory,'[]'::jsonb));
END;
$$;
REVOKE ALL ON FUNCTION public.public_ticket_availability() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.public_ticket_availability() TO service_role;

-- One transaction reserves inventory, consumes a promo/session, inserts the
-- order and every ticket, and records the audit. Failures leave no partial order.
CREATE OR REPLACE FUNCTION public.create_public_ticket_order(p_order JSONB,p_tickets JSONB,p_session_id TEXT DEFAULT NULL)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE order_row public.orders%ROWTYPE; tier public.ticket_inventory%ROWTYPE;
  promo public.promo_codes%ROWTYPE; session public.payment_sessions%ROWTYPE;
  v_ticket_type TEXT; quantity INTEGER; occupied INTEGER; sales_open BOOLEAN; discount NUMERIC; base NUMERIC; allowed JSONB;
BEGIN
  IF jsonb_typeof(p_order) IS DISTINCT FROM 'object' OR jsonb_typeof(p_tickets) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid checkout' USING ERRCODE='22023';
  END IF;
  order_row := jsonb_populate_record(NULL::public.orders,p_order);
  quantity := jsonb_array_length(p_tickets);
  v_ticket_type := p_tickets->0->>'ticket_type';
  IF quantity<1 OR quantity>10 OR order_row.ticket_qty IS DISTINCT FROM quantity
    OR order_row.payment_status IS DISTINCT FROM 'PENDING' OR order_row.net_amount IS NULL OR order_row.net_amount<0
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_tickets) t WHERE t->>'ticket_type' IS DISTINCT FROM v_ticket_type
      OR t->>'order_id' IS DISTINCT FROM order_row.id OR t->>'status' IS DISTINCT FROM 'VALID'
      OR t->>'payment_status' IS DISTINCT FROM 'PENDING') THEN
    RAISE EXCEPTION 'Invalid checkout' USING ERRCODE='22023';
  END IF;
  -- Share lock permits simultaneous buyers while preventing settings changes
  -- between the availability check and final commit.
  SELECT NOT coming_soon_mode AND status_ticket_sales='OPEN' INTO sales_open FROM public.site_settings WHERE id=1 FOR SHARE;
  IF sales_open IS DISTINCT FROM true THEN RAISE EXCEPTION 'Ticket sales are currently closed.' USING ERRCODE='P0001'; END IF;
  SELECT * INTO tier FROM public.ticket_inventory WHERE ticket_inventory.ticket_type=v_ticket_type FOR UPDATE;
  IF NOT FOUND OR tier.visibility IS DISTINCT FROM 'public' OR tier.status IS DISTINCT FROM 'active'
    OR (tier.start_at IS NOT NULL AND tier.start_at>now()) OR (tier.end_at IS NOT NULL AND tier.end_at<=now()) THEN
    RAISE EXCEPTION 'This ticket class is currently unavailable.' USING ERRCODE='P0001';
  END IF;
  SELECT count(*) INTO occupied FROM public.tickets t WHERE t.ticket_type=v_ticket_type AND t.status='VALID'
    AND COALESCE(t.payment_status,'PENDING') NOT IN ('FAILED','REFUNDED','VOIDED','CANCELLED','ABANDONED');
  -- Capacity zero retains the existing unlimited-capacity convention.
  IF tier.total_capacity>0 AND occupied+COALESCE(tier.reserved,0)+quantity>tier.total_capacity THEN
    RAISE EXCEPTION 'Not enough tickets remain in this class.' USING ERRCODE='P0001';
  END IF;
  base := quantity * CASE v_ticket_type WHEN 'Class C Maxima' THEN 40 WHEN 'Class B Media' THEN 65
    WHEN 'Class A Prima' THEN 85 WHEN 'Orchestra Class (VIP)' THEN 150 WHEN 'Networking Class + Luxury Dinner' THEN 177 ELSE NULL END;
  IF base IS NULL OR order_row.base_cost IS DISTINCT FROM base THEN RAISE EXCEPTION 'Ticket pricing changed. Please restart checkout.' USING ERRCODE='P0001'; END IF;
  discount := 0;
  IF order_row.promo_code_id IS NOT NULL THEN
    SELECT * INTO promo FROM public.promo_codes WHERE id=order_row.promo_code_id FOR UPDATE;
    IF NOT FOUND OR promo.status IS DISTINCT FROM 'active' OR (promo.start_at IS NOT NULL AND promo.start_at>now())
      OR (promo.end_at IS NOT NULL AND promo.end_at<=now()) OR promo.discount_value IS NULL OR promo.discount_value<0
      OR (COALESCE(promo.max_uses,promo.quantity_limit) IS NOT NULL AND COALESCE(promo.current_uses,promo.quantity_used,0)>=COALESCE(promo.max_uses,promo.quantity_limit)) THEN
      RAISE EXCEPTION 'Promo code is unavailable or its usage limit was reached.' USING ERRCODE='P0001';
    END IF;
    allowed := promo.allowed_ticket_types;
    -- Normalize historic JSON strings without accepting malformed restrictions.
    IF jsonb_typeof(allowed)='string' THEN allowed := (allowed#>>'{}')::jsonb; END IF;
    IF allowed IS NOT NULL AND (jsonb_typeof(allowed) IS DISTINCT FROM 'array' OR (jsonb_array_length(allowed)>0 AND NOT allowed ? v_ticket_type)) THEN
      RAISE EXCEPTION 'Promo code is not valid for this ticket class.' USING ERRCODE='P0001';
    END IF;
    IF promo.max_uses_per_email IS NOT NULL AND (SELECT count(*) FROM public.orders WHERE promo_code_id=promo.id AND lower(buyer_email)=lower(order_row.buyer_email))>=promo.max_uses_per_email THEN
      RAISE EXCEPTION 'Promo code email usage limit was reached.' USING ERRCODE='P0001';
    END IF;
    IF promo.discount_type='percentage' THEN discount:=round(least(base,base*promo.discount_value/100),3);
    ELSIF promo.discount_type='fixed' THEN discount:=round(least(base,promo.discount_value),3);
    ELSE RAISE EXCEPTION 'Invalid promo code.' USING ERRCODE='P0001'; END IF;
    UPDATE public.promo_codes SET current_uses=COALESCE(current_uses,0)+1,quantity_used=COALESCE(quantity_used,0)+1 WHERE id=promo.id;
  END IF;
  IF order_row.discount_amount IS DISTINCT FROM discount THEN RAISE EXCEPTION 'Promo pricing changed. Please restart checkout.' USING ERRCODE='P0001'; END IF;
  IF order_row.payment_method IN ('credit_card','apple_pay') THEN
    SELECT * INTO session FROM public.payment_sessions WHERE session_id=p_session_id FOR UPDATE;
    IF NOT FOUND OR session.status IS DISTINCT FROM 'PENDING' OR session.expires_at<=now()
      OR abs(session.expected_amount-order_row.net_amount)>0.001 OR session.ticket_type IS DISTINCT FROM v_ticket_type
      OR session.quantity IS DISTINCT FROM quantity OR session.payment_method IS DISTINCT FROM order_row.payment_method
      OR session.promo_code_id IS DISTINCT FROM order_row.promo_code_id THEN
      RAISE EXCEPTION 'Payment session is expired, used, or does not match this checkout.' USING ERRCODE='P0001';
    END IF;
    UPDATE public.payment_sessions SET status='COMPLETED',consumed_at=now(),consumed_by_order=order_row.id WHERE session_id=p_session_id;
  END IF;
  INSERT INTO public.orders(id,buyer_name,buyer_email,buyer_phone,ticket_qty,base_cost,promo_code_id,discount_amount,service_charge,net_amount,payment_method,payment_status,cliq_alias,delivery_address,notes,paid_at)
    VALUES(order_row.id,order_row.buyer_name,order_row.buyer_email,order_row.buyer_phone,quantity,base,order_row.promo_code_id,discount,order_row.service_charge,order_row.net_amount,order_row.payment_method,'PENDING',order_row.cliq_alias,order_row.delivery_address,order_row.notes,NULL);
  INSERT INTO public.tickets(id,full_name,email,phone_number,sex,age,ticket_type,status,order_id,payment_status,issue_type,price_original,final_amount)
    SELECT x.id,x.full_name,x.email,x.phone_number,x.sex,x.age,x.ticket_type,'VALID',order_row.id,'PENDING','purchased',x.price_original,x.final_amount
    FROM jsonb_populate_recordset(NULL::public.tickets,p_tickets) AS x;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,new_value_json,reason)
    VALUES('CREATE_PUBLIC_ORDER','ORDER',order_row.id,jsonb_build_object('ticket_quantity',quantity,'payment_status','PENDING','net_amount',order_row.net_amount),'Public checkout created an order and reserved its tickets.');
  RETURN order_row.id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_public_ticket_order(JSONB,JSONB,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_ticket_order(JSONB,JSONB,TEXT) TO service_role;
COMMIT;
