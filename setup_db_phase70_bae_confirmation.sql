-- Apply after phase 69, before enabling the merchant checkout.
BEGIN;

ALTER TABLE public.payment_sessions ADD COLUMN bae_result_jwk jsonb
  CHECK (bae_result_jwk IS NULL OR (
    bae_environment IS NOT NULL AND bae_context_id IS NOT NULL
    AND jsonb_typeof(bae_result_jwk)='object'
    AND bae_result_jwk ?& ARRAY['kty','kid','n','e']
    AND bae_result_jwk->>'kty'='RSA' AND length(bae_result_jwk->>'kid')>0
    AND jsonb_typeof(bae_result_jwk->'kid')='string'
    AND jsonb_typeof(bae_result_jwk->'n')='string' AND (bae_result_jwk->>'n') ~ '^[A-Za-z0-9_-]+$'
    AND jsonb_typeof(bae_result_jwk->'e')='string' AND (bae_result_jwk->>'e') ~ '^[A-Za-z0-9_-]+$'
    AND NOT (bae_result_jwk ?| ARRAY['d','p','q','dp','dq','qi','oth'])));
-- The guide specifies a different result verification key for every checkout.
CREATE UNIQUE INDEX bae_unique_result_public_key ON public.payment_sessions(bae_environment,
  (bae_result_jwk->>'n'),(bae_result_jwk->>'e')) WHERE bae_result_jwk IS NOT NULL;
