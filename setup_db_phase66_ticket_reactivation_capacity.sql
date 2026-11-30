BEGIN;

-- Reinstating an old ticket or changing its class can claim a seat just as
-- a new purchase does. Reuse checkout's inventory lock and occupancy rule.
CREATE OR REPLACE FUNCTION public.guard_ticket_reactivation_capacity()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  tier record;
  occupied bigint;
BEGIN
  FOR tier IN
    SELECT i.ticket_type, i.total_capacity, COALESCE(i.reserved, 0) AS reserved,
           growth.total, growth.purchased
    FROM public.ticket_inventory i
    JOIN (
      SELECT ticket_type, sum(delta) AS total,
             COALESCE(sum(delta) FILTER (WHERE lower(issue_type) IN ('purchased','online_purchase')), 0) AS purchased
      FROM (
        SELECT ticket_type, issue_type, 1 AS delta FROM updated_tickets
        WHERE status = 'VALID' AND COALESCE(payment_status, 'PENDING') NOT IN ('FAILED','REFUNDED','VOIDED','CANCELLED','ABANDONED')
        UNION ALL
        SELECT ticket_type, issue_type, -1 AS delta FROM previous_tickets
        WHERE status = 'VALID' AND COALESCE(payment_status, 'PENDING') NOT IN ('FAILED','REFUNDED','VOIDED','CANCELLED','ABANDONED')
      ) changes
      GROUP BY ticket_type HAVING sum(delta) > 0
    ) growth ON growth.ticket_type = i.ticket_type
    ORDER BY i.ticket_type COLLATE "C"
    FOR UPDATE OF i
  LOOP
    IF tier.total_capacity > 0 THEN
      -- This separate query sees earlier holders of the inventory lock after
      -- they commit. Same-class payment confirmations have zero net growth.
      SELECT count(*) INTO occupied FROM public.tickets t
      WHERE t.ticket_type = tier.ticket_type AND t.status = 'VALID'
        AND COALESCE(t.payment_status, 'PENDING') NOT IN ('FAILED','REFUNDED','VOIDED','CANCELLED','ABANDONED');

      -- A mixed update may allocate a reserved seat to a staff/guest ticket
      -- in the same batch. Count those additions against the physical limit.
      IF occupied > tier.total_capacity OR
         (tier.purchased > 0 AND
          occupied - greatest(0, tier.total - tier.purchased) + tier.reserved > tier.total_capacity) THEN
        RAISE EXCEPTION 'This ticket class has insufficient available seats for this change.'
          USING ERRCODE = 'PT409';
      END IF;
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_ticket_reactivation_capacity() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS ticket_reactivation_capacity ON public.tickets;
CREATE TRIGGER ticket_reactivation_capacity AFTER UPDATE ON public.tickets
REFERENCING OLD TABLE AS previous_tickets NEW TABLE AS updated_tickets
FOR EACH STATEMENT EXECUTE FUNCTION public.guard_ticket_reactivation_capacity();

CREATE OR REPLACE FUNCTION public.ticket_reactivation_capacity_ready()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger
    WHERE tgrelid = 'public.tickets'::regclass AND tgname = 'ticket_reactivation_capacity'
      AND tgfoid = 'public.guard_ticket_reactivation_capacity()'::regprocedure
      AND tgenabled IN ('O','A') AND NOT tgisinternal
  );
$$;
REVOKE ALL ON FUNCTION public.ticket_reactivation_capacity_ready() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ticket_reactivation_capacity_ready() TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
