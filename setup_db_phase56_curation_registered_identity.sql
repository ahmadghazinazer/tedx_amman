-- Accepted members can be registered through interview or management onboarding.
-- Use the existing authoritative accepted-team report for account eligibility.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION public.curation_provision_member(p_admin uuid,p_request uuid,p_target uuid,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
<<provision>>
DECLARE prior curation_requests; target admin_users; registration organizer_registrations; member curation_members; input jsonb; result jsonb;
 input_email text; input_username text; input_name text; registration_id uuid; contact_id uuid; created boolean:=false;
BEGIN
 IF NOT curation_is_management(p_admin) THEN RAISE EXCEPTION 'Management required' USING ERRCODE='42501'; END IF;
 IF p_request IS NULL OR p_target IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE k NOT IN ('username','displayName','email','passwordHash','registrationId','whatsappContactId')) THEN RAISE EXCEPTION 'Invalid member request' USING ERRCODE='22023'; END IF;
 input:=(p_data-'passwordHash')||jsonb_build_object('target',p_target,'passwordHashFingerprint',md5(coalesce(p_data->>'passwordHash','')));
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,53));
 SELECT * INTO prior FROM curation_requests WHERE request_id=p_request;
 IF FOUND THEN
  IF prior.admin_id<>p_admin OR prior.action<>'provision_member' OR prior.input IS DISTINCT FROM input THEN RAISE EXCEPTION 'Request key was reused' USING ERRCODE='22023'; END IF;
  RETURN prior.result||'{"replayed":true}'::jsonb;
 END IF;
 input_email:=lower(trim(coalesce(p_data->>'email','')));input_username:=lower(trim(coalesce(p_data->>'username','')));input_name:=trim(coalesce(p_data->>'displayName',''));
 registration_id:=nullif(p_data->>'registrationId','')::uuid;contact_id:=nullif(p_data->>'whatsappContactId','')::uuid;
 IF input_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(input_email)>320 OR input_username !~ '^[a-z0-9._-]{4,100}$' OR length(input_name) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION 'Valid account identity required' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('curation-account:'||input_email,53));
 SELECT * INTO target FROM admin_users WHERE id=p_target FOR UPDATE;
 IF FOUND AND (lower(target.username)<>input_username OR lower(coalesce(target.email,''))<>input_email OR target.status<>'active' OR NOT (curation_is_management(target.id) OR target.role='Curation Team')) THEN RAISE EXCEPTION 'An existing account has a different identity or role; no change was made' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM admin_users WHERE id<>p_target AND (lower(username)=input_username OR lower(coalesce(email,''))=input_email)) THEN RAISE EXCEPTION 'An account already uses this name or email' USING ERRCODE='22023'; END IF;
 IF registration_id IS NOT NULL THEN
  SELECT * INTO registration FROM organizer_registrations WHERE id=registration_id AND lower(email)=input_email FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organizer registration identity mismatch' USING ERRCODE='22023'; END IF;
 END IF;
 IF NOT curation_is_management(p_target) AND (registration.id IS NULL OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(admin_team_communication_report(p_admin)) r WHERE r->>'registrationId'=registration.id::text AND lower(r->>'email')=input_email)) THEN RAISE EXCEPTION 'An accepted, registered organizer is required' USING ERRCODE='22023'; END IF;
 IF contact_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM whatsapp_contacts w WHERE w.id=contact_id AND w.registration_id=provision.registration_id) THEN RAISE EXCEPTION 'WhatsApp contact does not belong to this organizer' USING ERRCODE='22023'; END IF;
 IF target.id IS NULL THEN
  IF coalesce(p_data->>'passwordHash','') !~ '^\$2[aby]\$12\$[./A-Za-z0-9]{53}$' THEN RAISE EXCEPTION 'An unusable random bcrypt bootstrap password is required' USING ERRCODE='22023'; END IF;
  INSERT INTO admin_users(id,username,display_name,email,recovery_email,password_hash,role,status,must_change_password,session_version,created_by_admin_id,page_access)
  VALUES(p_target,input_username,input_name,input_email,input_email,p_data->>'passwordHash','Curation Team','active',true,1,p_admin,ARRAY['/admin/curation','/admin/speakers']) RETURNING * INTO target;
  created:=true;
 END IF;
 SELECT * INTO member FROM curation_members WHERE admin_id=p_target FOR UPDATE;
 IF FOUND AND member.registration_id IS NOT NULL AND member.registration_id IS DISTINCT FROM registration_id THEN RAISE EXCEPTION 'Existing organizer membership cannot be reassigned' USING ERRCODE='22023'; END IF;
 INSERT INTO curation_members AS m(admin_id,name,email,registration_id,whatsapp_contact_id)
 VALUES(p_target,input_name,input_email,registration_id,contact_id)
 ON CONFLICT(admin_id) DO UPDATE SET name=excluded.name,email=excluded.email,registration_id=coalesce(m.registration_id,excluded.registration_id),whatsapp_contact_id=coalesce(excluded.whatsapp_contact_id,m.whatsapp_contact_id),updated_at=clock_timestamp() RETURNING * INTO member;
 result:=jsonb_build_object('user',jsonb_build_object('id',target.id,'username',target.username,'display_name',target.display_name,'email',target.email,'role',target.role,'status',target.status,'page_access',target.page_access),'member',to_jsonb(member),'created',created,'replayed',false);
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,new_value_json,reason) VALUES(p_admin,'CURATION_ACCOUNT_PROVISIONED','ADMIN_USER',p_target::text,result,'Individual Curation account linked to the accepted organizer identity; existing management credentials and privileges preserved');
 INSERT INTO curation_requests VALUES(p_request,p_admin,'provision_member',input,result,now());
 RETURN result;
END $$;


REVOKE ALL ON FUNCTION public.curation_provision_member(uuid,uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_provision_member(uuid,uuid,uuid,jsonb) TO service_role;
COMMIT;