ALTER TABLE public.bae_transactions ADD COLUMN submitted_at timestamptz;
CREATE TABLE public.bae_webhook_deliveries (
  trace_id text PRIMARY KEY CHECK (length(trace_id) BETWEEN 1 AND 128),
  transaction_id text NOT NULL,
  facts jsonb NOT NULL,
  submitted_at timestamptz,
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bae_webhook_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bae_webhook_deliveries FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.bae_webhook_deliveries TO service_role;

DROP FUNCTION public.store_bae_webhook(text,text,text,numeric,text);
CREATE FUNCTION public.store_bae_webhook(p_transaction_id text,p_status text,p_response_code text,p_amount numeric,p_currency text,
  p_approval_code text,p_trace_id text,p_submit_time timestamptz)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE facts jsonb := jsonb_build_object('status',p_status,'code',p_response_code,'amount',p_amount,'currency',p_currency,
  'approval',nullif(trim(p_approval_code),''));
BEGIN
  PERFORM public.require_bae_environment('production');
  INSERT INTO public.bae_webhook_deliveries(trace_id,transaction_id,facts,submitted_at)
    VALUES(p_trace_id,p_transaction_id,facts,p_submit_time) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.bae_transactions AS t(environment,transaction_id,notification,submitted_at,needs_processing)
    VALUES('production',p_transaction_id,facts,p_submit_time,true)
    ON CONFLICT(environment,transaction_id) DO UPDATE SET
      submitted_at=coalesce(t.submitted_at,excluded.submitted_at),
      notification=CASE WHEN t.notification IS NULL OR t.notification->>'status'='PENDING'
          OR excluded.notification @> jsonb_strip_nulls(t.notification)
        THEN excluded.notification ELSE t.notification END,
      review_reason=CASE
        WHEN t.review_reason='Bank status, approval code, processor response, amount or currency requires review'
          AND excluded.notification @> jsonb_strip_nulls(t.notification) THEN NULL
        WHEN t.notification IS NOT NULL AND t.notification->>'status'<>'PENDING' AND excluded.notification->>'status'<>'PENDING'
          AND NOT (excluded.notification @> jsonb_strip_nulls(t.notification) OR t.notification @> jsonb_strip_nulls(excluded.notification))
          THEN 'Conflicting notifications for this transaction'
        ELSE t.review_reason END,
      needs_processing=true;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.reconcile_bae_payment(p_environment text,p_transaction_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  txn public.bae_transactions%ROWTYPE;
  session public.payment_sessions%ROWTYPE;
  ord public.orders%ROWTYPE;
  facts jsonb; outcome text; reason text; disagreement text;
  previous_status text := 'PENDING';
  eligible_tickets integer;
BEGIN
  PERFORM public.require_bae_environment(p_environment);
  SELECT * INTO txn FROM public.bae_transactions WHERE environment=p_environment AND transaction_id=p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'pending'; END IF;
  UPDATE public.bae_transactions SET needs_processing=false WHERE environment=p_environment AND transaction_id=p_transaction_id;
  IF txn.review_reason IS NOT NULL AND txn.applied_outcome IS NULL THEN RETURN 'review'; END IF;
  IF txn.session_id IS NULL THEN RETURN 'pending'; END IF;
  SELECT * INTO STRICT session FROM public.payment_sessions WHERE session_id=txn.session_id;
  SELECT * INTO ord FROM public.orders WHERE id=session.consumed_by_order FOR UPDATE;
  IF NOT FOUND OR session.status IS DISTINCT FROM 'COMPLETED' THEN RETURN 'pending'; END IF;

  -- Merchant webhooks are production only. Sandbox exercises the same amount,
  -- currency and status checks with a signed result, without admission email.
  facts := CASE WHEN p_environment='production' THEN txn.notification ELSE txn.signed_result END;
  IF facts IS NULL OR facts->>'status'='PENDING' THEN RETURN 'pending'; END IF;
  IF session.bae_environment IS DISTINCT FROM p_environment OR session.bae_context_id IS NULL
    OR session.payment_method IS DISTINCT FROM ord.payment_method OR ord.payment_method NOT IN ('credit_card','apple_pay')
    OR session.expected_amount IS DISTINCT FROM ord.net_amount OR session.currency IS DISTINCT FROM 'JOD'
    OR session.currency IS DISTINCT FROM ord.currency OR session.quantity IS DISTINCT FROM ord.ticket_qty THEN
    reason := 'Order and session do not match';
  ELSIF facts->>'status'='AUTHORIZED' AND facts->>'code'='00' AND nullif(trim(facts->>'approval'),'') IS NOT NULL
    AND (facts->>'amount')::numeric=ord.net_amount AND ord.net_amount>0 AND facts->>'currency'=ord.currency THEN
    outcome := 'paid';
  ELSIF facts->>'status'='DECLINED' AND nullif(facts->>'code','') IS NOT NULL AND facts->>'code'<>'00' THEN
    outcome := 'failed';
  ELSE
    reason := 'Bank status, approval code, processor response, amount or currency requires review';
  END IF;
  IF p_environment='production' AND txn.signed_result->>'status' IN ('AUTHORIZED','DECLINED')
    AND facts->>'status' IN ('AUTHORIZED','DECLINED') AND txn.signed_result->>'status'<>facts->>'status' THEN
    disagreement := 'Signed result and authoritative webhook disagree';
  END IF;
  IF reason IS NULL AND txn.applied_outcome IS NOT NULL THEN
    IF txn.applied_outcome=outcome AND ord.payment_status=upper(outcome) THEN
      IF disagreement IS NOT NULL AND txn.review_reason IS NULL THEN
        UPDATE public.bae_transactions SET review_reason=disagreement WHERE environment=p_environment AND transaction_id=p_transaction_id;
      END IF;
      RETURN outcome;
    END IF;
    -- An earlier phase-69 provisional approval could already have issued tickets.
    -- An authoritative decline blocks further admission and delivery. A refund,
    -- manual override or contradictory authoritative delivery remains for review.
    IF disagreement IS NOT NULL AND outcome='failed' AND txn.applied_outcome='paid'
      AND ord.payment_status='PAID' AND ord.payment_reference=p_transaction_id THEN
      previous_status := 'PAID';
    ELSE
      reason := 'Settlement outcome or order has changed';
    END IF;
  END IF;
  IF reason IS NULL AND ord.payment_status IS DISTINCT FROM previous_status THEN
    reason := 'Order already has a payment decision';
  END IF;
  IF reason IS NULL THEN
    PERFORM 1 FROM public.tickets WHERE order_id=ord.id ORDER BY id FOR UPDATE;
    SELECT count(*) INTO eligible_tickets FROM public.tickets WHERE order_id=ord.id
      AND issue_type='purchased' AND status='VALID' AND payment_status=previous_status AND ticket_type=session.ticket_type;
    IF eligible_tickets<>ord.ticket_qty OR eligible_tickets<>(SELECT count(*) FROM public.tickets WHERE order_id=ord.id) THEN
      reason := 'Reserved tickets have changed';
    END IF;
  END IF;
  IF reason IS NOT NULL THEN
    UPDATE public.bae_transactions SET review_reason=reason WHERE environment=p_environment AND transaction_id=p_transaction_id;
    RETURN 'review';
  END IF;

  UPDATE public.orders SET payment_status=upper(outcome),payment_reference=p_transaction_id,
    paid_at=CASE WHEN outcome='paid' THEN now() END WHERE id=ord.id;
  UPDATE public.tickets SET payment_status=upper(outcome) WHERE order_id=ord.id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,reason,old_value_json,new_value_json)
    VALUES('BAE_PAYMENT_CONFIRMED','ORDER',ord.id,coalesce(disagreement,'Verified bank payment result'),
      jsonb_build_object('payment_status',ord.payment_status),
      jsonb_build_object('payment_status',upper(outcome),'transaction_id',p_transaction_id,'environment',p_environment));
  IF outcome='paid' AND p_environment='production' THEN
    WITH batches AS (
      INSERT INTO public.email_delivery_batches(request_key,requested_by,fingerprint,subject,email_type,payload)
        SELECT id,NULL,'bae-ticket:'||id::text,'Your TEDxAmman ticket','BAE_PAID_TICKET',NULL FROM public.tickets WHERE order_id=ord.id
        RETURNING id,request_key
    )
    INSERT INTO public.email_delivery_jobs(batch_id,recipient,context)
      SELECT b.id,lower(trim(t.email)),jsonb_build_object('kind','BAE_PAID_TICKET','ticketId',t.id,'orderId',ord.id)
      FROM batches b JOIN public.tickets t ON t.id=b.request_key;
  END IF;
  UPDATE public.bae_transactions SET applied_outcome=outcome,review_reason=disagreement
    WHERE environment=p_environment AND transaction_id=p_transaction_id;
  RETURN outcome;
END;
$$;

DROP FUNCTION public.record_bae_signed_result(text,text,text,text,numeric,text);
CREATE FUNCTION public.record_bae_signed_result(p_session_id text,p_transaction_id text,p_status text,
  p_response_code text,p_amount numeric,p_currency text,p_approval_code text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  session public.payment_sessions%ROWTYPE;
  facts jsonb := jsonb_build_object('status',p_status,'code',p_response_code,'amount',p_amount,'currency',p_currency,
    'approval',nullif(trim(p_approval_code),''));
  recorded_session text; recorded_facts jsonb; conflict_reason text;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_session_id,69));
  SELECT * INTO session FROM public.payment_sessions WHERE session_id=p_session_id;
  IF NOT FOUND OR session.bae_result_jwk IS NULL OR session.bae_context_id IS NULL
    OR session.status IS DISTINCT FROM 'COMPLETED' OR session.consumed_by_order IS NULL THEN RETURN 'pending'; END IF;
  PERFORM public.require_bae_environment(session.bae_environment);
  IF EXISTS (SELECT 1 FROM public.bae_transactions WHERE session_id=p_session_id AND transaction_id<>p_transaction_id) THEN
    conflict_reason := 'Session has a different transaction ID';
  ELSIF (p_status<>'DECLINED' AND (p_amount IS NULL OR p_currency IS NULL))
    OR p_amount<>session.expected_amount OR p_currency<>session.currency THEN
    conflict_reason := 'Signed amount or currency does not match this booking';
  ELSE
    INSERT INTO public.bae_transactions AS t(environment,transaction_id,signed_result,session_id)
      VALUES(session.bae_environment,p_transaction_id,facts,p_session_id)
      ON CONFLICT(environment,transaction_id) DO UPDATE SET
        signed_result=CASE WHEN t.signed_result IS NULL OR t.signed_result->>'status'='PENDING'
            OR excluded.signed_result @> jsonb_strip_nulls(t.signed_result)
          THEN excluded.signed_result ELSE t.signed_result END,
        session_id=coalesce(t.session_id,excluded.session_id)
      WHERE t.session_id IS NULL OR t.session_id=excluded.session_id
      RETURNING session_id,signed_result INTO recorded_session,recorded_facts;
    IF recorded_session IS NOT NULL THEN
      IF p_status<>'PENDING' AND NOT (recorded_facts @> jsonb_strip_nulls(facts)) THEN
        INSERT INTO public.bae_binding_conflicts(environment,transaction_id,session_id,signed_result,reason)
          VALUES(session.bae_environment,p_transaction_id,p_session_id,facts,'Conflicting signed results for this transaction')
          ON CONFLICT DO NOTHING;
      END IF;
      RETURN public.reconcile_bae_payment(session.bae_environment,p_transaction_id);
    END IF;
    conflict_reason := 'Transaction is bound to a different session';
  END IF;
  INSERT INTO public.bae_binding_conflicts(environment,transaction_id,session_id,signed_result,reason)
    VALUES(session.bae_environment,p_transaction_id,p_session_id,facts,conflict_reason) ON CONFLICT DO NOTHING;
  RETURN 'review';
