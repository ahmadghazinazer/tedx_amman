-- Apply after phase 43. No historical operational scripts are replayed.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.sponsor_members(
 admin_id uuid PRIMARY KEY REFERENCES public.admin_users(id),name text NOT NULL,email text NOT NULL,
 roster_id uuid REFERENCES public.team_members(id),registration_id uuid REFERENCES public.organizer_registrations(id),
 whatsapp_contact_id uuid REFERENCES public.whatsapp_contacts(id),active boolean NOT NULL DEFAULT true,
 email_enabled boolean NOT NULL DEFAULT true,whatsapp_enabled boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_accounts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),company_name text NOT NULL CHECK(length(trim(company_name)) BETWEEN 1 AND 300),
 company_key text GENERATED ALWAYS AS(regexp_replace(lower(trim(company_name)),'[[:space:][:punct:]]+','','g')) STORED UNIQUE,
 industry text NOT NULL DEFAULT '',category text NOT NULL DEFAULT 'Other',tier text NOT NULL DEFAULT 'To Be Determined',priority text NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Critical','High','Medium','Low')),
 stage text NOT NULL DEFAULT 'Identified' CHECK(stage IN ('Identified','Initial Outreach','Follow-Up','Meeting Scheduled','Meeting Completed','Proposal Sent','Negotiating','Internal Review','Contract Drafting','Contract Sent','Contract Signed','Invoice Issued','Payment Pending','Confirmed','Activation Planning','Delivering','Completed','Declined','On Hold')),
 contact_name text NOT NULL DEFAULT '',contact_title text NOT NULL DEFAULT '',contact_email text NOT NULL DEFAULT '',contact_phone text NOT NULL DEFAULT '',website text NOT NULL DEFAULT '',
 owner_id uuid REFERENCES public.sponsor_members(admin_id),contribution_type text NOT NULL DEFAULT 'Under Discussion',
 proposed_cash numeric(12,2) NOT NULL DEFAULT 0 CHECK(proposed_cash>=0),confirmed_cash numeric(12,2) NOT NULL DEFAULT 0 CHECK(confirmed_cash>=0),approved_in_kind numeric(12,2) NOT NULL DEFAULT 0 CHECK(approved_in_kind>=0),probability integer NOT NULL DEFAULT 0 CHECK(probability BETWEEN 0 AND 100),
 last_contact_at timestamptz,next_followup_at timestamptz,next_action text NOT NULL DEFAULT '',proposal_status text NOT NULL DEFAULT 'Not Prepared',contract_status text NOT NULL DEFAULT 'Not Started',contract_url text NOT NULL DEFAULT '',invoice_status text NOT NULL DEFAULT 'Not Issued',invoice_number text NOT NULL DEFAULT '',payment_due_at timestamptz,in_kind_status text NOT NULL DEFAULT 'Not Started',risk text NOT NULL DEFAULT 'Low' CHECK(risk IN ('Low','Medium','High','Critical')),
 notes text NOT NULL DEFAULT '',import_review boolean NOT NULL DEFAULT false,source jsonb NOT NULL DEFAULT '{}',version integer NOT NULL DEFAULT 1,
 created_by uuid REFERENCES public.admin_users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_meetings(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),sponsor_id uuid NOT NULL REFERENCES public.sponsor_accounts(id),title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 300),
 starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL CHECK(ends_at>starts_at AND ends_at<=starts_at+interval '8 hours'),
 location text NOT NULL DEFAULT '',meeting_url text NOT NULL DEFAULT '',agenda text NOT NULL DEFAULT '',notes text NOT NULL DEFAULT '',outcome text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','completed','cancelled')),organizer_id uuid NOT NULL REFERENCES public.sponsor_members(admin_id),
 participant_ids uuid[] NOT NULL CHECK(cardinality(participant_ids) BETWEEN 1 AND 8),responses jsonb NOT NULL DEFAULT '{}',version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_tasks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),sponsor_id uuid REFERENCES public.sponsor_accounts(id),title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 300),
 assignee_id uuid NOT NULL REFERENCES public.sponsor_members(admin_id),due_at timestamptz NOT NULL,status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','done','cancelled')),
 priority text NOT NULL DEFAULT 'Medium' CHECK(priority IN ('Critical','High','Medium','Low')),notes text NOT NULL DEFAULT '',version integer NOT NULL DEFAULT 1,
 created_by uuid REFERENCES public.admin_users(id),created_at timestamptz NOT NULL DEFAULT now(),completed_at timestamptz,updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_activities(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),sponsor_id uuid REFERENCES public.sponsor_accounts(id),actor_id uuid NOT NULL REFERENCES public.sponsor_members(admin_id),
 kind text NOT NULL CHECK(kind IN ('call','email','whatsapp','meeting_scheduled','meeting_completed','proposal','note','stage_change','task_completed','account_created','account_updated','funding_updated','budget_updated')),
 summary text NOT NULL CHECK(length(trim(summary)) BETWEEN 1 AND 4000),evidence_url text NOT NULL DEFAULT '',occurred_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_budget(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code text NOT NULL UNIQUE,category text NOT NULL DEFAULT '',description text NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 1000),priority text NOT NULL DEFAULT 'Medium',zone text NOT NULL DEFAULT '',vendor text NOT NULL DEFAULT '',
 estimate numeric(12,2) NOT NULL DEFAULT 0 CHECK(estimate>=0),final_amount numeric(12,2) CHECK(final_amount>=0),notes text NOT NULL DEFAULT '',source jsonb NOT NULL DEFAULT '{}',version integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_funding(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),sponsor_id uuid NOT NULL REFERENCES public.sponsor_accounts(id),budget_id uuid REFERENCES public.sponsor_budget(id),kind text NOT NULL CHECK(kind IN ('cash','in_kind')),method text NOT NULL CHECK(method IN ('bank_transfer','cash','direct_vendor','in_kind')),
 committed numeric(12,2) NOT NULL CHECK(committed>=0),received numeric(12,2) NOT NULL DEFAULT 0 CHECK(received>=0 AND received<=committed),proof_url text NOT NULL DEFAULT '',notes text NOT NULL DEFAULT '',version integer NOT NULL DEFAULT 1,approved_by uuid NOT NULL REFERENCES public.admin_users(id),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.sponsor_requests(request_id uuid PRIMARY KEY,admin_id uuid NOT NULL REFERENCES public.admin_users(id),action text NOT NULL,input jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.sponsor_settings(id boolean PRIMARY KEY DEFAULT true CHECK(id),enabled boolean NOT NULL DEFAULT true,email_enabled boolean NOT NULL DEFAULT true,whatsapp_enabled boolean NOT NULL DEFAULT true,weekly_day integer NOT NULL DEFAULT 0 CHECK(weekly_day BETWEEN 0 AND 6),weekly_hour integer NOT NULL DEFAULT 9 CHECK(weekly_hour BETWEEN 0 AND 23),updated_at timestamptz NOT NULL DEFAULT now());
INSERT INTO public.sponsor_settings(id) VALUES(true);
CREATE TABLE public.sponsor_notifications(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),event_key text NOT NULL,recipient_id uuid NOT NULL REFERENCES public.sponsor_members(admin_id),channel text NOT NULL CHECK(channel IN ('email','whatsapp')),
 kind text NOT NULL,entity_type text NOT NULL,entity_id uuid,entity_version integer,body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),
 due_at timestamptz NOT NULL DEFAULT now(),status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','QUEUED','SKIPPED','CANCELLED')),
 email_job_id uuid REFERENCES public.email_delivery_jobs(id),whatsapp_message_id uuid REFERENCES public.whatsapp_messages(id),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(event_key,recipient_id,channel)
);
CREATE TABLE public.sponsor_account_invites(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),admin_id uuid NOT NULL REFERENCES public.sponsor_members(admin_id),token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),expires_at timestamptz NOT NULL,used_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX sponsor_members_roster_idx ON public.sponsor_members(roster_id);CREATE INDEX sponsor_members_registration_idx ON public.sponsor_members(registration_id);CREATE INDEX sponsor_members_whatsapp_idx ON public.sponsor_members(whatsapp_contact_id);
CREATE INDEX sponsor_accounts_owner_idx ON public.sponsor_accounts(owner_id);CREATE INDEX sponsor_accounts_created_by_idx ON public.sponsor_accounts(created_by);CREATE INDEX sponsor_accounts_followup_idx ON public.sponsor_accounts(next_followup_at) WHERE next_followup_at IS NOT NULL;
CREATE INDEX sponsor_meetings_sponsor_idx ON public.sponsor_meetings(sponsor_id);CREATE INDEX sponsor_meetings_organizer_idx ON public.sponsor_meetings(organizer_id);CREATE INDEX sponsor_meetings_due_idx ON public.sponsor_meetings(starts_at) WHERE status='scheduled';
CREATE INDEX sponsor_tasks_sponsor_idx ON public.sponsor_tasks(sponsor_id);CREATE INDEX sponsor_tasks_assignee_idx ON public.sponsor_tasks(assignee_id);CREATE INDEX sponsor_tasks_creator_idx ON public.sponsor_tasks(created_by);CREATE INDEX sponsor_tasks_due_idx ON public.sponsor_tasks(due_at) WHERE status IN ('open','in_progress');
CREATE INDEX sponsor_activity_sponsor_idx ON public.sponsor_activities(sponsor_id);CREATE INDEX sponsor_activity_actor_time_idx ON public.sponsor_activities(actor_id,occurred_at);
CREATE INDEX sponsor_funding_sponsor_idx ON public.sponsor_funding(sponsor_id);CREATE INDEX sponsor_funding_budget_idx ON public.sponsor_funding(budget_id);CREATE INDEX sponsor_funding_approver_idx ON public.sponsor_funding(approved_by);
CREATE INDEX sponsor_requests_admin_idx ON public.sponsor_requests(admin_id);CREATE INDEX sponsor_notifications_recipient_idx ON public.sponsor_notifications(recipient_id);CREATE INDEX sponsor_notifications_email_idx ON public.sponsor_notifications(email_job_id);CREATE INDEX sponsor_notifications_whatsapp_idx ON public.sponsor_notifications(whatsapp_message_id);CREATE INDEX sponsor_notifications_due_idx ON public.sponsor_notifications(due_at) WHERE status='PENDING';CREATE INDEX sponsor_invites_admin_idx ON public.sponsor_account_invites(admin_id);
DO $$ DECLARE t text;BEGIN FOREACH t IN ARRAY ARRAY['sponsor_members','sponsor_accounts','sponsor_meetings','sponsor_tasks','sponsor_activities','sponsor_budget','sponsor_funding','sponsor_requests','sponsor_settings','sponsor_notifications','sponsor_account_invites'] LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated',t);EXECUTE format('GRANT SELECT,INSERT,UPDATE ON public.%I TO service_role',t);END LOOP;END $$;

