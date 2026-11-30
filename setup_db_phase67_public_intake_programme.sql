BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

CREATE TABLE IF NOT EXISTS public.event_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('talk','workshop','team')),
  received_at timestamptz NOT NULL DEFAULT now(),
  answers jsonb NOT NULL CHECK (jsonb_typeof(answers)='object')
);
CREATE INDEX IF NOT EXISTS event_applications_inbox ON public.event_applications(kind,received_at DESC,id);
CREATE TABLE IF NOT EXISTS public.event_workshop (
  id integer PRIMARY KEY CHECK(id=1), accepting boolean NOT NULL DEFAULT true,
  workshop_date date, revision integer NOT NULL DEFAULT 0
);
INSERT INTO public.event_workshop(id) VALUES(1) ON CONFLICT(id) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.event_programmes (
  edition integer PRIMARY KEY CHECK(edition=2027),
  revision integer NOT NULL DEFAULT 0,
  draft jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(draft)='array'),
  published jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(published)='array'),
  published_at timestamptz
);
-- No archive rows are copied into the new edition.
INSERT INTO public.event_programmes(edition) VALUES(2027) ON CONFLICT(edition) DO NOTHING;
ALTER TABLE public.event_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_workshop ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_programmes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_applications, public.event_workshop, public.event_programmes FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.event_applications TO service_role;
GRANT SELECT,UPDATE ON public.event_workshop, public.event_programmes TO service_role;

CREATE OR REPLACE FUNCTION public.submit_event_application(p_request uuid,p_kind text,p_answers jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE prior public.event_applications; route text; page_state text; open_site boolean; open_team boolean; open_workshop boolean;
BEGIN
  route := CASE p_kind WHEN 'talk' THEN '/publishtalk' WHEN 'team' THEN '/join-team' WHEN 'workshop' THEN '/gathering' END;
  IF route IS NULL OR p_request IS NULL OR jsonb_typeof(p_answers) IS DISTINCT FROM 'object' OR length(p_answers::text)>24000 THEN
    RAISE EXCEPTION 'Invalid submission.' USING ERRCODE='22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,67));
  SELECT * INTO prior FROM public.event_applications WHERE request_id=p_request;
  IF FOUND THEN
    IF prior.kind<>p_kind OR prior.answers<>p_answers THEN RAISE EXCEPTION 'Submission details changed.' USING ERRCODE='PT409'; END IF;
    RETURN prior.id;
  END IF;
  SELECT NOT coming_soon_mode, status_volunteer_applications='OPEN' INTO open_site,open_team FROM public.site_settings WHERE id=1 FOR SHARE;
  SELECT state INTO page_state FROM public.page_controls WHERE path=route FOR SHARE;
  IF open_site IS NOT TRUE OR (FOUND AND page_state IS DISTINCT FROM 'live') OR (p_kind='team' AND open_team IS NOT TRUE) THEN
    RAISE EXCEPTION 'Applications are currently closed.' USING ERRCODE='PT409';
  END IF;
  IF p_kind='workshop' THEN
    SELECT accepting INTO open_workshop FROM public.event_workshop WHERE id=1 FOR SHARE;
    IF open_workshop IS NOT TRUE THEN RAISE EXCEPTION 'Workshop registration is closed.' USING ERRCODE='PT409'; END IF;
  END IF;
  INSERT INTO public.event_applications(request_id,kind,answers) VALUES(p_request,p_kind,p_answers) RETURNING * INTO prior;
  RETURN prior.id;
END $$;

CREATE OR REPLACE FUNCTION public.edit_event_programme(p_admin uuid,p_edition integer,p_revision integer,p_action text,p_draft jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE prev public.event_programmes; saved public.event_programmes; r text;
BEGIN
  SELECT role INTO r FROM public.admin_users WHERE id=p_admin AND status='active' FOR SHARE;
  IF r='Curation Team' THEN
    PERFORM public.curation_require_member(p_admin);
  ELSIF r IS NULL OR r NOT IN ('Super Admin','Content Manager') OR NOT public.admin_has_page(p_admin,'/admin/schedule-builder') THEN
    RAISE EXCEPTION 'Programme access denied.' USING ERRCODE='42501';
  END IF;
  SELECT * INTO STRICT prev FROM public.event_programmes WHERE edition=p_edition FOR UPDATE;
  IF prev.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Another editor changed the programme. Reload the draft.' USING ERRCODE='PT409'; END IF;
  IF p_action='save' THEN
    IF jsonb_typeof(p_draft) IS DISTINCT FROM 'array' OR jsonb_array_length(p_draft)>200 OR length(p_draft::text)>750000 THEN RAISE EXCEPTION 'Invalid draft.' USING ERRCODE='22023'; END IF;
    UPDATE public.event_programmes SET draft=p_draft,revision=revision+1 WHERE edition=p_edition RETURNING * INTO saved;
  ELSIF p_action='publish' AND jsonb_array_length(prev.draft)>0 THEN
    UPDATE public.event_programmes SET published=draft,published_at=now(),revision=revision+1 WHERE edition=p_edition RETURNING * INTO saved;
  ELSIF p_action='unpublish' THEN
    UPDATE public.event_programmes SET published='[]',published_at=NULL,revision=revision+1 WHERE edition=p_edition RETURNING * INTO saved;
  ELSE RAISE EXCEPTION 'A saved programme with at least one session is required to publish.' USING ERRCODE='22023'; END IF;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason)
    VALUES(p_admin,'PROGRAMME_'||upper(p_action),'PROGRAMME',p_edition::text,to_jsonb(prev),to_jsonb(saved),'Programme editor');
  RETURN to_jsonb(saved);
END $$;

CREATE OR REPLACE FUNCTION public.update_event_workshop(p_admin uuid,p_revision integer,p_accepting boolean,p_date date)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
DECLARE prev public.event_workshop; saved public.event_workshop;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND status='active' AND role='Super Admin') THEN RAISE EXCEPTION 'Access denied.' USING ERRCODE='42501'; END IF;
  SELECT * INTO STRICT prev FROM public.event_workshop WHERE id=1 FOR UPDATE;
  IF prev.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Workshop settings changed. Refresh the inbox.' USING ERRCODE='PT409'; END IF;
  UPDATE public.event_workshop SET accepting=p_accepting,workshop_date=p_date,revision=revision+1 WHERE id=1 RETURNING * INTO saved;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason)
    VALUES(p_admin,'WORKSHOP_SETTINGS','WORKSHOP','1',to_jsonb(prev),to_jsonb(saved),'Workshop registration');
  RETURN to_jsonb(saved);
END $$;
REVOKE ALL ON FUNCTION public.submit_event_application(uuid,text,jsonb),public.edit_event_programme(uuid,integer,integer,text,jsonb),public.update_event_workshop(uuid,integer,boolean,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_event_application(uuid,text,jsonb),public.edit_event_programme(uuid,integer,integer,text,jsonb),public.update_event_workshop(uuid,integer,boolean,date) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