END;
$$;

-- Use the payment timestamp supplied by the bank, independently of late delivery
-- or redelivery. Price and time narrow the list for the operator; they do not
-- prove whose payment this was. Never expire an already reserved ticket here.
CREATE INDEX bae_reserved_amount_time ON public.payment_sessions(bae_environment,currency,expected_amount,consumed_at)
  WHERE consumed_by_order IS NOT NULL AND status='COMPLETED';
CREATE VIEW public.bae_unmatched_review AS
  SELECT t.environment,t.transaction_id,t.submitted_at,t.received_at,t.notification->>'status' AS bank_status,
    t.notification->>'amount' AS amount,t.notification->>'currency' AS currency,
    ARRAY(SELECT s.consumed_by_order FROM public.payment_sessions s JOIN public.orders o ON o.id=s.consumed_by_order
      WHERE s.bae_environment=t.environment AND s.status='COMPLETED' AND o.payment_status='PENDING'
        AND s.expected_amount=(t.notification->>'amount')::numeric AND s.currency=t.notification->>'currency'
        AND o.net_amount=s.expected_amount AND o.currency=s.currency
        AND s.consumed_at BETWEEN t.submitted_at - interval '30 minutes' AND t.submitted_at
        AND NOT EXISTS (SELECT 1 FROM public.bae_transactions other WHERE other.session_id=s.session_id)
      ORDER BY s.consumed_at,s.consumed_by_order) AS candidate_order_ids
    FROM public.bae_transactions t WHERE t.session_id IS NULL AND t.notification IS NOT NULL;
