-- Apply after phase 53. Uses only the existing production minute queue and
-- communication@tedxamman.org calendar. No existing calendar events are imported.
BEGIN;
SET LOCAL lock_timeout='5s';
ALTER TABLE public.curation_meetings ADD COLUMN responses jsonb NOT NULL DEFAULT '{}',ADD COLUMN last_synced_at timestamptz,ADD COLUMN error_code text,ADD COLUMN managed_emails text[] NOT NULL DEFAULT '{}';
CREATE TABLE public.curation_calendar_operations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),meeting_id uuid NOT NULL REFERENCES curation_meetings(id),
 action text NOT NULL CHECK(action IN('SCHEDULE','UPDATE','CANCEL','SYNC')),meeting_version integer NOT NULL,
 google_event_id text NOT NULL CHECK(google_event_id ~ '^c[a-f0-9]{32}$'),input jsonb NOT NULL,
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','PROCESSING','SUCCEEDED','REVIEW','CANCELLED')),
 attempts integer NOT NULL DEFAULT 0,lease uuid,lease_until timestamptz,retry_at timestamptz NOT NULL DEFAULT now(),
 error_code text,created_by uuid REFERENCES admin_users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX curation_calendar_pending_idx ON curation_calendar_operations(meeting_id) WHERE status IN('PENDING','PROCESSING');
CREATE INDEX curation_calendar_due_idx ON curation_calendar_operations(retry_at) WHERE status='PENDING';
CREATE TABLE public.curation_notifications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),member_id uuid NOT NULL REFERENCES curation_members(admin_id),kind text NOT NULL,
 channel text NOT NULL CHECK(channel IN('email','whatsapp')),subject text NOT NULL,body text NOT NULL,due_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','QUEUED','SENT','CANCELLED','FAILED','REVIEW')),
 candidate_id uuid REFERENCES curation_candidates(id),task_id uuid REFERENCES curation_tasks(id),meeting_id uuid REFERENCES curation_meetings(id),entity_version integer,
 dedupe_key text NOT NULL UNIQUE,email_job_id uuid REFERENCES email_delivery_jobs(id),whatsapp_message_id uuid REFERENCES whatsapp_messages(id),
 created_at timestamptz NOT NULL DEFAULT now(),completed_at timestamptz,last_error text
);
CREATE INDEX curation_notifications_due_idx ON curation_notifications(due_at) WHERE status='PENDING';
CREATE INDEX curation_notifications_email_idx ON curation_notifications(email_job_id);
CREATE INDEX curation_notifications_whatsapp_idx ON curation_notifications(whatsapp_message_id);
ALTER TABLE curation_calendar_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE curation_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON curation_calendar_operations,curation_notifications FROM PUBLIC,anon,authenticated;
GRANT ALL ON curation_calendar_operations,curation_notifications TO service_role;

CREATE FUNCTION public.curation_member_active(p_member uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM curation_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.admin_id=p_member AND m.active AND a.status='active' AND(curation_is_management(a.id) OR(a.role='Curation Team' AND a.page_access @> ARRAY['/admin/curation','/admin/speakers']::text[] AND a.page_access <@ ARRAY['/admin/curation','/admin/speakers']::text[])))
$$;
CREATE FUNCTION public.curation_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n curation_notifications;m curation_members;mt curation_meetings;t curation_tasks;c curation_candidates;BEGIN
 SELECT * INTO n FROM curation_notifications WHERE id=p_id;IF NOT FOUND OR NOT curation_member_active(n.member_id) THEN RETURN false;END IF;
 SELECT * INTO m FROM curation_members WHERE admin_id=n.member_id;
 IF n.channel='email' AND NOT m.email_enabled THEN RETURN false;END IF;
 IF n.channel='whatsapp' AND(NOT m.whatsapp_enabled OR NOT EXISTS(SELECT 1 FROM whatsapp_contacts w WHERE w.id=m.whatsapp_contact_id AND w.phone IS NOT NULL AND NOT w.opted_out AND w.hold_reason=''))THEN RETURN false;END IF;
 IF n.kind LIKE 'meeting_%' THEN
  SELECT * INTO mt FROM curation_meetings WHERE id=n.meeting_id;
  RETURN coalesce(mt.version=n.entity_version AND mt.status='scheduled' AND mt.starts_at>now() AND n.member_id=ANY(mt.participant_ids) AND mt.responses->>n.member_id::text IS DISTINCT FROM 'declined' AND mt.last_synced_at>now()-interval '15 minutes' AND mt.error_code IS NULL AND mt.meeting_url LIKE 'https://meet.google.com/%' AND(n.kind<>'meeting_manual' OR n.created_at>now()-interval '30 minutes'),false);
 ELSIF n.kind IN('task_update','task_due') THEN
  SELECT * INTO t FROM curation_tasks WHERE id=n.task_id;
  RETURN coalesce(t.version=n.entity_version AND t.owner_id=n.member_id AND t.status IN('todo','in_progress','blocked'),false);
 ELSIF n.kind IN('candidate_update','followup_due') THEN
  SELECT * INTO c FROM curation_candidates WHERE id=n.candidate_id;
  RETURN coalesce(c.version=n.entity_version AND c.owner_id=n.member_id AND c.stage NOT IN('confirmed','declined','withdrawn') AND(n.kind<>'followup_due' OR c.next_followup_at<=now()),false);
 ELSIF n.kind='weekly_summary' THEN RETURN n.created_at>now()-interval '2 days';
 END IF;RETURN false;
