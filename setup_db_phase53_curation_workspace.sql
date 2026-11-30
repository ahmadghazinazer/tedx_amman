-- Apply after phases 43–52. Private Curation workspace, account invitations and
-- audited workflow routines. No external messages or calendar events are sent by installation.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

-- Delegate existing mappings so this rollout does not widen or narrow other teams.
ALTER FUNCTION public.admin_role_pages(text) RENAME TO admin_role_pages_before_curation;
CREATE FUNCTION public.admin_role_pages(p_role text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$
 SELECT CASE WHEN p_role='Curation Team' THEN ARRAY['/admin/curation','/admin/speakers']::text[] ELSE admin_role_pages_before_curation(p_role) END $$;

CREATE TABLE public.curation_members(
 admin_id uuid PRIMARY KEY REFERENCES public.admin_users(id),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 email text NOT NULL CHECK(length(email)<=320 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 registration_id uuid REFERENCES public.organizer_registrations(id),
 whatsapp_contact_id uuid REFERENCES public.whatsapp_contacts(id),
 active boolean NOT NULL DEFAULT true,
 email_enabled boolean NOT NULL DEFAULT true,
 whatsapp_enabled boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX curation_members_email ON public.curation_members(lower(email));
CREATE TABLE public.curation_candidates(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 email text NOT NULL DEFAULT '' CHECK(length(email)<=320 AND (email='' OR email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 phone text NOT NULL DEFAULT '' CHECK(length(phone)<=40),
 organization text NOT NULL DEFAULT '' CHECK(length(organization)<=200),
 title text NOT NULL DEFAULT '' CHECK(length(title)<=300),topic text NOT NULL DEFAULT '' CHECK(length(topic)<=1000),
 pillar text NOT NULL DEFAULT '' CHECK(pillar IN ('','yps','tech','self')),
 stage text NOT NULL DEFAULT 'new' CHECK(stage IN ('new','researching','contacted','reviewing','invited','confirmed','declined','withdrawn')),
 owner_id uuid REFERENCES public.curation_members(admin_id),
 next_followup_at timestamptz CHECK(next_followup_at BETWEEN '2000-01-01' AND '2100-12-31'),
 next_action text NOT NULL DEFAULT '' CHECK(length(next_action)<=1000),
 notes text NOT NULL DEFAULT '' CHECK(length(notes)<=8000),
 source_nomination_id uuid UNIQUE REFERENCES public.speaker_nominations(id),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_by uuid NOT NULL REFERENCES public.admin_users(id),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX curation_candidates_followup ON public.curation_candidates(next_followup_at,owner_id) WHERE stage NOT IN ('declined','withdrawn');
CREATE INDEX curation_candidates_owner ON public.curation_candidates(owner_id,stage);
CREATE TABLE public.curation_tasks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),candidate_id uuid REFERENCES public.curation_candidates(id),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=4000),owner_id uuid REFERENCES public.curation_members(admin_id),
 due_at timestamptz CHECK(due_at BETWEEN '2000-01-01' AND '2100-12-31'),
 status text NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','blocked','done')),
 priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('normal','high','critical')),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),created_by uuid NOT NULL REFERENCES public.admin_users(id),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX curation_tasks_due ON public.curation_tasks(due_at,owner_id) WHERE status<>'done';
CREATE INDEX curation_tasks_candidate ON public.curation_tasks(candidate_id);
CREATE TABLE public.curation_meetings(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),candidate_id uuid REFERENCES public.curation_candidates(id),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
 starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,
 location text NOT NULL DEFAULT '' CHECK(length(location)<=500),
 meeting_url text NOT NULL DEFAULT '' CHECK(length(meeting_url)<=1000 AND (meeting_url='' OR meeting_url ~ '^https://[^[:space:]]+$')),
 google_url text NOT NULL DEFAULT '' CHECK(length(google_url)<=1000),
 agenda text NOT NULL DEFAULT '' CHECK(length(agenda)<=4000),notes text NOT NULL DEFAULT '' CHECK(length(notes)<=8000),outcome text NOT NULL DEFAULT '' CHECK(length(outcome)<=4000),
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduling','scheduled','completed','cancelled','review')),
 participant_ids uuid[] NOT NULL DEFAULT '{}' CHECK(cardinality(participant_ids)<=20),
 guests jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(guests)='array' AND jsonb_array_length(guests)<=20),
 google_event_id text NOT NULL DEFAULT '' CHECK(length(google_event_id)<=1000),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),created_by uuid NOT NULL REFERENCES public.admin_users(id),
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(starts_at BETWEEN '2000-01-01' AND '2100-12-31' AND ends_at>starts_at AND ends_at<=starts_at+interval '12 hours')
);
CREATE INDEX curation_meetings_time ON public.curation_meetings(starts_at,status);
CREATE TABLE public.curation_activity(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),admin_id uuid NOT NULL REFERENCES public.admin_users(id),
 candidate_id uuid REFERENCES public.curation_candidates(id),task_id uuid REFERENCES public.curation_tasks(id),meeting_id uuid REFERENCES public.curation_meetings(id),
 action text NOT NULL CHECK(length(action) BETWEEN 1 AND 80),body text NOT NULL DEFAULT '' CHECK(length(body)<=4000),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX curation_activity_recent ON public.curation_activity(created_at DESC);
