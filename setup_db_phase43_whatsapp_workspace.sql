-- Apply after phase 42. Private admin workspace; the local companion owns WhatsApp auth.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE public.whatsapp_contacts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 160),
 phone text UNIQUE CHECK(phone ~ '^[1-9][0-9]{9,14}$'),
 roster_id uuid REFERENCES public.team_members(id),candidate_id uuid REFERENCES public.interview_candidates(id),
 registration_id uuid REFERENCES public.organizer_registrations(id),category text NOT NULL DEFAULT 'team' CHECK(category IN ('team','external')),
 opted_out boolean NOT NULL DEFAULT false,reminders_enabled boolean NOT NULL DEFAULT false,hold_reason text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.whatsapp_devices(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,token_hash text NOT NULL UNIQUE CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 phone text NOT NULL CHECK(phone='962790492074'),enabled boolean NOT NULL DEFAULT true,last_seen_at timestamptz,
 connected boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX whatsapp_one_enabled_device ON public.whatsapp_devices((true)) WHERE enabled;
CREATE TABLE public.whatsapp_messages(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),request_id uuid UNIQUE,requested_by uuid REFERENCES public.admin_users(id),
 contact_id uuid NOT NULL REFERENCES public.whatsapp_contacts(id),direction text NOT NULL CHECK(direction IN ('inbound','outbound')),
 kind text NOT NULL CHECK(kind IN ('message','reminder','announcement','attachment')),
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4000),requirements jsonb,
 status text NOT NULL CHECK(status IN ('QUEUED','SENDING','SENT','RECEIVED','REVIEW','CANCELLED','FAILED')),
 device_id uuid REFERENCES public.whatsapp_devices(id),lease_token uuid,claimed_at timestamptz,provider_id text UNIQUE,
 error text,created_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,expires_at timestamptz NOT NULL DEFAULT now()+interval '24 hours'
);
CREATE INDEX whatsapp_contacts_roster_idx ON public.whatsapp_contacts(roster_id);
CREATE INDEX whatsapp_contacts_candidate_idx ON public.whatsapp_contacts(candidate_id);
CREATE INDEX whatsapp_contacts_registration_idx ON public.whatsapp_contacts(registration_id);
CREATE INDEX whatsapp_messages_admin_idx ON public.whatsapp_messages(requested_by);
CREATE INDEX whatsapp_messages_device_idx ON public.whatsapp_messages(device_id);
CREATE INDEX whatsapp_messages_contact_time ON public.whatsapp_messages(contact_id,created_at DESC);
CREATE INDEX whatsapp_outbox_ready ON public.whatsapp_messages(created_at,id) WHERE status='QUEUED';
ALTER TABLE public.whatsapp_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_contacts,public.whatsapp_devices,public.whatsapp_messages FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.whatsapp_contacts,public.whatsapp_devices,public.whatsapp_messages TO service_role;

