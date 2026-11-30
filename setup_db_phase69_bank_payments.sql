-- Apply after phase 68. Old payment sessions remain usable by their original checkout.
BEGIN;
REVOKE ALL ON public.payment_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.payment_sessions TO service_role;
ALTER TABLE public.payment_sessions
  ADD COLUMN bae_environment text CHECK (bae_environment IN ('sandbox','production')),
  ADD COLUMN bae_context_id text;
CREATE UNIQUE INDEX bae_unique_capture_context ON public.payment_sessions(bae_environment,bae_context_id)
  WHERE bae_environment IS NOT NULL AND bae_context_id IS NOT NULL;

-- The database is authoritative for the merchant environment. A preview can
-- share the production URL/credentials but must never settle sandbox charges there.
CREATE TABLE public.bae_merchant_environment (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  environment text NOT NULL CHECK (environment IN ('production','sandbox'))
);
INSERT INTO public.bae_merchant_environment(environment) VALUES ('production');
ALTER TABLE public.bae_merchant_environment ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bae_merchant_environment FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.bae_merchant_environment TO service_role;
CREATE POLICY bae_environment_server_read ON public.bae_merchant_environment
  FOR SELECT TO service_role USING (true);

-- Hold the marker stable until the write commits, including when an existing
-- session is consumed by the reservation RPC.
CREATE FUNCTION public.require_bae_environment(p_environment text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM 1 FROM public.bae_merchant_environment WHERE singleton AND environment=p_environment FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bank merchant environment mismatch' USING ERRCODE='22023'; END IF;
END;
$$;
CREATE FUNCTION public.check_bae_session_environment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.require_bae_environment(NEW.bae_environment);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.require_bae_environment(text),public.check_bae_session_environment()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER enforce_bae_session_environment BEFORE INSERT OR UPDATE OF bae_environment,status
  ON public.payment_sessions FOR EACH ROW WHEN (NEW.bae_environment IS NOT NULL)
  EXECUTE FUNCTION public.check_bae_session_environment();

-- Only the five settlement fields are kept. Neither cardholder data nor tokens
-- belong in the payment ledger. An unmatched notification remains searchable by ID.
CREATE TABLE public.bae_transactions (
  environment text NOT NULL CHECK (environment IN ('sandbox','production')),
  transaction_id text NOT NULL CHECK (transaction_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  session_id text UNIQUE REFERENCES public.payment_sessions(session_id),
  signed_result jsonb,
  notification jsonb,
  needs_processing boolean NOT NULL DEFAULT false,
  applied_outcome text CHECK (applied_outcome IN ('paid','failed')),
  review_reason text,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment,transaction_id)
);
CREATE INDEX bae_pending_processing ON public.bae_transactions (received_at) WHERE needs_processing;
ALTER TABLE public.bae_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bae_transactions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.bae_transactions TO service_role;

-- Preserve every authenticated binding conflict, including a second charge that
-- arrived only through the browser. A conflict cannot move an existing payment.
CREATE TABLE public.bae_binding_conflicts (
  environment text NOT NULL CHECK (environment IN ('sandbox','production')),
  transaction_id text NOT NULL CHECK (transaction_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  session_id text NOT NULL REFERENCES public.payment_sessions(session_id),
  signed_result jsonb NOT NULL,
  reason text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (environment,transaction_id,session_id)
);
ALTER TABLE public.bae_binding_conflicts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bae_binding_conflicts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.bae_binding_conflicts TO service_role;

ALTER TABLE public.email_delivery_batches DROP CONSTRAINT email_batches_actor_required;
ALTER TABLE public.email_delivery_batches ADD CONSTRAINT email_batches_actor_required
  CHECK (requested_by IS NOT NULL OR email_type IN ('SPONSOR_CALL_CONFIRMATION','BAE_PAID_TICKET'));

-- Commit the signed notification before acknowledging delivery. Provider retries
-- retain the original evidence and cannot overwrite a previous decision.
CREATE FUNCTION public.store_bae_webhook(p_transaction_id text,p_status text,p_response_code text,p_amount numeric,p_currency text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE facts jsonb := jsonb_build_object('status',p_status,'code',p_response_code,'amount',p_amount,'currency',p_currency);
BEGIN
  PERFORM public.require_bae_environment('production');
  INSERT INTO public.bae_transactions AS t(environment,transaction_id,notification,needs_processing)
    VALUES ('production',p_transaction_id,facts,true)
    ON CONFLICT (environment,transaction_id) DO UPDATE SET
      notification=coalesce(t.notification,excluded.notification),
      review_reason=CASE WHEN t.notification IS NOT NULL AND t.notification<>excluded.notification
        THEN 'Conflicting notifications for this transaction' ELSE t.review_reason END,
      needs_processing=true;
END;
$$;

CREATE FUNCTION public.reconcile_bae_payment(p_environment text,p_transaction_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  txn public.bae_transactions%ROWTYPE;
  session public.payment_sessions%ROWTYPE;
  ord public.orders%ROWTYPE;
  facts jsonb;
  result text;
  note text;
  eligible_tickets int;
BEGIN
  PERFORM public.require_bae_environment(p_environment);
  SELECT * INTO txn FROM public.bae_transactions WHERE environment=p_environment AND transaction_id=p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'pending'; END IF;
  UPDATE public.bae_transactions SET needs_processing=false WHERE environment=p_environment AND transaction_id=p_transaction_id;
  IF txn.review_reason IS NOT NULL THEN RETURN 'review'; END IF;
  IF txn.session_id IS NULL THEN RETURN 'pending'; END IF;
  SELECT * INTO STRICT session FROM public.payment_sessions WHERE session_id=txn.session_id;
  SELECT * INTO ord FROM public.orders WHERE id=session.consumed_by_order FOR UPDATE;
  IF NOT FOUND OR session.status IS DISTINCT FROM 'COMPLETED' THEN RETURN 'pending'; END IF;

  IF session.bae_environment IS DISTINCT FROM p_environment OR session.bae_context_id IS NULL
    OR session.payment_method IS DISTINCT FROM ord.payment_method OR ord.payment_method NOT IN ('credit_card','apple_pay')
    OR session.expected_amount IS DISTINCT FROM ord.net_amount OR session.currency IS DISTINCT FROM 'JOD'
    OR session.currency IS DISTINCT FROM ord.currency OR session.quantity IS DISTINCT FROM ord.ticket_qty THEN
    note := 'Order and session do not match';
  ELSE
    -- Evaluate each authenticated source independently. One complete approval
    -- suffices. Missing fields in one source never substitute for fields in the
    -- other, and positive evidence conflicting with either source needs review.
    FOR facts IN SELECT value FROM (VALUES (txn.signed_result),(txn.notification)) AS inputs(value)
        WHERE value IS NOT NULL LOOP
      CASE facts->>'status'
        WHEN 'AUTHORIZED' THEN
          IF ord.net_amount<=0 OR facts->>'code'<>'00' OR facts->>'currency'<>session.currency
            OR (facts->>'amount')::numeric<>ord.net_amount OR result='failed' THEN
            note := 'Conflicting authorization, processor response, amount or currency'; EXIT;
          END IF;
          IF facts->>'code'='00' AND facts->>'currency'=session.currency AND (facts->>'amount')::numeric=ord.net_amount THEN
            result := 'paid';
          END IF;
        WHEN 'DECLINED' THEN
          IF txn.signed_result->>'status'='AUTHORIZED' OR txn.notification->>'status'='AUTHORIZED' THEN
            note := 'Signed result and webhook disagree'; EXIT;
          END IF;
          result := 'failed';
        WHEN 'PENDING' THEN NULL;
        ELSE note := 'Unrecognized bank transaction status'; EXIT;
      END CASE;
    END LOOP;
  END IF;
  IF note IS NULL AND result IS NULL THEN RETURN 'pending'; END IF;
  IF note IS NULL AND txn.applied_outcome IS NOT NULL THEN
    -- A later refund or manual change takes precedence over a replay.
    IF txn.applied_outcome=result AND ord.payment_status=(CASE result WHEN 'paid' THEN 'PAID' ELSE 'FAILED' END) THEN
      RETURN result;
    END IF;
    note := 'Settlement outcome or order has changed';
  END IF;
  IF note IS NULL AND ord.payment_status IS DISTINCT FROM 'PENDING' THEN
    note := 'Order already has a payment decision';
  END IF;
  IF note IS NULL THEN
    PERFORM 1 FROM public.tickets WHERE order_id=ord.id ORDER BY id FOR UPDATE;
    SELECT count(*) INTO eligible_tickets FROM public.tickets WHERE order_id=ord.id
      AND issue_type='purchased' AND status='VALID' AND payment_status='PENDING' AND ticket_type=session.ticket_type;
    IF eligible_tickets<>ord.ticket_qty OR eligible_tickets<>(SELECT count(*) FROM public.tickets WHERE order_id=ord.id) THEN
      note := 'Reserved tickets have changed';
    END IF;
  END IF;
  IF note IS NOT NULL THEN
    UPDATE public.bae_transactions SET review_reason=note WHERE environment=p_environment AND transaction_id=p_transaction_id;
    RETURN 'review';
  END IF;

  UPDATE public.orders SET payment_status=CASE result WHEN 'paid' THEN 'PAID' ELSE 'FAILED' END,
    payment_reference=p_transaction_id, paid_at=CASE WHEN result='paid' THEN now() END WHERE id=ord.id;
  UPDATE public.tickets SET payment_status=CASE result WHEN 'paid' THEN 'PAID' ELSE 'FAILED' END WHERE order_id=ord.id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,reason,old_value_json,new_value_json)
    VALUES ('BAE_PAYMENT_CONFIRMED','ORDER',ord.id,'Bank al Etihad payment result verified',
      jsonb_build_object('payment_status',ord.payment_status),
      jsonb_build_object('payment_status',upper(result),'transaction_id',p_transaction_id,'environment',p_environment));
  IF result='paid' AND p_environment='production' THEN
    WITH batches AS (
      INSERT INTO public.email_delivery_batches(request_key,requested_by,fingerprint,subject,email_type,payload)
        SELECT id,NULL,'bae-ticket:'||id::text,'Your TEDxAmman ticket','BAE_PAID_TICKET',NULL
        FROM public.tickets WHERE order_id=ord.id RETURNING id,request_key
    )
    INSERT INTO public.email_delivery_jobs(batch_id,recipient,context)
      SELECT b.id, lower(trim(t.email)), jsonb_build_object('kind','BAE_PAID_TICKET','ticketId',t.id,'orderId',ord.id)
      FROM batches b JOIN public.tickets t ON t.id=b.request_key;
  END IF;
  UPDATE public.bae_transactions SET applied_outcome=result WHERE environment=p_environment AND transaction_id=p_transaction_id;
  RETURN result;
END;
$$;

-- Called only after the backend proves this signed result belongs to this
-- specific capture context. A transaction can settle at most one session.
CREATE FUNCTION public.record_bae_signed_result(p_session_id text,p_transaction_id text,p_status text,p_response_code text,p_amount numeric,p_currency text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE session public.payment_sessions%ROWTYPE;
  facts jsonb := jsonb_build_object('status',p_status,'code',p_response_code,'amount',p_amount,'currency',p_currency);
  recorded_session text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_session_id,69));
  SELECT * INTO session FROM public.payment_sessions WHERE session_id=p_session_id;
  IF NOT FOUND OR session.bae_environment IS NULL OR session.bae_context_id IS NULL
    OR session.status IS DISTINCT FROM 'COMPLETED' OR session.consumed_by_order IS NULL THEN RETURN 'pending'; END IF;
  PERFORM public.require_bae_environment(session.bae_environment);
  IF EXISTS (SELECT 1 FROM public.bae_transactions WHERE session_id=p_session_id AND transaction_id<>p_transaction_id) THEN
    INSERT INTO public.bae_binding_conflicts(environment,transaction_id,session_id,signed_result,reason)
      VALUES(session.bae_environment,p_transaction_id,p_session_id,facts,'Session has a different transaction ID')
      ON CONFLICT DO NOTHING;
    RETURN 'review';
  END IF;
  INSERT INTO public.bae_transactions AS t(environment,transaction_id,signed_result,session_id)
    VALUES (session.bae_environment,p_transaction_id,facts,p_session_id)
    ON CONFLICT (environment,transaction_id) DO UPDATE SET
      signed_result=coalesce(t.signed_result,excluded.signed_result),
      session_id=coalesce(t.session_id,excluded.session_id),
      review_reason=CASE WHEN t.signed_result IS NOT NULL AND t.signed_result<>excluded.signed_result
        THEN 'Conflicting signed results for this transaction' ELSE t.review_reason END
    WHERE t.session_id IS NULL OR t.session_id=excluded.session_id
    RETURNING session_id INTO recorded_session;
  IF recorded_session IS DISTINCT FROM p_session_id THEN
    INSERT INTO public.bae_binding_conflicts(environment,transaction_id,session_id,signed_result,reason)
      VALUES(session.bae_environment,p_transaction_id,p_session_id,facts,'Transaction is bound to a different session')
      ON CONFLICT DO NOTHING;
    RETURN 'review';
  END IF;
  RETURN public.reconcile_bae_payment(session.bae_environment,p_transaction_id);
END;
$$;

CREATE FUNCTION public.process_bae_webhook_backlog() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE txn record; processed int := 0; active_environment text;
BEGIN
  SELECT environment INTO STRICT active_environment FROM public.bae_merchant_environment WHERE singleton FOR SHARE;
  FOR txn IN SELECT environment,transaction_id FROM public.bae_transactions WHERE needs_processing AND environment=active_environment
      ORDER BY received_at LIMIT 20 FOR UPDATE SKIP LOCKED LOOP
    PERFORM public.reconcile_bae_payment(txn.environment,txn.transaction_id);
    processed := processed+1;
  END LOOP;
  RETURN processed;
END;
$$;
REVOKE ALL ON FUNCTION public.store_bae_webhook(text,text,text,numeric,text),
 public.reconcile_bae_payment(text,text),public.record_bae_signed_result(text,text,text,text,numeric,text),
 public.process_bae_webhook_backlog() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.store_bae_webhook(text,text,text,numeric,text),
 public.reconcile_bae_payment(text,text),public.record_bae_signed_result(text,text,text,text,numeric,text),
 public.process_bae_webhook_backlog() TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
