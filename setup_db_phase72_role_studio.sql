-- Apply after phase 71 and before serving the private role studio.
BEGIN;

CREATE TABLE public.role_studio_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  answers jsonb,
  photo_id uuid,
  video_id uuid,
  decision text CHECK (length(decision) BETWEEN 1 AND 120),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 2000)
);
CREATE INDEX role_studio_invites_created ON public.role_studio_invites(created_at DESC,id);
CREATE TABLE public.role_studio_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id uuid NOT NULL REFERENCES public.role_studio_invites(id),
  kind text NOT NULL CHECK (kind IN ('photo','video')),
  ext text NOT NULL CHECK (ext IN ('jpg','png','mp4','webm')),
  digest text NOT NULL CHECK (digest ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(invite_id, kind, digest)
);
ALTER TABLE public.role_studio_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_studio_uploads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.role_studio_invites,public.role_studio_uploads FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.role_studio_invites,public.role_studio_uploads TO service_role;
GRANT DELETE ON public.role_studio_uploads TO service_role;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES
 ('role-studio-private','role-studio-private',false,3145728,ARRAY['image/jpeg','image/png','video/mp4','video/webm']);
-- Even an unrelated broad storage policy must not expose these objects.
CREATE POLICY role_studio_private_objects ON storage.objects AS RESTRICTIVE FOR ALL TO anon,authenticated
  USING (bucket_id <> 'role-studio-private') WITH CHECK (bucket_id <> 'role-studio-private');

CREATE FUNCTION public.role_studio_create(p_hash text,p_name text,p_days integer,p_admin uuid)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Invalid expiry' USING ERRCODE='22023'; END IF;
  INSERT INTO public.role_studio_invites(token_hash,name,expires_at)
    VALUES (p_hash,p_name,now()+make_interval(days=>p_days)) ON CONFLICT(token_hash) DO NOTHING RETURNING * INTO r;
  IF r.id IS NULL THEN
    SELECT * INTO STRICT r FROM public.role_studio_invites WHERE token_hash=p_hash;
    IF r.name<>p_name OR r.expires_at<>r.created_at+make_interval(days=>p_days) THEN
      RAISE EXCEPTION 'Invite request changed' USING ERRCODE='RS409'; END IF;
  ELSE
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id)
      VALUES(p_admin,'ROLE_STUDIO_INVITED','ROLE_STUDIO',r.id::text);
  END IF;
  RETURN r;
END $$;

CREATE FUNCTION public.role_studio_stage(p_hash text,p_kind text,p_ext text,p_digest text)
RETURNS public.role_studio_uploads LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; u public.role_studio_uploads;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.submitted_at IS NOT NULL THEN RAISE EXCEPTION 'Already submitted' USING ERRCODE='RS409'; END IF;
  IF NOT ((p_kind='photo' AND p_ext IN ('jpg','png')) OR (p_kind='video' AND p_ext IN ('mp4','webm'))) THEN
    RAISE EXCEPTION 'Invalid media type' USING ERRCODE='22023'; END IF;
  SELECT * INTO u FROM public.role_studio_uploads WHERE invite_id=r.id AND kind=p_kind AND digest=p_digest;
  IF u.id IS NOT NULL THEN
    UPDATE public.role_studio_uploads SET created_at=now() WHERE id=u.id RETURNING * INTO u;
    RETURN u;
  END IF;
  IF (SELECT count(*) FROM public.role_studio_uploads WHERE invite_id=r.id)>=12 THEN
    RAISE EXCEPTION 'Upload limit reached for this invitation' USING ERRCODE='RS429'; END IF;
  INSERT INTO public.role_studio_uploads(invite_id,kind,ext,digest)
    VALUES(r.id,p_kind,p_ext,p_digest) RETURNING * INTO u;
  INSERT INTO public.audit_logs(action,entity_type,entity_id)
    VALUES('ROLE_STUDIO_MEDIA_STAGED','ROLE_STUDIO',r.id::text);
  RETURN u;
END $$;

