-- Apply after phase 47. Hosted scheduling, expanded calendar sync, morning reminders.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE sponsor_calendar_state ADD COLUMN reminder_morning boolean NOT NULL DEFAULT true,ADD COLUMN morning_hour integer NOT NULL DEFAULT 9 CHECK(morning_hour BETWEEN 5 AND 11);
UPDATE sponsor_calendar_state SET reminder_24h=false,reminder_15m=false,reminder_1h=true,next_sync_at=now() WHERE id=true;
ALTER TABLE sponsor_calendar_events ADD COLUMN calendar_id text NOT NULL DEFAULT 'communication@tedxamman.org' CHECK(calendar_id IN ('communication@tedxamman.org','a.alnazer@tedxamman.org')),ADD COLUMN provider_key text UNIQUE,ADD COLUMN all_day boolean NOT NULL DEFAULT false,ADD COLUMN guest_hashes text[] NOT NULL DEFAULT ARRAY[]::text[];
ALTER TABLE sponsor_calendar_events DROP CONSTRAINT sponsor_calendar_events_event_id_key;
ALTER TABLE sponsor_calendar_events ADD CONSTRAINT sponsor_calendar_source_event_unique UNIQUE(calendar_id,event_id);
DO $$ DECLARE r record;BEGIN FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='sponsor_calendar_events'::regclass AND contype='c' AND (pg_get_constraintdef(oid) LIKE '%ends_at%' OR pg_get_constraintdef(oid) LIKE '%cardinality%') LOOP EXECUTE format('ALTER TABLE sponsor_calendar_events DROP CONSTRAINT %I',r.conname);END LOOP;END $$;
ALTER TABLE sponsor_calendar_events ADD CONSTRAINT sponsor_calendar_duration CHECK(ends_at>starts_at AND(ends_at<=starts_at+interval '8 hours' OR all_day AND ends_at<=starts_at+interval '7 days')),ADD CONSTRAINT sponsor_calendar_invitee_count CHECK(cardinality(participant_ids) BETWEEN 0 AND 8);
CREATE OR REPLACE FUNCTION public.sponsor_calendar_claim() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE s sponsor_calendar_state;token uuid:=gen_random_uuid();BEGIN
 SELECT * INTO s FROM sponsor_calendar_state WHERE id=true FOR UPDATE;
 IF NOT s.enabled OR s.next_sync_at>now() OR s.lease_until>now() THEN RETURN NULL;END IF;
 UPDATE sponsor_calendar_state SET lease=token,lease_until=now()+interval '2 minutes',last_attempt_at=now(),next_sync_at=now()+interval '5 minutes' WHERE id=true;
 RETURN jsonb_build_object('lease',token,'calendar_id',s.calendar_id,'calendar_ids',jsonb_build_array('communication@tedxamman.org','a.alnazer@tedxamman.org'),
 'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('admin_id',m.admin_id,'email',m.email,'role',a.role)),'[]') FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.active AND a.status='active' AND (sponsor_is_management(a.id) OR (a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[]))),
 'sponsors',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'contact_email',contact_email,'company_name',company_name)),'[]') FROM sponsor_accounts));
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
  IF cardinality(participants) NOT BETWEEN 0 AND 8 OR EXISTS(SELECT 1 FROM unnest(participants) x WHERE NOT EXISTS(SELECT 1 FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.admin_id=x AND m.active AND a.status='active')) THEN RAISE EXCEPTION 'Invalid calendar invitees' USING ERRCODE='22023';END IF;
  seen:=array_append(seen,e->>'event_id');SELECT * INTO r FROM sponsor_calendar_events WHERE (event_id=e->>'event_id' AND calendar_id=coalesce(e->>'calendar_id','communication@tedxamman.org')) OR provider_key=e->>'provider_key' FOR UPDATE;new_record:=NOT FOUND;old_r:=r;
  IF new_record THEN
   has_duplicate:=EXISTS(SELECT 1 FROM sponsor_meetings m WHERE m.status='scheduled' AND m.starts_at=(e->>'starts_at')::timestamptz AND (lower(trim(m.title))=lower(trim(e->>'title')) OR m.participant_ids&&participants));
   INSERT INTO sponsor_calendar_events(calendar_id,provider_key,all_day,guest_hashes,event_id,title,starts_at,ends_at,location,meeting_url,google_url,agenda,participant_ids,responses,suggested_sponsor_id,sponsor_id,review_state,match_reason)
   VALUES(coalesce(e->>'calendar_id','communication@tedxamman.org'),e->>'provider_key',coalesce((e->>'all_day')::boolean,false),ARRAY(SELECT jsonb_array_elements_text(coalesce(e->'guest_hashes','[]'))),e->>'event_id',left(e->>'title',300),(e->>'starts_at')::timestamptz,(e->>'ends_at')::timestamptz,left(e->>'location',1000),left(e->>'meeting_url',1000),left(e->>'google_url',1000),left(e->>'agenda',2000),participants,e->'responses',(e->>'suggested_sponsor_id')::uuid,(e->>'suggested_sponsor_id')::uuid,CASE WHEN e->>'suggested_sponsor_id' IS NOT NULL AND coalesce((e->>'auto_link')::boolean,true) AND NOT has_duplicate THEN 'approved' ELSE 'review' END,CASE WHEN has_duplicate THEN 'Possible existing workspace meeting — review before reminders' ELSE left(e->>'match_reason',300) END) RETURNING * INTO r;
   changed_count:=changed_count+1;
  ELSE
   changed:=r.title IS DISTINCT FROM e->>'title' OR r.starts_at IS DISTINCT FROM (e->>'starts_at')::timestamptz OR r.ends_at IS DISTINCT FROM (e->>'ends_at')::timestamptz OR r.participant_ids IS DISTINCT FROM participants OR r.location IS DISTINCT FROM e->>'location' OR r.meeting_url IS DISTINCT FROM e->>'meeting_url' OR r.google_url IS DISTINCT FROM e->>'google_url' OR r.agenda IS DISTINCT FROM e->>'agenda' OR r.status<>'scheduled';
   UPDATE sponsor_calendar_events SET calendar_id=coalesce(e->>'calendar_id','communication@tedxamman.org'),event_id=e->>'event_id',provider_key=e->>'provider_key',all_day=coalesce((e->>'all_day')::boolean,false),guest_hashes=ARRAY(SELECT jsonb_array_elements_text(coalesce(e->'guest_hashes','[]'))),title=left(e->>'title',300),starts_at=(e->>'starts_at')::timestamptz,ends_at=(e->>'ends_at')::timestamptz,location=left(e->>'location',1000),meeting_url=left(e->>'meeting_url',1000),google_url=left(e->>'google_url',1000),agenda=left(e->>'agenda',2000),participant_ids=participants,responses=e->'responses',status='scheduled',last_seen_at=now(),version=version+CASE WHEN changed THEN 1 ELSE 0 END,updated_at=CASE WHEN changed THEN now() ELSE updated_at END WHERE id=r.id RETURNING * INTO r;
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

