-- Phase58: private speaker development dossiers and immutable resources.
-- Apply after53–57. Installation sends no messages and publishes no speaker.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE TABLE public.curation_dossiers(
 candidate_id uuid PRIMARY KEY REFERENCES public.curation_candidates(id),
 central_idea text NOT NULL DEFAULT '' CHECK(length(central_idea)<=2000),
 key_takeaway text NOT NULL DEFAULT '' CHECK(length(key_takeaway)<=2000),
 talk_title text NOT NULL DEFAULT '' CHECK(length(talk_title)<=300),
 talk_language text NOT NULL DEFAULT 'Arabic' CHECK(length(talk_language) BETWEEN 1 AND 80),
 duration_minutes integer NOT NULL DEFAULT 12 CHECK(duration_minutes BETWEEN 1 AND 18),
 theme_fit text NOT NULL DEFAULT '' CHECK(length(theme_fit)<=4000),
 evidence_notes text NOT NULL DEFAULT '' CHECK(length(evidence_notes)<=8000),
 talk_outline text NOT NULL DEFAULT '' CHECK(length(talk_outline)<=12000),
 review_status text NOT NULL DEFAULT 'research' CHECK(review_status IN('research','shortlisted','development','rehearsal','ready','hold')),
 slides_due_at timestamptz CHECK(slides_due_at BETWEEN '2000-01-01' AND '2100-12-31'),
 rehearsal_at timestamptz CHECK(rehearsal_at BETWEEN '2000-01-01' AND '2100-12-31'),
 bio_permission boolean NOT NULL DEFAULT false,photo_permission boolean NOT NULL DEFAULT false,recording_permission boolean NOT NULL DEFAULT false,
 fact_checked boolean NOT NULL DEFAULT false,slides_reviewed boolean NOT NULL DEFAULT false,rehearsal_complete boolean NOT NULL DEFAULT false,
 bio_ready boolean NOT NULL DEFAULT false,portrait_ready boolean NOT NULL DEFAULT false,
 version integer NOT NULL DEFAULT 1 CHECK(version>0),updated_by uuid NOT NULL REFERENCES public.admin_users(id),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.curation_resources(
 id uuid PRIMARY KEY,candidate_id uuid NOT NULL REFERENCES public.curation_candidates(id),
 kind text NOT NULL CHECK(kind IN('file','link')),
 category text NOT NULL CHECK(category IN('research','outline','slides','release','other')),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),notes text NOT NULL DEFAULT '' CHECK(length(notes)<=4000),
 url text NOT NULL DEFAULT '' CHECK(length(url)<=1500),storage_path text NOT NULL DEFAULT '',
 file_name text NOT NULL DEFAULT '' CHECK(length(file_name)<=200),mime_type text NOT NULL DEFAULT '',size_bytes bigint NOT NULL DEFAULT 0 CHECK(size_bytes BETWEEN 0 AND 10485760),sha256 text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'active' CHECK(status IN('active','archived')),version integer NOT NULL DEFAULT 1 CHECK(version>0),
 created_by uuid NOT NULL REFERENCES public.admin_users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((kind='link' AND url~'^https://[^[:space:]]+$' AND storage_path='' AND size_bytes=0 AND sha256='') OR(kind='file' AND url='' AND storage_path<>'' AND sha256~'^[a-f0-9]{64}$' AND size_bytes>0 AND mime_type IN('application/pdf','image/jpeg','image/png','image/webp')))
);
CREATE UNIQUE INDEX curation_resources_storage_unique ON public.curation_resources(storage_path) WHERE kind='file';
CREATE INDEX curation_resources_candidate_idx ON public.curation_resources(candidate_id,status,created_at DESC);
ALTER TABLE public.curation_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curation_resources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.curation_dossiers,public.curation_resources FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.curation_dossiers,public.curation_resources TO service_role;

