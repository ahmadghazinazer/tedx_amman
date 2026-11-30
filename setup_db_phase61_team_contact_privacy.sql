-- Phase61: browser clients use the filtered public-team HTTP projection.
-- Apply after phase60 before publishing the TED-only public contact policy.
-- Existing member data, private contacts and RLS policies remain unchanged.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$
DECLARE before_access jsonb; after_access jsonb; column_name text;
BEGIN
 SELECT jsonb_build_object('anonRead',has_any_column_privilege('anon','public.team_members','SELECT'),'authenticatedRead',has_any_column_privilege('authenticated','public.team_members','SELECT'),'publicRead',EXISTS(SELECT 1 FROM pg_class c CROSS JOIN LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a WHERE c.oid='public.team_members'::regclass AND a.grantee=0 AND a.privilege_type='SELECT'),'serviceRead',has_table_privilege('service_role','public.team_members','SELECT')) INTO before_access;
 REVOKE SELECT ON public.team_members FROM PUBLIC,anon,authenticated;
 -- Column grants are independent of table grants and could otherwise retain a
 -- direct REST route to contact links after the table-level grant is removed.
 FOR column_name IN SELECT attname FROM pg_attribute WHERE attrelid='public.team_members'::regclass AND attnum>0 AND NOT attisdropped LOOP
  EXECUTE format('REVOKE SELECT (%I) ON public.team_members FROM PUBLIC,anon,authenticated',column_name);
 END LOOP;
 GRANT SELECT ON public.team_members TO service_role;
 IF has_any_column_privilege('anon','public.team_members','SELECT') OR has_any_column_privilege('authenticated','public.team_members','SELECT') THEN
  RAISE EXCEPTION 'Unexpected inherited browser access to team registry; review role grants before continuing';
 END IF;
 SELECT jsonb_build_object('anonRead',has_any_column_privilege('anon','public.team_members','SELECT'),'authenticatedRead',has_any_column_privilege('authenticated','public.team_members','SELECT'),'publicRead',false,'serviceRead',has_table_privilege('service_role','public.team_members','SELECT')) INTO after_access;
 IF before_access IS DISTINCT FROM after_access THEN
  INSERT INTO public.audit_logs(action,entity_type,entity_id,old_value_json,new_value_json,reason) VALUES('TEAM_CONTACT_PUBLIC_ACCESS_RESTRICTED','TABLE_PRIVILEGES','public.team_members',before_access,after_access,'Raw browser table reads disabled; filtered public-team HTTP projection shows TED profiles only except the two approved founders. Private contact records and server administration remain intact.');
 END IF;
END $$;
COMMIT;