CREATE TABLE public.curation_requests(
 request_id uuid PRIMARY KEY,admin_id uuid NOT NULL REFERENCES public.admin_users(id),action text NOT NULL,input jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.curation_account_invites(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),admin_id uuid NOT NULL REFERENCES public.curation_members(admin_id),
 token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz NOT NULL,used_at timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX curation_account_pending ON public.curation_account_invites(admin_id,expires_at) WHERE used_at IS NULL;

CREATE FUNCTION public.curation_is_management(p_admin uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND status='active' AND role='Super Admin' AND lower(username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman')) $$;
CREATE FUNCTION public.curation_require_member(p_admin uuid) RETURNS void LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF curation_is_management(p_admin) THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM curation_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.admin_id=p_admin AND m.active AND a.status='active' AND a.role='Curation Team' AND a.page_access @> ARRAY['/admin/curation','/admin/speakers']::text[] AND a.page_access <@ ARRAY['/admin/curation','/admin/speakers']::text[] AND cardinality(a.page_access)=2) THEN
  RAISE EXCEPTION 'Curation access denied' USING ERRCODE='42501';
 END IF;
END $$;
CREATE FUNCTION public.curation_validate_owner(p_owner uuid) RETURNS void LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF p_owner IS NULL THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM curation_members WHERE admin_id=p_owner AND active) THEN RAISE EXCEPTION 'Choose an active curation team member' USING ERRCODE='22023'; END IF;
 PERFORM curation_require_member(p_owner);
END $$;

CREATE FUNCTION public.curation_dashboard(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb; actor admin_users;
BEGIN
 PERFORM curation_require_member(p_admin);
 SELECT * INTO STRICT actor FROM admin_users WHERE id=p_admin;
 SELECT jsonb_build_object(
  'viewer',jsonb_build_object('id',actor.id,'name',coalesce(actor.display_name,actor.username),'role',actor.role,'management',curation_is_management(p_admin)),
  'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('admin_id',m.admin_id,'name',m.name,'email',m.email,'role',a.role,'active',m.active,'email_enabled',m.email_enabled,'whatsapp_enabled',m.whatsapp_enabled,'whatsapp_contact_id',m.whatsapp_contact_id) ORDER BY m.name),'[]') FROM curation_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.active AND a.status='active' AND (curation_is_management(a.id) OR (a.role='Curation Team' AND admin_has_page(a.id,'/admin/curation')))),
  'summary',jsonb_build_object(
   'candidates',(SELECT count(*) FROM curation_candidates),
   'activeCandidates',(SELECT count(*) FROM curation_candidates WHERE stage NOT IN ('declined','withdrawn')),
   'confirmed',(SELECT count(*) FROM curation_candidates WHERE stage='confirmed'),
   'followupsDue',(SELECT count(*) FROM curation_candidates WHERE next_followup_at<=now() AND stage NOT IN ('declined','withdrawn')),
   'openTasks',(SELECT count(*) FROM curation_tasks WHERE status<>'done'),
   'overdueTasks',(SELECT count(*) FROM curation_tasks WHERE status<>'done' AND due_at<now()),
   'upcomingMeetings',(SELECT count(*) FROM curation_meetings WHERE status IN ('draft','scheduling','scheduled') AND ends_at>=now()),
   'mine',(SELECT count(*) FROM curation_tasks WHERE status<>'done' AND owner_id=p_admin),
   'reviewMeetings',(SELECT count(*) FROM curation_meetings WHERE status='review')),
  'candidates',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC,r.id),'[]') FROM (SELECT c.*,m.name owner_name FROM curation_candidates c LEFT JOIN curation_members m ON m.admin_id=c.owner_id ORDER BY c.updated_at DESC,c.id LIMIT 500) r),
  'tasks',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC,r.id),'[]') FROM (SELECT t.*,m.name owner_name,c.name candidate_name FROM curation_tasks t LEFT JOIN curation_members m ON m.admin_id=t.owner_id LEFT JOIN curation_candidates c ON c.id=t.candidate_id ORDER BY t.updated_at DESC,t.id LIMIT 500) r),
  'meetings',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.starts_at,r.id),'[]') FROM (SELECT t.*,c.name candidate_name FROM curation_meetings t LEFT JOIN curation_candidates c ON c.id=t.candidate_id ORDER BY t.starts_at DESC,t.id LIMIT 500) r),
  'activity',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id),'[]') FROM (SELECT t.*,coalesce(a.display_name,a.username) actor_name,c.name candidate_name FROM curation_activity t JOIN admin_users a ON a.id=t.admin_id LEFT JOIN curation_candidates c ON c.id=t.candidate_id ORDER BY t.created_at DESC,t.id LIMIT 100) r),
  'nominations',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id),'[]') FROM (SELECT n.id,n.reference,n.nominee_first_name,n.nominee_last_name,n.nominee_email,n.unique_idea,n.categories,n.status,n.created_at,c.id imported_candidate_id FROM speaker_nominations n LEFT JOIN curation_candidates c ON c.source_nomination_id=n.id WHERE n.status NOT IN ('spam','archived') ORDER BY n.created_at DESC,n.id LIMIT 500) r),
  'notifications','[]'::jsonb,'calendar',jsonb_build_object('available',false,'status','not_connected')) INTO result;
 RETURN result;