CREATE FUNCTION public.sponsor_is_management(p_admin uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND role='Super Admin' AND status='active' AND lower(username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman')) $$;
CREATE FUNCTION public.sponsor_require_member(p_admin uuid) RETURNS void LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id WHERE m.admin_id=p_admin AND m.active AND a.status='active' AND (sponsor_is_management(a.id) OR (a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[]))) THEN RAISE EXCEPTION 'Sponsorship access denied' USING ERRCODE='42501';END IF;
END $$;
CREATE FUNCTION public.sponsor_management_ids() RETURNS uuid[] LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT coalesce(array_agg(admin_id),ARRAY[]::uuid[]) FROM sponsor_members WHERE active AND sponsor_is_management(admin_id) $$;
CREATE FUNCTION public.sponsor_emit(p_key text,p_kind text,p_entity text,p_id uuid,p_version integer,p_body text,p_recipients uuid[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 INSERT INTO sponsor_notifications(event_key,recipient_id,channel,kind,entity_type,entity_id,entity_version,body)
 SELECT p_key,m.admin_id,c.channel,p_kind,p_entity,p_id,p_version,left(p_body,3900)||E'\n\nhttps://tedxamman.org/admin/sponsorship\nTEDxAmman Management Team' FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id CROSS JOIN (VALUES('email'),('whatsapp')) c(channel) CROSS JOIN sponsor_settings s
 WHERE m.admin_id=ANY(p_recipients) AND m.active AND a.status='active' AND s.enabled AND
 ((c.channel='email' AND m.email_enabled AND s.email_enabled) OR (c.channel='whatsapp' AND m.whatsapp_enabled AND s.whatsapp_enabled AND m.whatsapp_contact_id IS NOT NULL AND p_kind IN ('meeting_updated','meeting_cancelled','meeting_24h','meeting_1h','task_due','followup_due','weekly_report')))
 ON CONFLICT(event_key,recipient_id,channel) DO NOTHING;
END $$;
CREATE FUNCTION public.sponsor_weekly_activity(p_start timestamptz,p_end timestamptz) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(row ORDER BY row->>'name'),'[]') FROM(SELECT jsonb_build_object('admin_id',m.admin_id,'name',m.name,
 'outreach',(SELECT count(*) FROM sponsor_activities WHERE actor_id=m.admin_id AND kind IN ('call','email','whatsapp') AND occurred_at>=p_start AND occurred_at<p_end),
 'companies',(SELECT count(DISTINCT sponsor_id) FROM sponsor_activities WHERE actor_id=m.admin_id AND kind IN ('call','email','whatsapp') AND occurred_at>=p_start AND occurred_at<p_end),
 'meetings_scheduled',(SELECT count(*) FROM sponsor_activities WHERE actor_id=m.admin_id AND kind='meeting_scheduled' AND occurred_at>=p_start AND occurred_at<p_end),
 'meetings_completed',(SELECT count(*) FROM sponsor_meetings WHERE status='completed' AND m.admin_id=ANY(participant_ids) AND ends_at>=p_start AND ends_at<p_end AND responses->>m.admin_id::text IS DISTINCT FROM 'declined'),
 'tasks_completed',(SELECT count(*) FROM sponsor_tasks WHERE assignee_id=m.admin_id AND status='done' AND completed_at>=p_start AND completed_at<p_end),
 'owned',(SELECT count(*) FROM sponsor_accounts WHERE owner_id=m.admin_id AND NOT import_review AND stage NOT IN ('Completed','Declined')),
 'overdue',(SELECT count(*) FROM sponsor_tasks WHERE assignee_id=m.admin_id AND status IN ('open','in_progress') AND due_at<now())) row FROM sponsor_members m WHERE m.active) q;
$$;
CREATE FUNCTION public.sponsor_dashboard(p_admin uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE period_start timestamptz;BEGIN
 PERFORM sponsor_require_member(p_admin);period_start:=date_trunc('week',now() AT TIME ZONE 'Asia/Amman') AT TIME ZONE 'Asia/Amman';
 RETURN jsonb_build_object('currentAdmin',p_admin,'management',sponsor_is_management(p_admin),
 'members',(SELECT coalesce(jsonb_agg(jsonb_build_object('admin_id',m.admin_id,'name',m.name,'email',m.email,'role',a.role,'active',m.active,'email_enabled',m.email_enabled,'whatsapp_enabled',m.whatsapp_enabled,'whatsapp_contact_id',m.whatsapp_contact_id,'whatsapp_available',c.phone IS NOT NULL AND NOT c.opted_out AND c.hold_reason='') ORDER BY m.name),'[]') FROM sponsor_members m JOIN admin_users a ON a.id=m.admin_id LEFT JOIN whatsapp_contacts c ON c.id=m.whatsapp_contact_id),
 'accounts',(SELECT coalesce(jsonb_agg(to_jsonb(a)-'company_key' ORDER BY company_name),'[]') FROM sponsor_accounts a),
 'meetings',(SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY starts_at),'[]') FROM sponsor_meetings m WHERE starts_at>now()-interval '90 days'),
 'tasks',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY due_at),'[]') FROM sponsor_tasks t WHERE status IN ('open','in_progress') OR updated_at>now()-interval '90 days'),
 'activities',(SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY occurred_at DESC),'[]') FROM(SELECT * FROM sponsor_activities ORDER BY occurred_at DESC,id LIMIT 500) a),
 'budget',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY code),'[]') FROM sponsor_budget b),
 'funding',(SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]') FROM sponsor_funding f),
 'notifications',(SELECT coalesce(jsonb_agg(to_jsonb(n)),'[]') FROM(SELECT n.id,n.recipient_id,n.kind,n.channel,n.body,n.status,n.created_at,n.email_job_id,n.whatsapp_message_id,coalesce(e.status,w.status) delivery_status FROM sponsor_notifications n LEFT JOIN email_delivery_jobs e ON e.id=n.email_job_id LEFT JOIN whatsapp_messages w ON w.id=n.whatsapp_message_id WHERE sponsor_is_management(p_admin) OR n.recipient_id=p_admin ORDER BY n.created_at DESC LIMIT 100) n),
 'settings',(SELECT to_jsonb(s)-'id' FROM sponsor_settings s),'weekly',sponsor_weekly_activity(period_start,now()),'period',jsonb_build_object('start',period_start,'end',now()),
 'connection',(SELECT jsonb_build_object('connected',enabled AND connected AND last_seen_at>now()-interval '3 minutes','last_seen_at',last_seen_at) FROM whatsapp_devices ORDER BY enabled DESC,last_seen_at DESC NULLS LAST LIMIT 1));