CREATE FUNCTION public.whatsapp_require_admin(p_admin uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND role='Super Admin' AND status='active' AND lower(username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman')) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION public.whatsapp_contact_state(p_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE c whatsapp_contacts;r organizer_registrations;active boolean:=false;missing text[]:=ARRAY[]::text[];review_pending boolean:=false;
BEGIN
 SELECT * INTO c FROM whatsapp_contacts WHERE id=p_id;IF NOT FOUND THEN RETURN NULL;END IF;
 IF c.category='external' THEN active:=true;
 ELSIF c.roster_id IS NOT NULL THEN SELECT status='active' INTO active FROM team_members WHERE id=c.roster_id;
 ELSIF c.candidate_id IS NOT NULL THEN SELECT decision_status='approved' INTO active FROM interview_candidates WHERE id=c.candidate_id; END IF;
 SELECT x.* INTO r FROM organizer_registrations x WHERE x.review_status<>'archived' AND
 (x.id=c.registration_id OR lower(trim(x.email))=coalesce((SELECT lower(trim(email)) FROM organizer_registrations WHERE id=c.registration_id),(SELECT lower(trim(email)) FROM interview_candidates WHERE id=c.candidate_id)))
 ORDER BY x.submitted_at DESC,x.id DESC LIMIT 1;
 IF c.category='team' THEN
  IF r.id IS NULL THEN missing:=ARRAY['registration'];
  ELSE
   missing:=array_remove(ARRAY[
    CASE WHEN nullif(trim(r.ted_profile_url),'') IS NULL THEN 'ted_profile' END,
    CASE WHEN nullif(r.documents->'formalPhoto'->>'path','') IS NULL THEN 'formalPhoto' END,
    CASE WHEN nullif(r.documents->'cvResume'->>'path','') IS NULL THEN 'cvResume' END,
    CASE WHEN nullif(r.documents->'signedNdaEnglish'->>'path','') IS NULL OR r.nda_english_status='rejected' THEN 'signedNdaEnglish' END,
    CASE WHEN nullif(r.documents->'signedNdaArabic'->>'path','') IS NULL OR r.nda_arabic_status='rejected' THEN 'signedNdaArabic' END],NULL);
   review_pending:=r.review_status<>'verified' OR r.nda_english_status<>'verified' OR r.nda_arabic_status<>'verified';
  END IF;
 END IF;
 RETURN jsonb_build_object('id',c.id,'name',c.name,'phone',c.phone,'category',c.category,'active',coalesce(active,false),'optedOut',c.opted_out,'remindersEnabled',c.reminders_enabled,'holdReason',c.hold_reason,'updatedAt',c.updated_at,'registrationId',r.id,'missing',to_jsonb(missing),'reviewPending',review_pending,
 'lastOutboundAt',(SELECT max(created_at) FROM whatsapp_messages WHERE contact_id=c.id AND direction='outbound' AND status IN ('QUEUED','SENDING','SENT','REVIEW')),
 'lastReminderAt',(SELECT max(created_at) FROM whatsapp_messages WHERE contact_id=c.id AND kind='reminder' AND status IN ('QUEUED','SENDING','SENT','REVIEW')),
 'lastInboundAt',(SELECT max(created_at) FROM whatsapp_messages WHERE contact_id=c.id AND direction='inbound'));
END $$;
CREATE FUNCTION public.admin_whatsapp_dashboard(p_admin uuid,p_contact uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM whatsapp_require_admin(p_admin);
 RETURN jsonb_build_object('contacts',(SELECT coalesce(jsonb_agg(whatsapp_contact_state(id) ORDER BY name),'[]') FROM whatsapp_contacts),
 'devices',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'phone',phone,'enabled',enabled,'lastSeenAt',last_seen_at,'connected',connected AND last_seen_at>now()-interval '3 minutes')),'[]') FROM whatsapp_devices),
 'messages',(SELECT coalesce(jsonb_agg(to_jsonb(m)-'lease_token'-'device_id' ORDER BY m.created_at DESC),'[]') FROM (SELECT * FROM whatsapp_messages WHERE p_contact IS NULL OR contact_id=p_contact ORDER BY created_at DESC,id DESC LIMIT 100)m));
END $$;
CREATE FUNCTION public.admin_queue_whatsapp(p_admin uuid,p_request uuid,p_contact uuid,p_body text,p_kind text,p_requirements jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE c whatsapp_contacts;existing whatsapp_messages;s jsonb;newid uuid;
BEGIN
 PERFORM whatsapp_require_admin(p_admin);
 IF p_request IS NULL OR p_body IS NULL OR length(trim(p_body)) NOT BETWEEN 1 AND 4000 OR p_kind NOT IN ('message','reminder','announcement') THEN RAISE EXCEPTION 'Invalid message';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 SELECT * INTO existing FROM whatsapp_messages WHERE request_id=p_request;
 IF FOUND THEN
  IF existing.requested_by<>p_admin OR existing.contact_id<>p_contact OR existing.body<>trim(p_body) OR existing.kind<>p_kind OR existing.requirements IS DISTINCT FROM p_requirements THEN RAISE EXCEPTION 'Request changed';END IF;
  RETURN jsonb_build_object('id',existing.id,'status',existing.status,'replayed',true);
 END IF;
 SELECT * INTO STRICT c FROM whatsapp_contacts WHERE id=p_contact FOR UPDATE;s:=whatsapp_contact_state(p_contact);
 IF NOT (s->>'active')::boolean OR c.opted_out OR c.phone IS NULL OR c.hold_reason<>'' THEN RAISE EXCEPTION 'Recipient unavailable or on hold';END IF;
 IF EXISTS(SELECT 1 FROM whatsapp_messages WHERE contact_id=p_contact AND direction='outbound' AND status IN ('QUEUED','SENDING','REVIEW')) THEN RAISE EXCEPTION 'Resolve the pending message before sending another';END IF;
 IF p_kind='reminder' THEN
  IF NOT c.reminders_enabled OR jsonb_array_length(s->'missing')=0 OR s->'missing' IS DISTINCT FROM p_requirements THEN RAISE EXCEPTION 'Requirements changed or reminder disabled';END IF;
  IF EXISTS(SELECT 1 FROM whatsapp_messages WHERE contact_id=p_contact AND kind='reminder' AND status='SENT' AND created_at>now()-interval '24 hours') THEN RAISE EXCEPTION 'A reminder was sent within 24 hours';END IF;
 END IF;
 IF (SELECT count(*) FROM whatsapp_messages WHERE requested_by=p_admin AND direction='outbound' AND created_at>now()-interval '24 hours')>=100 THEN RAISE EXCEPTION 'Daily reviewed-message limit reached';END IF;
 INSERT INTO whatsapp_messages(request_id,requested_by,contact_id,direction,kind,body,requirements,status) VALUES(p_request,p_admin,p_contact,'outbound',p_kind,trim(p_body),p_requirements,'QUEUED') RETURNING id INTO newid;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'WHATSAPP_MESSAGE_QUEUED','WHATSAPP_MESSAGE',newid::text,jsonb_build_object('contactId',p_contact,'kind',p_kind),'Admin reviewed the exact recipient and message before queueing');
 RETURN jsonb_build_object('id',newid,'status','QUEUED','replayed',false);