END $$;

CREATE FUNCTION public.curation_emit(p_key text,p_kind text,p_subject text,p_body text,p_members uuid[],p_version integer DEFAULT NULL,p_meeting uuid DEFAULT NULL,p_task uuid DEFAULT NULL,p_candidate uuid DEFAULT NULL,p_channels text[] DEFAULT ARRAY['email','whatsapp']) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE member uuid;channel text;newid uuid;added integer:=0;BEGIN
 FOREACH member IN ARRAY coalesce(p_members,ARRAY[]::uuid[]) LOOP
  IF member IS NULL OR NOT curation_member_active(member) THEN CONTINUE;END IF;
  FOREACH channel IN ARRAY p_channels LOOP
   IF channel NOT IN('email','whatsapp') THEN RAISE EXCEPTION 'Invalid reminder channel' USING ERRCODE='22023';END IF;
   IF NOT EXISTS(SELECT 1 FROM curation_members m WHERE m.admin_id=member AND CASE WHEN channel='email' THEN m.email_enabled ELSE m.whatsapp_enabled END) THEN CONTINUE;END IF;
   INSERT INTO curation_notifications(member_id,kind,channel,subject,body,meeting_id,task_id,candidate_id,entity_version,dedupe_key)
   VALUES(member,p_kind,channel,p_subject,p_body,p_meeting,p_task,p_candidate,p_version,p_key||':'||member||':'||channel) ON CONFLICT(dedupe_key) DO NOTHING RETURNING id INTO newid;
   IF newid IS NOT NULL THEN
    IF curation_notification_eligible(newid) THEN added:=added+1;ELSE UPDATE curation_notifications SET status='CANCELLED',completed_at=now() WHERE id=newid;END IF;
   END IF;
  END LOOP;
 END LOOP;RETURN added;
END $$;

