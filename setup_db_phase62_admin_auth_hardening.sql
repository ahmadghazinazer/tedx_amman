-- Apply after phase 61 and before the accompanying Worker release.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

ALTER TABLE public.admin_users
  ADD COLUMN IF NOT EXISTS revoked_session_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS totp_last_step bigint;

-- PostgreSQL performs bcrypt to avoid exhausting the Worker's request CPU budget.
-- Older browser-managed accounts may have a bcryptjs 2b marker; pgcrypto emits 2a.
CREATE OR REPLACE FUNCTION public.admin_match_password(p_admin uuid, p_password text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE stored text; active boolean; matched boolean;
BEGIN
  SELECT password_hash,status='active' INTO stored,active FROM public.admin_users WHERE id=p_admin;
  IF p_password IS NULL OR length(p_password) NOT BETWEEN 1 AND 256 THEN RETURN false; END IF;
  stored := coalesce(stored,'$2a$12$EzGhBZnqcI9VykS7ho5/4uswDDoteKqxkANrRzBYHBfDsXUFiBaE6');
  IF left(stored,4) IN ('$2b$','$2y$') THEN stored := '$2a$' || substr(stored,5); END IF;
  matched := extensions.crypt(p_password,stored)=stored;
  RETURN coalesce(active AND matched,false);
END $$;

CREATE OR REPLACE FUNCTION public.admin_end_session(
  p_admin uuid, p_version integer, p_jti uuid, p_expires bigint, p_ip text, p_agent text
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  account public.admin_users;
  live_ids jsonb;
BEGIN
  SELECT * INTO account FROM public.admin_users WHERE id=p_admin FOR UPDATE;
  IF NOT FOUND OR account.status<>'active' OR account.session_version<>p_version
     OR p_jti IS NULL OR p_expires IS NULL OR p_expires <= extract(epoch FROM now()) THEN RETURN false; END IF;
  SELECT coalesce(jsonb_object_agg(key,value), '{}'::jsonb) INTO live_ids
    FROM jsonb_each_text(account.revoked_session_ids) WHERE value::bigint > extract(epoch FROM now());
  IF live_ids ? p_jti::text THEN RETURN true; END IF;
  UPDATE public.admin_users SET revoked_session_ids=live_ids || jsonb_build_object(p_jti::text,p_expires) WHERE id=p_admin;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,reason,ip_address,user_agent)
    VALUES(p_admin,'ADMIN_LOGOUT','AUTHENTICATION','Administrator signed out of this session',left(p_ip,45),left(p_agent,512));
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.admin_update_mfa(
  p_admin uuid, p_version integer, p_jti uuid, p_enable boolean, p_secret text, p_codes jsonb, p_ip text, p_agent text
) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE next_version integer;
BEGIN
  IF p_enable IS NULL OR p_jti IS NULL THEN RETURN NULL; END IF;
  IF p_enable THEN
    IF p_secret IS NULL OR p_secret !~ '^[A-Z2-7]{32}$' OR jsonb_typeof(p_codes) IS DISTINCT FROM 'array' THEN RETURN NULL; END IF;
    IF jsonb_array_length(p_codes)<>8
       OR (SELECT count(DISTINCT value) FROM jsonb_array_elements_text(p_codes) WHERE value ~ '^[0-9a-f]{64}$')<>8 THEN RETURN NULL; END IF;
  END IF;
  UPDATE public.admin_users
     SET totp_enabled=p_enable, totp_secret=CASE WHEN p_enable THEN p_secret END,
         totp_backup_codes=CASE WHEN p_enable THEN p_codes ELSE '[]'::jsonb END,
         totp_verified_at=CASE WHEN p_enable THEN now() END, totp_last_step=NULL,
         revoked_session_ids='{}'::jsonb, session_version=session_version+1, updated_at=now()
   WHERE id=p_admin AND status='active' AND session_version=p_version
     AND NOT (revoked_session_ids ? p_jti::text) AND coalesce(totp_enabled,false)<>p_enable
   RETURNING session_version INTO next_version;
  IF next_version IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,reason,ip_address,user_agent)
    VALUES(p_admin,CASE WHEN p_enable THEN 'ENABLE_2FA_TOTP' ELSE 'DISABLE_2FA_TOTP' END,'ADMIN_SECURITY',
      CASE WHEN p_enable THEN 'Administrator enrolled an authenticator' ELSE 'Administrator confirmed authenticator removal with current password' END,
      left(p_ip,45),left(p_agent,512));
  RETURN next_version;
END $$;

CREATE OR REPLACE FUNCTION public.admin_finish_mfa_login(
  p_admin uuid, p_version integer, p_step bigint, p_backup_hash text, p_challenge uuid, p_expires bigint, p_ip text, p_agent text
) RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  account public.admin_users;
  live_ids jsonb;
  codes jsonb;
  now_step bigint := floor(extract(epoch FROM clock_timestamp()) / 30);
