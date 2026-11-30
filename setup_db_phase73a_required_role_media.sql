-- Apply after setup_db_phase73a_role_studio.sql. Completed invitations are grandfathered.
BEGIN;
ALTER TABLE public.role_studio_uploads ADD COLUMN prompt_team_id text;
-- Older drafts explicitly selected a video for the top module then on their screen.
UPDATE public.role_studio_uploads u SET prompt_team_id=r.v2_state #>> '{moduleIds,0}'
FROM public.role_studio_invites r WHERE r.studio_version=2 AND r.submitted_at IS NULL
  AND u.kind='video' AND u.invite_id=r.id AND u.id::text=r.v2_state #>> '{draft,camera,video}';

CREATE FUNCTION public.role_studio_v2_selected_media(p_invite uuid,p_team text,p_photo text,p_video text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
  SELECT coalesce(jsonb_object_agg(u.kind,u.id),'{}'::jsonb)
  FROM public.role_studio_uploads u JOIN storage.objects o ON o.bucket_id='role-studio-private'
    AND o.name=u.invite_id::text||'/'||u.id::text||'.'||u.ext
  WHERE u.invite_id=p_invite AND ((u.kind='photo' AND u.id::text=p_photo) OR
    (u.kind='video' AND u.id::text=p_video AND u.prompt_team_id=p_team));
$$;

-- Preserve the original transaction, conflict handling, and audits as private implementation routines.
ALTER FUNCTION public.role_studio_v2_open(text) RENAME TO role_studio_v2_open_base;
CREATE FUNCTION public.role_studio_v2_open(p_hash text) RETURNS public.role_studio_invites
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; media jsonb; camera jsonb;
BEGIN
  r=public.role_studio_v2_open_base(p_hash);
  IF r.submitted_at IS NULL AND (r.v2_state->>'stage')::integer=6 THEN
    camera=r.v2_state #> '{draft,camera}';
    media=public.role_studio_v2_selected_media(r.id,r.v2_state #>> '{moduleIds,0}',camera->>'photo',camera->>'video');
    IF NOT (media ?& ARRAY['photo','video']) OR camera->>'enabled' IS DISTINCT FROM 'true' THEN
      -- Keep any usable selection and all other answers when an older draft needs to finish recording.
      camera=coalesce(camera,'{}'::jsonb)||jsonb_build_object('photo',media->'photo','video',media->'video');
      UPDATE public.role_studio_invites SET v2_state=jsonb_set(r.v2_state,'{draft,camera}',camera)||
          jsonb_build_object('stage',5,'revision',(r.v2_state->>'revision')::integer+1,'lastRequest','')
        WHERE id=r.id RETURNING * INTO r;
      INSERT INTO public.audit_logs(action,entity_type,entity_id) VALUES('ROLE_STUDIO_MEDIA_REQUIRED','ROLE_STUDIO',r.id::text);
    END IF;
  END IF;
  RETURN r;
END $$;

ALTER FUNCTION public.role_studio_v2_write(text,integer,jsonb,boolean) RENAME TO role_studio_v2_write_base;
CREATE FUNCTION public.role_studio_v2_write(p_hash text,p_revision integer,p_state jsonb,p_submit boolean)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; media jsonb; camera jsonb;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.studio_version<>2 OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.submitted_at IS NULL AND (p_submit OR (p_state->>'stage')::integer>=6) THEN
    camera=p_state #> '{draft,camera}';
    media=public.role_studio_v2_selected_media(r.id,p_state #>> '{moduleIds,0}',camera->>'photo',camera->>'video');
    IF camera->>'enabled' IS DISTINCT FROM 'true' OR p_state #>> '{draft,consent,accepted}' IS DISTINCT FROM 'true'
      OR (p_state #>> '{draft,consent,age}' IS DISTINCT FROM 'adult' AND
        (p_state #>> '{draft,consent,age}' IS DISTINCT FROM 'minor' OR p_state #>> '{draft,consent,guardian}' IS DISTINCT FROM 'true'))
      OR NOT (media ?& ARRAY['photo','video']) THEN
      RAISE EXCEPTION 'Photo and team video required' USING ERRCODE='RS422'; END IF;
  END IF;
  RETURN public.role_studio_v2_write_base(p_hash,p_revision,p_state,p_submit);
END $$;

-- Record which prompt was on screen when the video was uploaded. Partition content deduplication by
-- prompt so an explicit re-upload to a different team cannot change the old recording's attribution.
ALTER FUNCTION public.role_studio_v2_stage_media(text,text,text,text) RENAME TO role_studio_v2_stage_media_base;
CREATE FUNCTION public.role_studio_v2_stage_media(p_hash text,p_kind text,p_ext text,p_digest text,p_prompt_team text DEFAULT NULL)
RETURNS public.role_studio_uploads LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; u public.role_studio_uploads; team text;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  team=r.v2_state #>> '{moduleIds,0}';
  IF p_kind='video' AND (team IS NULL OR p_prompt_team IS DISTINCT FROM team) THEN
    RAISE EXCEPTION 'Team prompt changed' USING ERRCODE='RS409'; END IF;
  IF p_kind='video' THEN
    p_digest=encode(sha256(convert_to(team||':'||p_digest,'UTF8')),'hex');
  END IF;
  u=public.role_studio_v2_stage_media_base(p_hash,p_kind,p_ext,p_digest);
  IF p_kind='video' THEN
    UPDATE public.role_studio_uploads SET prompt_team_id=team WHERE id=u.id RETURNING * INTO u;
  END IF;
  RETURN u;
END $$;

REVOKE ALL ON FUNCTION public.role_studio_v2_open_base(text),public.role_studio_v2_write_base(text,integer,jsonb,boolean),
 public.role_studio_v2_stage_media_base(text,text,text,text),public.role_studio_v2_selected_media(uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.role_studio_v2_open(text),public.role_studio_v2_write(text,integer,jsonb,boolean),
 public.role_studio_v2_stage_media(text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.role_studio_v2_open(text),public.role_studio_v2_write(text,integer,jsonb,boolean),
 public.role_studio_v2_stage_media(text,text,text,text,text) TO service_role;
COMMIT;