END $$;

CREATE FUNCTION public.sponsor_mutate(p_admin uuid,p_request uuid,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior sponsor_requests; a sponsor_accounts;old_a sponsor_accounts;mt sponsor_meetings;old_mt sponsor_meetings;t sponsor_tasks;old_t sponsor_tasks;b sponsor_budget;f sponsor_funding;old_f sponsor_funding;fields jsonb;newid uuid;kind text;summary text;recipients uuid[];v integer;result jsonb;actor text;body text;participant uuid;is_new boolean;used_amount numeric;budget_amount numeric;item jsonb;review_count integer:=0;
BEGIN
 PERFORM sponsor_require_member(p_admin);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,44));
 SELECT * INTO prior FROM sponsor_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>p_action OR prior.input IS DISTINCT FROM p_data THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result||'{"replayed":true}';END IF;
 SELECT name INTO actor FROM sponsor_members WHERE admin_id=p_admin;fields:=coalesce(p_data->'fields','{}');newid:=nullif(p_data->>'id','')::uuid;is_new:=newid IS NULL;kind:='note';recipients:=sponsor_management_ids();
 IF p_action='account' THEN
  IF is_new THEN INSERT INTO sponsor_accounts(company_name,created_by) VALUES(coalesce(fields->>'company_name',''),p_admin) RETURNING * INTO a;ELSE SELECT * INTO STRICT a FROM sponsor_accounts WHERE id=newid FOR UPDATE;IF a.version<>(p_data->>'version')::integer THEN RAISE EXCEPTION 'Record changed' USING ERRCODE='40001';END IF;END IF;old_a:=a;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k NOT IN ('company_name','industry','category','tier','priority','stage','contact_name','contact_title','contact_email','contact_phone','website','owner_id','contribution_type','proposed_cash','confirmed_cash','approved_in_kind','probability','last_contact_at','next_followup_at','next_action','proposal_status','contract_status','contract_url','invoice_status','invoice_number','payment_due_at','in_kind_status','risk','notes','import_review')) THEN RAISE EXCEPTION 'Invalid account field' USING ERRCODE='22023';END IF;
  a:=jsonb_populate_record(a,fields);
  IF (a.confirmed_cash<>old_a.confirmed_cash OR a.approved_in_kind<>old_a.approved_in_kind OR a.import_review IS DISTINCT FROM old_a.import_review) AND NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management must approve funding and imported records' USING ERRCODE='42501';END IF;
  IF a.owner_id IS NOT NULL THEN PERFORM sponsor_require_member(a.owner_id);END IF;
  IF a.confirmed_cash<(SELECT coalesce(sum(committed),0) FROM sponsor_funding sf WHERE sf.sponsor_id=a.id AND sf.kind='cash') OR a.approved_in_kind<(SELECT coalesce(sum(committed),0) FROM sponsor_funding sf WHERE sf.sponsor_id=a.id AND sf.kind='in_kind') THEN RAISE EXCEPTION 'Confirmed value cannot be lower than approved allocations' USING ERRCODE='22023';END IF;
  UPDATE sponsor_accounts SET company_name=trim(a.company_name),industry=a.industry,category=a.category,tier=a.tier,priority=a.priority,stage=a.stage,contact_name=a.contact_name,contact_title=a.contact_title,contact_email=a.contact_email,contact_phone=a.contact_phone,website=a.website,owner_id=a.owner_id,contribution_type=a.contribution_type,proposed_cash=a.proposed_cash,confirmed_cash=a.confirmed_cash,approved_in_kind=a.approved_in_kind,probability=a.probability,last_contact_at=a.last_contact_at,next_followup_at=a.next_followup_at,next_action=a.next_action,proposal_status=a.proposal_status,contract_status=a.contract_status,contract_url=a.contract_url,invoice_status=a.invoice_status,invoice_number=a.invoice_number,payment_due_at=a.payment_due_at,in_kind_status=a.in_kind_status,risk=a.risk,notes=a.notes,import_review=a.import_review,version=version+CASE WHEN is_new THEN 0 ELSE 1 END,updated_at=clock_timestamp() WHERE id=a.id RETURNING * INTO a;
  newid:=a.id;v:=a.version;kind:=CASE WHEN is_new THEN 'account_created' WHEN a.stage<>old_a.stage THEN 'stage_change' ELSE 'account_updated' END;summary:=CASE WHEN is_new THEN 'Added sponsor: '||a.company_name WHEN a.stage<>old_a.stage THEN a.company_name||': '||old_a.stage||' → '||a.stage ELSE 'Updated sponsor: '||a.company_name END;recipients:=recipients||ARRAY[a.owner_id,old_a.owner_id,p_admin];
 ELSIF p_action='activity' THEN
  SELECT * INTO STRICT a FROM sponsor_accounts WHERE id=(p_data->>'sponsor_id')::uuid FOR UPDATE;kind:=p_data->>'kind';IF kind NOT IN ('call','email','whatsapp','proposal','note') THEN RAISE EXCEPTION 'Invalid activity kind' USING ERRCODE='22023';END IF;
  IF length(trim(coalesce(p_data->>'summary','')))=0 OR length(p_data->>'summary')>4000 OR (p_data->>'occurred_at')::timestamptz>now()+interval '5 minutes' THEN RAISE EXCEPTION 'Invalid activity details' USING ERRCODE='22023';END IF;
  summary:=trim(p_data->>'summary');INSERT INTO sponsor_activities(sponsor_id,actor_id,kind,summary,evidence_url,occurred_at) VALUES(a.id,p_admin,kind,summary,coalesce(p_data->>'evidence_url',''),coalesce((p_data->>'occurred_at')::timestamptz,now())) RETURNING id INTO newid;
  IF kind IN ('call','email','whatsapp') THEN UPDATE sponsor_accounts SET last_contact_at=greatest(coalesce(last_contact_at,'-infinity'),coalesce((p_data->>'occurred_at')::timestamptz,now())),version=version+1,updated_at=clock_timestamp() WHERE id=a.id;END IF;recipients:=recipients||ARRAY[a.owner_id,p_admin];v:=a.version;
 ELSIF p_action='meeting' THEN
  PERFORM pg_advisory_xact_lock(44001);
  IF is_new THEN mt.id:=gen_random_uuid();mt.organizer_id:=p_admin;mt.participant_ids:=ARRAY[p_admin];mt.responses:='{}';mt.status:='scheduled';mt.location:='';mt.meeting_url:='';mt.agenda:='';mt.notes:='';mt.outcome:='';mt.version:=1;ELSE SELECT * INTO STRICT mt FROM sponsor_meetings WHERE id=newid FOR UPDATE;IF mt.version<>(p_data->>'version')::integer THEN RAISE EXCEPTION 'Meeting changed' USING ERRCODE='40001';END IF;END IF;old_mt:=mt;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k NOT IN ('sponsor_id','title','starts_at','ends_at','location','meeting_url','agenda','notes','outcome','status','participant_ids')) THEN RAISE EXCEPTION 'Invalid meeting field' USING ERRCODE='22023';END IF;
  mt:=jsonb_populate_record(mt,fields);SELECT * INTO STRICT a FROM sponsor_accounts WHERE id=mt.sponsor_id;
  FOREACH participant IN ARRAY mt.participant_ids LOOP PERFORM sponsor_require_member(participant);END LOOP;
  IF cardinality(mt.participant_ids)<>(SELECT count(DISTINCT x) FROM unnest(mt.participant_ids) x) THEN RAISE EXCEPTION 'Duplicate invitees' USING ERRCODE='22023';END IF;
  IF mt.status='scheduled' AND EXISTS(SELECT 1 FROM sponsor_meetings x WHERE x.id<>mt.id AND x.status='scheduled' AND x.starts_at<mt.ends_at AND x.ends_at>mt.starts_at AND x.participant_ids&&mt.participant_ids) THEN RAISE EXCEPTION 'An invited team member already has a meeting at this time' USING ERRCODE='23P01';END IF;
  IF mt.status='completed' AND (mt.ends_at>now() OR length(trim(mt.outcome))<8) THEN RAISE EXCEPTION 'Record a completed meeting outcome after it ends' USING ERRCODE='22023';END IF;
  IF is_new THEN INSERT INTO sponsor_meetings(id,sponsor_id,title,starts_at,ends_at,location,meeting_url,agenda,notes,outcome,status,organizer_id,participant_ids) VALUES(mt.id,mt.sponsor_id,mt.title,mt.starts_at,mt.ends_at,mt.location,mt.meeting_url,mt.agenda,mt.notes,mt.outcome,mt.status,p_admin,mt.participant_ids) RETURNING * INTO mt;
  ELSE UPDATE sponsor_meetings SET sponsor_id=mt.sponsor_id,title=mt.title,starts_at=mt.starts_at,ends_at=mt.ends_at,location=mt.location,meeting_url=mt.meeting_url,agenda=mt.agenda,notes=mt.notes,outcome=mt.outcome,status=mt.status,participant_ids=mt.participant_ids,responses=CASE WHEN starts_at IS DISTINCT FROM mt.starts_at OR ends_at IS DISTINCT FROM mt.ends_at THEN '{}'::jsonb ELSE responses END,version=version+1,updated_at=clock_timestamp() WHERE id=mt.id RETURNING * INTO mt;END IF;
  newid:=mt.id;v:=mt.version;kind:=CASE WHEN is_new THEN 'meeting_scheduled' WHEN mt.status='completed' AND old_mt.status<>'completed' THEN 'meeting_completed' ELSE 'note' END;summary:=CASE WHEN mt.status='cancelled' THEN 'Cancelled meeting: ' ELSE 'Meeting: ' END||a.company_name||' — '||mt.title;recipients:=recipients||mt.participant_ids||coalesce(old_mt.participant_ids,ARRAY[]::uuid[]);
 ELSIF p_action='rsvp' THEN
  SELECT * INTO STRICT mt FROM sponsor_meetings WHERE id=newid FOR UPDATE;IF NOT p_admin=ANY(mt.participant_ids) OR mt.status<>'scheduled' OR p_data->>'response' NOT IN ('accepted','declined','tentative') THEN RAISE EXCEPTION 'Invalid meeting response' USING ERRCODE='22023';END IF;
  UPDATE sponsor_meetings SET responses=jsonb_set(responses,ARRAY[p_admin::text],to_jsonb(p_data->>'response')),updated_at=clock_timestamp() WHERE id=mt.id;SELECT * INTO a FROM sponsor_accounts WHERE id=mt.sponsor_id;summary:='Meeting RSVP: '||mt.title||' — '||(p_data->>'response');recipients:=recipients||ARRAY[mt.organizer_id,p_admin];v:=mt.version;
 ELSIF p_action='task' THEN
  IF is_new THEN t.id:=gen_random_uuid();t.status:='open';t.priority:='Medium';t.notes:='';t.version:=1;t.created_by:=p_admin;ELSE SELECT * INTO STRICT t FROM sponsor_tasks WHERE id=newid FOR UPDATE;IF t.version<>(p_data->>'version')::integer THEN RAISE EXCEPTION 'Task changed' USING ERRCODE='40001';END IF;END IF;old_t:=t;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k NOT IN ('sponsor_id','title','assignee_id','due_at','status','priority','notes')) THEN RAISE EXCEPTION 'Invalid task field' USING ERRCODE='22023';END IF;t:=jsonb_populate_record(t,fields);PERFORM sponsor_require_member(t.assignee_id);IF t.sponsor_id IS NOT NULL THEN SELECT * INTO STRICT a FROM sponsor_accounts WHERE id=t.sponsor_id;END IF;
  IF is_new THEN INSERT INTO sponsor_tasks(id,sponsor_id,title,assignee_id,due_at,status,priority,notes,created_by,completed_at) VALUES(t.id,t.sponsor_id,t.title,t.assignee_id,t.due_at,t.status,t.priority,t.notes,p_admin,CASE WHEN t.status='done' THEN now() END) RETURNING * INTO t;
  ELSE UPDATE sponsor_tasks SET sponsor_id=t.sponsor_id,title=t.title,assignee_id=t.assignee_id,due_at=t.due_at,status=t.status,priority=t.priority,notes=t.notes,completed_at=CASE WHEN t.status='done' THEN coalesce(completed_at,now()) END,version=version+1,updated_at=clock_timestamp() WHERE id=t.id RETURNING * INTO t;END IF;
  newid:=t.id;v:=t.version;kind:=CASE WHEN t.status='done' AND old_t.status IS DISTINCT FROM 'done' THEN 'task_completed' ELSE 'note' END;summary:='Task: '||t.title||' — '||t.status;recipients:=recipients||ARRAY[t.assignee_id,old_t.assignee_id,p_admin];
 ELSIF p_action='budget' THEN
  IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management approval required' USING ERRCODE='42501';END IF;
  IF is_new THEN b.id:=gen_random_uuid();b.category:='';b.priority:='Medium';b.zone:='';b.vendor:='';b.estimate:=0;b.notes:='';b.source:='{}';b.version:=1;ELSE SELECT * INTO STRICT b FROM sponsor_budget WHERE id=newid FOR UPDATE;IF b.version<>(p_data->>'version')::integer THEN RAISE EXCEPTION 'Budget changed' USING ERRCODE='40001';END IF;END IF;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k NOT IN ('code','category','description','priority','zone','vendor','estimate','final_amount','notes')) THEN RAISE EXCEPTION 'Invalid budget field' USING ERRCODE='22023';END IF;b:=jsonb_populate_record(b,fields);
  IF coalesce(b.final_amount,b.estimate)<(SELECT coalesce(sum(committed),0) FROM sponsor_funding WHERE budget_id=b.id) THEN RAISE EXCEPTION 'Budget cannot be below approved coverage' USING ERRCODE='22023';END IF;
  IF is_new THEN INSERT INTO sponsor_budget(id,code,category,description,priority,zone,vendor,estimate,final_amount,notes) VALUES(b.id,b.code,b.category,b.description,b.priority,b.zone,b.vendor,b.estimate,b.final_amount,b.notes) RETURNING * INTO b;
  ELSE UPDATE sponsor_budget SET code=b.code,category=b.category,description=b.description,priority=b.priority,zone=b.zone,vendor=b.vendor,estimate=b.estimate,final_amount=b.final_amount,notes=b.notes,version=version+1,updated_at=clock_timestamp() WHERE id=b.id RETURNING * INTO b;END IF;newid:=b.id;v:=b.version;kind:='budget_updated';summary:='Budget updated: '||b.code||' — '||b.description;
 ELSIF p_action='funding' THEN
  IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management approval required' USING ERRCODE='42501';END IF;PERFORM pg_advisory_xact_lock(44002);
  IF is_new THEN f.id:=gen_random_uuid();f.received:=0;f.proof_url:='';f.notes:='';f.version:=1;ELSE SELECT * INTO STRICT f FROM sponsor_funding WHERE id=newid FOR UPDATE;IF f.version<>(p_data->>'version')::integer THEN RAISE EXCEPTION 'Allocation changed' USING ERRCODE='40001';END IF;END IF;old_f:=f;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(fields) k WHERE k NOT IN ('sponsor_id','budget_id','kind','method','committed','received','proof_url','notes')) THEN RAISE EXCEPTION 'Invalid funding field' USING ERRCODE='22023';END IF;f:=jsonb_populate_record(f,fields);SELECT * INTO STRICT a FROM sponsor_accounts WHERE id=f.sponsor_id FOR UPDATE;
  IF a.import_review THEN RAISE EXCEPTION 'Review imported sponsor before approving coverage' USING ERRCODE='22023';END IF;
  SELECT coalesce(sum(committed),0) INTO used_amount FROM sponsor_funding sf WHERE sf.sponsor_id=f.sponsor_id AND sf.kind=f.kind AND sf.id<>f.id;
  IF used_amount+f.committed>(CASE WHEN f.kind='cash' THEN a.confirmed_cash ELSE a.approved_in_kind END) THEN RAISE EXCEPTION 'Allocation exceeds approved sponsor commitment' USING ERRCODE='22023';END IF;
  IF f.budget_id IS NOT NULL THEN SELECT coalesce(final_amount,estimate) INTO STRICT budget_amount FROM sponsor_budget WHERE id=f.budget_id FOR UPDATE;IF f.committed+(SELECT coalesce(sum(committed),0) FROM sponsor_funding WHERE budget_id=f.budget_id AND id<>f.id)>budget_amount THEN RAISE EXCEPTION 'Allocation exceeds budget need' USING ERRCODE='22023';END IF;END IF;
  IF f.received>coalesce(old_f.received,0) AND length(trim(f.proof_url))=0 AND length(trim(f.notes))<12 THEN RAISE EXCEPTION 'Add payment evidence or a clear receipt note' USING ERRCODE='22023';END IF;
  IF is_new THEN INSERT INTO sponsor_funding(id,sponsor_id,budget_id,kind,method,committed,received,proof_url,notes,approved_by) VALUES(f.id,f.sponsor_id,f.budget_id,f.kind,f.method,f.committed,f.received,f.proof_url,f.notes,p_admin) RETURNING * INTO f;
  ELSE UPDATE sponsor_funding SET sponsor_id=f.sponsor_id,budget_id=f.budget_id,kind=f.kind,method=f.method,committed=f.committed,received=f.received,proof_url=f.proof_url,notes=f.notes,approved_by=p_admin,version=version+1,updated_at=clock_timestamp() WHERE id=f.id RETURNING * INTO f;END IF;
  newid:=f.id;v:=f.version;kind:='funding_updated';summary:='Funding updated: '||a.company_name||' — '||f.kind||' '||f.committed||' JOD committed; '||f.received||' received';recipients:=recipients||ARRAY[a.owner_id,p_admin];
 ELSIF p_action='review_import' THEN
  IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management approval required' USING ERRCODE='42501';END IF;
  IF jsonb_typeof(p_data->'items')<>'array' OR jsonb_array_length(p_data->'items') NOT BETWEEN 1 AND 200 OR (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(p_data->'items') x)<>jsonb_array_length(p_data->'items') THEN RAISE EXCEPTION 'Select distinct imported records' USING ERRCODE='22023';END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_data->'items') ORDER BY value->>'id' LOOP
   SELECT * INTO STRICT a FROM sponsor_accounts WHERE id=(item->>'id')::uuid FOR UPDATE;
   IF a.version<>(item->>'version')::integer OR NOT a.import_review THEN RAISE EXCEPTION 'An imported record changed; refresh before review' USING ERRCODE='40001';END IF;
   UPDATE sponsor_accounts SET import_review=false,version=version+1,updated_at=clock_timestamp() WHERE id=a.id;review_count:=review_count+1;
  END LOOP;
  a:=NULL;newid:=NULL;summary:='Management reviewed and activated '||review_count||' imported sponsor records for forecasts and due reminders.';recipients:=sponsor_management_ids();
 ELSIF p_action='preferences' THEN
  newid:=coalesce(newid,p_admin);IF newid<>p_admin AND NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
  UPDATE sponsor_members SET email_enabled=(p_data->>'email_enabled')::boolean,whatsapp_enabled=(p_data->>'whatsapp_enabled')::boolean WHERE admin_id=newid;IF NOT FOUND THEN RAISE EXCEPTION 'Member not found';END IF;summary:='Notification preferences updated';recipients:=ARRAY[p_admin];
 ELSIF p_action='settings' THEN
  IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management approval required' USING ERRCODE='42501';END IF;
  UPDATE sponsor_settings SET enabled=(p_data->>'enabled')::boolean,email_enabled=(p_data->>'email_enabled')::boolean,whatsapp_enabled=(p_data->>'whatsapp_enabled')::boolean,weekly_day=(p_data->>'weekly_day')::integer,weekly_hour=(p_data->>'weekly_hour')::integer,updated_at=clock_timestamp() WHERE id=true;summary:='Sponsorship notification schedule updated';
 ELSE RAISE EXCEPTION 'Invalid sponsorship action' USING ERRCODE='22023';END IF;
 IF p_action<>'activity' AND kind<>'note' THEN INSERT INTO sponsor_activities(sponsor_id,actor_id,kind,summary) VALUES(a.id,p_admin,kind,summary);END IF;
 body:=actor||E'\n'||summary;
 IF p_action='activity' THEN body:=actor||' recorded '||kind||' for '||a.company_name||E':\n'||summary;END IF;
 IF p_action='meeting' THEN body:=actor||E'\n'||summary||E'\nWhen: '||to_char(mt.starts_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||'–'||to_char(mt.ends_at AT TIME ZONE 'Asia/Amman','HH24:MI')||' (Amman)'||E'\nLocation: '||mt.location||CASE WHEN mt.meeting_url<>'' THEN E'\n'||mt.meeting_url ELSE '' END||E'\nAgenda: '||mt.agenda;END IF;
 PERFORM sponsor_emit(p_request::text,CASE WHEN p_action='meeting' THEN CASE WHEN mt.status='cancelled' THEN 'meeting_cancelled' WHEN mt.status='completed' THEN 'action' ELSE 'meeting_updated' END ELSE 'action' END,p_action,newid,v,body,recipients);
 result:=jsonb_build_object('id',newid,'version',v,'replayed',false);
 INSERT INTO sponsor_requests VALUES(p_request,p_admin,p_action,p_data,result,now());
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'SPONSORSHIP_'||upper(p_action),'SPONSORSHIP',coalesce(newid::text,p_admin::text),jsonb_build_object('request',p_request,'input',p_data),'Sponsorship workspace change and notification outbox committed together');
 RETURN result;