END $$;

CREATE FUNCTION public.curation_mutate(p_admin uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
<<mutation>>
DECLARE prior curation_requests; fields jsonb; input_id uuid; expected_version integer; previous jsonb; saved jsonb; result jsonb;
 candidate curation_candidates; task curation_tasks; meeting curation_meetings; old_meeting curation_meetings;
 nomination speaker_nominations; member curation_members; allowed text[]; field_name text; field_value jsonb;
 record_id uuid; candidate_id uuid; task_id uuid; meeting_id uuid; action_body text; guest jsonb; guest_rows jsonb; person uuid; ids uuid[];
BEGIN
 PERFORM curation_require_member(p_admin);
 IF p_request IS NULL OR p_action NOT IN ('candidate','task','meeting','activity','preferences','import_nomination') OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE k NOT IN ('id','version','fields')) THEN RAISE EXCEPTION 'Invalid curation request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,53));
 SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN
  IF prior.admin_id<>p_admin OR prior.action<>p_action OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request key was already used for different work' USING ERRCODE='22023'; END IF;
  RETURN prior.result||'{"replayed":true}'::jsonb;
 END IF;
 fields:=coalesce(p_data->'fields','{}');
 IF jsonb_typeof(fields) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid fields' USING ERRCODE='22023'; END IF;
 allowed:=CASE p_action
  WHEN 'candidate' THEN ARRAY['name','email','phone','organization','title','topic','pillar','stage','owner_id','next_followup_at','next_action','notes']
  WHEN 'task' THEN ARRAY['candidate_id','title','description','owner_id','due_at','status','priority']
  WHEN 'meeting' THEN ARRAY['candidate_id','title','starts_at','ends_at','location','meeting_url','agenda','notes','outcome','status','participant_ids','guests']
  WHEN 'activity' THEN ARRAY['candidate_id','task_id','meeting_id','body']
  WHEN 'preferences' THEN ARRAY['email_enabled','whatsapp_enabled']
  WHEN 'import_nomination' THEN ARRAY['owner_id'] END;
 FOR field_name,field_value IN SELECT * FROM jsonb_each(fields) LOOP
  IF NOT field_name=ANY(allowed) THEN RAISE EXCEPTION 'This field cannot be changed here' USING ERRCODE='22023'; END IF;
  IF field_name IN ('email_enabled','whatsapp_enabled') THEN
   IF jsonb_typeof(field_value)<>'boolean' THEN RAISE EXCEPTION 'Invalid notification preference' USING ERRCODE='22023'; END IF;
  ELSIF field_name IN ('participant_ids','guests') THEN
   IF jsonb_typeof(field_value)<>'array' THEN RAISE EXCEPTION 'Invalid meeting attendees' USING ERRCODE='22023'; END IF;
  ELSIF jsonb_typeof(field_value) NOT IN ('string','null') THEN RAISE EXCEPTION 'Invalid text value' USING ERRCODE='22023';
  END IF;
 END LOOP;
 IF p_action='preferences' THEN
  SELECT * INTO member FROM curation_members WHERE admin_id=p_admin FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Curation member preferences are unavailable' USING ERRCODE='P0002'; END IF;
  previous:=to_jsonb(member);
  IF coalesce((fields->>'whatsapp_enabled')::boolean,member.whatsapp_enabled) AND member.whatsapp_contact_id IS NULL THEN RAISE EXCEPTION 'A verified WhatsApp contact is required first' USING ERRCODE='22023'; END IF;
  UPDATE curation_members SET email_enabled=coalesce((fields->>'email_enabled')::boolean,email_enabled),whatsapp_enabled=coalesce((fields->>'whatsapp_enabled')::boolean,whatsapp_enabled),updated_at=clock_timestamp() WHERE admin_id=p_admin RETURNING to_jsonb(curation_members.*) INTO saved;
  record_id:=p_admin;action_body:='Updated personal Curation notification preferences';
 ELSIF p_action='import_nomination' THEN
  input_id:=nullif(p_data->>'id','')::uuid;
  IF input_id IS NULL THEN RAISE EXCEPTION 'Choose a nomination' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('curation-nomination:'||input_id::text,53));
  SELECT * INTO nomination FROM speaker_nominations WHERE id=input_id FOR SHARE;
  IF NOT FOUND OR nomination.status IN ('spam','archived') THEN RAISE EXCEPTION 'Nomination unavailable' USING ERRCODE='P0002'; END IF;
  SELECT * INTO candidate FROM curation_candidates WHERE source_nomination_id=input_id FOR UPDATE;
  IF FOUND THEN
   result:=jsonb_build_object('item',to_jsonb(candidate),'action',p_action,'alreadyImported',true,'replayed',false);
   INSERT INTO curation_requests VALUES(p_request,p_admin,p_action,p_data,result,now());
   INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,'CURATION_NOMINATION_IMPORT_REUSED','CURATION_CANDIDATE',candidate.id::text,'Existing imported nomination returned without creating a duplicate candidate');
   RETURN result;
  END IF;
  PERFORM curation_validate_owner(nullif(fields->>'owner_id','')::uuid);
  INSERT INTO curation_candidates(name,email,phone,topic,notes,source_nomination_id,owner_id,created_by)
  VALUES(trim(nomination.nominee_first_name||' '||nomination.nominee_last_name),coalesce(lower(nomination.nominee_email),''),coalesce(nomination.nominee_phone,''),left(coalesce(nomination.unique_idea,''),1000),left('Imported nomination '||nomination.reference||'. Review the original submission in Speakers. '||coalesce(nomination.nominee_bio,''),8000),input_id,nullif(fields->>'owner_id','')::uuid,p_admin) RETURNING * INTO candidate;
  saved:=to_jsonb(candidate);record_id:=candidate.id;candidate_id:=candidate.id;action_body:='Imported speaker nomination '||nomination.reference;
 ELSE
  input_id:=coalesce(nullif(p_data->>'id','')::uuid,gen_random_uuid());
  IF p_action IN ('candidate','task','meeting') THEN
   IF p_data ? 'version' AND jsonb_typeof(p_data->'version')<>'number' THEN RAISE EXCEPTION 'Invalid record version' USING ERRCODE='22023'; END IF;
   expected_version:=coalesce((p_data->>'version')::integer,0);
   IF expected_version<0 THEN RAISE EXCEPTION 'Invalid record version' USING ERRCODE='22023'; END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended('curation-'||p_action||':'||input_id::text,53));
  END IF;
  IF p_action='candidate' THEN
   SELECT * INTO candidate FROM curation_candidates WHERE id=input_id FOR UPDATE;
   IF FOUND THEN previous:=to_jsonb(candidate); ELSE candidate.id:=input_id;candidate.email:='';candidate.phone:='';candidate.organization:='';candidate.title:='';candidate.topic:='';candidate.pillar:='';candidate.stage:='new';candidate.next_action:='';candidate.notes:='';candidate.version:=0;candidate.created_by:=p_admin;candidate.created_at:=now(); END IF;
   IF candidate.version<>expected_version THEN RAISE EXCEPTION 'This candidate changed. Refresh before saving.' USING ERRCODE='40001'; END IF;
   candidate:=jsonb_populate_record(candidate,fields);
   candidate.name:=trim(candidate.name);candidate.email:=lower(trim(candidate.email));candidate.owner_id:=nullif(candidate.owner_id::text,'')::uuid;
   PERFORM curation_validate_owner(candidate.owner_id);
   INSERT INTO curation_candidates AS c(id,name,email,phone,organization,title,topic,pillar,stage,owner_id,next_followup_at,next_action,notes,source_nomination_id,version,created_by,created_at,updated_at)
   VALUES(candidate.id,candidate.name,candidate.email,candidate.phone,candidate.organization,candidate.title,candidate.topic,candidate.pillar,candidate.stage,candidate.owner_id,candidate.next_followup_at,candidate.next_action,candidate.notes,candidate.source_nomination_id,candidate.version+1,candidate.created_by,candidate.created_at,clock_timestamp())
   ON CONFLICT(id) DO UPDATE SET name=excluded.name,email=excluded.email,phone=excluded.phone,organization=excluded.organization,title=excluded.title,topic=excluded.topic,pillar=excluded.pillar,stage=excluded.stage,owner_id=excluded.owner_id,next_followup_at=excluded.next_followup_at,next_action=excluded.next_action,notes=excluded.notes,version=excluded.version,updated_at=excluded.updated_at RETURNING to_jsonb(c) INTO saved;
   record_id:=candidate.id;candidate_id:=candidate.id;action_body:=(CASE WHEN previous IS NULL THEN 'Added ' ELSE 'Updated ' END)||candidate.name||' · '||candidate.stage;
  ELSIF p_action='task' THEN
   SELECT * INTO task FROM curation_tasks WHERE id=input_id FOR UPDATE;
   IF FOUND THEN previous:=to_jsonb(task); ELSE task.id:=input_id;task.description:='';task.status:='todo';task.priority:='normal';task.version:=0;task.created_by:=p_admin;task.created_at:=now(); END IF;
   IF task.version<>expected_version THEN RAISE EXCEPTION 'This task changed. Refresh before saving.' USING ERRCODE='40001'; END IF;
   task:=jsonb_populate_record(task,fields);task.title:=trim(task.title);PERFORM curation_validate_owner(task.owner_id);
   INSERT INTO curation_tasks AS t(id,candidate_id,title,description,owner_id,due_at,status,priority,version,created_by,created_at,updated_at)
   VALUES(task.id,task.candidate_id,task.title,task.description,task.owner_id,task.due_at,task.status,task.priority,task.version+1,task.created_by,task.created_at,clock_timestamp())
   ON CONFLICT(id) DO UPDATE SET candidate_id=excluded.candidate_id,title=excluded.title,description=excluded.description,owner_id=excluded.owner_id,due_at=excluded.due_at,status=excluded.status,priority=excluded.priority,version=excluded.version,updated_at=excluded.updated_at RETURNING to_jsonb(t) INTO saved;
   record_id:=task.id;candidate_id:=task.candidate_id;task_id:=task.id;action_body:=(CASE WHEN previous IS NULL THEN 'Created task: ' ELSE 'Updated task: ' END)||task.title||' · '||task.status;
  ELSIF p_action='meeting' THEN
   SELECT * INTO meeting FROM curation_meetings WHERE id=input_id FOR UPDATE;
   IF FOUND THEN previous:=to_jsonb(meeting);old_meeting:=meeting; ELSE meeting.id:=input_id;meeting.location:='';meeting.meeting_url:='';meeting.google_url:='';meeting.agenda:='';meeting.notes:='';meeting.outcome:='';meeting.status:='draft';meeting.participant_ids:='{}';meeting.guests:='[]';meeting.google_event_id:='';meeting.version:=0;meeting.created_by:=p_admin;meeting.created_at:=now(); END IF;
   IF meeting.version<>expected_version THEN RAISE EXCEPTION 'This meeting changed. Refresh before saving.' USING ERRCODE='40001'; END IF;
   IF previous IS NOT NULL AND meeting.status IN ('scheduling','review') THEN RAISE EXCEPTION 'Resolve the pending calendar operation before editing this meeting.' USING ERRCODE='40001'; END IF;
   meeting:=jsonb_populate_record(meeting,fields);meeting.title:=trim(meeting.title);
   IF previous IS NULL AND meeting.status<>'draft' OR previous IS NOT NULL AND meeting.status NOT IN ('draft','scheduled','completed','cancelled') THEN RAISE EXCEPTION 'Use the calendar action to schedule a meeting.' USING ERRCODE='22023'; END IF;
   IF previous IS NOT NULL AND old_meeting.status='draft' AND meeting.status NOT IN ('draft','cancelled') THEN RAISE EXCEPTION 'Use the calendar action to schedule a meeting.' USING ERRCODE='22023'; END IF;
   IF previous IS NOT NULL AND old_meeting.google_event_id<>'' AND (
    ROW(meeting.title,meeting.starts_at,meeting.ends_at,meeting.location,meeting.meeting_url,meeting.agenda,meeting.participant_ids,meeting.guests,meeting.candidate_id) IS DISTINCT FROM ROW(old_meeting.title,old_meeting.starts_at,old_meeting.ends_at,old_meeting.location,old_meeting.meeting_url,old_meeting.agenda,old_meeting.participant_ids,old_meeting.guests,old_meeting.candidate_id)
    OR meeting.status NOT IN (old_meeting.status,'completed')) THEN RAISE EXCEPTION 'Use the calendar action to update or cancel the Google invitation.' USING ERRCODE='22023'; END IF;
   IF meeting.status='completed' AND meeting.ends_at>now() THEN RAISE EXCEPTION 'This meeting has not ended yet.' USING ERRCODE='22023'; END IF;
   SELECT coalesce(array_agg(DISTINCT value ORDER BY value),'{}') INTO ids FROM unnest(meeting.participant_ids) value;
   IF cardinality(ids)>20 OR meeting.participant_ids IS NULL OR array_position(ids,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Choose up to 20 team invitees.' USING ERRCODE='22023'; END IF;
   FOREACH person IN ARRAY ids LOOP PERFORM curation_validate_owner(person); END LOOP; meeting.participant_ids:=ids;
   guest_rows:='[]';
   IF jsonb_typeof(meeting.guests)<>'array' OR jsonb_array_length(meeting.guests)>20 THEN RAISE EXCEPTION 'Choose up to 20 guests.' USING ERRCODE='22023'; END IF;
   FOR guest IN SELECT value FROM jsonb_array_elements(meeting.guests) LOOP
    IF jsonb_typeof(guest)<>'object' OR jsonb_typeof(guest->'email') IS DISTINCT FROM 'string' OR (guest ? 'name' AND jsonb_typeof(guest->'name') NOT IN ('string','null')) OR length(coalesce(guest->>'email',''))>320 OR coalesce(guest->>'email','') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(coalesce(guest->>'name',''))>160 THEN RAISE EXCEPTION 'Invalid guest contact.' USING ERRCODE='22023'; END IF;
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(guest_rows) g WHERE g->>'email'=lower(trim(guest->>'email'))) THEN guest_rows:=guest_rows||jsonb_build_array(jsonb_build_object('email',lower(trim(guest->>'email')),'name',trim(coalesce(guest->>'name','')))); END IF;
   END LOOP; meeting.guests:=guest_rows;
   INSERT INTO curation_meetings AS t(id,candidate_id,title,starts_at,ends_at,location,meeting_url,google_url,agenda,notes,outcome,status,participant_ids,guests,google_event_id,version,created_by,created_at,updated_at)
   VALUES(meeting.id,meeting.candidate_id,meeting.title,meeting.starts_at,meeting.ends_at,meeting.location,meeting.meeting_url,meeting.google_url,meeting.agenda,meeting.notes,meeting.outcome,meeting.status,meeting.participant_ids,meeting.guests,meeting.google_event_id,meeting.version+1,meeting.created_by,meeting.created_at,clock_timestamp())
   ON CONFLICT(id) DO UPDATE SET candidate_id=excluded.candidate_id,title=excluded.title,starts_at=excluded.starts_at,ends_at=excluded.ends_at,location=excluded.location,meeting_url=excluded.meeting_url,agenda=excluded.agenda,notes=excluded.notes,outcome=excluded.outcome,status=excluded.status,participant_ids=excluded.participant_ids,guests=excluded.guests,version=excluded.version,updated_at=excluded.updated_at RETURNING to_jsonb(t) INTO saved;
   record_id:=meeting.id;candidate_id:=meeting.candidate_id;meeting_id:=meeting.id;action_body:=(CASE WHEN previous IS NULL THEN 'Created meeting draft: ' ELSE 'Updated meeting: ' END)||meeting.title;
  ELSIF p_action='activity' THEN
   IF length(trim(coalesce(fields->>'body','')))=0 OR length(fields->>'body')>4000 THEN RAISE EXCEPTION 'Add a short activity note.' USING ERRCODE='22023'; END IF;
   candidate_id:=nullif(fields->>'candidate_id','')::uuid;task_id:=nullif(fields->>'task_id','')::uuid;meeting_id:=nullif(fields->>'meeting_id','')::uuid;
   IF candidate_id IS NULL AND task_id IS NULL AND meeting_id IS NULL THEN RAISE EXCEPTION 'Link the note to a candidate, task or meeting.' USING ERRCODE='22023'; END IF;
   IF task_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM curation_tasks WHERE id=task_id AND (mutation.candidate_id IS NULL OR curation_tasks.candidate_id=mutation.candidate_id)) THEN RAISE EXCEPTION 'Task does not match this candidate.' USING ERRCODE='22023'; END IF;
   IF meeting_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM curation_meetings WHERE id=meeting_id AND (mutation.candidate_id IS NULL OR curation_meetings.candidate_id=mutation.candidate_id)) THEN RAISE EXCEPTION 'Meeting does not match this candidate.' USING ERRCODE='22023'; END IF;
   record_id:=input_id;action_body:=trim(fields->>'body');saved:=jsonb_build_object('id',record_id,'body',action_body);
  END IF;
 END IF;
 IF saved IS NULL OR record_id IS NULL THEN RAISE EXCEPTION 'Curation update did not produce a record'; END IF;
 INSERT INTO curation_activity(id,admin_id,candidate_id,task_id,meeting_id,action,body)
 VALUES(CASE WHEN p_action='activity' THEN record_id ELSE gen_random_uuid() END,p_admin,candidate_id,task_id,meeting_id,p_action,action_body);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason)
 VALUES(p_admin,'CURATION_'||upper(p_action)||'_SAVED','CURATION',record_id::text,previous,saved,action_body);
 result:=jsonb_build_object('item',saved,'action',p_action,'replayed',false);
 INSERT INTO curation_requests VALUES(p_request,p_admin,p_action,p_data,result,now());
 RETURN result;
