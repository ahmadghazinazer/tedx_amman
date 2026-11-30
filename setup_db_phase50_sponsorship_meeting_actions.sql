-- Apply after phase 49. Existing-event team invitations and explicit reminders.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.sponsor_calendar_team_updates(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid NOT NULL UNIQUE,admin_id uuid NOT NULL REFERENCES admin_users(id),
 calendar_event_id uuid NOT NULL REFERENCES sponsor_calendar_events(id),expected_version integer NOT NULL,
 member_ids uuid[] NOT NULL CHECK(cardinality(member_ids) BETWEEN 1 AND 25),attendees jsonb NOT NULL,input jsonb NOT NULL,
 status text NOT NULL DEFAULT 'QUEUED' CHECK(status IN('QUEUED','UPDATING','UPDATED','REVIEW','CANCELLED')),
 lease uuid,lease_until timestamptz,attempts integer NOT NULL DEFAULT 0,next_attempt_at timestamptz NOT NULL DEFAULT now(),error_code text,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sponsor_team_updates_admin_idx ON sponsor_calendar_team_updates(admin_id);
CREATE INDEX sponsor_team_updates_event_idx ON sponsor_calendar_team_updates(calendar_event_id);
CREATE UNIQUE INDEX sponsor_team_updates_one_pending ON sponsor_calendar_team_updates(calendar_event_id) WHERE status IN('QUEUED','UPDATING');
CREATE INDEX sponsor_team_updates_due_idx ON sponsor_calendar_team_updates(next_attempt_at) WHERE status IN('QUEUED','UPDATING');
CREATE INDEX sponsor_notification_meeting_history ON sponsor_notifications(entity_type,entity_id,created_at DESC);
ALTER TABLE sponsor_calendar_team_updates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON sponsor_calendar_team_updates FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON sponsor_calendar_team_updates TO service_role;
ALTER TABLE sponsor_calendar_events ADD COLUMN team_invites_allowed boolean;
ALTER TABLE sponsor_calendar_events DROP CONSTRAINT sponsor_calendar_invitee_count;
ALTER TABLE sponsor_calendar_events ADD CONSTRAINT sponsor_calendar_invitee_count CHECK(cardinality(participant_ids) BETWEEN 0 AND 25);
DO $$ DECLARE r record;BEGIN FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='sponsor_meetings'::regclass AND contype='c' AND pg_get_constraintdef(oid) LIKE '%cardinality%' LOOP EXECUTE format('ALTER TABLE sponsor_meetings DROP CONSTRAINT %I',r.conname);END LOOP;END $$;
ALTER TABLE sponsor_meetings ADD CONSTRAINT sponsor_meetings_invitee_count CHECK(cardinality(participant_ids) BETWEEN 1 AND 25);

CREATE FUNCTION public.sponsor_meeting_channel_eligible(p_type text,p_event uuid,p_version integer,p_member uuid,p_channel text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE m sponsor_members;a admin_users;s sponsor_settings;r sponsor_calendar_events;t sponsor_meetings;c sponsor_calendar_state;BEGIN
 SELECT * INTO m FROM sponsor_members WHERE admin_id=p_member;SELECT * INTO a FROM admin_users WHERE id=p_member;SELECT * INTO s FROM sponsor_settings WHERE id=true;
 IF m.admin_id IS NULL OR NOT m.active OR a.status IS DISTINCT FROM 'active' OR NOT(sponsor_is_management(a.id) OR(a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[])) OR NOT s.enabled THEN RETURN false;END IF;
 IF p_channel='email' THEN IF NOT(m.email_enabled AND s.email_enabled) THEN RETURN false;END IF;
 ELSIF p_channel='whatsapp' THEN IF NOT(m.whatsapp_enabled AND s.whatsapp_enabled) OR NOT EXISTS(SELECT 1 FROM whatsapp_contacts x WHERE x.id=m.whatsapp_contact_id AND x.phone IS NOT NULL AND NOT x.opted_out AND x.reminders_enabled AND x.hold_reason='') THEN RETURN false;END IF;
 ELSE RETURN false;END IF;
 IF p_type='calendar' THEN SELECT * INTO r FROM sponsor_calendar_events WHERE id=p_event;SELECT * INTO c FROM sponsor_calendar_state WHERE id=true;
  RETURN coalesce(r.version=p_version AND r.review_state='approved' AND r.status='scheduled' AND NOT r.all_day AND r.starts_at>now() AND p_member=ANY(r.participant_ids) AND r.responses->>p_member::text IS DISTINCT FROM 'declined' AND c.enabled AND c.error_code IS NULL AND c.last_success_at>now()-interval '15 minutes',false);
 ELSIF p_type='meeting' THEN SELECT * INTO t FROM sponsor_meetings WHERE id=p_event;
  RETURN coalesce(t.version=p_version AND t.status='scheduled' AND t.starts_at>now() AND p_member=ANY(t.participant_ids) AND t.responses->>p_member::text IS DISTINCT FROM 'declined',false);
 END IF;RETURN false;
END $$;
CREATE FUNCTION public.sponsor_meeting_reminder_body(p_type text,p_event uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE title text;start_time timestamptz;end_time timestamptz;venue text;url text;agenda text;partner text;BEGIN
 IF p_type='calendar' THEN SELECT e.title,e.starts_at,e.ends_at,e.location,e.meeting_url,e.agenda,a.company_name INTO title,start_time,end_time,venue,url,agenda,partner FROM sponsor_calendar_events e LEFT JOIN sponsor_accounts a ON a.id=e.sponsor_id WHERE e.id=p_event;
 ELSE SELECT e.title,e.starts_at,e.ends_at,e.location,e.meeting_url,e.agenda,a.company_name INTO title,start_time,end_time,venue,url,agenda,partner FROM sponsor_meetings e LEFT JOIN sponsor_accounts a ON a.id=e.sponsor_id WHERE e.id=p_event;END IF;
 RETURN E'A kind reminder about your upcoming TEDxAmman meeting. We look forward to having you with us.\n\n'||title||CASE WHEN partner IS NOT NULL THEN E'\nPartner: '||partner ELSE '' END||E'\nWhen: '||to_char(start_time AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||'–'||to_char(end_time AT TIME ZONE 'Asia/Amman','HH24:MI')||E' (Amman)\n'||CASE WHEN venue<>'' THEN 'Location: '||venue ELSE 'Location: please check the calendar invitation' END||CASE WHEN url<>'' THEN E'\nJoin: '||url ELSE '' END||CASE WHEN agenda<>'' THEN E'\n\nAgenda:\n'||left(agenda,800) ELSE '' END||E'\n\nPlease take a moment to review the agenda and bring any updates or questions. If your availability has changed, please update your RSVP or let us know.';
END $$;
ALTER FUNCTION public.sponsor_notification_eligible(uuid) RENAME TO sponsor_notification_eligible_before_meeting_actions;
CREATE FUNCTION public.sponsor_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE n sponsor_notifications;BEGIN
 SELECT * INTO n FROM sponsor_notifications WHERE id=p_id;
 IF n.kind IN('meeting_manual','meeting_invited') THEN RETURN n.created_at>now()-CASE WHEN n.kind='meeting_manual' THEN interval '30 minutes' ELSE interval '24 hours' END AND sponsor_meeting_channel_eligible(n.entity_type,n.entity_id,n.entity_version,n.recipient_id,n.channel);END IF;
 IF n.channel='whatsapp' AND NOT EXISTS(SELECT 1 FROM sponsor_members m JOIN whatsapp_contacts c ON c.id=m.whatsapp_contact_id WHERE m.admin_id=n.recipient_id AND c.reminders_enabled) THEN RETURN false;END IF;
 RETURN sponsor_notification_eligible_before_meeting_actions(p_id);
END $$;
CREATE FUNCTION public.sponsor_meeting_remind_now(p_admin uuid,p_request uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
#variable_conflict use_variable
DECLARE prior sponsor_requests;r sponsor_calendar_events;t sponsor_meetings;person uuid;ids uuid[];channels text[];channel text;entity_type text:=p_data->>'entity_type';entity_id uuid:=(p_data->>'id')::uuid;entity_version integer;participants uuid[];start_time timestamptz;responses jsonb;member_name text;body text;queued integer:=0;skipped jsonb:='[]';result jsonb;reason text;BEGIN
 IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501';END IF;PERFORM sponsor_require_member(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,50));PERFORM pg_advisory_xact_lock(44003);
 SELECT * INTO prior FROM sponsor_requests WHERE request_id=p_request;IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>'meeting_remind_now' OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result||'{"replayed":true}'::jsonb;END IF;
 IF entity_type='calendar' THEN SELECT * INTO STRICT r FROM sponsor_calendar_events WHERE id=entity_id FOR UPDATE;IF r.review_state<>'approved' OR r.status<>'scheduled' OR r.all_day THEN RAISE EXCEPTION 'Approve a scheduled timed meeting first' USING ERRCODE='22023';END IF;IF NOT EXISTS(SELECT 1 FROM sponsor_calendar_state WHERE id=true AND enabled AND error_code IS NULL AND last_success_at>now()-interval '15 minutes') THEN RAISE EXCEPTION 'Calendar stale' USING ERRCODE='55000';END IF;entity_version:=r.version;participants:=r.participant_ids;start_time:=r.starts_at;responses:=r.responses;
 ELSIF entity_type='meeting' THEN SELECT * INTO STRICT t FROM sponsor_meetings WHERE id=entity_id FOR UPDATE;IF t.status<>'scheduled' THEN RAISE EXCEPTION 'Meeting unavailable' USING ERRCODE='22023';END IF;entity_version:=t.version;participants:=t.participant_ids;start_time:=t.starts_at;responses:=t.responses;
 ELSE RAISE EXCEPTION 'Invalid meeting source' USING ERRCODE='22023';END IF;
 IF entity_version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'Meeting changed' USING ERRCODE='40001';END IF;
 IF start_time<=now() THEN RAISE EXCEPTION 'Meeting already started' USING ERRCODE='22023';END IF;
 SELECT array_agg(DISTINCT x::uuid ORDER BY x::uuid) INTO ids FROM jsonb_array_elements_text(p_data->'participant_ids') x;
 SELECT array_agg(DISTINCT x ORDER BY x) INTO channels FROM jsonb_array_elements_text(p_data->'channels') x;
 IF coalesce(cardinality(ids),0) NOT BETWEEN 1 AND 25 OR NOT ids<@participants OR coalesce(cardinality(channels),0) NOT BETWEEN 1 AND 2 OR NOT channels<@ARRAY['email','whatsapp']::text[] THEN RAISE EXCEPTION 'Select invited team recipients and channels' USING ERRCODE='22023';END IF;
 IF (SELECT count(*) FROM sponsor_requests WHERE action='meeting_remind_now' AND admin_id=p_admin AND created_at>now()-interval '24 hours')>=20 OR(SELECT count(*) FROM sponsor_requests WHERE action='meeting_remind_now' AND created_at>now()-interval '24 hours')>=80 OR(SELECT count(*) FROM sponsor_requests WHERE action='meeting_remind_now' AND input->>'id'=entity_id::text AND created_at>now()-interval '1 hour')>=4 THEN RAISE EXCEPTION 'Reminder request limit reached' USING ERRCODE='54000';END IF;
 body:=sponsor_meeting_reminder_body(entity_type,entity_id);
 FOREACH person IN ARRAY ids LOOP FOREACH channel IN ARRAY channels LOOP
  reason:=NULL;
  IF NOT sponsor_meeting_channel_eligible(entity_type,entity_id,entity_version,person,channel) THEN reason:='preferences_or_rsvp';
  ELSIF EXISTS(SELECT 1 FROM sponsor_notifications n LEFT JOIN email_delivery_jobs ej ON ej.id=n.email_job_id LEFT JOIN whatsapp_messages wm ON wm.id=n.whatsapp_message_id WHERE n.entity_type=entity_type AND n.entity_id=entity_id AND n.recipient_id=person AND n.channel=channel AND ((n.status='PENDING' AND sponsor_notification_eligible(n.id)) OR(coalesce(ej.status,wm.status) IN('QUEUED','SENDING','REVIEW') AND(sponsor_notification_eligible(n.id) OR coalesce(ej.status,wm.status) IN('SENDING','REVIEW'))))) THEN reason:='pending_or_review';
  ELSIF EXISTS(SELECT 1 FROM sponsor_notifications n LEFT JOIN email_delivery_jobs ej ON ej.id=n.email_job_id LEFT JOIN whatsapp_messages wm ON wm.id=n.whatsapp_message_id WHERE n.entity_type=entity_type AND n.entity_id=entity_id AND n.recipient_id=person AND n.channel=channel AND coalesce(ej.status,wm.status)='SENT' AND greatest(coalesce(ej.completed_at,wm.finished_at,n.created_at),n.created_at)>now()-interval '10 minutes') THEN reason:='recently_sent';END IF;
  IF reason IS NOT NULL THEN skipped:=skipped||jsonb_build_array(jsonb_build_object('memberId',person,'channel',channel,'reason',reason));CONTINUE;END IF;
  SELECT name INTO member_name FROM sponsor_members WHERE admin_id=person;
  INSERT INTO sponsor_notifications(event_key,recipient_id,channel,kind,entity_type,entity_id,entity_version,body) VALUES('manual:'||p_request,person,channel,'meeting_manual',entity_type,entity_id,entity_version,'Hello '||split_part(member_name,' ',1)||E',\n\n'||body||E'\n\nhttps://tedxamman.org/admin/sponsorship\nTEDxAmman Management Team');queued:=queued+1;
 END LOOP;END LOOP;
 result:=jsonb_build_object('queued',queued,'skipped',skipped,'replayed',false);INSERT INTO sponsor_requests VALUES(p_request,p_admin,'meeting_remind_now',p_data,result,now());
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'SPONSORSHIP_MANUAL_REMINDER_REQUESTED','SPONSORSHIP_MEETING',entity_id::text,jsonb_build_object('request',p_request,'recipients',ids,'channels',channels,'queued',queued,'skipped',skipped),'Explicit reminder request and eligible delivery intents committed atomically; pending, recent, declined and opted-out recipients are skipped');RETURN result;
END $$;

CREATE FUNCTION public.sponsor_calendar_invite_team(p_admin uuid,p_request uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior sponsor_calendar_team_updates;e sponsor_calendar_events;ids uuid[];person uuid;attendees jsonb;o sponsor_calendar_team_updates;BEGIN
 IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501';END IF;PERFORM sponsor_require_member(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,50));PERFORM pg_advisory_xact_lock(44001);
 SELECT * INTO prior FROM sponsor_calendar_team_updates WHERE request_id=p_request;IF FOUND THEN IF prior.admin_id<>p_admin OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN jsonb_build_object('id',prior.id,'status',prior.status,'replayed',true);END IF;
 IF NOT EXISTS(SELECT 1 FROM sponsor_calendar_state WHERE id=true AND enabled AND error_code IS NULL AND last_success_at>now()-interval '15 minutes') THEN RAISE EXCEPTION 'Calendar stale' USING ERRCODE='55000';END IF;
 SELECT * INTO STRICT e FROM sponsor_calendar_events WHERE id=(p_data->>'id')::uuid FOR UPDATE;
 IF e.version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'Meeting changed' USING ERRCODE='40001';END IF;
 IF e.team_invites_allowed=false THEN RAISE EXCEPTION 'Meeting organiser does not allow guest invitations' USING ERRCODE='22023';END IF;
 IF e.status<>'scheduled' OR e.review_state<>'approved' OR e.all_day OR e.starts_at<=now()+interval '2 minutes' THEN RAISE EXCEPTION 'Approve a future timed meeting first' USING ERRCODE='22023';END IF;
 SELECT array_agg(DISTINCT x::uuid ORDER BY x::uuid) INTO ids FROM jsonb_array_elements_text(p_data->'participant_ids') x;
 IF coalesce(cardinality(ids),0) NOT BETWEEN 1 AND 25 OR cardinality(e.participant_ids)+cardinality(ids)>25 OR ids&&e.participant_ids THEN RAISE EXCEPTION 'Select team members not already invited' USING ERRCODE='22023';END IF;
 FOREACH person IN ARRAY ids LOOP PERFORM sponsor_require_member(person);END LOOP;
 IF EXISTS(SELECT 1 FROM sponsor_calendar_team_updates WHERE calendar_event_id=e.id AND status IN('QUEUED','UPDATING')) THEN RAISE EXCEPTION 'Invitation update pending' USING ERRCODE='55P03';END IF;
 IF EXISTS(SELECT 1 FROM sponsor_meetings x WHERE x.status='scheduled' AND x.starts_at<e.ends_at AND x.ends_at>e.starts_at AND x.participant_ids&&ids) OR EXISTS(SELECT 1 FROM sponsor_calendar_events x WHERE x.id<>e.id AND x.status='scheduled' AND x.review_state<>'ignored' AND x.starts_at<e.ends_at AND x.ends_at>e.starts_at AND EXISTS(SELECT 1 FROM unnest(ids) p WHERE p=ANY(x.participant_ids) AND x.responses->>p::text IS DISTINCT FROM 'declined')) OR EXISTS(SELECT 1 FROM sponsor_calendar_operations x WHERE x.status IN('QUEUED','CREATING','REVIEW') AND x.starts_at<e.ends_at AND x.ends_at>e.starts_at AND x.participant_ids&&ids) OR EXISTS(SELECT 1 FROM sponsor_calendar_team_updates u JOIN sponsor_calendar_events x ON x.id=u.calendar_event_id WHERE u.status IN('QUEUED','UPDATING') AND x.starts_at<e.ends_at AND x.ends_at>e.starts_at AND u.member_ids&&ids) THEN RAISE EXCEPTION 'Invitee conflict' USING ERRCODE='23P01';END IF;
 IF(SELECT count(*) FROM sponsor_calendar_team_updates WHERE admin_id=p_admin AND created_at>now()-interval '24 hours')>=20 OR(SELECT count(*) FROM sponsor_calendar_team_updates WHERE created_at>now()-interval '24 hours')>=80 THEN RAISE EXCEPTION 'Invitation update limit reached' USING ERRCODE='54000';END IF;
 SELECT jsonb_agg(jsonb_build_object('email',lower(m.email),'name',m.name) ORDER BY m.admin_id) INTO attendees FROM sponsor_members m WHERE m.admin_id=ANY(ids);
 INSERT INTO sponsor_calendar_team_updates(request_id,admin_id,calendar_event_id,expected_version,member_ids,attendees,input) VALUES(p_request,p_admin,e.id,e.version,ids,attendees,p_data) RETURNING * INTO o;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'SPONSORSHIP_TEAM_INVITATIONS_REQUESTED','SPONSORSHIP_CALENDAR',e.id::text,jsonb_build_object('operation',o.id,'members',ids),'Additive attendee request committed with audit; original Google guests and RSVP states must be preserved');
 RETURN jsonb_build_object('id',o.id,'status',o.status,'replayed',false);
END $$;
ALTER FUNCTION public.sponsor_calendar_claim() RENAME TO sponsor_calendar_claim_before_meeting_actions;
CREATE FUNCTION public.sponsor_calendar_claim() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 PERFORM 1 FROM sponsor_calendar_state WHERE id=true FOR UPDATE;
 IF EXISTS(SELECT 1 FROM sponsor_calendar_team_updates WHERE status='UPDATING' AND lease_until>now()) THEN RETURN NULL;END IF;
 RETURN sponsor_calendar_claim_before_meeting_actions();
END $$;
CREATE FUNCTION public.sponsor_calendar_claim_team_updates() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE s sponsor_calendar_state;o sponsor_calendar_team_updates;e sponsor_calendar_events;BEGIN
 SELECT * INTO s FROM sponsor_calendar_state WHERE id=true FOR UPDATE;
 IF NOT s.enabled OR s.error_code IS NOT NULL OR s.last_success_at<now()-interval '15 minutes' OR s.last_success_at IS NULL OR s.lease_until>now() OR EXISTS(SELECT 1 FROM sponsor_calendar_team_updates WHERE status='UPDATING' AND lease_until>now()) THEN RETURN '[]';END IF;
 SELECT * INTO o FROM sponsor_calendar_team_updates WHERE status IN('QUEUED','UPDATING') AND next_attempt_at<=now() AND(lease_until IS NULL OR lease_until<=now()) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1;IF NOT FOUND THEN RETURN '[]';END IF;
 SELECT * INTO e FROM sponsor_calendar_events WHERE id=o.calendar_event_id;
 BEGIN IF NOT sponsor_is_management(o.admin_id) THEN RAISE EXCEPTION 'Management changed' USING ERRCODE='42501';END IF;PERFORM sponsor_require_member(o.admin_id);PERFORM sponsor_require_member(p) FROM unnest(o.member_ids) p;EXCEPTION WHEN insufficient_privilege THEN UPDATE sponsor_calendar_team_updates SET status='CANCELLED',error_code='MEMBERSHIP_CHANGED',updated_at=now() WHERE id=o.id;INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('SPONSORSHIP_TEAM_INVITATIONS_CANCELLED','SPONSORSHIP_CALENDAR',e.id::text,'Membership changed before provider update');RETURN '[]';END;
 IF e.team_invites_allowed=false OR e.status<>'scheduled' OR e.review_state<>'approved' OR e.starts_at<=now()+interval '1 minute' OR o.attempts>=5 OR e.version<>o.expected_version THEN UPDATE sponsor_calendar_team_updates SET status='REVIEW',error_code=CASE WHEN e.version<>o.expected_version THEN 'EVENT_CHANGED' ELSE 'CHECK_GOOGLE_CALENDAR' END,updated_at=now() WHERE id=o.id;INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('SPONSORSHIP_TEAM_INVITATIONS_REVIEW','SPONSORSHIP_CALENDAR',e.id::text,'Meeting changed or bounded invitation recovery requires review');RETURN '[]';END IF;
 UPDATE sponsor_calendar_team_updates SET status='UPDATING',lease=gen_random_uuid(),lease_until=now()+interval '2 minutes',attempts=attempts+1,updated_at=now() WHERE id=o.id RETURNING * INTO o;
 RETURN jsonb_build_array(to_jsonb(o)||jsonb_build_object('event_id',e.event_id,'calendar_id',e.calendar_id,'starts_at',e.starts_at,'ends_at',e.ends_at,'members',(SELECT jsonb_agg(jsonb_build_object('admin_id',m.admin_id,'email',m.email,'role',a.role)) FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.active AND a.status='active')));
END $$;
CREATE FUNCTION public.sponsor_calendar_finish_team_update(p_id uuid,p_lease uuid,p_event jsonb,p_error text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE o sponsor_calendar_team_updates;e sponsor_calendar_events;ids uuid[];person uuid;channel text;member_name text;body text;BEGIN
 PERFORM 1 FROM sponsor_calendar_state WHERE id=true FOR UPDATE;SELECT * INTO STRICT o FROM sponsor_calendar_team_updates WHERE id=p_id FOR UPDATE;IF o.status='UPDATED' THEN RETURN true;END IF;
 IF o.status<>'UPDATING' OR o.lease IS DISTINCT FROM p_lease OR o.lease_until<=now() THEN RAISE EXCEPTION 'Invitation lease expired' USING ERRCODE='40001';END IF;
 IF p_error IS NOT NULL THEN UPDATE sponsor_calendar_team_updates SET status=CASE WHEN p_error IN('GOOGLE_REJECTED','EVENT_CHANGED','INCOMPLETE_GUESTS','CHECK_GOOGLE_CALENDAR') OR attempts>=5 THEN 'REVIEW' ELSE 'QUEUED' END,error_code=CASE WHEN p_error IN('GOOGLE_REJECTED','EVENT_CHANGED','INCOMPLETE_GUESTS','AUTH_REQUIRED','GOOGLE_UNAVAILABLE','CHECK_GOOGLE_CALENDAR') THEN p_error ELSE 'GOOGLE_UNAVAILABLE' END,lease=NULL,lease_until=NULL,next_attempt_at=now()+interval '1 minute',updated_at=now() WHERE id=o.id;INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('SPONSORSHIP_TEAM_INVITATIONS_PENDING','SPONSORSHIP_CALENDAR',o.calendar_event_id::text,'Provider outcome recorded for bounded GET-first recovery; no reminder created yet');RETURN false;END IF;
 SELECT * INTO STRICT e FROM sponsor_calendar_events WHERE id=o.calendar_event_id FOR UPDATE;
 SELECT array_agg(DISTINCT x::uuid ORDER BY x::uuid) INTO ids FROM jsonb_array_elements_text(p_event->'participant_ids') x;
 IF e.status<>'scheduled' OR e.review_state<>'approved' OR e.version<>o.expected_version OR p_event->>'event_id' IS DISTINCT FROM e.event_id OR p_event->>'calendar_id' IS DISTINCT FROM e.calendar_id OR (p_event->>'starts_at')::timestamptz IS DISTINCT FROM e.starts_at OR (p_event->>'ends_at')::timestamptz IS DISTINCT FROM e.ends_at OR NOT o.member_ids<@ids OR cardinality(ids)>25 THEN RAISE EXCEPTION 'Confirmed current guest list required' USING ERRCODE='40001';END IF;
 UPDATE sponsor_calendar_events SET participant_ids=ids,responses=p_event->'responses',guest_hashes=ARRAY(SELECT jsonb_array_elements_text(p_event->'guest_hashes')),version=version+CASE WHEN participant_ids IS DISTINCT FROM ids THEN 1 ELSE 0 END,last_seen_at=now(),updated_at=now() WHERE id=e.id RETURNING * INTO e;
 body:=sponsor_meeting_reminder_body('calendar',e.id);body:=replace(body,'A kind reminder about your upcoming TEDxAmman meeting. We look forward to having you with us.','You have been invited to a TEDxAmman meeting. Please review the details below and respond to your Google Calendar invitation.');
 FOREACH person IN ARRAY o.member_ids LOOP FOREACH channel IN ARRAY ARRAY['email','whatsapp']::text[] LOOP
  IF sponsor_meeting_channel_eligible('calendar',e.id,e.version,person,channel) THEN SELECT name INTO member_name FROM sponsor_members WHERE admin_id=person;INSERT INTO sponsor_notifications(event_key,recipient_id,channel,kind,entity_type,entity_id,entity_version,body) VALUES('team-invite:'||o.id,person,channel,'meeting_invited','calendar',e.id,e.version,'Hello '||split_part(member_name,' ',1)||E',\n\n'||body||E'\n\nhttps://tedxamman.org/admin/sponsorship\nTEDxAmman Management Team') ON CONFLICT DO NOTHING;END IF;
 END LOOP;END LOOP;
 UPDATE sponsor_calendar_team_updates SET status='UPDATED',lease=NULL,lease_until=NULL,error_code=NULL,updated_at=now() WHERE id=o.id;UPDATE sponsor_calendar_state SET next_sync_at=now() WHERE id=true;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(o.admin_id,'SPONSORSHIP_TEAM_INVITATIONS_UPDATED','SPONSORSHIP_CALENDAR',e.id::text,jsonb_build_object('operation',o.id,'members',o.member_ids),'Google attendee update confirmed; calendar participants, eligible new-member messages and audit committed atomically');RETURN true;
END $$;
ALTER FUNCTION public.sponsor_calendar_action(uuid,uuid,text,jsonb) RENAME TO sponsor_calendar_action_before_meeting_actions;
CREATE FUNCTION public.sponsor_calendar_action(p_admin uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF p_action='calendar_invite_team' THEN RETURN sponsor_calendar_invite_team(p_admin,p_request,p_data);END IF;
 IF p_action='calendar_remind_now' THEN RETURN sponsor_meeting_remind_now(p_admin,p_request,p_data);END IF;
 RETURN sponsor_calendar_action_before_meeting_actions(p_admin,p_request,p_action,p_data);
END $$;
ALTER FUNCTION public.sponsor_dashboard(uuid) RENAME TO sponsor_dashboard_before_meeting_actions;
CREATE FUNCTION public.sponsor_dashboard(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE result jsonb;BEGIN
 result:=sponsor_dashboard_before_meeting_actions(p_admin);
 result:=jsonb_set(result,'{members}',(SELECT coalesce(jsonb_agg(m||jsonb_build_object('whatsapp_available',EXISTS(SELECT 1 FROM sponsor_members sm JOIN whatsapp_contacts c ON c.id=sm.whatsapp_contact_id WHERE sm.admin_id=(m->>'admin_id')::uuid AND c.phone IS NOT NULL AND NOT c.opted_out AND c.reminders_enabled AND c.hold_reason=''))),'[]') FROM jsonb_array_elements(result->'members')m));
 RETURN result||jsonb_build_object('meeting_tools',jsonb_build_object('team_updates',(SELECT coalesce(jsonb_agg(row),'[]') FROM(SELECT o.id,o.calendar_event_id,o.member_ids,o.status,o.error_code,o.created_at,o.updated_at FROM sponsor_calendar_team_updates o WHERE o.created_at>now()-interval '30 days' ORDER BY o.created_at DESC LIMIT 50)row),'deliveries',(SELECT coalesce(jsonb_agg(row),'[]') FROM(SELECT n.id,n.entity_type,n.entity_id,n.recipient_id,n.channel,n.kind,n.created_at,coalesce(e.completed_at,w.finished_at) completed_at,coalesce(e.status,w.status,n.status) status FROM sponsor_notifications n LEFT JOIN email_delivery_jobs e ON e.id=n.email_job_id LEFT JOIN whatsapp_messages w ON w.id=n.whatsapp_message_id WHERE n.entity_type IN('calendar','meeting') AND(sponsor_is_management(p_admin) OR n.recipient_id=p_admin) ORDER BY n.created_at DESC LIMIT 200)row)));
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_calendar_commit(p_lease uuid,p_events jsonb,p_from timestamptz,p_to timestamptz,p_scanned integer,p_error text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE s sponsor_calendar_state;e jsonb;r sponsor_calendar_events;old_r sponsor_calendar_events;seen text[]:=ARRAY[]::text[];participants uuid[];changed boolean;new_record boolean;body text;changed_count integer:=0;retired integer:=0;has_duplicate boolean;BEGIN
 SELECT * INTO s FROM sponsor_calendar_state WHERE id=true FOR UPDATE;
 IF s.lease IS DISTINCT FROM p_lease OR s.lease_until<=now() OR NOT s.enabled THEN RAISE EXCEPTION 'Calendar lease expired' USING ERRCODE='40001';END IF;
 IF p_error IS NOT NULL THEN
  UPDATE sponsor_calendar_state SET error_code=CASE WHEN p_error IN ('AUTH_REQUIRED','CALENDAR_ACCESS','RATE_LIMITED','GOOGLE_UNAVAILABLE','INVALID_RESPONSE','CALENDAR_TOO_LARGE','SAVE_FAILED','SYNC_FAILED') THEN p_error ELSE 'SYNC_FAILED' END,lease=NULL,lease_until=NULL WHERE id=true;
  RETURN jsonb_build_object('error',p_error);
 END IF;
 IF jsonb_typeof(p_events)<>'array' OR jsonb_array_length(p_events)>2000 OR p_from IS NULL OR p_to IS NULL OR p_to<=p_from OR p_scanned<jsonb_array_length(p_events) THEN RAISE EXCEPTION 'Invalid complete calendar snapshot' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(44001);
 FOR e IN SELECT value FROM jsonb_array_elements(p_events) LOOP
  SELECT coalesce(array_agg(DISTINCT x::uuid ORDER BY x::uuid),ARRAY[]::uuid[]) INTO participants FROM jsonb_array_elements_text(e->'participant_ids') x;
  IF cardinality(participants) NOT BETWEEN 0 AND 25 OR EXISTS(SELECT 1 FROM unnest(participants) x WHERE NOT EXISTS(SELECT 1 FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.admin_id=x AND m.active AND a.status='active')) THEN RAISE EXCEPTION 'Invalid calendar invitees' USING ERRCODE='22023';END IF;
  seen:=array_append(seen,e->>'event_id');SELECT * INTO r FROM sponsor_calendar_events WHERE (event_id=e->>'event_id' AND calendar_id=coalesce(e->>'calendar_id','communication@tedxamman.org')) OR provider_key=e->>'provider_key' FOR UPDATE;new_record:=NOT FOUND;old_r:=r;
  IF new_record THEN
   has_duplicate:=EXISTS(SELECT 1 FROM sponsor_meetings m WHERE m.status='scheduled' AND m.starts_at=(e->>'starts_at')::timestamptz AND (lower(trim(m.title))=lower(trim(e->>'title')) OR m.participant_ids&&participants));
   INSERT INTO sponsor_calendar_events(calendar_id,provider_key,all_day,team_invites_allowed,guest_hashes,event_id,title,starts_at,ends_at,location,meeting_url,google_url,agenda,participant_ids,responses,suggested_sponsor_id,sponsor_id,review_state,match_reason)
   VALUES(coalesce(e->>'calendar_id','communication@tedxamman.org'),e->>'provider_key',coalesce((e->>'all_day')::boolean,false),(e->>'team_invites_allowed')::boolean,ARRAY(SELECT jsonb_array_elements_text(coalesce(e->'guest_hashes','[]'))),e->>'event_id',left(e->>'title',300),(e->>'starts_at')::timestamptz,(e->>'ends_at')::timestamptz,left(e->>'location',1000),left(e->>'meeting_url',1000),left(e->>'google_url',1000),left(e->>'agenda',2000),participants,e->'responses',(e->>'suggested_sponsor_id')::uuid,(e->>'suggested_sponsor_id')::uuid,CASE WHEN e->>'suggested_sponsor_id' IS NOT NULL AND coalesce((e->>'auto_link')::boolean,true) AND NOT has_duplicate THEN 'approved' ELSE 'review' END,CASE WHEN has_duplicate THEN 'Possible existing workspace meeting — review before reminders' ELSE left(e->>'match_reason',300) END) RETURNING * INTO r;
   changed_count:=changed_count+1;
  ELSE
   changed:=r.title IS DISTINCT FROM e->>'title' OR r.starts_at IS DISTINCT FROM (e->>'starts_at')::timestamptz OR r.ends_at IS DISTINCT FROM (e->>'ends_at')::timestamptz OR r.participant_ids IS DISTINCT FROM participants OR r.location IS DISTINCT FROM e->>'location' OR r.meeting_url IS DISTINCT FROM e->>'meeting_url' OR r.google_url IS DISTINCT FROM e->>'google_url' OR r.agenda IS DISTINCT FROM e->>'agenda' OR r.status<>'scheduled';
   UPDATE sponsor_calendar_events SET calendar_id=coalesce(e->>'calendar_id','communication@tedxamman.org'),event_id=e->>'event_id',provider_key=e->>'provider_key',all_day=coalesce((e->>'all_day')::boolean,false),team_invites_allowed=(e->>'team_invites_allowed')::boolean,guest_hashes=ARRAY(SELECT jsonb_array_elements_text(coalesce(e->'guest_hashes','[]'))),title=left(e->>'title',300),starts_at=(e->>'starts_at')::timestamptz,ends_at=(e->>'ends_at')::timestamptz,location=left(e->>'location',1000),meeting_url=left(e->>'meeting_url',1000),google_url=left(e->>'google_url',1000),agenda=left(e->>'agenda',2000),participant_ids=participants,responses=e->'responses',status='scheduled',last_seen_at=now(),version=version+CASE WHEN changed THEN 1 ELSE 0 END,updated_at=CASE WHEN changed THEN now() ELSE updated_at END WHERE id=r.id RETURNING * INTO r;
   IF changed THEN changed_count:=changed_count+1;
    IF r.review_state='approved' AND r.starts_at>now() AND (r.title IS DISTINCT FROM old_r.title OR r.starts_at<>old_r.starts_at OR r.ends_at<>old_r.ends_at OR r.location<>old_r.location OR r.meeting_url<>old_r.meeting_url OR r.participant_ids<>old_r.participant_ids OR old_r.status='cancelled') THEN
     body:='Google Calendar updated: '||r.title||E'\nWhen: '||to_char(r.starts_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||E' (Amman)\n'||r.location||E'\n'||r.meeting_url;
     PERFORM sponsor_emit('calendar:update:'||r.id||':'||r.version,'meeting_updated','calendar',r.id,r.version,body,r.participant_ids);
    END IF;
   END IF;
  END IF;
 END LOOP;
 -- Retire missing events only after ALL Google pages succeeded. Also covers moved,
 -- private, deleted, unsupported and removed-team events without retaining raw data.
 FOR r IN SELECT * FROM sponsor_calendar_events WHERE status='scheduled' AND ends_at>p_from AND starts_at<p_to AND NOT(event_id=ANY(seen)) FOR UPDATE LOOP
  UPDATE sponsor_calendar_events SET status='cancelled',version=version+1,updated_at=now() WHERE id=r.id RETURNING * INTO r;retired:=retired+1;
  -- Generic retirement notice avoids disclosing new private calendar details.
  IF r.review_state='approved' AND r.starts_at>now() THEN PERFORM sponsor_emit('calendar:cancel:'||r.id||':'||r.version,'meeting_cancelled','calendar',r.id,r.version,'A sponsorship calendar meeting was removed or is no longer available. Please check the communication calendar before attending.',r.participant_ids);END IF;
 END LOOP;
 UPDATE sponsor_calendar_state SET last_success_at=now(),error_code=NULL,scanned=p_scanned,matched=jsonb_array_length(p_events),lease=NULL,lease_until=NULL,updated_at=now() WHERE id=true;
 IF changed_count>0 OR retired>0 THEN INSERT INTO audit_logs(action,entity_type,entity_id,new_value_json,reason) VALUES('SPONSORSHIP_CALENDAR_SYNC','SPONSORSHIP_CALENDAR','communication@tedxamman.org',jsonb_build_object('changed',changed_count,'retired',retired,'matched',jsonb_array_length(p_events)),'Complete read-only Google snapshot; meeting changes and notification intents committed atomically');END IF;
 RETURN jsonb_build_object('changed',changed_count,'retired',retired,'matched',jsonb_array_length(p_events));
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_calendar_schedule(p_admin uuid,p_request uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior sponsor_calendar_operations;o sponsor_calendar_operations;ids uuid[];person uuid;guest jsonb;recipients jsonb;start_time timestamptz;end_time timestamptz;newid uuid:=gen_random_uuid();BEGIN
 PERFORM sponsor_require_member(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,49));PERFORM pg_advisory_xact_lock(44001);
 SELECT * INTO prior FROM sponsor_calendar_operations WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN jsonb_build_object('id',prior.id,'status',prior.status,'replayed',true);END IF;
 IF NOT EXISTS(SELECT 1 FROM sponsor_calendar_state WHERE id=true AND enabled AND error_code IS NULL AND last_success_at>now()-interval '15 minutes') THEN RAISE EXCEPTION 'Refresh calendar connection before scheduling' USING ERRCODE='55000';END IF;
 IF NOT EXISTS(SELECT 1 FROM sponsor_accounts WHERE id=(p_data->>'sponsor_id')::uuid) OR length(trim(coalesce(p_data->>'title',''))) NOT BETWEEN 3 AND 200 OR p_data->>'title' ~ E'[\r\n]' THEN RAISE EXCEPTION 'Sponsor and meeting title required' USING ERRCODE='22023';END IF;
 start_time:=(p_data->>'starts_at')::timestamptz;end_time:=(p_data->>'ends_at')::timestamptz;
 IF start_time IS NULL OR end_time IS NULL OR start_time<now()+interval '10 minutes' OR start_time>now()+interval '365 days' OR end_time<=start_time OR end_time>start_time+interval '8 hours' THEN RAISE EXCEPTION 'Invalid meeting times' USING ERRCODE='22023';END IF;
 SELECT array_agg(DISTINCT x::uuid ORDER BY x::uuid) INTO ids FROM jsonb_array_elements_text(p_data->'participant_ids') x;
 IF coalesce(cardinality(ids),0) NOT BETWEEN 1 AND 25 THEN RAISE EXCEPTION 'Select team attendees' USING ERRCODE='22023';END IF;
 FOREACH person IN ARRAY ids LOOP PERFORM sponsor_require_member(person);END LOOP;
 IF jsonb_typeof(p_data->'guests') IS DISTINCT FROM 'array' OR jsonb_array_length(p_data->'guests') NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Add one to five sponsor contacts' USING ERRCODE='22023';END IF;
 FOR guest IN SELECT value FROM jsonb_array_elements(p_data->'guests') LOOP
  IF coalesce(guest->>'email','') !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+[.][^[:space:]@,;<>]+$' OR length(guest->>'email')>254 OR length(trim(coalesce(guest->>'name',''))) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Valid sponsor name and email required' USING ERRCODE='22023';END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM sponsor_meetings m WHERE m.status='scheduled' AND m.starts_at<end_time AND m.ends_at>start_time AND m.participant_ids&&ids) OR EXISTS(SELECT 1 FROM sponsor_calendar_events e WHERE e.status='scheduled' AND e.review_state<>'ignored' AND e.starts_at<end_time AND e.ends_at>start_time AND EXISTS(SELECT 1 FROM unnest(ids) x WHERE x=ANY(e.participant_ids) AND e.responses->>x::text IS DISTINCT FROM 'declined')) OR EXISTS(SELECT 1 FROM sponsor_calendar_operations x WHERE x.status IN ('QUEUED','CREATING','REVIEW') AND x.starts_at<end_time AND x.ends_at>start_time AND x.participant_ids&&ids) THEN RAISE EXCEPTION 'A selected attendee has a conflicting meeting' USING ERRCODE='23P01';END IF;
 IF (SELECT count(*) FROM sponsor_calendar_operations WHERE admin_id=p_admin AND created_at>now()-interval '24 hours')>=20 OR (SELECT count(*) FROM sponsor_calendar_operations WHERE created_at>now()-interval '24 hours')>=80 THEN RAISE EXCEPTION 'Meeting scheduling limit reached' USING ERRCODE='54000';END IF;
 SELECT jsonb_agg(jsonb_build_object('email',email,'name',name) ORDER BY email) INTO recipients FROM(SELECT DISTINCT ON(email) email,name FROM(SELECT lower(m.email) email,m.name FROM sponsor_members m WHERE m.admin_id=ANY(ids) UNION ALL SELECT lower(trim(g->>'email')),trim(g->>'name') FROM jsonb_array_elements(p_data->'guests') g) all_guests ORDER BY email) unique_guests;
 INSERT INTO sponsor_calendar_operations(id,request_id,admin_id,sponsor_id,title,starts_at,ends_at,location,agenda,participant_ids,attendees,input,google_event_id) VALUES(newid,p_request,p_admin,(p_data->>'sponsor_id')::uuid,trim(p_data->>'title'),start_time,end_time,left(coalesce(p_data->>'location',''),1000),left(coalesce(p_data->>'agenda',''),4000),ids,recipients,p_data,replace(newid::text,'-','')) RETURNING * INTO o;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'SPONSORSHIP_GOOGLE_MEETING_REQUESTED','SPONSORSHIP_CALENDAR_OPERATION',o.id::text,jsonb_build_object('request',p_request,'sponsor',o.sponsor_id,'attendees',ids,'guest_count',jsonb_array_length(p_data->'guests')),'Meeting creation and recipient snapshot committed with audit; invitations sent only by hosted dispatcher');
 RETURN jsonb_build_object('id',o.id,'status',o.status,'replayed',false);
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_calendar_finish_operation(p_id uuid,p_lease uuid,p_event jsonb,p_batch uuid,p_items jsonb,p_error text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE o sponsor_calendar_operations;created_event uuid;item jsonb;BEGIN
 SELECT * INTO STRICT o FROM sponsor_calendar_operations WHERE id=p_id FOR UPDATE;IF o.status='CREATED' THEN RETURN true;END IF;
 IF o.status<>'CREATING' OR o.lease IS DISTINCT FROM p_lease OR o.lease_until<=now() THEN RAISE EXCEPTION 'Scheduling lease expired' USING ERRCODE='40001';END IF;
 IF p_error IS NOT NULL THEN
  UPDATE sponsor_calendar_operations SET status=CASE WHEN p_error IN ('OWNERSHIP_MISMATCH','MEET_CREATION_FAILED','GOOGLE_REJECTED') OR attempts>=5 THEN 'REVIEW' ELSE 'QUEUED' END,error_code=CASE WHEN p_error IN ('OWNERSHIP_MISMATCH','MEET_CREATION_FAILED','GOOGLE_REJECTED','AUTH_REQUIRED','GOOGLE_UNAVAILABLE','MEET_PENDING') THEN p_error ELSE 'GOOGLE_UNAVAILABLE' END,lease=NULL,lease_until=NULL,next_attempt_at=now()+interval '1 minute',updated_at=now() WHERE id=o.id;INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('SPONSORSHIP_MEETING_PROVIDER_PENDING','SPONSORSHIP_CALENDAR_OPERATION',o.id::text,'Provider result requires bounded deterministic-event recovery; no invitation email enqueued');RETURN false;
 END IF;
 IF p_event->>'event_id' IS DISTINCT FROM o.google_event_id OR p_event->>'meeting_url' NOT LIKE 'https://meet.google.com/%' OR jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 OR (SELECT count(DISTINCT x->>'recipient') FROM jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items) THEN RAISE EXCEPTION 'Confirmed Google Meet and encrypted invitations required' USING ERRCODE='22023';END IF;
 INSERT INTO sponsor_calendar_events(event_id,calendar_id,provider_key,title,starts_at,ends_at,location,meeting_url,google_url,agenda,participant_ids,responses,sponsor_id,suggested_sponsor_id,review_state,reviewed_by,match_reason,guest_hashes)
 VALUES(o.google_event_id,'communication@tedxamman.org',p_event->>'provider_key',p_event->>'title',(p_event->>'starts_at')::timestamptz,(p_event->>'ends_at')::timestamptz,coalesce(p_event->>'location',''),p_event->>'meeting_url',p_event->>'google_url',coalesce(p_event->>'agenda',''),ARRAY(SELECT jsonb_array_elements_text(p_event->'participant_ids'))::uuid[],p_event->'responses',o.sponsor_id,o.sponsor_id,'approved',o.admin_id,'Scheduled from sponsorship workspace',ARRAY(SELECT jsonb_array_elements_text(p_event->'guest_hashes')))
 ON CONFLICT(calendar_id,event_id) DO UPDATE SET sponsor_id=excluded.sponsor_id,review_state='approved',reviewed_by=excluded.reviewed_by,match_reason=excluded.match_reason RETURNING id INTO created_event;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload) VALUES(p_batch,o.id,o.admin_id,o.id::text,'TEDxAmman meeting invitation: '||o.title,'SPONSORSHIP_MEETING_INVITATION',p_items->0->'payload');
 FOR item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(o.attendees) a WHERE a->>'email'=item->>'recipient') OR item->'payload'->>'version'<>'1' OR item->'payload'->>'ciphertext' IS NULL THEN RAISE EXCEPTION 'Unapproved invitation recipient or payload' USING ERRCODE='22023';END IF;
  INSERT INTO email_delivery_jobs(batch_id,recipient,payload,context) VALUES(p_batch,item->>'recipient',item->'payload',jsonb_build_object('kind','SPONSORSHIP_MEETING_INVITATION','operationId',o.id));
 END LOOP;
 UPDATE sponsor_calendar_operations SET status='CREATED',calendar_event_id=created_event,email_batch_id=p_batch,error_code=NULL,lease=NULL,lease_until=NULL,updated_at=now() WHERE id=o.id;
 UPDATE sponsor_calendar_state SET next_sync_at=now() WHERE id=true;
 INSERT INTO sponsor_activities(sponsor_id,actor_id,kind,summary) VALUES(o.sponsor_id,o.admin_id,'meeting_scheduled','Google Meet scheduled: '||o.title);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(o.admin_id,'SPONSORSHIP_GOOGLE_MEETING_CREATED','SPONSORSHIP_CALENDAR_OPERATION',o.id::text,'Deterministic Google event confirmed; approved calendar link, branded encrypted invitations and audit committed atomically');RETURN true;
END $$;
-- Pending attendee additions reserve their selected members' time too.
CREATE FUNCTION public.sponsor_check_pending_invites(p_start timestamptz,p_end timestamptz,p_ids uuid[]) RETURNS void LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM sponsor_calendar_team_updates u JOIN sponsor_calendar_events e ON e.id=u.calendar_event_id WHERE u.status IN('QUEUED','UPDATING') AND e.status='scheduled' AND e.starts_at<p_end AND e.ends_at>p_start AND u.member_ids&&p_ids) THEN RAISE EXCEPTION 'A selected attendee has a pending calendar invitation at this time' USING ERRCODE='23P01';END IF;
END $$;
ALTER FUNCTION public.sponsor_calendar_schedule(uuid,uuid,jsonb) RENAME TO sponsor_calendar_schedule_before_meeting_actions;
CREATE FUNCTION public.sponsor_calendar_schedule(p_admin uuid,p_request uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(44001);
 IF NOT EXISTS(SELECT 1 FROM sponsor_calendar_operations WHERE request_id=p_request) THEN PERFORM sponsor_check_pending_invites((p_data->>'starts_at')::timestamptz,(p_data->>'ends_at')::timestamptz,ARRAY(SELECT jsonb_array_elements_text(p_data->'participant_ids'))::uuid[]);END IF;
 RETURN sponsor_calendar_schedule_before_meeting_actions(p_admin,p_request,p_data);
END $$;
ALTER FUNCTION public.sponsor_mutate(uuid,uuid,text,jsonb) RENAME TO sponsor_mutate_before_meeting_actions;
CREATE FUNCTION public.sponsor_mutate(p_admin uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF p_action='meeting' AND coalesce(p_data->'fields'->>'status','scheduled')='scheduled' AND NOT EXISTS(SELECT 1 FROM sponsor_requests WHERE request_id=p_request) THEN PERFORM pg_advisory_xact_lock(44001);PERFORM sponsor_check_pending_invites((p_data->'fields'->>'starts_at')::timestamptz,(p_data->'fields'->>'ends_at')::timestamptz,ARRAY(SELECT jsonb_array_elements_text(p_data->'fields'->'participant_ids'))::uuid[]);END IF;
 RETURN sponsor_mutate_before_meeting_actions(p_admin,p_request,p_action,p_data);
END $$;
DO $$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND(p.proname LIKE 'sponsor_calendar_%' OR p.proname LIKE 'sponsor_meeting_%' OR p.proname LIKE 'sponsor_notification_eligible%' OR p.proname IN('sponsor_dashboard','sponsor_dashboard_before_meeting_actions','sponsor_mutate','sponsor_mutate_before_meeting_actions','sponsor_check_pending_invites')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);END LOOP;END $$;
COMMIT;