CREATE VIEW public.bae_pending_review AS
  SELECT s.bae_environment AS environment,s.consumed_by_order AS order_id,s.consumed_at AS reserved_at,
    s.expected_amount,s.currency,t.transaction_id,t.review_reason
  FROM public.payment_sessions s JOIN public.orders o ON o.id=s.consumed_by_order
  LEFT JOIN public.bae_transactions t ON t.session_id=s.session_id
  WHERE s.bae_environment IS NOT NULL AND s.status='COMPLETED' AND o.payment_status='PENDING'
    AND s.consumed_at<now()-interval '15 minutes';
CREATE FUNCTION public.bae_reconciliation_counts() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT jsonb_build_object(
    'unmatched',sweep.total,'one_candidate',sweep.single,'multiple_candidates',sweep.ambiguous,'no_candidate',sweep.missing,
    'pending_over_15m',(SELECT count(*) FROM public.bae_pending_review WHERE environment=m.environment),
    'conflicts',(SELECT count(*) FROM public.bae_binding_conflicts WHERE environment=m.environment)
      +(SELECT count(*) FROM public.bae_transactions WHERE environment=m.environment AND review_reason IS NOT NULL))
  FROM public.bae_merchant_environment m
  CROSS JOIN LATERAL (
    WITH matching AS MATERIALIZED (
      SELECT cardinality(candidate_order_ids) AS candidates FROM public.bae_unmatched_review WHERE environment=m.environment)
    SELECT count(*) AS total,count(*) FILTER (WHERE candidates=1) AS single,
      count(*) FILTER (WHERE candidates>1) AS ambiguous,count(*) FILTER (WHERE candidates=0) AS missing FROM matching
  ) sweep WHERE m.singleton