END $$;

CREATE FUNCTION public.curation_provision_member(p_admin uuid,p_request uuid,p_target uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
<<provision>>
DECLARE prior curation_requests; target admin_users; registration organizer_registrations; member curation_members; input jsonb; result jsonb;
 input_email text; input_username text; input_name text; registration_id uuid; contact_id uuid; created boolean:=false;
BEGIN
 IF NOT curation_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501'; END IF;
 IF p_request IS NULL OR p_target IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE k NOT IN ('username','displayName','email','passwordHash','registrationId','whatsappContactId')) THEN RAISE EXCEPTION 'Invalid member request' USING ERRCODE='22023'; END IF;
 input:=(p_data-'passwordHash')||jsonb_build_object('target',p_target,'passwordHashFingerprint',md5(coalesce(p_data->>'passwordHash','')));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,53));
 SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN
  IF prior.admin_id<>p_admin OR prior.action<>'provision_member' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request key was reused' USING ERRCODE='22023'; END IF;
  RETURN prior.result||'{"replayed":true}'::jsonb;
 END IF;
 input_email:=lower(trim(coalesce(p_data->>'email','')));input_username:=lower(trim(coalesce(p_data->>'username','')));input_name:=trim(coalesce(p_data->>'displayName',''));
 registration_id:=nullif(p_data->>'registrationId','')::uuid;contact_id:=nullif(p_data->>'whatsappContactId','')::uuid;
 IF input_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(input_email)>320 OR input_username !~ '^[a-z0-9._-]{4,100}$' OR length(input_name) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Valid account identity required' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('curation-account:'||input_email,53));
 SELECT * INTO target FROM admin_users WHERE id=p_target FOR UPDATE;
 IF FOUND AND (lower(target.username)<>input_username OR lower(coalesce(target.email,''))<>input_email OR target.status<>'active' OR NOT (curation_is_management(target.id) OR target.role='Curation Team')) THEN RAISE EXCEPTION 'An existing account has a different identity or role; no change was made' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM admin_users WHERE id<>p_target AND (lower(username)=input_username OR lower(coalesce(email,''))=input_email)) THEN RAISE EXCEPTION 'An account already uses this name or email' USING ERRCODE='22023'; END IF;
 IF registration_id IS NOT NULL THEN
  SELECT * INTO registration FROM organizer_registrations WHERE id=registration_id AND lower(email)=input_email FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organizer registration identity mismatch' USING ERRCODE='22023'; END IF;
 END IF;
 IF NOT curation_is_management(p_target) AND (registration.id IS NULL OR NOT EXISTS(SELECT 1 FROM interview_candidates WHERE lower(email)=input_email AND decision_status='approved')) THEN RAISE EXCEPTION 'An accepted, registered organizer is required' USING ERRCODE='22023'; END IF;
 IF contact_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM whatsapp_contacts w WHERE w.id=contact_id AND w.registration_id=provision.registration_id) THEN RAISE EXCEPTION 'WhatsApp contact does not belong to this organizer' USING ERRCODE='22023'; END IF;
 IF target.id IS NULL THEN
  IF coalesce(p_data->>'passwordHash','') !~ '^\$2[aby]\$12\$[./A-Za-z0-9]{53}$' THEN RAISE EXCEPTION 'An unusable random bcrypt bootstrap password is required' USING ERRCODE='22023'; END IF;
  INSERT INTO admin_users(id,username,display_name,email,recovery_email,password_hash,role,status,must_change_password,session_version,created_by_admin_id,page_access)
  VALUES(p_target,input_username,input_name,input_email,input_email,p_data->>'passwordHash','Curation Team','active',true,1,p_admin,ARRAY['/admin/curation','/admin/speakers']) RETURNING * INTO target;
  created:=true;
 END IF;
 SELECT * INTO member FROM curation_members WHERE admin_id=p_target FOR UPDATE;
 IF FOUND AND member.registration_id IS NOT NULL AND member.registration_id IS DISTINCT FROM registration_id THEN RAISE EXCEPTION 'Existing organizer membership cannot be reassigned' USING ERRCODE='22023'; END IF;
 INSERT INTO curation_members AS m(admin_id,name,email,registration_id,whatsapp_contact_id)
 VALUES(p_target,input_name,input_email,registration_id,contact_id)
 ON CONFLICT(admin_id) DO UPDATE SET name=excluded.name,email=excluded.email,registration_id=coalesce(m.registration_id,excluded.registration_id),whatsapp_contact_id=coalesce(excluded.whatsapp_contact_id,m.whatsapp_contact_id),updated_at=clock_timestamp() RETURNING * INTO member;
 result:=jsonb_build_object('user',jsonb_build_object('id',target.id,'username',target.username,'display_name',target.display_name,'email',target.email,'role',target.role,'status',target.status,'page_access',target.page_access),'member',to_jsonb(member),'created',created,'replayed',false);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'CURATION_ACCOUNT_PROVISIONED','ADMIN_USER',p_target::text,result,'Individual Curation account linked to the accepted organizer identity; existing management credentials and privileges preserved');
 INSERT INTO curation_requests VALUES(p_request,p_admin,'provision_member',input,result,now());
 RETURN result;
