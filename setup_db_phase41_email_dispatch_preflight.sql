-- Apply after phase 40, before deploying the idle-dispatch optimization.
-- Adds one service-only routine; existing records and claim/finish APIs remain.
BEGIN;

CREATE FUNCTION public.prepare_email_dispatch() RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtextextended('tedx-email-dispatch', 0)) THEN
    RETURN false;
  END IF;

  PERFORM public.purge_team_onboarding_secrets();

  -- Preserve claim_email_jobs housekeeping without leasing any messages.
  -- An interrupted send requires human review; it must never be auto-replayed.
  UPDATE public.email_delivery_jobs
    SET status = 'REVIEW',
        last_error = 'Worker stopped before delivery was recorded. Check SMTP before resending.'
    WHERE status = 'SENDING' AND claimed_at < now() - interval '2 minutes';

  UPDATE public.email_delivery_jobs j
    SET status = 'FAILED', last_error = 'Queued message expired after seven days.'
    FROM public.email_delivery_batches b
    WHERE j.batch_id = b.id AND j.status = 'QUEUED'
      AND b.created_at < now() - interval '7 days';

  UPDATE public.email_delivery_batches b SET payload = NULL
    WHERE b.payload IS NOT NULL AND b.created_at < now() - interval '30 days'
      AND NOT EXISTS (
        SELECT 1 FROM public.email_delivery_jobs j
        WHERE j.batch_id = b.id AND j.status IN ('QUEUED', 'SENDING')
      );

  -- The claimant rechecks eligibility, rate limits and locking after SMTP auth.
  -- Work arriving after an idle result remains queued for the next invocation.
  RETURN (
    SELECT count(*) < 3 FROM public.email_delivery_jobs
    WHERE claimed_at > now() - interval '60 seconds'
  ) AND EXISTS (
    SELECT 1 FROM public.email_delivery_jobs
    WHERE status = 'QUEUED' AND next_attempt_at <= now() AND attempts < 5
  );
END $$;

REVOKE ALL ON FUNCTION public.prepare_email_dispatch() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_email_dispatch() TO service_role;

COMMIT;