END $$;
CREATE FUNCTION public.admin_whatsapp_contact(p_admin uuid,p_id uuid,p_previous timestamptz,p_name text,p_phone text,p_opted_out boolean,p_reminders boolean,p_hold text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE c whatsapp_contacts;newid uuid;
BEGIN
 PERFORM whatsapp_require_admin(p_admin);
 IF p_name IS NULL OR length(trim(p_name)) NOT BETWEEN 1 AND 160 OR (p_phone IS NOT NULL AND p_phone !~ '^[1-9][0-9]{9,14}$') OR p_hold IS NULL OR length(p_hold)>300 OR p_opted_out IS NULL OR p_reminders IS NULL THEN RAISE EXCEPTION 'Invalid contact';END IF;
 IF p_id IS NULL THEN
  INSERT INTO whatsapp_contacts(name,phone,category,opted_out,reminders_enabled,hold_reason) VALUES(trim(p_name),p_phone,'external',p_opted_out,false,p_hold) RETURNING id INTO newid;
 ELSE
  SELECT * INTO STRICT c FROM whatsapp_contacts WHERE id=p_id FOR UPDATE;
  IF c.updated_at IS DISTINCT FROM p_previous THEN RAISE EXCEPTION 'Contact changed; refresh first';END IF;
  UPDATE whatsapp_contacts SET name=trim(p_name),phone=p_phone,opted_out=p_opted_out,reminders_enabled=p_reminders,hold_reason=p_hold,updated_at=clock_timestamp() WHERE id=p_id;newid:=p_id;
  UPDATE whatsapp_messages SET status='CANCELLED',finished_at=now(),error='Contact preferences changed; review a fresh message' WHERE contact_id=p_id AND status='QUEUED';
 END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'WHATSAPP_CONTACT_SAVED','WHATSAPP_CONTACT',newid::text,jsonb_build_object('optedOut',p_opted_out,'remindersEnabled',p_reminders),'Admin saved recipient identity or messaging preferences');
 RETURN whatsapp_contact_state(newid);
END $$;
CREATE FUNCTION public.admin_cancel_whatsapp(p_admin uuid,p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM whatsapp_require_admin(p_admin);
 UPDATE whatsapp_messages SET status='CANCELLED',finished_at=now(),error='Cancelled by administrator' WHERE id=p_id AND status='QUEUED';
 IF NOT FOUND THEN RAISE EXCEPTION 'Message cannot be cancelled after a send attempt';END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,'WHATSAPP_MESSAGE_CANCELLED','WHATSAPP_MESSAGE',p_id::text,'Administrator cancelled a queued message');
END $$;
CREATE FUNCTION public.admin_reconcile_whatsapp(p_admin uuid,p_id uuid,p_status text,p_reason text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM whatsapp_require_admin(p_admin);
 IF p_status NOT IN ('SENT','FAILED') OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 8 AND 300 THEN RAISE EXCEPTION 'Check WhatsApp and record a reconciliation reason';END IF;
 UPDATE whatsapp_messages SET status=p_status,error='Manually reconciled: '||trim(p_reason),finished_at=now() WHERE id=p_id AND status='REVIEW';
 IF NOT FOUND THEN RAISE EXCEPTION 'Only an uncertain send can be reconciled';END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'WHATSAPP_SEND_RECONCILED','WHATSAPP_MESSAGE',p_id::text,jsonb_build_object('status',p_status),trim(p_reason));