$$;

-- Intentional human action after the bank has independently established the
-- booking's identity. Executable only by the database owner, never publicly.
CREATE FUNCTION public.confirm_bae_booking_match(p_transaction_id text,p_order_id text,p_evidence_reference text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  s public.payment_sessions%ROWTYPE;
  t public.bae_transactions%ROWTYPE;
  result text;
BEGIN
  PERFORM public.require_bae_environment('production');
  IF coalesce(length(trim(p_evidence_reference)),0) NOT BETWEEN 8 AND 250 THEN
    RAISE EXCEPTION 'Provide the independent bank verification reference' USING ERRCODE='22023';
  END IF;
  SELECT * INTO STRICT s FROM public.payment_sessions WHERE consumed_by_order=p_order_id
    AND bae_environment='production' AND status='COMPLETED';
  PERFORM pg_advisory_xact_lock(hashtextextended(s.session_id,69));
  SELECT * INTO STRICT t FROM public.bae_transactions WHERE environment='production' AND transaction_id=p_transaction_id FOR UPDATE;
  IF t.session_id IS NOT NULL AND t.session_id=s.session_id THEN
    RETURN public.reconcile_bae_payment('production',p_transaction_id);
  END IF;
  IF t.session_id IS NOT NULL OR t.notification IS NULL OR t.review_reason IS NOT NULL
    OR EXISTS (SELECT 1 FROM public.bae_transactions WHERE session_id=s.session_id)
    OR t.notification->>'status' IS DISTINCT FROM 'AUTHORIZED'
    OR (t.notification->>'amount')::numeric IS DISTINCT FROM s.expected_amount OR t.notification->>'currency' IS DISTINCT FROM s.currency THEN
    RAISE EXCEPTION 'Bank transaction is ineligible for this manual association' USING ERRCODE='22023';
  END IF;
  UPDATE public.bae_transactions SET session_id=s.session_id WHERE environment='production' AND transaction_id=p_transaction_id;
  result := public.reconcile_bae_payment('production',p_transaction_id);
  IF result IS DISTINCT FROM 'paid' THEN RAISE EXCEPTION 'Settlement checks failed; no association committed'; END IF;
  INSERT INTO public.audit_logs(action,entity_type,entity_id,reason,new_value_json)
    VALUES('BAE_BOOKING_MATCH_VERIFIED','ORDER',p_order_id,'Operator verified the bank transaction against this booking',
      jsonb_build_object('transaction_id',p_transaction_id,'bank_case_reference',trim(p_evidence_reference),'database_login',session_user));
  RETURN result;
END;
$$;

REVOKE ALL ON public.bae_unmatched_review,public.bae_pending_review FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.bae_unmatched_review,public.bae_pending_review TO service_role;
REVOKE ALL ON FUNCTION public.confirm_bae_booking_match(text,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.bae_reconciliation_counts(),public.store_bae_webhook(text,text,text,numeric,text,text,text,timestamptz),
  public.record_bae_signed_result(text,text,text,text,numeric,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bae_reconciliation_counts(),public.store_bae_webhook(text,text,text,numeric,text,text,text,timestamptz),
  public.record_bae_signed_result(text,text,text,text,numeric,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
