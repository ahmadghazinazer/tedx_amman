-- Phase55: transactional speaker/nomination editing for scoped Curation access.
-- Apply after53/54. No speaker, nomination or site-setting content is changed by installation.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.speaker_editor_requests(request_id uuid PRIMARY KEY,admin_id uuid NOT NULL REFERENCES public.admin_users(id),kind text NOT NULL,input jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.speaker_editor_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.speaker_editor_requests FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.speaker_editor_requests TO service_role;
CREATE FUNCTION public.admin_require_speaker_editor(p_admin uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE r text;BEGIN
 SELECT role INTO r FROM admin_users WHERE id=p_admin AND status='active';
 IF NOT admin_has_page(p_admin,'/admin/speakers') OR r NOT IN ('Super Admin','Content Manager','Curation Team') THEN RAISE EXCEPTION 'Speaker access denied' USING ERRCODE='42501';END IF;
 IF r='Super Admin' AND NOT curation_is_management(p_admin) THEN RAISE EXCEPTION 'Management access denied' USING ERRCODE='42501';END IF;
 IF r='Curation Team' THEN PERFORM curation_require_member(p_admin);END IF;
END $$;
CREATE FUNCTION public.admin_mutate_speaker(p_admin uuid,p_request uuid,p_action text,p_id uuid,p_expected timestamptz,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE old_row speakers;new_row speakers;prior speaker_editor_requests;input jsonb;result jsonb;r text;
BEGIN
 PERFORM admin_require_speaker_editor(p_admin);SELECT role INTO r FROM admin_users WHERE id=p_admin;
 IF p_request IS NULL OR p_action NOT IN ('create','update','toggle_reveal','set_status','delete') OR jsonb_typeof(p_data)<>'object' THEN RAISE EXCEPTION 'Invalid speaker request' USING ERRCODE='22023';END IF;
 input:=jsonb_build_object('action',p_action,'id',p_id,'expected',p_expected,'fields',p_data);
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,55));SELECT * INTO prior FROM speaker_editor_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.kind<>'speaker' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result;END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE k NOT IN ('name','title','badge','description','edition_year','image_url','is_revealed','display_order','status','talk_title','talk_description','talk_language','talk_topic','talk_tags','video_url','website')) THEN RAISE EXCEPTION 'Invalid speaker field' USING ERRCODE='22023';END IF;
 IF p_action='create' THEN
  new_row.id:=p_request;new_row.edition_year:=2027;new_row.is_revealed:=false;new_row.display_order:=0;new_row.status:='active';new_row.talk_language:='Arabic';new_row.created_at:=now();new_row.updated_at:=clock_timestamp();new_row.created_by_admin_id:=p_admin;
 ELSE
  SELECT * INTO old_row FROM speakers WHERE id=p_id FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Speaker not found' USING ERRCODE='P0002';END IF;
  IF p_expected IS NULL OR old_row.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Speaker changed; refresh before saving' USING ERRCODE='40001';END IF;new_row:=old_row;
 END IF;
 IF r='Curation Team' AND (p_action='delete' OR coalesce(old_row.edition_year,2027)<>2027 OR coalesce((p_data->>'edition_year')::integer,2027)<>2027) THEN RAISE EXCEPTION 'Curation may edit the2027 programme; archive instead of deleting' USING ERRCODE='42501';END IF;
 IF p_action='delete' THEN
  DELETE FROM speakers WHERE id=p_id;result:=jsonb_build_object('success',true,'speaker',to_jsonb(old_row));
 ELSE
  IF p_action='toggle_reveal' AND ((select count(*) from jsonb_object_keys(p_data))<>1 OR NOT p_data?'is_revealed') THEN RAISE EXCEPTION 'Invalid reveal request' USING ERRCODE='22023';END IF;
  IF p_action='set_status' AND ((select count(*) from jsonb_object_keys(p_data))<>1 OR NOT p_data?'status') THEN RAISE EXCEPTION 'Invalid status request' USING ERRCODE='22023';END IF;
  new_row:=jsonb_populate_record(new_row,p_data);new_row.updated_at:=clock_timestamp();
  IF length(trim(coalesce(new_row.name,''))) NOT BETWEEN 1 AND 160 OR length(trim(coalesce(new_row.title,''))) NOT BETWEEN 1 AND 300 OR new_row.edition_year NOT BETWEEN 2025 AND 2100 OR new_row.status NOT IN ('active','hidden','archived') OR new_row.is_revealed IS NULL OR new_row.display_order NOT BETWEEN 0 AND 9999 OR length(coalesce(new_row.description,''))>8000 OR length(coalesce(new_row.talk_description,''))>5000 OR cardinality(new_row.talk_tags)>30 THEN RAISE EXCEPTION 'Invalid speaker details' USING ERRCODE='22023';END IF;
  IF coalesce(new_row.image_url,'')<>'' AND new_row.image_url!~'^(https://[^[:space:]]+|/(speaker_photos|team_photos)/[^[:space:]]+)$' THEN RAISE EXCEPTION 'Invalid portrait URL' USING ERRCODE='22023';END IF;
  IF p_action='create' THEN INSERT INTO speakers SELECT new_row.* RETURNING * INTO new_row;
  ELSE UPDATE speakers SET name=new_row.name,title=new_row.title,badge=new_row.badge,description=new_row.description,edition_year=new_row.edition_year,image_url=new_row.image_url,is_revealed=new_row.is_revealed,display_order=new_row.display_order,status=new_row.status,talk_title=new_row.talk_title,talk_description=new_row.talk_description,talk_language=new_row.talk_language,talk_topic=new_row.talk_topic,talk_tags=new_row.talk_tags,video_url=new_row.video_url,website=new_row.website,updated_at=new_row.updated_at WHERE id=p_id RETURNING * INTO new_row;END IF;
  result:=jsonb_build_object('speaker',to_jsonb(new_row));
 END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(p_admin,'SPEAKER_'||upper(p_action),'SPEAKER',coalesce(p_id,p_request)::text,CASE WHEN old_row.id IS NULL THEN NULL ELSE to_jsonb(old_row) END,CASE WHEN p_action='delete' THEN NULL ELSE to_jsonb(new_row) END,'Audited speaker editorial action');
 INSERT INTO speaker_editor_requests VALUES(p_request,p_admin,'speaker',input,result,now());RETURN result;
