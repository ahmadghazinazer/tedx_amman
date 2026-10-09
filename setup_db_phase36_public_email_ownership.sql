-- Apply immediately after phase 35. Public batches have no administrator actor.
-- Preserve each existing routine's delivery/audit logic and permissions, while
-- treating NULL ownership as different from an authenticated administrator.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $ownership$
DECLARE routine record;definition text;updated text;
BEGIN
 FOR routine IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace
 AND proname IN ('enqueue_email_batch','enqueue_personalized_email_batch','enqueue_interview_invitation_batch','admin_queue_team_communication','admin_email_queue_action') LOOP
  definition:=pg_get_functiondef(routine.oid);
  updated:=regexp_replace(definition,'(existing|selected_batch)\.requested_by\s*<>\s*p_admin','\1.requested_by IS DISTINCT FROM p_admin','g');
  IF updated<>definition THEN EXECUTE updated;END IF;
 END LOOP;
END $ownership$;
NOTIFY pgrst,'reload schema';
COMMIT;