CREATE FUNCTION public.curation_calendar_action(p_admin uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE mt curation_meetings;old_mt curation_meetings;prior curation_requests;fields jsonb;person uuid;guest jsonb;result jsonb;op uuid;body text;channels text[];notifications integer;BEGIN
 PERFORM curation_require_member(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,54));
 SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>p_action OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result||'{"replayed":true}'::jsonb;END IF;
 IF p_action NOT IN('calendar_schedule','calendar_update','calendar_cancel','calendar_remind') THEN RAISE EXCEPTION 'Invalid calendar action' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(54001);
 SELECT * INTO STRICT mt FROM curation_meetings WHERE id=(p_data->>'id')::uuid FOR UPDATE;
 IF mt.version IS DISTINCT FROM (p_data->>'version')::integer THEN RAISE EXCEPTION 'Meeting changed; refresh' USING ERRCODE='40001';END IF;
 fields:=coalesce(p_data->'fields','{}');old_mt:=mt;
 IF p_action='calendar_remind' THEN
  IF mt.status<>'scheduled' OR mt.starts_at<=now() OR mt.last_synced_at IS NULL OR mt.last_synced_at<now()-interval '15 minutes' OR mt.error_code IS NOT NULL THEN RAISE EXCEPTION 'Refresh the calendar before reminding' USING ERRCODE='55000';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k<>'channels') THEN RAISE EXCEPTION 'Invalid reminder field' USING ERRCODE='22023';END IF;
  IF fields ? 'channels' THEN SELECT array_agg(DISTINCT value) INTO channels FROM jsonb_array_elements_text(fields->'channels');ELSE channels:=ARRAY['email','whatsapp'];END IF;
  IF cardinality(channels) NOT BETWEEN 1 AND 2 OR NOT channels<@ARRAY['email','whatsapp']::text[] THEN RAISE EXCEPTION 'Select a reminder channel' USING ERRCODE='22023';END IF;
  IF EXISTS(SELECT 1 FROM curation_notifications WHERE meeting_id=mt.id AND kind='meeting_manual' AND created_at>now()-interval '15 minutes') THEN RAISE EXCEPTION 'A reminder was recently queued; check delivery history' USING ERRCODE='54000';END IF;
  body:='A kind reminder about your upcoming curation meeting: '||mt.title||E'\nWhen: '||to_char(mt.starts_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||E' (Amman)\n'||mt.meeting_url||CASE WHEN mt.agenda<>'' THEN E'\n\nAgenda: '||mt.agenda ELSE '' END||E'\n\nPlease join on time and review the agenda before the meeting.';
  notifications:=curation_emit('manual:'||p_request,'meeting_manual','Your upcoming curation meeting',body,mt.participant_ids,mt.version,mt.id,NULL,NULL,channels);
  result:=jsonb_build_object('id',mt.id,'version',mt.version,'queued',notifications,'replayed',false);
 ELSE
  UPDATE curation_calendar_operations SET status='CANCELLED',error_code='REPLACED_BY_USER',lease=NULL,lease_until=NULL,updated_at=now() WHERE meeting_id=mt.id AND action='SYNC' AND status IN('PENDING','PROCESSING');
  IF EXISTS(SELECT 1 FROM curation_calendar_operations WHERE meeting_id=mt.id AND status IN('PENDING','PROCESSING')) THEN RAISE EXCEPTION 'A calendar operation is already pending' USING ERRCODE='55P03';END IF;
  IF p_action='calendar_schedule' AND mt.status NOT IN('draft','review') THEN RAISE EXCEPTION 'Only a draft or review meeting can be scheduled' USING ERRCODE='22023';END IF;
  IF p_action='calendar_update' AND(mt.status NOT IN('scheduled','review') OR coalesce(mt.google_event_id,'')='') THEN RAISE EXCEPTION 'This meeting is not linked to Google' USING ERRCODE='22023';END IF;
  IF p_action='calendar_cancel' AND(mt.status NOT IN('scheduled','review') OR coalesce(mt.google_event_id,'')='') THEN RAISE EXCEPTION 'This meeting is not linked to Google' USING ERRCODE='22023';END IF;
  IF p_action='calendar_update' THEN
   IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k NOT IN('candidate_id','title','starts_at','ends_at','location','agenda','notes','outcome','participant_ids','guests')) THEN RAISE EXCEPTION 'Invalid meeting field' USING ERRCODE='22023';END IF;
   mt:=jsonb_populate_record(mt,fields);
  ELSIF fields<>'{}'::jsonb THEN RAISE EXCEPTION 'Save draft details before scheduling' USING ERRCODE='22023';END IF;
  IF p_action<>'calendar_cancel' THEN
   IF length(trim(mt.title)) NOT BETWEEN 1 AND 200 OR length(mt.agenda)>4000 OR length(mt.location)>500 OR length(mt.notes)>8000 OR length(mt.outcome)>4000 OR mt.starts_at<=now() OR mt.ends_at<=mt.starts_at OR mt.ends_at>mt.starts_at+interval '12 hours' THEN RAISE EXCEPTION 'Invalid future meeting details' USING ERRCODE='22023';END IF;
   IF mt.candidate_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM curation_candidates WHERE id=mt.candidate_id) THEN RAISE EXCEPTION 'Speaker prospect not found' USING ERRCODE='22023';END IF;
   IF cardinality(mt.participant_ids) NOT BETWEEN 1 AND 20 OR cardinality(mt.participant_ids)<>(SELECT count(DISTINCT x) FROM unnest(mt.participant_ids)x) THEN RAISE EXCEPTION 'Select unique team attendees' USING ERRCODE='22023';END IF;
   FOREACH person IN ARRAY mt.participant_ids LOOP IF NOT curation_member_active(person) THEN RAISE EXCEPTION 'An attendee no longer has Curation access' USING ERRCODE='42501';END IF;END LOOP;
   IF jsonb_typeof(mt.guests)<>'array' OR jsonb_array_length(mt.guests)>20 THEN RAISE EXCEPTION 'Use up to twenty guest contacts' USING ERRCODE='22023';END IF;
   FOR guest IN SELECT value FROM jsonb_array_elements(mt.guests) LOOP
    IF length(coalesce(guest->>'email',''))>254 OR coalesce(guest->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(coalesce(guest->>'name',''))>160 THEN RAISE EXCEPTION 'Enter a valid guest email and name' USING ERRCODE='22023';END IF;
   END LOOP;
   IF EXISTS(SELECT 1 FROM curation_meetings x WHERE x.id<>mt.id AND x.status IN('scheduled','scheduling') AND x.starts_at<mt.ends_at AND x.ends_at>mt.starts_at AND x.participant_ids&&mt.participant_ids) THEN RAISE EXCEPTION 'A team attendee already has a curation meeting at this time' USING ERRCODE='23P01';END IF;
  END IF;
  UPDATE curation_meetings SET candidate_id=mt.candidate_id,title=trim(mt.title),starts_at=mt.starts_at,ends_at=mt.ends_at,location=mt.location,agenda=mt.agenda,notes=mt.notes,outcome=mt.outcome,participant_ids=mt.participant_ids,guests=mt.guests,status='scheduling',google_event_id=coalesce(nullif(mt.google_event_id,''),'c'||replace(mt.id::text,'-','')),version=version+1,error_code=NULL,updated_at=clock_timestamp() WHERE id=mt.id RETURNING * INTO mt;
  INSERT INTO curation_calendar_operations(meeting_id,action,meeting_version,google_event_id,input,created_by) VALUES(mt.id,CASE p_action WHEN 'calendar_schedule' THEN 'SCHEDULE' WHEN 'calendar_update' THEN 'UPDATE' ELSE 'CANCEL' END,mt.version,mt.google_event_id,jsonb_build_object('title',mt.title,'starts_at',mt.starts_at,'ends_at',mt.ends_at,'location',mt.location,'agenda',mt.agenda,'participant_ids',mt.participant_ids,'guests',mt.guests,'previous_attendee_emails',old_mt.managed_emails),p_admin) RETURNING id INTO op;
  result:=jsonb_build_object('id',mt.id,'version',mt.version,'status','scheduling','operationId',op,'replayed',false);
 END IF;
 INSERT INTO curation_requests(request_id,admin_id,action,input,result,created_at) VALUES(p_request,p_admin,p_action,p_data,result,now());
 INSERT INTO curation_activity(admin_id,candidate_id,meeting_id,action,body) VALUES(p_admin,mt.candidate_id,mt.id,p_action,CASE WHEN p_action='calendar_remind' THEN 'Queued internal meeting reminders: ' ELSE 'Requested Google Calendar update: ' END||mt.title);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(p_admin,'CURATION_'||upper(p_action),'CURATION_MEETING',mt.id::text,to_jsonb(old_mt),jsonb_build_object('meeting',to_jsonb(mt),'result',result),'Explicit Curation calendar action committed with durable provider operation or deduplicated notification');
 RETURN result;
END $$;

CREATE FUNCTION public.curation_calendar_claim() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE mt curation_meetings;op curation_calendar_operations;claimed jsonb:='[]';attendees jsonb;members jsonb;BEGIN
 PERFORM pg_advisory_xact_lock(54002);
 UPDATE curation_calendar_operations SET status=CASE WHEN attempts<5 THEN 'PENDING' ELSE 'REVIEW' END,retry_at=now(),lease=NULL,lease_until=NULL,error_code='WORKER_INTERRUPTED' WHERE status='PROCESSING' AND lease_until<now();
 UPDATE curation_meetings m SET status='review',error_code='WORKER_INTERRUPTED',updated_at=now() WHERE m.status='scheduling' AND EXISTS(SELECT 1 FROM curation_calendar_operations o WHERE o.meeting_id=m.id AND o.meeting_version=m.version AND o.status='REVIEW' AND o.error_code='WORKER_INTERRUPTED');
 UPDATE curation_calendar_operations o SET status='CANCELLED',error_code='MEETING_CHANGED',updated_at=now() WHERE o.status='PENDING' AND NOT EXISTS(SELECT 1 FROM curation_meetings m WHERE m.id=o.meeting_id AND m.version=o.meeting_version AND m.status IN('scheduling','scheduled'));
 -- Only app-owned meetings are polled. No unrelated calendar event is imported.
 FOR mt IN SELECT * FROM curation_meetings m WHERE m.status='scheduled' AND m.google_event_id<>'' AND m.ends_at>now()-interval '1 day' AND m.starts_at<now()+interval '365 days' AND coalesce(m.last_synced_at,'-infinity')<now()-interval '5 minutes' AND NOT EXISTS(SELECT 1 FROM curation_calendar_operations o WHERE o.meeting_id=m.id AND(o.status IN('PENDING','PROCESSING') OR(o.action='SYNC' AND o.status='REVIEW' AND o.meeting_version=m.version))) ORDER BY m.last_synced_at NULLS FIRST LIMIT 2 LOOP
  INSERT INTO curation_calendar_operations(meeting_id,action,meeting_version,google_event_id,input,created_by) VALUES(mt.id,'SYNC',mt.version,mt.google_event_id,jsonb_build_object('title',mt.title,'starts_at',mt.starts_at,'ends_at',mt.ends_at,'location',mt.location,'agenda',mt.agenda,'participant_ids',mt.participant_ids,'guests',mt.guests,'previous_attendee_emails',mt.managed_emails),mt.created_by);
 END LOOP;
 FOR op IN SELECT * FROM curation_calendar_operations WHERE status='PENDING' AND retry_at<=now() AND attempts<5 ORDER BY CASE action WHEN 'SYNC' THEN 1 ELSE 0 END,created_at FOR UPDATE SKIP LOCKED LIMIT 2 LOOP
  SELECT * INTO mt FROM curation_meetings WHERE id=op.meeting_id;
  IF EXISTS(SELECT 1 FROM unnest(mt.participant_ids) x WHERE NOT curation_member_active(x)) AND op.action NOT IN('CANCEL','SYNC') THEN UPDATE curation_calendar_operations SET status='REVIEW',error_code='ATTENDEE_ACCESS_CHANGED',updated_at=now() WHERE id=op.id;UPDATE curation_meetings SET status='review',error_code='ATTENDEE_ACCESS_CHANGED',updated_at=now() WHERE id=mt.id;CONTINUE;END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('email',email,'name',name)),'[]') INTO attendees FROM(SELECT DISTINCT ON(email) email,name FROM(SELECT lower(m.email) email,m.name FROM curation_members m WHERE m.admin_id=ANY(mt.participant_ids) AND curation_member_active(m.admin_id) UNION ALL SELECT lower(g->>'email'),coalesce(g->>'name','') FROM jsonb_array_elements(mt.guests)g) contacts ORDER BY email) unique_contacts;
  SELECT coalesce(jsonb_agg(jsonb_build_object('admin_id',m.admin_id,'email',m.email)),'[]') INTO members FROM curation_members m WHERE m.admin_id=ANY(mt.participant_ids);
  UPDATE curation_calendar_operations SET status='PROCESSING',attempts=attempts+1,lease=gen_random_uuid(),lease_until=now()+interval '2 minutes',updated_at=now() WHERE id=op.id RETURNING * INTO op;
  claimed:=claimed||jsonb_build_array(jsonb_build_object('id',op.id,'meeting_id',op.meeting_id,'lease',op.lease,'action',op.action,'meeting_version',op.meeting_version,'google_event_id',op.google_event_id,'title',op.input->>'title','starts_at',op.input->>'starts_at','ends_at',op.input->>'ends_at','location',op.input->>'location','agenda',op.input->>'agenda','attendees',attendees,'previous_attendee_emails',coalesce(op.input->'previous_attendee_emails','[]'),'members',members));
 END LOOP;RETURN claimed;