CREATE OR REPLACE FUNCTION public.sponsor_emit(p_key text,p_kind text,p_entity text,p_id uuid,p_version integer,p_body text,p_recipients uuid[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 INSERT INTO sponsor_notifications(event_key,recipient_id,channel,kind,entity_type,entity_id,entity_version,body)
 SELECT p_key,m.admin_id,c.channel,p_kind,p_entity,p_id,p_version,left(replace(p_body,'{{first_name}}',split_part(m.name,' ',1)),3900)||E'\n\nhttps://tedxamman.org/admin/sponsorship\nTEDxAmman Management Team' FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id CROSS JOIN (VALUES('email'),('whatsapp')) c(channel) CROSS JOIN sponsor_settings s
 WHERE m.admin_id=ANY(p_recipients) AND m.active AND a.status='active' AND s.enabled AND
 ((c.channel='email' AND m.email_enabled AND s.email_enabled) OR (c.channel='whatsapp' AND m.whatsapp_enabled AND s.whatsapp_enabled AND m.whatsapp_contact_id IS NOT NULL AND p_kind IN ('meeting_updated','meeting_cancelled','meeting_24h','meeting_1h','meeting_15m','meeting_morning','task_due','followup_due','weekly_report')))
 ON CONFLICT(event_key,recipient_id,channel) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n sponsor_notifications;m sponsor_members;a admin_users;s sponsor_settings;c sponsor_calendar_state;r sponsor_calendar_events;BEGIN
 SELECT * INTO n FROM sponsor_notifications WHERE id=p_id;
 IF n.entity_type IS DISTINCT FROM 'calendar' THEN RETURN sponsor_notification_eligible_before_calendar(p_id);END IF;
 SELECT * INTO m FROM sponsor_members WHERE admin_id=n.recipient_id;SELECT * INTO a FROM admin_users WHERE id=n.recipient_id;SELECT * INTO s FROM sponsor_settings WHERE id=true;SELECT * INTO c FROM sponsor_calendar_state WHERE id=true;SELECT * INTO r FROM sponsor_calendar_events WHERE id=n.entity_id;
 IF m.admin_id IS NULL OR a.id IS NULL OR NOT m.active OR a.status<>'active' OR NOT(sponsor_is_management(a.id) OR(a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[])) OR NOT s.enabled OR NOT c.enabled OR c.last_success_at IS NULL OR c.last_success_at<now()-interval '15 minutes' OR c.error_code IS NOT NULL OR r.id IS NULL OR r.version<>n.entity_version OR r.review_state<>'approved' OR n.created_at<now()-interval '24 hours' THEN RETURN false;END IF;
 IF NOT m.admin_id=ANY(r.participant_ids) OR r.responses->>m.admin_id::text='declined' THEN RETURN false;END IF;
 IF n.channel='email' AND (NOT m.email_enabled OR NOT s.email_enabled) THEN RETURN false;END IF;
 IF n.channel='whatsapp' AND (NOT m.whatsapp_enabled OR NOT s.whatsapp_enabled OR NOT EXISTS(SELECT 1 FROM whatsapp_contacts x WHERE x.id=m.whatsapp_contact_id AND x.phone IS NOT NULL AND NOT x.opted_out AND x.hold_reason='')) THEN RETURN false;END IF;
 IF n.kind='meeting_cancelled' THEN RETURN r.status='cancelled';END IF;
 IF r.status<>'scheduled' OR r.starts_at<=now() THEN RETURN false;END IF;
 IF r.all_day THEN RETURN false;END IF;
 IF n.kind='meeting_morning' AND EXISTS(SELECT 1 FROM sponsor_notifications old LEFT JOIN email_delivery_jobs ej ON ej.id=old.email_job_id LEFT JOIN whatsapp_messages wm ON wm.id=old.whatsapp_message_id WHERE old.entity_type='calendar' AND old.entity_id=r.id AND old.entity_version=r.version AND old.recipient_id=n.recipient_id AND old.channel=n.channel AND old.kind='meeting_24h' AND (old.created_at AT TIME ZONE 'Asia/Amman')::date=(now() AT TIME ZONE 'Asia/Amman')::date AND coalesce(ej.status,wm.status)='SENT') THEN RETURN false;END IF;
 IF n.kind='meeting_morning' THEN RETURN c.reminder_morning AND (r.starts_at AT TIME ZONE 'Asia/Amman')::date=(now() AT TIME ZONE 'Asia/Amman')::date AND extract(hour from now() AT TIME ZONE 'Asia/Amman')>=c.morning_hour AND r.starts_at>now()+interval '1 hour';END IF;
 IF n.kind='meeting_24h' THEN RETURN c.reminder_24h AND (NOT c.reminder_1h OR r.starts_at>now()+interval '1 hour') AND (NOT c.reminder_15m OR r.starts_at>now()+interval '15 minutes');END IF;
 IF n.kind='meeting_1h' THEN RETURN c.reminder_1h AND (NOT c.reminder_15m OR r.starts_at>now()+interval '15 minutes');END IF;
 IF n.kind='meeting_15m' THEN RETURN c.reminder_15m;END IF;
 RETURN n.kind='meeting_updated';
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_notification_tick() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE s sponsor_calendar_state;r sponsor_calendar_events;slot text;ids uuid[];body text;company text;k text;BEGIN
 PERFORM pg_advisory_xact_lock(44003);SELECT * INTO s FROM sponsor_calendar_state WHERE id=true;
 -- Resume only intents that never acquired any delivery job. Sent/uncertain
 -- deliveries are never retried by calendar recovery.
 UPDATE sponsor_notifications SET status='PENDING' WHERE entity_type='calendar' AND status='SKIPPED' AND email_job_id IS NULL AND whatsapp_message_id IS NULL AND sponsor_notification_eligible(id);
 IF s.enabled AND s.error_code IS NULL AND s.last_success_at>now()-interval '15 minutes' THEN
  FOR r IN SELECT * FROM sponsor_calendar_events WHERE review_state='approved' AND status='scheduled' AND NOT all_day AND starts_at>now() AND starts_at<=now()+interval '24 hours' LOOP
   slot:=CASE WHEN s.reminder_15m AND r.starts_at<=now()+interval '15 minutes' THEN '15m' WHEN s.reminder_1h AND r.starts_at<=now()+interval '1 hour' THEN '1h' WHEN s.reminder_morning AND (r.starts_at AT TIME ZONE 'Asia/Amman')::date=(now() AT TIME ZONE 'Asia/Amman')::date AND extract(hour from now() AT TIME ZONE 'Asia/Amman')>=s.morning_hour THEN 'morning' WHEN s.reminder_24h THEN '24h' ELSE NULL END;
   IF slot IS NULL THEN CONTINUE;END IF;
   SELECT array_agg(x) INTO ids FROM unnest(r.participant_ids) x WHERE r.responses->>x::text IS DISTINCT FROM 'declined';
   SELECT company_name INTO company FROM sponsor_accounts WHERE id=r.sponsor_id;
   body:='Hello {{first_name}},'||CASE WHEN slot='morning' THEN E'\n\nA kind reminder about your TEDxAmman sponsorship meeting today. Thank you for setting aside the time.' ELSE E'\n\nA kind reminder that your TEDxAmman sponsorship meeting begins in one hour. We look forward to having you with us.' END||E'\n\n'||r.title||CASE WHEN company IS NOT NULL THEN E'\nSponsor: '||company ELSE '' END||E'\nWhen: '||to_char(r.starts_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||'–'||to_char(r.ends_at AT TIME ZONE 'Asia/Amman','HH24:MI')||E' (Amman)\n'||CASE WHEN r.location<>'' THEN 'Location: '||r.location ELSE 'Location: please check the calendar invitation' END||CASE WHEN r.meeting_url<>'' THEN E'\nJoin: '||r.meeting_url ELSE '' END||E'\n\nPlease take a moment to review the agenda and bring any updates or questions. If your availability has changed, please update your RSVP or let us know.';
   k:='calendar:reminder:'||r.id||':'||r.version||':'||slot;
   PERFORM sponsor_emit(k,'meeting_'||slot,'calendar',r.id,r.version,body,ids);
    IF slot='morning' THEN UPDATE sponsor_notifications n SET status='SKIPPED' WHERE n.event_key=k AND n.status='PENDING' AND EXISTS(SELECT 1 FROM sponsor_notifications old LEFT JOIN email_delivery_jobs ej ON ej.id=old.email_job_id LEFT JOIN whatsapp_messages wm ON wm.id=old.whatsapp_message_id WHERE old.entity_type='calendar' AND old.entity_id=r.id AND old.entity_version=r.version AND old.recipient_id=n.recipient_id AND old.channel=n.channel AND old.kind='meeting_24h' AND (old.created_at AT TIME ZONE 'Asia/Amman')::date=(now() AT TIME ZONE 'Asia/Amman')::date AND coalesce(ej.status,wm.status)='SENT');END IF;
 END LOOP;
 END IF;
 RETURN sponsor_notification_tick_before_calendar();
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_calendar_action(p_admin uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior sponsor_requests;r sponsor_calendar_events;result jsonb;sponsor uuid;BEGIN
 PERFORM sponsor_require_member(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,44));
 SELECT * INTO prior FROM sponsor_requests WHERE request_id=p_request;IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>p_action OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result||'{"replayed":true}';END IF;
 IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management approval required' USING ERRCODE='42501';END IF;
 IF p_action='calendar_review' THEN
  SELECT * INTO STRICT r FROM sponsor_calendar_events WHERE id=(p_data->>'id')::uuid FOR UPDATE;
  IF r.version<>(p_data->>'version')::integer THEN RAISE EXCEPTION 'Calendar event changed' USING ERRCODE='40001';END IF;
  IF p_data->>'decision' NOT IN ('approved','ignored','review') THEN RAISE EXCEPTION 'Invalid calendar review' USING ERRCODE='22023';END IF;
  sponsor:=nullif(p_data->>'sponsor_id','')::uuid;IF sponsor IS NOT NULL AND NOT EXISTS(SELECT 1 FROM sponsor_accounts WHERE id=sponsor) THEN RAISE EXCEPTION 'Sponsor not found' USING ERRCODE='22023';END IF;
  UPDATE sponsor_calendar_events SET review_state=p_data->>'decision',sponsor_id=sponsor,reviewed_by=p_admin,version=version+1,updated_at=now() WHERE id=r.id RETURNING * INTO r;
  result:=jsonb_build_object('id',r.id,'version',r.version);
 ELSIF p_action='calendar_settings' THEN
  IF jsonb_typeof(p_data->'enabled')<>'boolean' OR jsonb_typeof(p_data->'reminder_24h')<>'boolean' OR jsonb_typeof(p_data->'reminder_1h')<>'boolean' OR jsonb_typeof(p_data->'reminder_15m')<>'boolean' THEN RAISE EXCEPTION 'Invalid reminder settings' USING ERRCODE='22023';END IF;
  UPDATE sponsor_calendar_state SET enabled=(p_data->>'enabled')::boolean,reminder_24h=(p_data->>'reminder_24h')::boolean,reminder_1h=(p_data->>'reminder_1h')::boolean,reminder_15m=(p_data->>'reminder_15m')::boolean,reminder_morning=coalesce((p_data->>'reminder_morning')::boolean,reminder_morning),morning_hour=coalesce((p_data->>'morning_hour')::integer,morning_hour),next_sync_at=now(),updated_at=now() WHERE id=true;result:='{}';
 ELSIF p_action='calendar_sync' THEN
  -- Request a durable refresh on the next existing minute queue signal.
  UPDATE sponsor_calendar_state SET next_sync_at=now() WHERE id=true;result:=jsonb_build_object('queued',true);
 ELSE RAISE EXCEPTION 'Invalid calendar action' USING ERRCODE='22023';END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'SPONSORSHIP_'||upper(p_action),'SPONSORSHIP_CALENDAR',coalesce(r.id::text,'communication@tedxamman.org'),jsonb_build_object('request',p_request,'input',p_data),'Calendar review and audit committed atomically');
 INSERT INTO sponsor_requests VALUES(p_request,p_admin,p_action,p_data,result,now());RETURN result||'{"replayed":false}';
END $$;

CREATE OR REPLACE FUNCTION public.sponsor_dashboard(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;BEGIN
 result:=sponsor_dashboard_before_calendar(p_admin);
 RETURN result||jsonb_build_object('calendar',jsonb_build_object(
 'state',(SELECT to_jsonb(s)-'lease'-'lease_until'-'id' FROM sponsor_calendar_state s WHERE id=true),
 'events',(SELECT coalesce(jsonb_agg(to_jsonb(e)-'event_id'-'guest_hashes'-'provider_key' ORDER BY e.starts_at),'[]') FROM sponsor_calendar_events e WHERE e.ends_at>now()-interval '90 days' AND (sponsor_is_management(p_admin) OR(e.review_state='approved' AND e.status='scheduled')))));
END $$;

DO $$DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'sponsor_calendar_%' LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);END LOOP;END $$;
COMMIT;
