-- Apply after phase57. No calendar changes or outgoing messages are generated.
-- Current Google invite presence and Amman reminder freshness are required at delivery.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION public.curation_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n curation_notifications;m curation_members;mt curation_meetings;t curation_tasks;c curation_candidates;BEGIN
 SELECT * INTO n FROM curation_notifications WHERE id=p_id;IF NOT FOUND OR NOT curation_member_active(n.member_id) THEN RETURN false;END IF;
 SELECT * INTO m FROM curation_members WHERE admin_id=n.member_id;
 -- Daily reminders must not accumulate into a backlog after an outage.
 IF n.kind IN('task_due','followup_due','meeting_morning') AND (n.created_at AT TIME ZONE 'Asia/Amman')::date<>(now() AT TIME ZONE 'Asia/Amman')::date THEN RETURN false;END IF;
 IF n.kind IN('task_update','candidate_update','meeting_updated') AND n.created_at<=now()-interval '24 hours' THEN RETURN false;END IF;
 IF n.channel='email' AND NOT m.email_enabled THEN RETURN false;END IF;
 IF n.channel='whatsapp' AND(NOT m.whatsapp_enabled OR NOT EXISTS(SELECT 1 FROM whatsapp_contacts w WHERE w.id=m.whatsapp_contact_id AND w.phone IS NOT NULL AND NOT w.opted_out AND w.hold_reason='') OR(n.whatsapp_message_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM whatsapp_messages w WHERE w.id=n.whatsapp_message_id AND w.contact_id=m.whatsapp_contact_id AND w.direction='outbound')))THEN RETURN false;END IF;
 IF n.kind LIKE 'meeting_%' THEN
  SELECT * INTO mt FROM curation_meetings WHERE id=n.meeting_id;
  RETURN coalesce(mt.version=n.entity_version AND mt.status='scheduled' AND mt.starts_at>now() AND n.member_id=ANY(mt.participant_ids) AND mt.responses->>n.member_id::text IN('accepted','tentative','needsAction') AND mt.last_synced_at>now()-interval '15 minutes' AND mt.error_code IS NULL AND mt.meeting_url LIKE 'https://meet.google.com/%' AND(n.kind<>'meeting_manual' OR n.created_at>now()-interval '30 minutes') AND(n.kind<>'meeting_morning' OR(mt.starts_at AT TIME ZONE 'Asia/Amman')::date=(now() AT TIME ZONE 'Asia/Amman')::date) AND(n.kind<>'meeting_1h' OR mt.starts_at<=now()+interval '1 hour'),false);
 ELSIF n.kind IN('task_update','task_due') THEN
  SELECT * INTO t FROM curation_tasks WHERE id=n.task_id;
  RETURN coalesce(t.version=n.entity_version AND t.owner_id=n.member_id AND t.status IN('todo','in_progress','blocked') AND(n.kind<>'task_due' OR t.due_at IS NOT NULL AND t.due_at<((date_trunc('day',now() AT TIME ZONE 'Asia/Amman')+interval '1 day') AT TIME ZONE 'Asia/Amman')),false);
 ELSIF n.kind IN('candidate_update','followup_due') THEN
  SELECT * INTO c FROM curation_candidates WHERE id=n.candidate_id;
  RETURN coalesce(c.version=n.entity_version AND c.owner_id=n.member_id AND c.stage NOT IN('confirmed','declined','withdrawn') AND(n.kind<>'followup_due' OR c.next_followup_at<=now()),false);
 ELSIF n.kind='weekly_summary' THEN RETURN n.created_at>now()-interval '2 days';
 END IF;RETURN false;
END $$;


REVOKE ALL ON FUNCTION public.curation_notification_eligible(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_notification_eligible(uuid) TO service_role;
-- Deployment preflight distinguishes this replacement from the older phase54 routine.
CREATE OR REPLACE FUNCTION public.curation_delivery_safety_version() RETURNS integer LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT 60 $$;
REVOKE ALL ON FUNCTION public.curation_delivery_safety_version() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_delivery_safety_version() TO service_role;
COMMIT;