END $$;
CREATE FUNCTION public.admin_review_speaker_nomination(p_admin uuid,p_request uuid,p_id uuid,p_expected timestamptz,p_status text,p_notes text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE previous speaker_nominations;current_row speaker_nominations;prior speaker_editor_requests;input jsonb;result jsonb;
BEGIN
 PERFORM admin_require_speaker_editor(p_admin);
 IF p_request IS NULL OR p_status NOT IN ('new','under_review','shortlisted','contacted','accepted','declined','spam','archived') OR length(coalesce(p_notes,''))>5000 THEN RAISE EXCEPTION 'Invalid nomination review' USING ERRCODE='22023';END IF;
 input:=jsonb_build_object('id',p_id,'expected',p_expected,'status',p_status,'notes',p_notes);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,55));SELECT * INTO prior FROM speaker_editor_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.kind<>'nomination' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result;END IF;
 SELECT * INTO previous FROM speaker_nominations WHERE id=p_id FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Nomination not found' USING ERRCODE='P0002';END IF;
 IF p_expected IS NULL OR previous.updated_at IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Nomination changed; refresh before reviewing' USING ERRCODE='40001';END IF;
 UPDATE speaker_nominations SET status=p_status,review_notes=nullif(trim(p_notes),''),reviewed_by_admin_id=p_admin,reviewed_at=clock_timestamp(),updated_at=clock_timestamp() WHERE id=p_id RETURNING * INTO current_row;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(p_admin,'SPEAKER_NOMINATION_REVIEWED','SPEAKER_NOMINATION',p_id::text,jsonb_build_object('status',previous.status,'review_notes',previous.review_notes),jsonb_build_object('status',current_row.status,'review_notes',current_row.review_notes),'Audited curation review; no external email sent');
 result:=jsonb_build_object('nomination',to_jsonb(current_row));INSERT INTO speaker_editor_requests VALUES(p_request,p_admin,'nomination',input,result,now());RETURN result;