END $$;
CREATE FUNCTION public.admin_whatsapp_connection(p_admin uuid,p_device uuid,p_enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
BEGIN
 PERFORM whatsapp_require_admin(p_admin);IF p_enabled IS NULL THEN RAISE EXCEPTION 'Choose connection state';END IF;
 UPDATE whatsapp_devices SET enabled=p_enabled,connected=false WHERE id=p_device;
 IF NOT FOUND THEN RAISE EXCEPTION 'Device not found';END IF;
 IF NOT p_enabled THEN
  WITH cancelled AS(UPDATE whatsapp_messages SET status='CANCELLED',finished_at=now(),error='Sending paused by administrator' WHERE status='QUEUED' RETURNING id)
  INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) SELECT p_admin,'WHATSAPP_MESSAGE_CANCELLED','WHATSAPP_MESSAGE',id::text,'Connection paused before send attempt' FROM cancelled;
 END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason) VALUES(p_admin,CASE WHEN p_enabled THEN 'WHATSAPP_CONNECTION_ENABLED' ELSE 'WHATSAPP_CONNECTION_PAUSED' END,'WHATSAPP_DEVICE',p_device::text,'Administrator changed local companion access; queued messages cancelled when pausing');
END $$;
CREATE FUNCTION public.whatsapp_bridge_exchange(p_hash text,p_action text,p_input jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE d whatsapp_devices;m whatsapp_messages;c whatsapp_contacts;s jsonb;newid uuid;input_phone text;
BEGIN
 SELECT * INTO d FROM whatsapp_devices WHERE token_hash=p_hash AND enabled FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Device unauthorized' USING ERRCODE='42501';END IF;
 IF p_action='poll' THEN
  UPDATE whatsapp_devices SET last_seen_at=now(),connected=coalesce((p_input->>'connected')::boolean,false) WHERE id=d.id;
  WITH stale AS(UPDATE whatsapp_messages SET status='REVIEW',finished_at=now(),error='Send interrupted; reconcile before any retry' WHERE status='SENDING' AND claimed_at<now()-interval '5 minutes' RETURNING id)
  INSERT INTO audit_logs(action,entity_type,entity_id,reason) SELECT 'WHATSAPP_SEND_REVIEW','WHATSAPP_MESSAGE',id::text,'Expired send lease; no automatic retry' FROM stale;
  WITH expired AS(UPDATE whatsapp_messages SET status='CANCELLED',finished_at=now(),error='Message expired before delivery' WHERE status='QUEUED' AND expires_at<now() RETURNING id)
  INSERT INTO audit_logs(action,entity_type,entity_id,reason) SELECT 'WHATSAPP_MESSAGE_EXPIRED','WHATSAPP_MESSAGE',id::text,'Queued message expired before any send attempt' FROM expired;
  IF NOT coalesce((p_input->>'connected')::boolean,false) THEN RETURN jsonb_build_object('job',NULL);END IF;
  SELECT * INTO m FROM whatsapp_messages WHERE status='QUEUED' ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1;
  IF NOT FOUND THEN RETURN jsonb_build_object('job',NULL);END IF;
  SELECT * INTO c FROM whatsapp_contacts WHERE id=m.contact_id FOR UPDATE;s:=whatsapp_contact_state(c.id);
  IF NOT coalesce((s->>'active')::boolean,false) OR c.opted_out OR c.hold_reason<>'' OR c.phone IS NULL OR
    (m.kind='reminder' AND (NOT c.reminders_enabled OR jsonb_array_length(s->'missing')=0 OR s->'missing' IS DISTINCT FROM m.requirements)) OR
    NOT EXISTS(SELECT 1 FROM admin_users WHERE id=m.requested_by AND role='Super Admin' AND status='active') THEN
   UPDATE whatsapp_messages SET status='CANCELLED',finished_at=now(),error='Recipient or requirements changed; prepare a fresh message' WHERE id=m.id;
   INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('WHATSAPP_MESSAGE_CANCELLED','WHATSAPP_MESSAGE',m.id::text,'Eligibility rechecked at send time');
   RETURN jsonb_build_object('job',NULL);
  END IF;
  UPDATE whatsapp_messages SET status='SENDING',device_id=d.id,lease_token=gen_random_uuid(),claimed_at=now() WHERE id=m.id RETURNING * INTO m;
  INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('WHATSAPP_SEND_STARTED','WHATSAPP_MESSAGE',m.id::text,'Local device claimed a single reviewed message');
  RETURN jsonb_build_object('job',jsonb_build_object('id',m.id,'contactId',c.id,'name',c.name,'phone',c.phone,'body',m.body,'lease',m.lease_token));
 ELSIF p_action='finish' THEN
  SELECT * INTO m FROM whatsapp_messages WHERE id=(p_input->>'id')::uuid FOR UPDATE;
  IF m.device_id IS DISTINCT FROM d.id OR m.lease_token IS DISTINCT FROM (p_input->>'lease')::uuid OR m.id IS NULL THEN RAISE EXCEPTION 'Send lease mismatch';END IF;
  IF m.status IN ('SENT','FAILED','REVIEW') THEN RETURN jsonb_build_object('status',m.status);END IF;
  IF m.status<>'SENDING' OR p_input->>'status' NOT IN ('SENT','FAILED','REVIEW') OR (p_input->>'status'='SENT' AND nullif(p_input->>'providerId','') IS NULL) THEN RAISE EXCEPTION 'Invalid send result';END IF;
  UPDATE whatsapp_messages SET status=p_input->>'status',provider_id=left(p_input->>'providerId',200),error=left(p_input->>'error',300),finished_at=now() WHERE id=m.id;
  INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('WHATSAPP_SEND_'||(p_input->>'status'),'WHATSAPP_MESSAGE',m.id::text,'Local companion reported the send result; SENT means accepted by the send API, not read by the recipient');
  RETURN jsonb_build_object('status',p_input->>'status');
 ELSIF p_action='inbound' THEN
  input_phone:=p_input->>'phone';
  IF input_phone IS NULL OR input_phone !~ '^[1-9][0-9]{9,14}$' OR length(coalesce(p_input->>'body','')) NOT BETWEEN 1 AND 4000 OR length(coalesce(p_input->>'providerId','')) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid incoming message';END IF;
  SELECT * INTO c FROM whatsapp_contacts WHERE phone=input_phone FOR UPDATE;
  IF NOT FOUND THEN
   INSERT INTO whatsapp_contacts(name,phone,category) VALUES(left(coalesce(nullif(p_input->>'name',''),'WhatsApp contact'),160),input_phone,'external') RETURNING * INTO c;
  END IF;
  INSERT INTO whatsapp_messages(contact_id,direction,kind,body,status,provider_id,finished_at) VALUES(c.id,'inbound',CASE WHEN coalesce((p_input->>'attachment')::boolean,false) THEN 'attachment' ELSE 'message' END,p_input->>'body','RECEIVED',p_input->>'providerId',now()) ON CONFLICT(provider_id) DO NOTHING RETURNING id INTO newid;
  IF newid IS NOT NULL THEN
   IF lower(trim(p_input->>'body')) IN ('stop','unsubscribe','لا ترسل','الغاء','إلغاء') THEN UPDATE whatsapp_contacts SET opted_out=true,updated_at=now() WHERE id=c.id;END IF;
   INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('WHATSAPP_REPLY_RECEIVED','WHATSAPP_MESSAGE',newid::text,'Incoming business message stored for human review; no automated response or database-file import');
  END IF;
  RETURN jsonb_build_object('stored',true);
 ELSE RAISE EXCEPTION 'Unknown device action';END IF;
END $$;
REVOKE ALL ON FUNCTION public.admin_reconcile_whatsapp(uuid,uuid,text,text),public.admin_whatsapp_connection(uuid,uuid,boolean),public.whatsapp_require_admin(uuid),public.whatsapp_contact_state(uuid),public.admin_whatsapp_dashboard(uuid,uuid),public.admin_queue_whatsapp(uuid,uuid,uuid,text,text,jsonb),public.admin_whatsapp_contact(uuid,uuid,timestamptz,text,text,boolean,boolean,text),public.admin_cancel_whatsapp(uuid,uuid),public.whatsapp_bridge_exchange(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reconcile_whatsapp(uuid,uuid,text,text),public.admin_whatsapp_connection(uuid,uuid,boolean),public.whatsapp_require_admin(uuid),public.whatsapp_contact_state(uuid),public.admin_whatsapp_dashboard(uuid,uuid),public.admin_queue_whatsapp(uuid,uuid,uuid,text,text,jsonb),public.admin_whatsapp_contact(uuid,uuid,timestamptz,text,text,boolean,boolean,text),public.admin_cancel_whatsapp(uuid,uuid),public.whatsapp_bridge_exchange(text,text,jsonb) TO service_role;
COMMIT;