END $$;

CREATE FUNCTION public.sponsor_notification_eligible(p_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE n sponsor_notifications;m sponsor_members;a admin_users;s sponsor_settings;BEGIN
 SELECT * INTO n FROM sponsor_notifications WHERE id=p_id;IF NOT FOUND THEN RETURN false;END IF;SELECT * INTO m FROM sponsor_members WHERE admin_id=n.recipient_id;SELECT * INTO a FROM admin_users WHERE id=n.recipient_id;SELECT * INTO s FROM sponsor_settings;
 IF NOT m.active OR a.status<>'active' OR NOT(sponsor_is_management(a.id) OR (a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[])) OR NOT s.enabled OR (n.channel='email' AND (NOT m.email_enabled OR NOT s.email_enabled)) OR (n.channel='whatsapp' AND (NOT m.whatsapp_enabled OR NOT s.whatsapp_enabled)) THEN RETURN false;END IF;
 IF n.channel='whatsapp' AND NOT EXISTS(SELECT 1 FROM whatsapp_contacts c WHERE c.id=m.whatsapp_contact_id AND c.phone IS NOT NULL AND NOT c.opted_out AND c.hold_reason='') THEN RETURN false;END IF;
 IF n.kind IN ('meeting_24h','meeting_1h') AND NOT EXISTS(SELECT 1 FROM sponsor_meetings mt WHERE mt.id=n.entity_id AND mt.version=n.entity_version AND mt.status='scheduled' AND mt.starts_at>now() AND m.admin_id=ANY(mt.participant_ids) AND mt.responses->>m.admin_id::text IS DISTINCT FROM 'declined') THEN RETURN false;END IF;
 IF n.kind='meeting_updated' AND NOT EXISTS(SELECT 1 FROM sponsor_meetings mt WHERE mt.id=n.entity_id AND mt.version=n.entity_version AND mt.status='scheduled') THEN RETURN false;END IF;
 IF n.kind='task_due' AND NOT EXISTS(SELECT 1 FROM sponsor_tasks t WHERE t.id=n.entity_id AND t.version=n.entity_version AND t.status IN ('open','in_progress') AND (t.assignee_id=m.admin_id OR sponsor_is_management(m.admin_id))) THEN RETURN false;END IF;
 IF n.kind='followup_due' AND NOT EXISTS(SELECT 1 FROM sponsor_accounts x WHERE x.id=n.entity_id AND x.version=n.entity_version AND NOT x.import_review AND x.next_followup_at<=now() AND x.stage NOT IN ('Completed','Declined','On Hold') AND (x.owner_id=m.admin_id OR sponsor_is_management(m.admin_id))) THEN RETURN false;END IF;
 RETURN true;
END $$;
CREATE FUNCTION public.sponsor_notification_tick() RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE mt sponsor_meetings;t sponsor_tasks;a sponsor_accounts;s sponsor_settings;ids uuid[];local_now timestamp;slot text;week_start timestamptz;report jsonb;body text;BEGIN
 PERFORM pg_advisory_xact_lock(44003);SELECT * INTO s FROM sponsor_settings;IF NOT s.enabled THEN RETURN '[]';END IF;local_now:=now() AT TIME ZONE 'Asia/Amman';
 FOR mt IN SELECT * FROM sponsor_meetings WHERE status='scheduled' AND starts_at>now() AND starts_at<=now()+interval '24 hours' LOOP
  slot:=CASE WHEN mt.starts_at<=now()+interval '1 hour' THEN '1h' ELSE '24h' END;SELECT array_agg(x) INTO ids FROM unnest(mt.participant_ids) x WHERE mt.responses->>x::text IS DISTINCT FROM 'declined';
  SELECT * INTO a FROM sponsor_accounts WHERE id=mt.sponsor_id;
  PERFORM sponsor_emit('meeting:'||mt.id||':'||mt.version||':'||slot,'meeting_'||slot,'meeting',mt.id,mt.version,'Meeting reminder: '||mt.title||E'\nSponsor: '||a.company_name||E'\nWhen: '||to_char(mt.starts_at AT TIME ZONE 'Asia/Amman','Dy DD Mon YYYY HH24:MI')||' (Amman)'||E'\nLocation: '||mt.location||CASE WHEN mt.meeting_url<>'' THEN E'\n'||mt.meeting_url ELSE '' END||E'\nPlease review the agenda and your RSVP in the sponsorship workspace.',ids);
 END LOOP;
 FOR t IN SELECT * FROM sponsor_tasks WHERE status IN ('open','in_progress') AND due_at<=now()+interval '24 hours' LOOP
  PERFORM sponsor_emit('task:'||t.id||':'||t.version||':'||to_char(local_now,'YYYY-MM-DD'),'task_due','task',t.id,t.version,'Task reminder: '||t.title||E'\nDue: '||to_char(t.due_at AT TIME ZONE 'Asia/Amman','DD Mon YYYY HH24:MI')||' (Amman)'||E'\nPlease update progress or complete the task in the workspace.',ARRAY[t.assignee_id]||sponsor_management_ids());
 END LOOP;
 FOR a IN SELECT * FROM sponsor_accounts WHERE NOT import_review AND next_followup_at<=now() AND stage NOT IN ('Completed','Declined','On Hold') LOOP
  PERFORM sponsor_emit('followup:'||a.id||':'||a.version||':'||to_char(local_now,'YYYY-MM-DD'),'followup_due','account',a.id,a.version,'Sponsor follow-up due: '||a.company_name||E'\nNext action: '||a.next_action||E'\nPlease contact the sponsor, log the outcome and set the next follow-up.',ARRAY[a.owner_id]||sponsor_management_ids());
 END LOOP;
 IF extract(dow FROM local_now)=s.weekly_day AND extract(hour FROM local_now)=s.weekly_hour THEN
  week_start:=(date_trunc('day',local_now) AT TIME ZONE 'Asia/Amman')-interval '7 days';report:=sponsor_weekly_activity(week_start,now());
  SELECT string_agg((r->>'name')||': '||(r->>'outreach')||' outreach activities / '||(r->>'companies')||' sponsors; '||(r->>'meetings_scheduled')||' meetings arranged; '||(r->>'meetings_completed')||' completed meetings; '||(r->>'tasks_completed')||' tasks completed; '||(r->>'overdue')||' overdue tasks.',E'\n') INTO body FROM jsonb_array_elements(report) r;
  SELECT array_agg(admin_id) INTO ids FROM sponsor_members WHERE active;
  PERFORM sponsor_emit('weekly:'||to_char(local_now,'YYYY-MM-DD'),'weekly_report','weekly',NULL,NULL,'Weekly sponsorship activity — '||to_char(week_start AT TIME ZONE 'Asia/Amman','DD Mon')||' to '||to_char(local_now,'DD Mon YYYY')||E'\n\n'||coalesce(body,'No recorded activity.')||E'\n\nThese figures reflect activity recorded in the workspace. They do not measure unrecorded work or rank effort.',ids);
 END IF;
 UPDATE sponsor_notifications SET status='SKIPPED' WHERE status='PENDING' AND NOT sponsor_notification_eligible(id);
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(n)||jsonb_build_object('email',m.email,'name',m.name)),'[]') FROM(SELECT * FROM sponsor_notifications WHERE status='PENDING' AND due_at<=now() ORDER BY CASE channel WHEN 'email' THEN 0 ELSE 1 END,due_at,id LIMIT 8) n JOIN sponsor_members m ON m.admin_id=n.recipient_id);
END $$;
CREATE FUNCTION public.sponsor_commit_notification(p_id uuid,p_batch uuid,p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE n sponsor_notifications;m sponsor_members;management uuid;job uuid;BEGIN
 SELECT * INTO STRICT n FROM sponsor_notifications WHERE id=p_id FOR UPDATE;IF n.status<>'PENDING' THEN RETURN false;END IF;
 IF NOT sponsor_notification_eligible(n.id) THEN UPDATE sponsor_notifications SET status='SKIPPED' WHERE id=n.id;RETURN false;END IF;
 SELECT * INTO m FROM sponsor_members WHERE admin_id=n.recipient_id;SELECT admin_id INTO management FROM sponsor_members WHERE sponsor_is_management(admin_id) ORDER BY admin_id LIMIT 1;IF management IS NULL THEN RAISE EXCEPTION 'Management notification identity missing';END IF;
 job:=gen_random_uuid();
 IF n.channel='email' THEN
  IF p_payload->>'version'<>'1' OR p_payload->>'ciphertext' IS NULL THEN RAISE EXCEPTION 'Encrypted email required';END IF;
  INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload) VALUES(p_batch,n.id,management,n.id::text,'TEDxAmman Sponsorship — '||replace(n.kind,'_',' '),'SPONSORSHIP_NOTIFICATION',p_payload);
  INSERT INTO email_delivery_jobs(id,batch_id,recipient,context) VALUES(job,p_batch,lower(m.email),jsonb_build_object('kind','SPONSORSHIP_NOTIFICATION','notificationId',n.id));
  UPDATE sponsor_notifications SET status='QUEUED',email_job_id=job WHERE id=n.id;
 ELSE
  IF EXISTS(SELECT 1 FROM whatsapp_messages WHERE contact_id=m.whatsapp_contact_id AND direction='outbound' AND status IN ('QUEUED','SENDING','REVIEW')) THEN UPDATE sponsor_notifications SET due_at=now()+interval '5 minutes' WHERE id=n.id;RETURN false;END IF;
  IF (SELECT count(*) FROM whatsapp_messages WHERE direction='outbound' AND created_at>now()-interval '24 hours')>=100 THEN UPDATE sponsor_notifications SET due_at=now()+interval '1 hour' WHERE id=n.id;RETURN false;END IF;
  INSERT INTO whatsapp_messages(id,request_id,requested_by,contact_id,direction,kind,body,status) VALUES(job,n.id,management,m.whatsapp_contact_id,'outbound','announcement',n.body,'QUEUED');
  UPDATE sponsor_notifications SET status='QUEUED',whatsapp_message_id=job WHERE id=n.id;
 END IF;
 INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('SPONSORSHIP_NOTIFICATION_QUEUED','SPONSORSHIP_NOTIFICATION',n.id::text,'Authorized team notification linked atomically to a unique delivery job');RETURN true;