CREATE FUNCTION public.curation_dossier_readiness(p_dossier jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
 WITH checks(key,label,complete) AS(VALUES
 ('central_idea','Central idea recorded',length(trim(coalesce(p_dossier->>'central_idea','')))>0),
 ('key_takeaway','Audience takeaway recorded',length(trim(coalesce(p_dossier->>'key_takeaway','')))>0),
 ('talk_outline','Talk outline recorded',length(trim(coalesce(p_dossier->>'talk_outline','')))>0),
 ('bio_permission','Biography permission recorded',coalesce((p_dossier->>'bio_permission')::boolean,false)),
 ('photo_permission','Portrait permission recorded',coalesce((p_dossier->>'photo_permission')::boolean,false)),
 ('recording_permission','Recording/release permission recorded',coalesce((p_dossier->>'recording_permission')::boolean,false)),
 ('fact_checked','Supporting claims checked',coalesce((p_dossier->>'fact_checked')::boolean,false)),
 ('slides_reviewed','Slides reviewed',coalesce((p_dossier->>'slides_reviewed')::boolean,false)),
 ('rehearsal_complete','Rehearsal completed',coalesce((p_dossier->>'rehearsal_complete')::boolean,false)),
 ('bio_ready','Public biography ready',coalesce((p_dossier->>'bio_ready')::boolean,false)),
 ('portrait_ready','Public portrait ready',coalesce((p_dossier->>'portrait_ready')::boolean,false)))
 SELECT jsonb_build_object('checked',count(*) FILTER(WHERE complete),'total',count(*),'missing',coalesce(jsonb_agg(label ORDER BY key) FILTER(WHERE NOT complete),'[]')) FROM checks $$;

CREATE FUNCTION public.curation_dossier_report(p_admin uuid,p_candidate uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE speaker curation_candidates;dossier jsonb;
BEGIN
 PERFORM curation_require_member(p_admin);
 SELECT * INTO speaker FROM curation_candidates WHERE id=p_candidate;IF NOT FOUND THEN RAISE EXCEPTION 'Speaker prospect not found' USING ERRCODE='P0002';END IF;
 SELECT to_jsonb(d)-'updated_by' INTO dossier FROM curation_dossiers d WHERE candidate_id=p_candidate;
 IF dossier IS NULL THEN dossier:=jsonb_build_object('candidate_id',p_candidate,'version',0,'central_idea','','key_takeaway','','talk_title','','talk_language','Arabic','duration_minutes',12,'theme_fit','','evidence_notes','','talk_outline','','review_status','research','slides_due_at',NULL,'rehearsal_at',NULL,'bio_permission',false,'photo_permission',false,'recording_permission',false,'fact_checked',false,'slides_reviewed',false,'rehearsal_complete',false,'bio_ready',false,'portrait_ready',false,'updated_at',NULL);END IF;
 RETURN jsonb_build_object('candidate',jsonb_build_object('id',speaker.id,'name',speaker.name),'dossier',dossier,'readiness',curation_dossier_readiness(dossier),'resources',(SELECT coalesce(jsonb_agg(to_jsonb(r)-'storage_path' ORDER BY r.created_at DESC,r.id),'[]') FROM curation_resources r WHERE r.candidate_id=p_candidate));
END $$;
CREATE FUNCTION public.curation_save_dossier(p_admin uuid,p_request uuid,p_candidate uuid,p_version integer,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior curation_requests;old_row curation_dossiers;row_value curation_dossiers;input jsonb;result jsonb;key text;value jsonb;readiness jsonb;
BEGIN
 PERFORM curation_require_member(p_admin);
 IF p_request IS NULL OR p_candidate IS NULL OR p_version IS NULL OR p_version<0 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid dossier request' USING ERRCODE='22023';END IF;
 input:=jsonb_build_object('candidate',p_candidate,'version',p_version,'fields',p_data);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,58));SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>'save_dossier' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result||'{"replayed":true}'::jsonb;END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('curation-dossier:'||p_candidate::text,58));
 IF NOT EXISTS(SELECT 1 FROM curation_candidates WHERE id=p_candidate) THEN RAISE EXCEPTION 'Speaker prospect not found' USING ERRCODE='P0002';END IF;
 FOR key,value IN SELECT * FROM jsonb_each(p_data) LOOP
  IF key NOT IN('central_idea','key_takeaway','talk_title','talk_language','duration_minutes','theme_fit','evidence_notes','talk_outline','review_status','slides_due_at','rehearsal_at','bio_permission','photo_permission','recording_permission','fact_checked','slides_reviewed','rehearsal_complete','bio_ready','portrait_ready') THEN RAISE EXCEPTION 'Invalid dossier field' USING ERRCODE='22023';END IF;
  IF key IN('bio_permission','photo_permission','recording_permission','fact_checked','slides_reviewed','rehearsal_complete','bio_ready','portrait_ready') THEN IF jsonb_typeof(value) IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Invalid readiness flag' USING ERRCODE='22023';END IF;
  ELSIF key='duration_minutes' THEN IF jsonb_typeof(value) IS DISTINCT FROM 'number' OR value::text!~'^[0-9]+$' THEN RAISE EXCEPTION 'Use whole talk minutes' USING ERRCODE='22023';END IF;
  ELSIF key IN('slides_due_at','rehearsal_at') THEN IF jsonb_typeof(value) NOT IN('string','null') THEN RAISE EXCEPTION 'Invalid development date' USING ERRCODE='22023';END IF;
  ELSIF jsonb_typeof(value) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Dossier text cannot be null' USING ERRCODE='22023';END IF;
 END LOOP;
 SELECT * INTO old_row FROM curation_dossiers WHERE candidate_id=p_candidate FOR UPDATE;
 IF coalesce(old_row.version,0)<>p_version THEN RAISE EXCEPTION 'Dossier changed; refresh before saving' USING ERRCODE='40001';END IF;
 IF old_row.candidate_id IS NULL THEN SELECT * INTO row_value FROM jsonb_populate_record(NULL::curation_dossiers,(curation_dossier_report(p_admin,p_candidate)->'dossier')||jsonb_build_object('updated_by',p_admin));ELSE row_value:=old_row;END IF;
 row_value:=jsonb_populate_record(row_value,p_data);row_value.version:=p_version+1;row_value.updated_by:=p_admin;row_value.updated_at:=clock_timestamp();
 readiness:=curation_dossier_readiness(to_jsonb(row_value));
 IF row_value.review_status='ready' AND (readiness->>'checked')::integer<>(readiness->>'total')::integer THEN RAISE EXCEPTION 'Complete the readiness checklist before marking ready' USING ERRCODE='22023';END IF;
 INSERT INTO curation_dossiers AS d SELECT row_value.* ON CONFLICT(candidate_id) DO UPDATE SET central_idea=excluded.central_idea,key_takeaway=excluded.key_takeaway,talk_title=excluded.talk_title,talk_language=excluded.talk_language,duration_minutes=excluded.duration_minutes,theme_fit=excluded.theme_fit,evidence_notes=excluded.evidence_notes,talk_outline=excluded.talk_outline,review_status=excluded.review_status,slides_due_at=excluded.slides_due_at,rehearsal_at=excluded.rehearsal_at,bio_permission=excluded.bio_permission,photo_permission=excluded.photo_permission,recording_permission=excluded.recording_permission,fact_checked=excluded.fact_checked,slides_reviewed=excluded.slides_reviewed,rehearsal_complete=excluded.rehearsal_complete,bio_ready=excluded.bio_ready,portrait_ready=excluded.portrait_ready,version=excluded.version,updated_by=excluded.updated_by,updated_at=excluded.updated_at RETURNING * INTO row_value;
 INSERT INTO curation_activity(admin_id,candidate_id,action,body) VALUES(p_admin,p_candidate,'dossier_saved','Updated speaker development dossier · '||row_value.review_status);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(p_admin,'CURATION_DOSSIER_SAVED','CURATION_DOSSIER',p_candidate::text,CASE WHEN old_row.candidate_id IS NULL THEN NULL ELSE to_jsonb(old_row) END,to_jsonb(row_value),'Internal development readiness recorded; no selection decision or public publication implied');
 result:=jsonb_build_object('dossier',to_jsonb(row_value)-'updated_by','readiness',readiness,'replayed',false);INSERT INTO curation_requests VALUES(p_request,p_admin,'save_dossier',input,result,now());RETURN result;
