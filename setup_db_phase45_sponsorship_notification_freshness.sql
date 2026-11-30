-- Apply after phase 44. Retire old reminders instead of sending a backlog after downtime.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION public.sponsor_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n sponsor_notifications;m sponsor_members;a admin_users;s sponsor_settings;
BEGIN
 SELECT * INTO n FROM sponsor_notifications WHERE id=p_id;IF NOT FOUND THEN RETURN false;END IF;
 SELECT * INTO m FROM sponsor_members WHERE admin_id=n.recipient_id;SELECT * INTO a FROM admin_users WHERE id=n.recipient_id;SELECT * INTO s FROM sponsor_settings;
 IF m.admin_id IS NULL OR a.id IS NULL OR NOT m.active OR a.status<>'active' OR NOT(sponsor_is_management(a.id) OR (a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[])) OR NOT s.enabled OR (n.channel='email' AND (NOT m.email_enabled OR NOT s.email_enabled)) OR (n.channel='whatsapp' AND (NOT m.whatsapp_enabled OR NOT s.whatsapp_enabled)) THEN RETURN false;END IF;
 IF n.created_at<now()-interval '48 hours' OR (n.kind='weekly_report' AND n.created_at<now()-interval '24 hours') OR (n.kind IN ('task_due','followup_due') AND (n.created_at AT TIME ZONE 'Asia/Amman')::date<>(now() AT TIME ZONE 'Asia/Amman')::date) THEN RETURN false;END IF;
 IF n.channel='whatsapp' AND NOT EXISTS(SELECT 1 FROM whatsapp_contacts c WHERE c.id=m.whatsapp_contact_id AND c.phone IS NOT NULL AND NOT c.opted_out AND c.hold_reason='') THEN RETURN false;END IF;
 IF n.kind IN ('meeting_24h','meeting_1h') AND NOT EXISTS(SELECT 1 FROM sponsor_meetings mt WHERE mt.id=n.entity_id AND mt.version=n.entity_version AND mt.status='scheduled' AND mt.starts_at>now() AND m.admin_id=ANY(mt.participant_ids) AND mt.responses->>m.admin_id::text IS DISTINCT FROM 'declined') THEN RETURN false;END IF;
 IF n.kind='meeting_updated' AND NOT EXISTS(SELECT 1 FROM sponsor_meetings mt WHERE mt.id=n.entity_id AND mt.version=n.entity_version AND mt.status='scheduled') THEN RETURN false;END IF;
 IF n.kind='task_due' AND NOT EXISTS(SELECT 1 FROM sponsor_tasks t WHERE t.id=n.entity_id AND t.version=n.entity_version AND t.status IN ('open','in_progress') AND (t.assignee_id=m.admin_id OR sponsor_is_management(m.admin_id))) THEN RETURN false;END IF;
 IF n.kind='followup_due' AND NOT EXISTS(SELECT 1 FROM sponsor_accounts x WHERE x.id=n.entity_id AND x.version=n.entity_version AND NOT x.import_review AND x.next_followup_at<=now() AND x.stage NOT IN ('Completed','Declined','On Hold') AND (x.owner_id=m.admin_id OR sponsor_is_management(m.admin_id))) THEN RETURN false;END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.sponsor_notification_eligible(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sponsor_notification_eligible(uuid) TO service_role;
COMMIT;