END $$;
CREATE FUNCTION public.sponsor_activate_account(p_hash text,p_password text) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ DECLARE invitation sponsor_account_invites;BEGIN
 SELECT * INTO invitation FROM sponsor_account_invites WHERE token_hash=p_hash FOR UPDATE;
 IF NOT FOUND OR invitation.used_at IS NOT NULL OR invitation.expires_at<=now() OR length(p_password)<15 OR octet_length(p_password)>72 THEN RETURN false;END IF;
 PERFORM sponsor_require_member(invitation.admin_id);
 UPDATE admin_users SET password_hash=extensions.crypt(p_password,extensions.gen_salt('bf',12)),password_changed_at=now(),must_change_password=false,session_version=session_version+1,updated_at=clock_timestamp() WHERE id=invitation.admin_id AND role='Sponsorship Team';IF NOT FOUND THEN RETURN false;END IF;
 UPDATE sponsor_account_invites SET used_at=now() WHERE id=invitation.id;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(invitation.admin_id,'SPONSORSHIP_ACCOUNT_ACTIVATED','ADMIN_USER',invitation.admin_id::text,'Single-use sponsorship activation link consumed; password set and earlier sessions revoked');RETURN true;
END $$;
CREATE FUNCTION public.sponsor_verify_password(p_admin uuid,p_password text) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT coalesce((SELECT password_hash=extensions.crypt(p_password,password_hash) FROM admin_users WHERE id=p_admin AND role='Sponsorship Team' AND status='active' AND octet_length(p_password) BETWEEN 1 AND 72),false) $$;
CREATE FUNCTION public.sponsor_import_workbook(p_admin uuid,p_request uuid,p_accounts jsonb,p_budget jsonb,p_source jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE row jsonb;prior sponsor_requests;added integer;account_count integer:=0;budget_count integer:=0;result jsonb;input jsonb;BEGIN
 IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501';END IF;
 IF jsonb_typeof(p_accounts)<>'array' OR jsonb_typeof(p_budget)<>'array' OR jsonb_array_length(p_accounts)>1000 OR jsonb_array_length(p_budget)>200 THEN RAISE EXCEPTION 'Invalid workbook import' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,44));input:=jsonb_build_object('accounts',p_accounts,'budget',p_budget,'source',p_source);
 SELECT * INTO prior FROM sponsor_requests WHERE request_id=p_request;IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>'workbook_import' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Import request changed';END IF;RETURN prior.result||'{"replayed":true}'::jsonb;END IF;
 FOR row IN SELECT value FROM jsonb_array_elements(p_accounts) LOOP
  IF nullif(row->>'owner_id','') IS NOT NULL THEN PERFORM sponsor_require_member((row->>'owner_id')::uuid);END IF;
  INSERT INTO sponsor_accounts(company_name,industry,category,tier,priority,stage,contact_name,contact_title,contact_email,contact_phone,website,owner_id,contribution_type,proposed_cash,confirmed_cash,approved_in_kind,probability,last_contact_at,next_followup_at,next_action,proposal_status,contract_status,contract_url,invoice_status,invoice_number,payment_due_at,in_kind_status,risk,notes,import_review,source,created_by)
  VALUES(row->>'company_name',coalesce(row->>'industry',''),coalesce(row->>'category','Other'),coalesce(row->>'tier','To Be Determined'),coalesce(row->>'priority','Medium'),coalesce(row->>'stage','Identified'),coalesce(row->>'contact_name',''),coalesce(row->>'contact_title',''),coalesce(row->>'contact_email',''),coalesce(row->>'contact_phone',''),coalesce(row->>'website',''),nullif(row->>'owner_id','')::uuid,coalesce(row->>'contribution_type','Under Discussion'),coalesce((row->>'proposed_cash')::numeric,0),coalesce((row->>'confirmed_cash')::numeric,0),coalesce((row->>'approved_in_kind')::numeric,0),coalesce((row->>'probability')::integer,0),nullif(row->>'last_contact_at','')::timestamptz,nullif(row->>'next_followup_at','')::timestamptz,coalesce(row->>'next_action',''),coalesce(row->>'proposal_status','Not Prepared'),coalesce(row->>'contract_status','Not Started'),coalesce(row->>'contract_url',''),coalesce(row->>'invoice_status','Not Issued'),coalesce(row->>'invoice_number',''),nullif(row->>'payment_due_at','')::timestamptz,coalesce(row->>'in_kind_status','Not Started'),coalesce(row->>'risk','Low'),coalesce(row->>'notes',''),true,coalesce(row->'source','{}'),p_admin) ON CONFLICT(company_key) DO NOTHING;
  GET DIAGNOSTICS added=ROW_COUNT;account_count:=account_count+added;
 END LOOP;
 FOR row IN SELECT value FROM jsonb_array_elements(p_budget) LOOP
  INSERT INTO sponsor_budget(code,category,description,priority,zone,vendor,estimate,final_amount,notes,source) VALUES(row->>'code',coalesce(row->>'category',''),row->>'description',coalesce(row->>'priority','Medium'),coalesce(row->>'zone',''),coalesce(row->>'vendor',''),coalesce((row->>'estimate')::numeric,0),(row->>'final_amount')::numeric,coalesce(row->>'notes',''),coalesce(row->'source','{}')) ON CONFLICT(code) DO NOTHING;
  GET DIAGNOSTICS added=ROW_COUNT;budget_count:=budget_count+added;
 END LOOP;
 result:=jsonb_build_object('accountsCreated',account_count,'budgetItemsCreated',budget_count,'replayed',false,'reviewRequired',true);INSERT INTO sponsor_requests VALUES(p_request,p_admin,'workbook_import',input,result,now());
 INSERT INTO audit_logs(admin_id,action,entity_type,new_value_json,reason) VALUES(p_admin,'SPONSORSHIP_WORKBOOK_IMPORTED','SPONSORSHIP',result||p_source,'Reference records imported without overwriting existing sponsors, generating outreach activity or triggering historical reminders');
 RETURN result;