END $$;

CREATE FUNCTION public.curation_save_resource(p_admin uuid,p_request uuid,p_candidate uuid,p_action text,p_id uuid,p_version integer,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE prior curation_requests;previous curation_resources;saved curation_resources;input jsonb;result jsonb;key text;value jsonb;expected_path text;ext text;
BEGIN
 PERFORM curation_require_member(p_admin);
 IF p_request IS NULL OR p_candidate IS NULL OR p_action NOT IN('add_link','upload','archive') OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid resource request' USING ERRCODE='22023';END IF;
 input:=jsonb_build_object('candidate',p_candidate,'action',p_action,'id',p_id,'version',p_version,'fields',p_data);PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,58));SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN IF prior.admin_id<>p_admin OR prior.action<>'resource' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request changed' USING ERRCODE='22023';END IF;RETURN prior.result||'{"replayed":true}'::jsonb;END IF;
 IF NOT EXISTS(SELECT 1 FROM curation_candidates WHERE id=p_candidate) THEN RAISE EXCEPTION 'Speaker prospect not found' USING ERRCODE='P0002';END IF;
 IF p_action='archive' THEN
  IF p_id IS NULL OR p_version IS NULL OR p_version<1 OR p_data<>'{}' THEN RAISE EXCEPTION 'Choose a current resource' USING ERRCODE='22023';END IF;
  SELECT * INTO previous FROM curation_resources WHERE id=p_id AND candidate_id=p_candidate FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION 'Resource not found' USING ERRCODE='P0002';END IF;
  IF previous.version<>p_version THEN RAISE EXCEPTION 'Resource changed; refresh before archiving' USING ERRCODE='40001';END IF;
  UPDATE curation_resources SET status='archived',version=version+1,updated_at=clock_timestamp() WHERE id=p_id RETURNING * INTO saved;
 ELSE
  IF p_id IS NOT NULL OR coalesce(p_version,0)<>0 THEN RAISE EXCEPTION 'New resources use a fresh request' USING ERRCODE='22023';END IF;
  FOR key,value IN SELECT * FROM jsonb_each(p_data) LOOP
   IF key NOT IN('title','category','notes','url','storage_path','file_name','mime_type','size_bytes','sha256') OR (key='size_bytes' AND (jsonb_typeof(value) IS DISTINCT FROM 'number' OR value::text!~'^[0-9]+$')) OR (key<>'size_bytes' AND jsonb_typeof(value) IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'Invalid resource metadata' USING ERRCODE='22023';END IF;
  END LOOP;
  IF p_action='add_link' THEN
   IF p_data ?| ARRAY['storage_path','file_name','mime_type','size_bytes','sha256'] OR p_data->>'url' !~ '^https://[^[:space:]@]+$' OR coalesce(p_data->>'url','')='' THEN RAISE EXCEPTION 'Use a safe HTTPS resource link' USING ERRCODE='22023';END IF;
  ELSE
   ext:=CASE p_data->>'mime_type' WHEN 'application/pdf' THEN 'pdf' WHEN 'image/jpeg' THEN 'jpg' WHEN 'image/png' THEN 'png' WHEN 'image/webp' THEN 'webp' END;
   expected_path:=p_candidate||'/'||p_request||'/'||(p_data->>'sha256')||'.'||ext;
   IF ext IS NULL OR p_data->>'storage_path' IS DISTINCT FROM expected_path OR p_data ? 'url' OR p_data->>'sha256' !~ '^[a-f0-9]{64}$' OR coalesce((p_data->>'size_bytes')::bigint,0) NOT BETWEEN 1 AND 10485760 THEN RAISE EXCEPTION 'Invalid private file metadata' USING ERRCODE='22023';END IF;
   IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='curation-documents' AND name=expected_path) THEN RAISE EXCEPTION 'Upload the private resource before saving metadata' USING ERRCODE='22023';END IF;
  END IF;
  INSERT INTO curation_resources(id,candidate_id,kind,category,title,notes,url,storage_path,file_name,mime_type,size_bytes,sha256,created_by) VALUES(p_request,p_candidate,CASE p_action WHEN 'upload' THEN 'file' ELSE 'link' END,p_data->>'category',trim(p_data->>'title'),coalesce(p_data->>'notes',''),coalesce(p_data->>'url',''),coalesce(p_data->>'storage_path',''),coalesce(p_data->>'file_name',''),coalesce(p_data->>'mime_type',''),coalesce((p_data->>'size_bytes')::bigint,0),coalesce(p_data->>'sha256',''),p_admin) RETURNING * INTO saved;
 END IF;
 INSERT INTO curation_activity(admin_id,candidate_id,action,body) VALUES(p_admin,p_candidate,'resource_'||p_action,CASE WHEN p_action='archive' THEN 'Archived resource: ' ELSE 'Added private resource: ' END||saved.title);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES(p_admin,'CURATION_RESOURCE_'||upper(p_action),'CURATION_RESOURCE',saved.id::text,CASE WHEN previous.id IS NULL THEN NULL ELSE to_jsonb(previous) END,to_jsonb(saved),'Curation resource metadata saved atomically; original files retained privately');
 result:=jsonb_build_object('resource',to_jsonb(saved)-'storage_path','replayed',false);INSERT INTO curation_requests VALUES(p_request,p_admin,'resource',input,result,now());RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.curation_dossier_readiness(jsonb),public.curation_dossier_report(uuid,uuid),public.curation_save_dossier(uuid,uuid,uuid,integer,jsonb),public.curation_save_resource(uuid,uuid,uuid,text,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_dossier_readiness(jsonb),public.curation_dossier_report(uuid,uuid),public.curation_save_dossier(uuid,uuid,uuid,integer,jsonb),public.curation_save_resource(uuid,uuid,uuid,text,uuid,integer,jsonb) TO service_role;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('curation-documents','curation-documents',false,10485760,ARRAY['application/pdf','image/jpeg','image/png','image/webp']) ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
INSERT INTO public.audit_logs(action,entity_type,entity_id,reason) VALUES('CURATION_PRIVATE_RESOURCES_READY','STORAGE_BUCKET','curation-documents','Private10MB Curation resource bucket and service-only dossier routines installed; no files published or emails sent');
COMMIT;
