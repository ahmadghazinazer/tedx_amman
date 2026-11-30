-- Apply after Phase 72. Existing invitations and submissions retain their V1 behavior.
BEGIN;
ALTER TABLE public.role_studio_invites
  ADD COLUMN studio_version smallint NOT NULL DEFAULT 1 CHECK (studio_version IN (1,2)),
  ADD COLUMN v2_state jsonb,
  ADD COLUMN v2_opened_at timestamptz,
  ADD COLUMN placement_confirmed_at timestamptz;

-- Keep the first confirmed placement date, including when a reviewer edits their notes later.
CREATE FUNCTION public.role_studio_mark_confirmation() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.studio_version=2 AND OLD.reviewed_at IS NULL AND NEW.reviewed_at IS NOT NULL THEN
    NEW.placement_confirmed_at=NEW.reviewed_at;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER role_studio_first_confirmation BEFORE UPDATE OF reviewed_at ON public.role_studio_invites
  FOR EACH ROW EXECUTE FUNCTION public.role_studio_mark_confirmation();

CREATE FUNCTION public.role_studio_v2_create(p_hash text,p_name text,p_days integer,p_admin uuid)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Invalid expiry' USING ERRCODE='22023'; END IF;
  INSERT INTO public.role_studio_invites(token_hash,name,expires_at,studio_version)
    VALUES(p_hash,p_name,now()+make_interval(days=>p_days),2)
    ON CONFLICT(token_hash) DO NOTHING RETURNING * INTO r;
  IF r.id IS NULL THEN
    SELECT * INTO STRICT r FROM public.role_studio_invites WHERE token_hash=p_hash;
    IF r.studio_version<>2 OR r.name<>p_name OR r.expires_at<>r.created_at+make_interval(days=>p_days) THEN
      RAISE EXCEPTION 'Invite request changed' USING ERRCODE='RS409'; END IF;
  ELSE
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id)
      VALUES(p_admin,'ROLE_STUDIO_INVITED','ROLE_STUDIO',r.id::text);
  END IF;
  RETURN r;
END $$;

CREATE FUNCTION public.role_studio_v2_open(p_hash text) RETURNS public.role_studio_invites
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.studio_version<>2 OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.v2_opened_at IS NULL THEN
    UPDATE public.role_studio_invites SET v2_opened_at=now() WHERE id=r.id RETURNING * INTO r;
  END IF;
  RETURN r;
END $$;