END $$;
CREATE FUNCTION public.sponsor_sync_member_account() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF NEW.role='Sponsorship Team' THEN
  INSERT INTO sponsor_members(admin_id,name,email,active) VALUES(NEW.id,coalesce(NEW.display_name,NEW.username),coalesce(NEW.email,NEW.recovery_email,''),NEW.status='active') ON CONFLICT(admin_id) DO UPDATE SET name=excluded.name,email=excluded.email,active=excluded.active;
 ELSIF EXISTS(SELECT 1 FROM sponsor_members WHERE admin_id=NEW.id) THEN
  UPDATE sponsor_members SET active=NEW.status='active' AND NEW.role='Super Admin' AND lower(NEW.username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman') WHERE admin_id=NEW.id;
 ELSE RETURN NEW;END IF;
 INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('SPONSORSHIP_ACCOUNT_MEMBERSHIP_SYNCED','ADMIN_USER',NEW.id::text,'Sponsorship membership reflects the account role, registered email and current status');
 RETURN NEW;
END $$;
CREATE TRIGGER sponsor_admin_membership AFTER INSERT OR UPDATE OF role,status,display_name,email,recovery_email ON public.admin_users FOR EACH ROW EXECUTE FUNCTION public.sponsor_sync_member_account();
CREATE FUNCTION public.sponsor_provision_member(p_admin uuid,p_request uuid,p_target uuid,p_registration uuid,p_roster uuid,p_contact uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;contact_id uuid;added uuid;BEGIN
 IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501';END IF;
 IF NOT EXISTS(SELECT 1 FROM organizer_registrations WHERE id=p_registration AND lower(email)=lower(p_data->>'email')) OR (p_roster IS NOT NULL AND NOT EXISTS(SELECT 1 FROM team_members WHERE id=p_roster AND status='active')) THEN RAISE EXCEPTION 'Team identity could not be verified' USING ERRCODE='22023';END IF;
 INSERT INTO sponsor_members(admin_id,name,email) SELECT id,coalesce(display_name,username),email FROM admin_users WHERE sponsor_is_management(id) ON CONFLICT DO NOTHING;
 result:=admin_manage_account(p_admin,p_request,md5((p_data||jsonb_build_object('registration',p_registration,'roster',p_roster,'contact',p_contact))::text),p_target,'create',0,p_data||jsonb_build_object('role','Sponsorship Team','pages',jsonb_build_array('/admin/sponsorship')));
 IF result->>'replayed'='true' THEN RETURN result;END IF;contact_id:=p_contact;
 IF contact_id IS NULL AND nullif(p_data->>'phone','') IS NOT NULL THEN
  INSERT INTO whatsapp_contacts(name,phone,category,registration_id) VALUES(p_data->>'displayName',p_data->>'phone','external',p_registration) RETURNING id INTO contact_id;
 ELSIF contact_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM whatsapp_contacts WHERE id=contact_id AND registration_id=p_registration) THEN RAISE EXCEPTION 'WhatsApp identity mismatch' USING ERRCODE='22023';
 END IF;
 INSERT INTO sponsor_members(admin_id,name,email,roster_id,registration_id,whatsapp_contact_id) VALUES(p_target,p_data->>'displayName',lower(p_data->>'email'),p_roster,p_registration,contact_id) ON CONFLICT(admin_id) DO UPDATE SET name=excluded.name,email=excluded.email,roster_id=excluded.roster_id,registration_id=excluded.registration_id,whatsapp_contact_id=excluded.whatsapp_contact_id RETURNING admin_id INTO added;
 IF added IS NOT NULL THEN INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,'SPONSORSHIP_MEMBER_PROVISIONED','ADMIN_USER',p_target::text,'Individual sponsorship-only account linked to its existing organizer identity');END IF;
 RETURN result;