END $$;

CREATE FUNCTION public.curation_issue_invite(p_admin uuid,p_request uuid,p_member uuid,p_hash text,p_batch uuid,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior curation_requests; member curation_members; invitation_id uuid; job_id uuid; result jsonb;
BEGIN
 IF NOT curation_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501'; END IF;
 IF p_request IS NULL OR p_batch IS NULL OR p_hash !~ '^[a-f0-9]{64}$' OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload->>'version' IS DISTINCT FROM '1' OR nullif(p_payload->>'ciphertext','') IS NULL THEN RAISE EXCEPTION 'Encrypted invitation required' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,53));
 SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN
  IF prior.admin_id<>p_admin OR prior.action<>'account_invite' OR prior.input IS DISTINCT FROM jsonb_build_object('member',p_member) THEN RAISE EXCEPTION 'Request key reused' USING ERRCODE='22023'; END IF;
  RETURN prior.result||'{"replayed":true}'::jsonb;
 END IF;
 PERFORM curation_require_member(p_member);
 SELECT * INTO member FROM curation_members WHERE admin_id=p_member FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_member AND role='Curation Team') THEN RAISE EXCEPTION 'Choose an active Curation account' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM curation_requests WHERE action='account_invite' AND input->>'member'=p_member::text AND created_at>now()-interval '24 hours')>=3 THEN RAISE EXCEPTION 'Invitation daily limit reached' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM email_delivery_jobs j JOIN curation_account_invites i ON j.context->>'invitationId'=i.id::text WHERE i.admin_id=p_member AND j.context->>'kind'='CURATION_ACCOUNT_INVITE' AND j.status IN ('SENDING','REVIEW')) THEN RAISE EXCEPTION 'Previous account message requires delivery review' USING ERRCODE='40001'; END IF;
 UPDATE curation_account_invites SET expires_at=least(expires_at,now()) WHERE admin_id=p_member AND used_at IS NULL;
 UPDATE email_delivery_jobs j SET status='CANCELLED',last_error='Superseded by a newer Curation setup invitation' FROM curation_account_invites i WHERE j.context->>'invitationId'=i.id::text AND i.admin_id=p_member AND j.context->>'kind'='CURATION_ACCOUNT_INVITE' AND j.status='QUEUED';
 INSERT INTO curation_account_invites(admin_id,token_hash,expires_at) VALUES(p_member,p_hash,now()+interval '7 days') RETURNING id INTO invitation_id;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload)
 VALUES(p_batch,p_request,p_admin,p_request::text,'Your TEDxAmman Curation workspace access','CURATION_ACCOUNT_INVITE',p_payload);
 INSERT INTO email_delivery_jobs(batch_id,recipient,context) VALUES(p_batch,lower(member.email),jsonb_build_object('kind','CURATION_ACCOUNT_INVITE','invitationId',invitation_id)) RETURNING id INTO job_id;
 result:=jsonb_build_object('id',invitation_id,'jobId',job_id,'replayed',false);
 INSERT INTO curation_requests VALUES(p_request,p_admin,'account_invite',jsonb_build_object('member',p_member),result,now());
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,'CURATION_ACCOUNT_INVITED','ADMIN_USER',p_member::text,'Single-use seven-day activation link queued in encrypted email; earlier unused links and queued copies superseded');
 RETURN result;
