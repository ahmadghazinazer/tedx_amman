-- Apply after phase 72, 73a_role_studio and 73a_required_role_media, before enabling website shifts.
BEGIN;
ALTER TABLE public.role_studio_invites
  DROP CONSTRAINT role_studio_invites_studio_version_check,
  ADD CHECK (studio_version IN (1,2,3)),
  ADD COLUMN shift_state jsonb,
  ADD COLUMN shift_moment text,
  ADD COLUMN shift_prompt_team text,
  ADD COLUMN shift_opened_at timestamptz,
  ADD COLUMN handover_id uuid;
ALTER TABLE public.role_studio_uploads
  DROP CONSTRAINT role_studio_uploads_kind_check, ADD CHECK (kind IN ('photo','video','handover')),
  DROP CONSTRAINT role_studio_uploads_ext_check, ADD CHECK (ext IN ('jpg','png','mp4','webm','ogg'));
UPDATE storage.buckets SET allowed_mime_types=ARRAY['image/jpeg','image/png','video/mp4','video/webm','audio/webm','audio/ogg','audio/mp4']
  WHERE id='role-studio-private';

CREATE FUNCTION public.role_studio_shift_create(p_hash text,p_name text,p_days integer,p_admin uuid)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Invalid expiry' USING ERRCODE='22023'; END IF;
  INSERT INTO public.role_studio_invites(token_hash,name,expires_at,studio_version,shift_moment)
    VALUES(p_hash,p_name,now()+make_interval(days=>p_days),3,'desk.consent') ON CONFLICT(token_hash) DO NOTHING RETURNING * INTO r;
  IF r.id IS NULL THEN
    SELECT * INTO STRICT r FROM public.role_studio_invites WHERE token_hash=p_hash;
    IF r.studio_version<>3 OR r.name<>p_name OR r.expires_at<>r.created_at+make_interval(days=>p_days) OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
      RAISE EXCEPTION 'Invitation request changed' USING ERRCODE='RS409'; END IF;
  ELSE
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id) VALUES(p_admin,'ROLE_STUDIO_INVITED','ROLE_STUDIO',r.id::text);
  END IF;
  RETURN r;
END $$;

CREATE FUNCTION public.role_studio_shift_open(p_hash text)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.studio_version<>3 OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.shift_opened_at IS NULL THEN
    UPDATE public.role_studio_invites SET shift_opened_at=now() WHERE id=r.id RETURNING * INTO r;
  END IF;
  RETURN r;
END $$;

CREATE FUNCTION public.role_studio_shift_stage(p_hash text,p_revision integer,p_kind text,p_ext text,p_digest text,p_team text)
RETURNS public.role_studio_uploads LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; u public.role_studio_uploads;
BEGIN
  r=public.role_studio_shift_open(p_hash);
  IF r.submitted_at IS NOT NULL OR p_revision IS DISTINCT FROM (r.shift_state->>'revision')::integer OR
    r.shift_state #>> '{log,0,id}' IS DISTINCT FROM 'desk.consent' OR r.shift_state #>> '{log,0,value,accepted}' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Shift changed' USING ERRCODE='RS409'; END IF;
  IF p_kind='handover' AND p_ext IN ('webm','ogg','mp4') AND r.shift_moment='core.handover' THEN NULL;
  ELSIF r.shift_moment='camera.pass' AND p_kind='photo' AND p_ext IN ('jpg','png') THEN NULL;
  ELSIF r.shift_moment='camera.pass' AND p_kind='video' AND p_ext IN ('mp4','webm') AND p_team=r.shift_prompt_team THEN
    p_digest=encode(sha256(convert_to(p_team||':'||p_digest,'UTF8')),'hex');
  ELSE RAISE EXCEPTION 'Upload unavailable at this moment' USING ERRCODE='RS409';
  END IF;
  SELECT * INTO u FROM public.role_studio_uploads WHERE invite_id=r.id AND kind=p_kind AND digest=p_digest;
  IF u.id IS NULL THEN
    IF (SELECT count(*) FROM public.role_studio_uploads WHERE invite_id=r.id)>=12 THEN
      RAISE EXCEPTION 'Upload limit reached' USING ERRCODE='RS429'; END IF;
    INSERT INTO public.role_studio_uploads(invite_id,kind,ext,digest,prompt_team_id)
      VALUES(r.id,p_kind,p_ext,p_digest,CASE WHEN p_kind='video' THEN p_team END) RETURNING * INTO u;
    INSERT INTO public.audit_logs(action,entity_type,entity_id) VALUES('ROLE_STUDIO_MEDIA_STAGED','ROLE_STUDIO',r.id::text);
  ELSE
    UPDATE public.role_studio_uploads SET created_at=now() WHERE id=u.id RETURNING * INTO u;
  END IF;
  RETURN u;
END $$;