END $$;
CREATE FUNCTION public.sponsor_invite_eligible(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM sponsor_account_invites i JOIN sponsor_members m ON m.admin_id=i.admin_id JOIN admin_users a ON a.id=m.admin_id WHERE i.id=p_id AND i.used_at IS NULL AND i.expires_at>now() AND m.active AND a.status='active' AND a.role='Sponsorship Team' AND a.page_access=ARRAY['/admin/sponsorship']::text[]) $$;
CREATE FUNCTION public.sponsor_issue_invite(p_admin uuid,p_request uuid,p_member uuid,p_hash text,p_batch uuid,p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE previous sponsor_requests;recipient sponsor_members;newid uuid;job uuid;result jsonb;BEGIN
 IF NOT sponsor_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,44));
 SELECT * INTO previous FROM sponsor_requests WHERE request_id=p_request;
 IF FOUND THEN IF previous.admin_id<>p_admin OR previous.action<>'invite' OR previous.input IS DISTINCT FROM jsonb_build_object('member',p_member) THEN RAISE EXCEPTION 'Request changed';END IF;RETURN previous.result||'{"replayed":true}'::jsonb;END IF;
 SELECT * INTO STRICT recipient FROM sponsor_members WHERE admin_id=p_member FOR UPDATE;PERFORM sponsor_require_member(p_member);
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_member AND role='Sponsorship Team') OR p_hash !~ '^[a-f0-9]{64}$' OR p_payload->>'version'<>'1' OR p_payload->>'ciphertext' IS NULL THEN RAISE EXCEPTION 'Invalid account invitation' USING ERRCODE='22023';END IF;
 IF (SELECT count(*) FROM sponsor_requests WHERE action='invite' AND input->>'member'=p_member::text AND created_at>now()-interval '24 hours')>=3 THEN RAISE EXCEPTION 'Invitation daily limit reached' USING ERRCODE='22023';END IF;
 UPDATE sponsor_account_invites SET expires_at=least(expires_at,now()) WHERE admin_id=p_member AND used_at IS NULL;
 INSERT INTO sponsor_account_invites(admin_id,token_hash,expires_at) VALUES(p_member,p_hash,now()+interval '7 days') RETURNING id INTO newid;
 INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload) VALUES(p_batch,p_request,p_admin,p_request::text,'Your TEDxAmman sponsorship workspace access','SPONSORSHIP_ACCOUNT_INVITE',p_payload);
 INSERT INTO email_delivery_jobs(batch_id,recipient,context) VALUES(p_batch,lower(recipient.email),jsonb_build_object('kind','SPONSORSHIP_ACCOUNT_INVITE','invitationId',newid)) RETURNING id INTO job;
 result:=jsonb_build_object('id',newid,'jobId',job,'replayed',false);INSERT INTO sponsor_requests VALUES(p_request,p_admin,'invite',jsonb_build_object('member',p_member),result,now());
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,'SPONSORSHIP_ACCOUNT_INVITED','ADMIN_USER',p_member::text,'Single-use activation link queued in encrypted email; earlier unused links expired');
 RETURN result;