CREATE FUNCTION public.role_studio_submit(p_hash text,p_answers jsonb,p_photo uuid,p_video uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; expected integer;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.submitted_at IS NOT NULL THEN
    IF r.answers=p_answers AND r.photo_id IS NOT DISTINCT FROM p_photo AND r.video_id IS NOT DISTINCT FROM p_video THEN RETURN; END IF;
    RAISE EXCEPTION 'Already submitted' USING ERRCODE='RS409';
  END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR octet_length(p_answers::text)>16000 THEN
    RAISE EXCEPTION 'Invalid answers' USING ERRCODE='22023'; END IF;
  expected := (p_photo IS NOT NULL)::integer + (p_video IS NOT NULL)::integer;
  IF expected<>(SELECT count(*) FROM public.role_studio_uploads u JOIN storage.objects o ON
      o.bucket_id='role-studio-private' AND o.name=u.invite_id::text||'/'||u.id::text||'.'||u.ext
      WHERE u.invite_id=r.id AND ((u.id=p_photo AND u.kind='photo') OR (u.id=p_video AND u.kind='video'))) THEN
    RAISE EXCEPTION 'Selected media unavailable' USING ERRCODE='RS422'; END IF;
  UPDATE public.role_studio_invites SET submitted_at=now(),answers=p_answers,photo_id=p_photo,video_id=p_video WHERE id=r.id;
  INSERT INTO public.audit_logs(action,entity_type,entity_id) VALUES('ROLE_STUDIO_SUBMITTED','ROLE_STUDIO',r.id::text);
END $$;

CREATE FUNCTION public.role_studio_manage(p_action text,p_id uuid,p_admin uuid,p_decision text DEFAULT NULL,p_notes text DEFAULT '',p_previous_reviewed timestamptz DEFAULT NULL)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE id=p_id FOR UPDATE;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Unknown invite' USING ERRCODE='RS404'; END IF;
  CASE p_action
    WHEN 'revoke' THEN
      IF r.submitted_at IS NOT NULL THEN RAISE EXCEPTION 'Already submitted' USING ERRCODE='RS409'; END IF;
      IF r.revoked_at IS NOT NULL THEN RETURN r; END IF;
      UPDATE public.role_studio_invites SET revoked_at=now() WHERE id=r.id RETURNING * INTO r;
    WHEN 'review' THEN
      IF r.submitted_at IS NULL THEN RAISE EXCEPTION 'No submission' USING ERRCODE='RS409'; END IF;
      IF p_decision IS NULL OR length(btrim(p_decision)) NOT BETWEEN 1 AND 120 OR p_notes IS NULL OR length(p_notes)>2000 THEN
        RAISE EXCEPTION 'Invalid review' USING ERRCODE='22023'; END IF;
      IF r.decision=p_decision AND r.notes=p_notes THEN RETURN r; END IF;
      IF p_previous_reviewed IS DISTINCT FROM r.reviewed_at THEN
        RAISE EXCEPTION 'Another reviewer saved a change' USING ERRCODE='RS409'; END IF;
      UPDATE public.role_studio_invites SET reviewed_at=now(),decision=p_decision,notes=p_notes WHERE id=r.id RETURNING * INTO r;
    WHEN 'detail' THEN NULL;
    ELSE RAISE EXCEPTION 'Invalid action' USING ERRCODE='22023';
  END CASE;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id)
    VALUES(p_admin,'ROLE_STUDIO_'||upper(p_action),'ROLE_STUDIO',r.id::text);
  RETURN r;
END $$;

-- Unselected media is never eligible for submission once the invitation closes.
-- A staging grace period allows a storage write already in flight to finish.
CREATE FUNCTION public.role_studio_discardable()
RETURNS SETOF public.role_studio_uploads LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT u.* FROM public.role_studio_uploads u JOIN public.role_studio_invites r ON r.id=u.invite_id
    WHERE (r.revoked_at IS NOT NULL OR r.submitted_at IS NOT NULL OR r.expires_at<=now())
      AND u.created_at<now()-interval '15 minutes'
      AND r.photo_id IS DISTINCT FROM u.id AND r.video_id IS DISTINCT FROM u.id
    ORDER BY u.created_at,u.id LIMIT 50;
$$;

REVOKE ALL ON FUNCTION public.role_studio_create(text,text,integer,uuid),
  public.role_studio_stage(text,text,text,text),public.role_studio_submit(text,jsonb,uuid,uuid),
  public.role_studio_manage(text,uuid,uuid,text,text,timestamptz),public.role_studio_discardable() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.role_studio_create(text,text,integer,uuid),
  public.role_studio_stage(text,text,text,text),public.role_studio_submit(text,jsonb,uuid,uuid),
  public.role_studio_manage(text,uuid,uuid,text,text,timestamptz),public.role_studio_discardable() TO service_role;
COMMIT;
