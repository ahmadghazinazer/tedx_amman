-- Apply after phase 50. Onboarding reminder consent is separate from sponsorship preferences.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION public.sponsor_meeting_channel_eligible(p_type text,p_event uuid,p_version integer,p_member uuid,p_channel text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE m sponsor_members;a admin_users;s sponsor_settings;r sponsor_calendar_events;t sponsor_meetings;c sponsor_calendar_state;BEGIN
 SELECT * INTO m FROM sponsor_members WHERE admin_id=p_member;SELECT * INTO a FROM admin_users WHERE id=p_member;SELECT * INTO s FROM sponsor_settings WHERE id=true;
 IF m.admin_id IS NULL OR NOT m.active OR a.status IS DISTINCT FROM 'active' OR NOT(sponsor_is_management(a.id) OR(a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[])) OR NOT s.enabled THEN RETURN false;END IF;
 IF p_channel='email' THEN IF NOT(m.email_enabled AND s.email_enabled) THEN RETURN false;END IF;
 ELSIF p_channel='whatsapp' THEN IF NOT(m.whatsapp_enabled AND s.whatsapp_enabled) OR NOT EXISTS(SELECT 1 FROM whatsapp_contacts x WHERE x.id=m.whatsapp_contact_id AND x.phone IS NOT NULL AND NOT x.opted_out AND x.hold_reason='') THEN RETURN false;END IF;
 ELSE RETURN false;END IF;
 IF p_type='calendar' THEN SELECT * INTO r FROM sponsor_calendar_events WHERE id=p_event;SELECT * INTO c FROM sponsor_calendar_state WHERE id=true;
  RETURN coalesce(r.version=p_version AND r.review_state='approved' AND r.status='scheduled' AND NOT r.all_day AND r.starts_at>now() AND p_member=ANY(r.participant_ids) AND r.responses->>p_member::text IS DISTINCT FROM 'declined' AND c.enabled AND c.error_code IS NULL AND c.last_success_at>now()-interval '15 minutes',false);
 ELSIF p_type='meeting' THEN SELECT * INTO t FROM sponsor_meetings WHERE id=p_event;
  RETURN coalesce(t.version=p_version AND t.status='scheduled' AND t.starts_at>now() AND p_member=ANY(t.participant_ids) AND t.responses->>p_member::text IS DISTINCT FROM 'declined',false);
 END IF;RETURN false;
END $$;
CREATE OR REPLACE FUNCTION public.sponsor_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE n sponsor_notifications;BEGIN
 SELECT * INTO n FROM sponsor_notifications WHERE id=p_id;
 IF n.kind IN('meeting_manual','meeting_invited') THEN RETURN n.created_at>now()-CASE WHEN n.kind='meeting_manual' THEN interval '30 minutes' ELSE interval '24 hours' END AND sponsor_meeting_channel_eligible(n.entity_type,n.entity_id,n.entity_version,n.recipient_id,n.channel);END IF;
 RETURN sponsor_notification_eligible_before_meeting_actions(p_id);
END $$;
CREATE OR REPLACE FUNCTION public.sponsor_dashboard(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE result jsonb;BEGIN
 result:=sponsor_dashboard_before_meeting_actions(p_admin);
 RETURN result||jsonb_build_object('meeting_tools',jsonb_build_object('team_updates',(SELECT coalesce(jsonb_agg(row),'[]') FROM(SELECT o.id,o.calendar_event_id,o.member_ids,o.status,o.error_code,o.created_at,o.updated_at FROM sponsor_calendar_team_updates o WHERE o.created_at>now()-interval '30 days' ORDER BY o.created_at DESC LIMIT 50)row),'deliveries',(SELECT coalesce(jsonb_agg(row),'[]') FROM(SELECT n.id,n.entity_type,n.entity_id,n.recipient_id,n.channel,n.kind,n.created_at,coalesce(e.completed_at,w.finished_at) completed_at,coalesce(e.status,w.status,n.status) status FROM sponsor_notifications n LEFT JOIN email_delivery_jobs e ON e.id=n.email_job_id LEFT JOIN whatsapp_messages w ON w.id=n.whatsapp_message_id WHERE n.entity_type IN('calendar','meeting') AND(sponsor_is_management(p_admin) OR n.recipient_id=p_admin) ORDER BY n.created_at DESC LIMIT 200)row)));
END $$;
REVOKE ALL ON FUNCTION public.sponsor_meeting_channel_eligible(text,uuid,integer,uuid,text),public.sponsor_notification_eligible(uuid),public.sponsor_dashboard(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.sponsor_meeting_channel_eligible(text,uuid,integer,uuid,text),public.sponsor_notification_eligible(uuid),public.sponsor_dashboard(uuid) TO service_role;
COMMIT;