END $$;
-- Preserve the original device protocol; cancel ineligible automation before a claim.
ALTER FUNCTION public.whatsapp_bridge_exchange(text,text,jsonb) RENAME TO whatsapp_bridge_exchange_core;
CREATE FUNCTION public.whatsapp_bridge_exchange(p_hash text,p_action text,p_input jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM whatsapp_devices WHERE token_hash=p_hash AND enabled) THEN RAISE EXCEPTION 'Device unauthorized' USING ERRCODE='42501';END IF;
 IF p_action='poll' THEN
  WITH cancelled AS(UPDATE whatsapp_messages w SET status='CANCELLED',finished_at=now(),error='Sponsorship notification no longer applies' FROM sponsor_notifications n WHERE n.whatsapp_message_id=w.id AND w.status='QUEUED' AND NOT sponsor_notification_eligible(n.id) RETURNING w.id)
  INSERT INTO audit_logs(action,entity_type,entity_id,reason) SELECT 'SPONSORSHIP_NOTIFICATION_CANCELLED','WHATSAPP_MESSAGE',id::text,'Team membership, meeting version and reminder eligibility rechecked before send' FROM cancelled;
 END IF;
 RETURN whatsapp_bridge_exchange_core(p_hash,p_action,p_input);
END $$;
-- Extend the established account governance routine without widening other roles.
CREATE OR REPLACE FUNCTION public.admin_role_pages(p_role text) RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
 SELECT CASE p_role WHEN 'Sponsorship Team' THEN ARRAY['/admin/sponsorship'] WHEN 'Check-in Scanner' THEN ARRAY['/admin/scanner'] WHEN 'Read-only Viewer' THEN ARRAY['/admin','/admin/registrations','/admin/unpaid','/admin/invoices'] WHEN 'Ticketing Manager' THEN ARRAY['/admin','/admin/registrations','/admin/unpaid','/admin/promo-codes','/admin/issue-ticket','/admin/invitations','/admin/interview-slots','/admin/team-onboarding'] WHEN 'Content Manager' THEN ARRAY['/admin','/admin/site-settings','/admin/page-controls','/admin/schedule-builder','/admin/speakers','/admin/team-registry'] WHEN 'Communications Lead' THEN ARRAY['/admin','/admin/broadcast','/admin/sponsor-outreach','/admin/sponsor-pipeline','/admin/newsletter','/admin/contact-messages','/admin/team-communications'] ELSE ARRAY[]::text[] END;
$$;
DO $$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND (p.proname IN ('sponsor_is_management','sponsor_require_member','sponsor_management_ids','sponsor_emit','sponsor_weekly_activity','sponsor_dashboard','sponsor_mutate','sponsor_notification_eligible','sponsor_notification_tick','sponsor_commit_notification','sponsor_activate_account','sponsor_verify_password','sponsor_invite_eligible','sponsor_issue_invite','sponsor_provision_member','sponsor_sync_member_account','sponsor_import_workbook','whatsapp_bridge_exchange','whatsapp_bridge_exchange_core')) LOOP EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);END LOOP;END $$;
COMMIT;
