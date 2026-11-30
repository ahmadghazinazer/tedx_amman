BEGIN;

CREATE OR REPLACE FUNCTION public.admin_mutate_team_member(
  p_admin uuid, p_action text, p_id uuid, p_fields jsonb,
  p_expected timestamptz, p_ip text, p_agent text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  actor public.admin_users%ROWTYPE;
  previous public.team_members%ROWTYPE;
  proposed public.team_members%ROWTYPE;
  saved public.team_members%ROWTYPE;
  audit_action text;
  input jsonb := coalesce(p_fields, '{}'::jsonb);
BEGIN
  SELECT * INTO actor FROM public.admin_users WHERE id = p_admin FOR SHARE;
  IF NOT FOUND OR actor.status IS DISTINCT FROM 'active' OR NOT (
    (actor.role = 'Super Admin' AND lower(actor.username) IN ('ahmadnazertedxamman','tareqsarayjitedxamman'))
    OR (actor.role = 'Content Manager' AND (actor.page_access IS NULL OR '/admin/team-registry' = ANY(actor.page_access)))
  ) THEN
    RAISE EXCEPTION 'Team registry access denied' USING ERRCODE = '42501';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('create','update_details','update_hierarchy','set_status','delete') THEN
    RAISE EXCEPTION 'Invalid team registry action' USING ERRCODE = '22023';
  END IF;
  IF p_action <> 'create' THEN
    SELECT * INTO previous FROM public.team_members WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Team member not found' USING ERRCODE = 'P0002'; END IF;
    IF p_expected IS DISTINCT FROM previous.updated_at THEN
      RAISE EXCEPTION 'Team member changed' USING ERRCODE = '40001';
    END IF;
  END IF;
  IF p_action = 'delete' AND previous.tier = 0 THEN
    RAISE EXCEPTION 'Founder records cannot be deleted' USING ERRCODE = '42501';
  END IF;
  proposed := jsonb_populate_record(previous, input);
  IF (previous.tier = 0 OR proposed.tier = 0) AND actor.role <> 'Super Admin' THEN
    RAISE EXCEPTION 'Founder records require management' USING ERRCODE = '42501';
  END IF;
  CASE p_action
    WHEN 'create' THEN
      INSERT INTO public.team_members(name,role,tier,status,bio,links,image_url,reports_to_id,tier_title,department,created_by_admin_id)
      VALUES(proposed.name,proposed.role,proposed.tier,proposed.status,proposed.bio,proposed.links,proposed.image_url,
             proposed.reports_to_id,proposed.tier_title,proposed.department,p_admin) RETURNING * INTO saved;
      audit_action := 'CREATE_TEAM_MEMBER';
    WHEN 'set_status' THEN
      UPDATE public.team_members SET status = proposed.status WHERE id = p_id RETURNING * INTO saved;
      audit_action := 'UPDATE_TEAM_MEMBER_STATUS';
    WHEN 'update_hierarchy' THEN
      UPDATE public.team_members SET tier=proposed.tier, role=proposed.role, reports_to_id=proposed.reports_to_id,
        tier_title=proposed.tier_title, department=proposed.department WHERE id=p_id RETURNING * INTO saved;
      audit_action := 'UPDATE_TEAM_MEMBER_HIERARCHY';
    WHEN 'update_details' THEN
      UPDATE public.team_members SET name=proposed.name, role=proposed.role, tier=proposed.tier, status=proposed.status,
        bio=proposed.bio, links=proposed.links, image_url=proposed.image_url, reports_to_id=proposed.reports_to_id,
        tier_title=proposed.tier_title, department=proposed.department WHERE id=p_id RETURNING * INTO saved;
      audit_action := 'UPDATE_TEAM_MEMBER_DETAILS';
    WHEN 'delete' THEN
      DELETE FROM public.team_members WHERE id=p_id;
      audit_action := 'DELETE_TEAM_MEMBER_COMPLETED';
  END CASE;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,old_value_json,new_value_json,reason,ip_address,user_agent)
  VALUES(p_admin,audit_action,'TEAM_MEMBER',coalesce(previous.id,saved.id)::text,
    CASE WHEN previous.id IS NOT NULL THEN to_jsonb(previous) END,
    CASE WHEN saved.id IS NOT NULL THEN to_jsonb(saved) ELSE '{"deleted":true}'::jsonb END,
    'Team registry: ' || p_action || ' · ' || coalesce(saved.name,previous.name), left(p_ip,45), left(p_agent,1000));
  IF p_action = 'delete' THEN RETURN to_jsonb(previous); END IF;
  RETURN to_jsonb(saved);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_mutate_team_member(uuid,text,uuid,jsonb,timestamptz,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_mutate_team_member(uuid,text,uuid,jsonb,timestamptz,text,text) TO service_role;

COMMIT;