BEGIN
  SELECT * INTO account FROM public.admin_users WHERE id=p_admin FOR UPDATE;
  IF NOT FOUND OR account.status<>'active' OR account.totp_enabled IS DISTINCT FROM true OR account.session_version<>p_version
     OR p_challenge IS NULL OR p_expires IS NULL OR p_expires<=extract(epoch FROM now()) OR account.revoked_session_ids ? p_challenge::text
     OR (p_step IS NULL)=(p_backup_hash IS NULL) THEN RETURN NULL; END IF;
  codes := coalesce(account.totp_backup_codes,'[]'::jsonb);
  IF p_step IS NOT NULL THEN
    IF abs(p_step-now_step)>1 OR p_step<=coalesce(account.totp_last_step,-1) THEN RETURN NULL; END IF;
  ELSE
    IF NOT (codes ? p_backup_hash) THEN RETURN NULL; END IF;
    codes := codes - p_backup_hash;
  END IF;
  SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) INTO live_ids
    FROM jsonb_each_text(account.revoked_session_ids) WHERE value::bigint>extract(epoch FROM now());
  UPDATE public.admin_users SET last_login_at=now(), totp_backup_codes=codes,
    totp_last_step=coalesce(p_step,totp_last_step), revoked_session_ids=live_ids || jsonb_build_object(p_challenge::text,p_expires) WHERE id=p_admin;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,reason,ip_address,user_agent)
    VALUES(p_admin,CASE WHEN p_step IS NULL THEN 'LOGIN_WITH_BACKUP_CODE' ELSE 'LOGIN_2FA_SUCCESS' END,
      'AUTHENTICATION',CASE WHEN p_step IS NULL THEN 'Single-use recovery code accepted' ELSE 'Authenticator code accepted' END,left(p_ip,45),left(p_agent,512));
  RETURN jsonb_array_length(codes);
END $$;

CREATE OR REPLACE FUNCTION public.admin_finish_password_reset(
  p_admin uuid, p_request uuid, p_version integer, p_otp_hash text, p_password text, p_ip text, p_agent text
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE account public.admin_users; challenge public.admin_password_reset_requests;
BEGIN
  SELECT * INTO account FROM public.admin_users WHERE id=p_admin FOR UPDATE;
  IF NOT FOUND OR account.role<>'Super Admin' OR account.status<>'active' OR account.session_version<>p_version
     OR lower(account.username) NOT IN ('ahmadnazertedxamman','tareqsarayjitedxamman') THEN RETURN 'invalid'; END IF;
  SELECT * INTO challenge FROM public.admin_password_reset_requests WHERE id=p_request AND admin_id=p_admin FOR UPDATE;
  IF NOT FOUND OR challenge.used_at IS NOT NULL OR challenge.superseded_at IS NOT NULL OR challenge.expires_at<=now()
     OR challenge.attempts>=5 THEN RETURN 'invalid'; END IF;
  IF p_otp_hash IS DISTINCT FROM trim(challenge.otp_hash) THEN
    UPDATE public.admin_password_reset_requests SET attempts=attempts+1 WHERE id=p_request;
    RETURN 'invalid';
  END IF;
  IF p_password IS NULL OR length(p_password)<15 OR octet_length(p_password)>72 THEN RETURN 'invalid'; END IF;
  IF public.admin_match_password(p_admin,p_password) THEN RETURN 'reused'; END IF;
  UPDATE public.admin_password_reset_requests SET used_at=now() WHERE id=p_request;
  UPDATE public.admin_users SET password_hash=extensions.crypt(p_password,extensions.gen_salt('bf',12)),password_changed_at=now(),must_change_password=false,
    session_version=session_version+1,revoked_session_ids='{}'::jsonb,updated_at=now() WHERE id=p_admin;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,ip_address,user_agent)
    VALUES(p_admin,'SUPER_ADMIN_PASSWORD_RESET','ADMIN_USER',p_admin::text,'Password reset completed and prior sessions revoked',left(p_ip,45),left(p_agent,512));
  RETURN 'complete';
END $$;

REVOKE ALL ON FUNCTION public.admin_end_session(uuid,integer,uuid,bigint,text,text), public.admin_update_mfa(uuid,integer,uuid,boolean,text,jsonb,text,text), public.admin_finish_mfa_login(uuid,integer,bigint,text,uuid,bigint,text,text), public.admin_finish_password_reset(uuid,uuid,integer,text,text,text,text), public.admin_match_password(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_end_session(uuid,integer,uuid,bigint,text,text), public.admin_update_mfa(uuid,integer,uuid,boolean,text,jsonb,text,text), public.admin_finish_mfa_login(uuid,integer,bigint,text,uuid,bigint,text,text), public.admin_finish_password_reset(uuid,uuid,integer,text,text,text,text), public.admin_match_password(uuid,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