-- Counts contain no candidate data. The first routed team of a completed rehearsal is
-- the current capacity signal until the allocation phase supplies confirmed team counts.
CREATE FUNCTION public.role_studio_v2_route_counts() RETURNS TABLE(team_id text, total integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT v2_state->'moduleIds'->>0, count(*)::integer FROM public.role_studio_invites
  WHERE studio_version=2 AND submitted_at IS NOT NULL GROUP BY 1;
$$;

CREATE FUNCTION public.role_studio_v2_write(p_hash text,p_revision integer,p_state jsonb,p_submit boolean)
RETURNS public.role_studio_invites LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites; photo uuid; video uuid; expected integer;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.studio_version<>2 OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.v2_state->>'lastRequest'=p_state->>'lastRequest' AND r.v2_state->>'lastRequest' IS NOT NULL THEN RETURN r; END IF;
  IF r.submitted_at IS NOT NULL OR p_revision IS DISTINCT FROM coalesce((r.v2_state->>'revision')::integer,0) THEN
    RAISE EXCEPTION 'Draft changed' USING ERRCODE='RS409'; END IF;
  IF p_state IS NULL OR jsonb_typeof(p_state)<>'object' OR octet_length(p_state::text)>96000 OR
    (p_state->>'revision')::integer IS DISTINCT FROM p_revision+1 OR p_submit IS NULL OR
    (p_state->>'stage')::integer NOT BETWEEN 1 AND 7 OR p_submit IS DISTINCT FROM ((p_state->>'stage')::integer=7) THEN
    RAISE EXCEPTION 'Invalid draft' USING ERRCODE='22023'; END IF;
  photo=(p_state #>> '{draft,camera,photo}')::uuid;
  video=(p_state #>> '{draft,camera,video}')::uuid;
  expected=(photo IS NOT NULL)::integer + (video IS NOT NULL)::integer;
  IF expected>0 AND expected<>(SELECT count(*) FROM public.role_studio_uploads u JOIN storage.objects o ON
    o.bucket_id='role-studio-private' AND o.name=u.invite_id::text||'/'||u.id::text||'.'||u.ext
    WHERE u.invite_id=r.id AND ((u.id=photo AND u.kind='photo') OR (u.id=video AND u.kind='video'))) THEN
    RAISE EXCEPTION 'Selected media unavailable' USING ERRCODE='RS422'; END IF;
  UPDATE public.role_studio_invites SET v2_state=p_state, submitted_at=CASE WHEN p_submit THEN now() ELSE NULL END,
    photo_id=CASE WHEN p_submit THEN photo ELSE NULL END, video_id=CASE WHEN p_submit THEN video ELSE NULL END
    WHERE id=r.id RETURNING * INTO r;
  INSERT INTO public.audit_logs(action,entity_type,entity_id) VALUES(
    CASE WHEN p_submit THEN 'ROLE_STUDIO_SUBMITTED' ELSE 'ROLE_STUDIO_STAGE_SAVED' END,'ROLE_STUDIO',r.id::text);
  RETURN r;
END $$;

-- This RPC checks the persisted stage/consent under the same row lock as staging.
CREATE FUNCTION public.role_studio_v2_stage_media(p_hash text,p_kind text,p_ext text,p_digest text)
RETURNS public.role_studio_uploads LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r public.role_studio_invites;
BEGIN
  SELECT * INTO r FROM public.role_studio_invites WHERE token_hash=p_hash FOR UPDATE;
  IF r.id IS NULL OR r.studio_version<>2 OR r.revoked_at IS NOT NULL OR r.expires_at<=clock_timestamp() THEN
    RAISE EXCEPTION 'Inactive invitation' USING ERRCODE='RS401'; END IF;
  IF r.submitted_at IS NOT NULL OR coalesce((r.v2_state->>'stage')::integer,0) NOT IN (5,6) OR
    (r.v2_state #>> '{draft,consent,accepted}') IS DISTINCT FROM 'true' OR
    (r.v2_state #>> '{draft,consent,age}' IS DISTINCT FROM 'adult' AND
      (r.v2_state #>> '{draft,consent,guardian}') IS DISTINCT FROM 'true') THEN
    RAISE EXCEPTION 'Camera consent required' USING ERRCODE='RS409'; END IF;
  RETURN public.role_studio_stage(p_hash,p_kind,p_ext,p_digest);
END $$;

-- The existing daily security-maintenance job deletes bytes via Storage API, then staging rows.
-- Once a placement passes 90 days, its selected photo/video are permanently ineligible to view.
CREATE OR REPLACE FUNCTION public.role_studio_discardable()
RETURNS SETOF public.role_studio_uploads LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT u.* FROM public.role_studio_uploads u JOIN public.role_studio_invites r ON r.id=u.invite_id
  WHERE u.created_at<now()-interval '15 minutes' AND (
    (r.placement_confirmed_at<=now()-interval '90 days') OR
    ((r.revoked_at IS NOT NULL OR r.submitted_at IS NOT NULL OR r.expires_at<=now())
      AND r.photo_id IS DISTINCT FROM u.id AND r.video_id IS DISTINCT FROM u.id))
  ORDER BY u.created_at,u.id LIMIT 50;
$$;
REVOKE ALL ON FUNCTION public.role_studio_mark_confirmation(),public.role_studio_v2_create(text,text,integer,uuid),
 public.role_studio_v2_open(text), public.role_studio_v2_route_counts(), public.role_studio_v2_write(text,integer,jsonb,boolean),
 public.role_studio_v2_stage_media(text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.role_studio_v2_create(text,text,integer,uuid),public.role_studio_v2_open(text),
 public.role_studio_v2_route_counts(),public.role_studio_v2_write(text,integer,jsonb,boolean),
 public.role_studio_v2_stage_media(text,text,text,text) TO service_role;
COMMIT;