END $$;

CREATE FUNCTION public.curation_calendar_finish(p_id uuid,p_lease uuid,p_event jsonb,p_error text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE op curation_calendar_operations;mt curation_meetings;old_mt curation_meetings;changed boolean;new_status text;BEGIN
 SELECT * INTO op FROM curation_calendar_operations WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR op.status<>'PROCESSING' OR op.lease IS DISTINCT FROM p_lease OR op.lease_until<now() THEN RETURN false;END IF;
 SELECT * INTO STRICT mt FROM curation_meetings WHERE id=op.meeting_id FOR UPDATE;old_mt:=mt;
 IF mt.version<>op.meeting_version THEN UPDATE curation_calendar_operations SET status='REVIEW',error_code='MEETING_CHANGED',lease=NULL,lease_until=NULL WHERE id=op.id;RETURN false;END IF;
 IF p_error IS NOT NULL THEN
  UPDATE curation_calendar_operations SET status=CASE WHEN attempts>=5 OR p_error IN('OWNERSHIP_MISMATCH','GOOGLE_REJECTED','PROVIDER_CHANGED','EVENT_MISSING','EVENT_CANCELLED','INVALID_EVENT','MEET_CREATION_FAILED') THEN 'REVIEW' ELSE 'PENDING' END,error_code=left(p_error,60),retry_at=now()+interval '2 minutes',lease=NULL,lease_until=NULL,updated_at=now() WHERE id=op.id RETURNING * INTO op;
  UPDATE curation_meetings SET status=CASE WHEN op.action='SYNC' THEN status WHEN op.status='REVIEW' THEN 'review' ELSE 'scheduling' END,error_code=left(p_error,60),updated_at=now() WHERE id=mt.id;
  INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('CURATION_CALENDAR_REVIEW','CURATION_MEETING',mt.id::text,'Calendar provider operation retained under its original event ID; safe error code '||left(p_error,60));RETURN true;
 END IF;
 IF p_event->>'event_id' IS DISTINCT FROM op.google_event_id OR p_event->>'status' NOT IN('scheduled','cancelled') THEN RAISE EXCEPTION 'Invalid calendar result' USING ERRCODE='22023';END IF;
 new_status:=p_event->>'status';
 IF new_status='scheduled' AND(coalesce(p_event->>'meeting_url','') !~ '^https://meet\.google\.com/[a-zA-Z0-9-]+$' OR (p_event->>'starts_at')::timestamptz>=(p_event->>'ends_at')::timestamptz OR (p_event->>'ends_at')::timestamptz>(p_event->>'starts_at')::timestamptz+interval '12 hours')THEN RAISE EXCEPTION 'Invalid confirmed meeting details' USING ERRCODE='22023';END IF;
 changed:=new_status<>CASE WHEN mt.status='scheduling' THEN 'scheduled' ELSE mt.status END OR(new_status='scheduled' AND(mt.title IS DISTINCT FROM p_event->>'title' OR mt.starts_at IS DISTINCT FROM(p_event->>'starts_at')::timestamptz OR mt.ends_at IS DISTINCT FROM(p_event->>'ends_at')::timestamptz OR mt.meeting_url IS DISTINCT FROM p_event->>'meeting_url'));
 UPDATE curation_meetings SET status=new_status,title=CASE WHEN new_status='scheduled' THEN p_event->>'title' ELSE title END,starts_at=CASE WHEN new_status='scheduled' THEN(p_event->>'starts_at')::timestamptz ELSE starts_at END,ends_at=CASE WHEN new_status='scheduled' THEN(p_event->>'ends_at')::timestamptz ELSE ends_at END,location=CASE WHEN new_status='scheduled' THEN coalesce(p_event->>'location','') ELSE location END,meeting_url=CASE WHEN new_status='scheduled' THEN p_event->>'meeting_url' ELSE meeting_url END,google_url=CASE WHEN new_status='scheduled' THEN coalesce(p_event->>'google_url','') ELSE google_url END,responses=CASE WHEN new_status='scheduled' THEN coalesce(p_event->'responses','{}') ELSE responses END,last_synced_at=now(),error_code=NULL,version=version+CASE WHEN op.action='SYNC' AND changed THEN 1 ELSE 0 END,managed_emails=CASE WHEN op.action IN('SCHEDULE','UPDATE') THEN ARRAY(SELECT DISTINCT lower(email) FROM(SELECT m.email FROM curation_members m WHERE m.admin_id=ANY(mt.participant_ids) UNION ALL SELECT g->>'email' FROM jsonb_array_elements(mt.guests)g)contacts) ELSE managed_emails END,updated_at=CASE WHEN changed OR op.action<>'SYNC' THEN clock_timestamp() ELSE updated_at END WHERE id=mt.id RETURNING * INTO mt;
 UPDATE curation_calendar_operations SET status='SUCCEEDED',lease=NULL,lease_until=NULL,error_code=NULL,updated_at=now() WHERE id=op.id;
 IF op.action<>'SYNC' OR changed THEN
  INSERT INTO curation_activity(admin_id,candidate_id,meeting_id,action,body) VALUES(op.created_by,mt.candidate_id,mt.id,CASE WHEN new_status='cancelled' THEN 'meeting_cancelled' ELSE 'meeting_confirmed' END,CASE WHEN new_status='cancelled' THEN 'Google Calendar cancellation confirmed: ' ELSE 'Google Calendar meeting confirmed: ' END||mt.title);
  INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(op.created_by,CASE WHEN new_status='cancelled' THEN 'CURATION_GOOGLE_MEETING_CANCELLED' ELSE 'CURATION_GOOGLE_MEETING_CONFIRMED' END,'CURATION_MEETING',mt.id::text,to_jsonb(old_mt),to_jsonb(mt),'Owned event confirmed on communication@tedxamman.org; Google remains source of meeting time and RSVP');
 END IF;RETURN true;
END $$;

CREATE FUNCTION public.curation_notification_tick() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE mt curation_meetings;t curation_tasks;c curation_candidates;member curation_members;local_now timestamp;kind text;body text;week_key text;BEGIN
 PERFORM pg_advisory_xact_lock(54003);local_now:=now() AT TIME ZONE 'Asia/Amman';
 FOR mt IN SELECT * FROM curation_meetings WHERE status='scheduled' AND starts_at>now() AND starts_at<now()+interval '25 hours' AND last_synced_at>now()-interval '15 minutes' AND error_code IS NULL LOOP
  body:='A kind reminder about your curation meeting: '||mt.title||E'\nWhen: '||to_char(mt.starts_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||E' (Amman)\n'||mt.meeting_url||CASE WHEN mt.agenda<>'' THEN E'\n\nAgenda: '||mt.agenda ELSE '' END||E'\n\nPlease join on time and review the agenda before the meeting.';
  IF mt.starts_at<=now()+interval '1 hour' THEN PERFORM curation_emit('meeting:'||mt.id||':'||mt.version||':1h','meeting_1h','Your curation meeting starts soon',body,mt.participant_ids,mt.version,mt.id);END IF;
  IF (mt.starts_at AT TIME ZONE 'Asia/Amman')::date=local_now::date AND extract(hour FROM local_now)>=9 THEN PERFORM curation_emit('meeting:'||mt.id||':'||mt.version||':morning','meeting_morning','Today’s curation meeting',body,mt.participant_ids,mt.version,mt.id);END IF;
  IF mt.updated_at>now()-interval '24 hours' THEN PERFORM curation_emit('meeting:'||mt.id||':'||mt.version||':update','meeting_updated','Your curation meeting is confirmed',body,mt.participant_ids,mt.version,mt.id);END IF;
 END LOOP;
 FOR t IN SELECT * FROM curation_tasks WHERE status IN('todo','in_progress','blocked') AND owner_id IS NOT NULL LOOP
  body:='Task: '||t.title||CASE WHEN t.due_at IS NOT NULL THEN E'\nDue: '||to_char(t.due_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||' (Amman)' ELSE '' END||CASE WHEN t.description<>'' THEN E'\n\n'||left(t.description,1500) ELSE '' END||E'\n\nPlease review the next step and keep your progress up to date in the Curation workspace.';
  IF t.updated_at>now()-interval '24 hours' THEN PERFORM curation_emit('task:'||t.id||':'||t.version||':update','task_update','A curation task is assigned to you',body,ARRAY[t.owner_id],t.version,NULL,t.id);END IF;
  IF t.due_at<=(date_trunc('day',local_now)+interval '1 day') AT TIME ZONE 'Asia/Amman' AND extract(hour FROM local_now)>=9 THEN PERFORM curation_emit('task:'||t.id||':'||t.version||':'||local_now::date,'task_due','Your curation task needs attention',body,ARRAY[t.owner_id],t.version,NULL,t.id);END IF;
 END LOOP;
 FOR c IN SELECT * FROM curation_candidates WHERE stage NOT IN('confirmed','declined','withdrawn') AND owner_id IS NOT NULL LOOP
  IF c.next_followup_at<=now() AND extract(hour FROM local_now)>=9 THEN PERFORM curation_emit('followup:'||c.id||':'||c.version||':'||local_now::date,'followup_due','A speaker follow-up is due','Speaker prospect: '||c.name||CASE WHEN c.next_action<>'' THEN E'\nNext step: '||c.next_action ELSE '' END||E'\n\nPlease record the outcome and set the next follow-up in your Curation workspace.',ARRAY[c.owner_id],c.version,NULL,NULL,c.id);END IF;
 END LOOP;
 IF extract(dow FROM local_now)=0 AND extract(hour FROM local_now)>=18 THEN
  week_key:=to_char(date_trunc('week',local_now),'YYYY-MM-DD');
  FOR member IN SELECT * FROM curation_members WHERE active LOOP
   body:='Your Curation week at a glance:'||E'\n'||(SELECT count(*) FROM curation_candidates WHERE owner_id=member.admin_id AND stage NOT IN('declined','withdrawn'))||' speaker prospects assigned.'||E'\n'||(SELECT count(*) FROM curation_tasks WHERE owner_id=member.admin_id AND status='done' AND updated_at>now()-interval '7 days')||' tasks completed in the last seven days.'||E'\n'||(SELECT count(*) FROM curation_tasks WHERE owner_id=member.admin_id AND status IN('todo','in_progress','blocked') AND due_at<now())||' overdue tasks.'||E'\n\nPlease review upcoming meetings and keep each speaker’s next step clear. These figures reflect recorded workspace activity; they do not rank personal effort.';
   IF EXISTS(SELECT 1 FROM curation_tasks WHERE owner_id=member.admin_id) OR EXISTS(SELECT 1 FROM curation_candidates WHERE owner_id=member.admin_id) THEN PERFORM curation_emit('weekly:'||week_key,'weekly_summary','Your weekly curation summary',body,ARRAY[member.admin_id]);END IF;
  END LOOP;
 END IF;
 UPDATE curation_notifications SET status='CANCELLED',completed_at=now() WHERE status='PENDING' AND NOT curation_notification_eligible(id);
 RETURN(SELECT coalesce(jsonb_agg(to_jsonb(n)||jsonb_build_object('name',m.name,'email',m.email)),'[]') FROM(SELECT * FROM curation_notifications WHERE status='PENDING' AND due_at<=now() ORDER BY due_at,id LIMIT 6)n JOIN curation_members m ON m.admin_id=n.member_id);
END $$;
CREATE FUNCTION public.curation_commit_notification(p_id uuid,p_batch uuid,p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n curation_notifications;m curation_members;actor uuid;job uuid;BEGIN
 SELECT * INTO n FROM curation_notifications WHERE id=p_id FOR UPDATE;IF NOT FOUND OR n.status<>'PENDING' THEN RETURN false;END IF;
 IF NOT curation_notification_eligible(n.id) THEN UPDATE curation_notifications SET status='CANCELLED',completed_at=now() WHERE id=n.id;RETURN false;END IF;
 SELECT * INTO m FROM curation_members WHERE admin_id=n.member_id;SELECT admin_id INTO actor FROM curation_members WHERE curation_is_management(admin_id) ORDER BY admin_id LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Curation management identity is missing';END IF;job:=gen_random_uuid();
 IF n.channel='email' THEN
  IF p_payload->>'version'<>'1' OR coalesce(p_payload->>'ciphertext','')='' THEN RAISE EXCEPTION 'Encrypted notification required' USING ERRCODE='22023';END IF;
  INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload) VALUES(p_batch,n.id,actor,n.id::text,'TEDxAmman — '||n.subject,'CURATION_NOTIFICATION',p_payload);
  INSERT INTO email_delivery_jobs(id,batch_id,recipient,context) VALUES(job,p_batch,lower(m.email),jsonb_build_object('kind','CURATION_NOTIFICATION','notificationId',n.id));
  UPDATE curation_notifications SET status='QUEUED',email_job_id=job WHERE id=n.id;
 ELSE
  IF EXISTS(SELECT 1 FROM whatsapp_messages WHERE contact_id=m.whatsapp_contact_id AND direction='outbound' AND status IN('QUEUED','SENDING','REVIEW')) OR(SELECT count(*) FROM whatsapp_messages WHERE direction='outbound' AND created_at>now()-interval '24 hours')>=100 THEN UPDATE curation_notifications SET due_at=now()+interval '10 minutes' WHERE id=n.id;RETURN false;END IF;
  INSERT INTO whatsapp_messages(id,request_id,requested_by,contact_id,direction,kind,body,status) VALUES(job,n.id,actor,m.whatsapp_contact_id,'outbound','announcement',n.body||E'\n\nhttps://tedxamman.org/admin/curation\nTEDxAmman Management Team','QUEUED');
  UPDATE curation_notifications SET status='QUEUED',whatsapp_message_id=job WHERE id=n.id;
 END IF;
 INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('CURATION_NOTIFICATION_QUEUED','CURATION_NOTIFICATION',n.id::text,'Authorized internal notification and unique delivery job committed atomically');RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.curation_email_eligible(p_job uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE j email_delivery_jobs;n curation_notifications;BEGIN
 SELECT * INTO j FROM email_delivery_jobs WHERE id=p_job;IF NOT FOUND THEN RETURN false;END IF;
 IF j.context->>'kind'='CURATION_ACCOUNT_INVITE' THEN RETURN curation_account_email_eligible(p_job);END IF;
 IF j.context->>'kind'<>'CURATION_NOTIFICATION' THEN RETURN false;END IF;
 SELECT * INTO n FROM curation_notifications WHERE email_job_id=p_job AND id=(j.context->>'notificationId')::uuid;
 RETURN coalesce(n.id IS NOT NULL AND n.channel='email' AND j.recipient=(SELECT lower(email) FROM curation_members WHERE admin_id=n.member_id) AND curation_notification_eligible(n.id),false);
END $$;

ALTER FUNCTION public.curation_dashboard(uuid) RENAME TO curation_dashboard_before_calendar;
CREATE FUNCTION public.curation_dashboard(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;BEGIN
 result:=curation_dashboard_before_calendar(p_admin);
 RETURN result||jsonb_build_object('calendar',jsonb_build_object('available',true,'calendarId','communication@tedxamman.org','status',CASE WHEN EXISTS(SELECT 1 FROM curation_calendar_operations WHERE status='REVIEW')THEN 'attention' WHEN EXISTS(SELECT 1 FROM curation_calendar_operations WHERE status IN('PENDING','PROCESSING'))THEN 'pending' ELSE 'ready' END,'last_success_at',(SELECT max(last_synced_at) FROM curation_meetings),'operations',(SELECT coalesce(jsonb_agg(to_jsonb(o)),'[]') FROM(SELECT id,meeting_id,action,status,error_code,created_at,updated_at FROM curation_calendar_operations ORDER BY created_at DESC LIMIT 40)o)),
 'notifications',(SELECT coalesce(jsonb_agg(to_jsonb(n)),'[]') FROM(SELECT n.id,n.member_id,m.name AS recipient_name,n.kind,n.channel,n.subject,n.created_at,coalesce(e.status,w.status,n.status) status,coalesce(e.completed_at,w.finished_at,n.completed_at) completed_at,n.last_error FROM curation_notifications n JOIN curation_members m ON m.admin_id=n.member_id LEFT JOIN email_delivery_jobs e ON e.id=n.email_job_id LEFT JOIN whatsapp_messages w ON w.id=n.whatsapp_message_id ORDER BY n.created_at DESC LIMIT 100)n));
END $$;
ALTER FUNCTION public.finish_email_job(uuid,uuid,text,text) RENAME TO finish_email_job_before_curation;
CREATE FUNCTION public.finish_email_job(p_id uuid,p_lease uuid,p_status text,p_error text DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE finished boolean;BEGIN
 finished:=finish_email_job_before_curation(p_id,p_lease,p_status,p_error);
 IF finished THEN UPDATE curation_notifications SET status=CASE WHEN p_status IN('SENT','FAILED','REVIEW')THEN p_status WHEN p_status IN('SKIPPED','CANCELLED') THEN 'CANCELLED' ELSE status END,completed_at=CASE WHEN p_status IN('SENT','FAILED','REVIEW','SKIPPED','CANCELLED')THEN now() ELSE completed_at END,last_error=left(p_error,200) WHERE email_job_id=p_id;END IF;RETURN finished;
END $$;
ALTER FUNCTION public.whatsapp_bridge_exchange(text,text,jsonb) RENAME TO whatsapp_bridge_exchange_before_curation;
CREATE FUNCTION public.whatsapp_bridge_exchange(p_hash text,p_action text,p_input jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;BEGIN
 IF NOT EXISTS(SELECT 1 FROM whatsapp_devices WHERE token_hash=p_hash AND enabled) THEN RAISE EXCEPTION 'Device unauthorized' USING ERRCODE='42501';END IF;
 IF p_action='poll' THEN
  WITH cancelled AS(UPDATE whatsapp_messages w SET status='CANCELLED',finished_at=now(),error='Curation notification no longer applies' FROM curation_notifications n WHERE n.whatsapp_message_id=w.id AND w.status='QUEUED' AND NOT curation_notification_eligible(n.id) RETURNING w.id)
  UPDATE curation_notifications n SET status='CANCELLED',completed_at=now() WHERE whatsapp_message_id IN(SELECT id FROM cancelled);
 END IF;
 result:=whatsapp_bridge_exchange_before_curation(p_hash,p_action,p_input);
 UPDATE curation_notifications n SET status=w.status,completed_at=w.finished_at,last_error=left(w.error,200) FROM whatsapp_messages w WHERE n.whatsapp_message_id=w.id AND w.status IN('SENT','FAILED','REVIEW','CANCELLED') AND(n.status IS DISTINCT FROM w.status OR n.completed_at IS DISTINCT FROM w.finished_at);
 RETURN result;
END $$;
DO $$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND(p.proname LIKE 'curation_%' OR p.proname IN('finish_email_job','finish_email_job_before_curation','whatsapp_bridge_exchange','whatsapp_bridge_exchange_before_curation')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);END LOOP;END $$;
COMMIT;