END $$;
CREATE FUNCTION public.curation_account_email_eligible(p_job uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM email_delivery_jobs j JOIN email_delivery_batches b ON b.id=j.batch_id JOIN curation_account_invites i ON i.id::text=j.context->>'invitationId' JOIN curation_members m ON m.admin_id=i.admin_id JOIN admin_users a ON a.id=m.admin_id
 WHERE j.id=p_job AND b.email_type='CURATION_ACCOUNT_INVITE' AND j.context->>'kind'='CURATION_ACCOUNT_INVITE' AND i.used_at IS NULL AND i.expires_at>now() AND m.active AND a.status='active' AND a.role='Curation Team' AND lower(m.email)=lower(j.recipient) AND a.page_access @> ARRAY['/admin/curation','/admin/speakers']::text[] AND a.page_access <@ ARRAY['/admin/curation','/admin/speakers']::text[] AND cardinality(a.page_access)=2 AND curation_is_management(b.requested_by)) $$;
CREATE FUNCTION public.curation_email_eligible(p_job uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT curation_account_email_eligible(p_job) $$;
CREATE FUNCTION public.curation_activate_account(p_hash text,p_password text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE invitation curation_account_invites; username text;
BEGIN
 IF p_hash IS NULL OR p_password IS NULL OR p_hash !~ '^[a-f0-9]{64}$' OR length(p_password)<15 OR octet_length(p_password)>72 OR lower(p_password) ~ '(password|tedxamman|12345678|qwerty)' THEN RETURN false; END IF;
 SELECT * INTO invitation FROM curation_account_invites WHERE token_hash=p_hash FOR UPDATE;
 IF NOT FOUND OR invitation.used_at IS NOT NULL OR invitation.expires_at<=now() THEN RETURN false; END IF;
 PERFORM curation_require_member(invitation.admin_id);
 SELECT a.username INTO username FROM admin_users a WHERE a.id=invitation.admin_id AND a.role='Curation Team';
 IF username IS NULL OR strpos(lower(p_password),lower(username))>0 THEN RETURN false; END IF;
 UPDATE admin_users SET password_hash=extensions.crypt(p_password,extensions.gen_salt('bf',12)),password_changed_at=now(),must_change_password=false,session_version=session_version+1,updated_at=clock_timestamp() WHERE id=invitation.admin_id AND role='Curation Team';
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE curation_account_invites SET used_at=now() WHERE id=invitation.id;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(invitation.admin_id,'CURATION_ACCOUNT_ACTIVATED','ADMIN_USER',invitation.admin_id::text,'Single-use Curation setup link consumed, password set and earlier sessions revoked');
 RETURN true;
END $$;
CREATE FUNCTION public.curation_verify_password(p_admin uuid,p_password text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM curation_require_member(p_admin);
 RETURN coalesce((SELECT password_hash=extensions.crypt(p_password,password_hash) FROM admin_users WHERE id=p_admin AND role='Curation Team' AND status='active' AND NOT must_change_password AND octet_length(p_password) BETWEEN 1 AND 72),false);
END $$;

DO $$ DECLARE t text;f record;BEGIN
 FOREACH t IN ARRAY ARRAY['curation_members','curation_candidates','curation_tasks','curation_meetings','curation_activity','curation_requests','curation_account_invites'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC,anon,authenticated',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE ON TABLE public.%I TO service_role',t);
 END LOOP;
 FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (p.proname LIKE 'curation\_%' ESCAPE '\' OR p.proname IN ('admin_role_pages','admin_role_pages_before_curation')) LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);
 END LOOP;
END $$;
COMMIT;