END $$;
CREATE FUNCTION public.curation_set_nomination_intake(p_admin uuid,p_request uuid,p_expected text,p_status text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE old_status text;prior speaker_editor_requests;input jsonb;result jsonb;
BEGIN
 PERFORM admin_require_speaker_editor(p_admin);IF p_request IS NULL OR p_status NOT IN ('OPEN','CLOSED') OR p_expected NOT IN ('OPEN','CLOSED') THEN RAISE EXCEPTION 'Invalid intake state' USING ERRCODE='22023';END IF;
 input:=jsonb_build_object('expected',p_expected,'status',p_status);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,55));SELECT * INTO prior FROM speaker_editor_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.kind<>'intake' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result;END IF;
 SELECT status_speaker_nominations INTO old_status FROM site_settings WHERE id=1 FOR UPDATE;IF old_status IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Intake changed; refresh before saving' USING ERRCODE='40001';END IF;
 UPDATE site_settings SET status_speaker_nominations=p_status,updated_at=clock_timestamp(),updated_by_admin_id=p_admin WHERE id=1;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(p_admin,'SPEAKER_NOMINATION_INTAKE_CHANGED','SITE_SETTINGS','1',jsonb_build_object('status',old_status),jsonb_build_object('status',p_status),'Scoped curation intake control; other site settings preserved');
 result:=jsonb_build_object('status',p_status);INSERT INTO speaker_editor_requests VALUES(p_request,p_admin,'intake',input,result,now());RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_require_speaker_editor(uuid),public.admin_mutate_speaker(uuid,uuid,text,uuid,timestamptz,jsonb),public.admin_review_speaker_nomination(uuid,uuid,uuid,timestamptz,text,text),public.curation_set_nomination_intake(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_require_speaker_editor(uuid),public.admin_mutate_speaker(uuid,uuid,text,uuid,timestamptz,jsonb),public.admin_review_speaker_nomination(uuid,uuid,uuid,timestamptz,text,text),public.curation_set_nomination_intake(uuid,uuid,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_save_potential_speaker(p_admin uuid,p_id text,p_version integer,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE old_row public.potential_speakers_2027; new_row public.potential_speakers_2027;
BEGIN
 IF NOT public.admin_has_page(p_admin,'/admin/speakers') OR NOT EXISTS(SELECT 1 FROM public.admin_users WHERE id=p_admin AND role IN ('Super Admin','Content Manager','Curation Team') AND status='active') THEN
  RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';
 END IF;
 IF EXISTS(SELECT 1 FROM admin_users WHERE id=p_admin AND role='Curation Team') THEN PERFORM curation_require_member(p_admin);END IF;
 -- Serializes a single profile, including concurrent creation and retries.
 PERFORM pg_advisory_xact_lock(hashtextextended('potential-speaker:'||p_id,0));
 SELECT * INTO old_row FROM public.potential_speakers_2027 WHERE id=p_id FOR UPDATE;
 IF (old_row.id IS NULL AND p_version<>0) OR (old_row.id IS NOT NULL AND old_row.version<>p_version) THEN
  RAISE EXCEPTION 'This profile changed. Refresh before saving again.' USING ERRCODE='40001';
 END IF;
 IF p_data ? 'visibility_only' THEN
  IF old_row.id IS NULL THEN RAISE EXCEPTION 'Speaker not found' USING ERRCODE='P0002'; END IF;
  UPDATE public.potential_speakers_2027 SET is_visible=(p_data->>'is_visible')::boolean,version=version+1,updated_at=now() WHERE id=p_id RETURNING * INTO new_row;
 ELSE
  INSERT INTO public.potential_speakers_2027(id,name,title,bio,connection,pillars,image_key,image_url,is_visible,display_order,version)
  VALUES(p_id,trim(p_data->>'name'),trim(p_data->>'title'),p_data->>'bio',p_data->>'connection',ARRAY(SELECT jsonb_array_elements_text(p_data->'pillars')),p_data->>'image_key',p_data->>'image_url',(p_data->>'is_visible')::boolean,(p_data->>'display_order')::integer,coalesce(old_row.version,0)+1)
  ON CONFLICT(id) DO UPDATE SET name=excluded.name,title=excluded.title,bio=excluded.bio,connection=excluded.connection,pillars=excluded.pillars,image_key=excluded.image_key,image_url=excluded.image_url,is_visible=excluded.is_visible,display_order=excluded.display_order,version=excluded.version,updated_at=now()
  RETURNING * INTO new_row;
 END IF;
 INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json)
 VALUES(p_admin,CASE WHEN old_row.id IS NULL THEN 'CREATE_POTENTIAL_SPEAKER' ELSE 'UPDATE_POTENTIAL_SPEAKER' END,'POTENTIAL_SPEAKER',p_id,'Managed the proposed 2027 lineup',jsonb_build_object('before',to_jsonb(old_row),'after',to_jsonb(new_row)));
 RETURN to_jsonb(new_row);
END $$;
REVOKE ALL ON FUNCTION public.admin_save_potential_speaker(uuid,text,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_potential_speaker(uuid,text,integer,jsonb) TO service_role;

COMMIT;