CREATE FUNCTION public.role_studio_shift_write(p_hash text,p_revision integer,p_state jsonb,p_next text,p_team text,p_done boolean)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; last_move jsonb; photo uuid; video uuid; handover uuid; selected jsonb;
BEGIN
  r=public.role_studio_shift_open(p_hash);
  IF p_state->>'lastRequest'<>'' AND p_state->>'lastRequest'=r.shift_state->>'lastRequest' THEN RETURN r; END IF;
  IF r.submitted_at IS NOT NULL OR coalesce((r.shift_state->>'revision')::integer,0) IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION 'Shift changed' USING ERRCODE='RS409'; END IF;
  last_move=p_state->'log'->-1;
  IF jsonb_typeof(p_state) IS DISTINCT FROM 'object' OR octet_length(p_state::text)>196608 OR
    (p_state->>'revision')::integer IS DISTINCT FROM p_revision+1 OR jsonb_array_length(p_state->'log') IS DISTINCT FROM p_revision+1 OR
    last_move->>'id' IS DISTINCT FROM r.shift_moment OR p_state #>> '{log,0,id}' IS DISTINCT FROM 'desk.consent' OR
    p_state #>> '{log,0,value,accepted}' IS DISTINCT FROM 'true' OR p_done IS NULL OR p_next IS NULL OR
    p_done IS DISTINCT FROM (r.shift_moment='lights.replay') OR p_done IS DISTINCT FROM (p_next='lights.card') OR
    NULLIF(p_state->>'lastRequest','') IS NULL THEN
    RAISE EXCEPTION 'Invalid shift response' USING ERRCODE='22023'; END IF;
  handover=r.handover_id;
  IF r.shift_moment='core.handover' AND last_move->>'move'='voice' THEN handover=(last_move->>'value')::uuid; END IF;
  IF (handover IS NOT NULL AND (r.shift_moment='core.handover' OR p_done)) AND NOT EXISTS(
    SELECT 1 FROM public.role_studio_uploads u JOIN storage.objects o ON o.bucket_id='role-studio-private' AND
      o.name=u.invite_id::text||'/'||u.id::text||'.'||u.ext WHERE u.id=handover AND u.invite_id=r.id AND u.kind='handover') THEN
    RAISE EXCEPTION 'Handover unavailable' USING ERRCODE='RS422'; END IF;
  IF r.shift_moment='camera.pass' OR p_done THEN
    photo=(p_state #>> '{media,photo}')::uuid; video=(p_state #>> '{media,video}')::uuid;
    selected=public.role_studio_v2_selected_media(r.id,r.shift_prompt_team,photo::text,video::text);
    IF NOT (selected ?& ARRAY['photo','video']) THEN RAISE EXCEPTION 'Selected media unavailable' USING ERRCODE='RS422'; END IF;
  END IF;
  UPDATE public.role_studio_invites SET shift_state=p_state,shift_moment=p_next,shift_prompt_team=p_team,handover_id=handover,
    submitted_at=CASE WHEN p_done THEN now() END,photo_id=CASE WHEN p_done THEN photo END,video_id=CASE WHEN p_done THEN video END
    WHERE id=r.id RETURNING * INTO r;
  IF p_done THEN INSERT INTO public.audit_logs(action,entity_type,entity_id) VALUES('ROLE_STUDIO_SUBMITTED','ROLE_STUDIO',r.id::text); END IF;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION public.role_studio_mark_confirmation() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.studio_version IN (2,3) AND OLD.reviewed_at IS NULL AND NEW.reviewed_at IS NOT NULL THEN
    NEW.placement_confirmed_at=NEW.reviewed_at;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.role_studio_discardable()
RETURNS SETOF public.role_studio_uploads LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT u.* FROM public.role_studio_uploads u JOIN public.role_studio_invites r ON r.id=u.invite_id
  WHERE u.created_at<now()-interval '15 minutes' AND (
    (r.placement_confirmed_at<=now()-interval '90 days') OR
    ((r.revoked_at IS NOT NULL OR r.submitted_at IS NOT NULL OR r.expires_at<=now())
      AND r.photo_id IS DISTINCT FROM u.id AND r.video_id IS DISTINCT FROM u.id
      AND (r.submitted_at IS NULL OR r.handover_id IS DISTINCT FROM u.id)))
  ORDER BY u.created_at,u.id LIMIT 50;
$$;
REVOKE ALL ON FUNCTION public.role_studio_shift_create(text,text,integer,uuid),public.role_studio_shift_open(text),
 public.role_studio_shift_write(text,integer,jsonb,text,text,boolean),public.role_studio_shift_stage(text,integer,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.role_studio_shift_create(text,text,integer,uuid),public.role_studio_shift_open(text),
 public.role_studio_shift_write(text,integer,jsonb,text,text,boolean),public.role_studio_shift_stage(text,integer,text,text,text,text) TO service_role;
COMMIT;
