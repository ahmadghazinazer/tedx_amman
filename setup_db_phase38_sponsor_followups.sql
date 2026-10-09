-- Apply after phase 37. Does not change existing enquiry, deal or delivery states.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';
ALTER TABLE public.sponsor_call_requests ADD COLUMN status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','contacted','scheduled','closed')),
 ADD COLUMN owner_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
 ADD COLUMN followup_date date CHECK(followup_date BETWEEN '2000-01-01' AND '2100-12-31'),
 ADD COLUMN internal_notes text NOT NULL DEFAULT '' CHECK(length(internal_notes)<=4000),
 ADD COLUMN version integer NOT NULL DEFAULT 1,
 ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
 ADD COLUMN pipeline_id uuid REFERENCES public.sponsor_pipeline(id) ON DELETE SET NULL;
CREATE INDEX sponsor_calls_followup ON public.sponsor_call_requests(status,followup_date,id) WHERE status<>'closed';
CREATE INDEX sponsor_calls_pipeline ON public.sponsor_call_requests(pipeline_id) WHERE pipeline_id IS NOT NULL;
CREATE INDEX sponsor_calls_owner ON public.sponsor_call_requests(owner_id) WHERE owner_id IS NOT NULL;
GRANT UPDATE ON public.sponsor_call_requests TO service_role;
ALTER TABLE public.sponsor_pipeline ADD COLUMN version integer NOT NULL DEFAULT 1;
CREATE FUNCTION public.version_sponsor_deal() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp AS $$
BEGIN NEW.version:=OLD.version+1;NEW.updated_at:=clock_timestamp();RETURN NEW;END $$;
CREATE TRIGGER version_sponsor_deal BEFORE UPDATE ON public.sponsor_pipeline FOR EACH ROW EXECUTE FUNCTION public.version_sponsor_deal();
REVOKE ALL ON FUNCTION public.version_sponsor_deal() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.admin_call_workflow_report(p_admin uuid,p_search text DEFAULT '',p_status text DEFAULT 'all',p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE result jsonb;total integer;owners jsonb;summary jsonb;
BEGIN
 IF NOT admin_has_page(p_admin,'/admin/sponsor-call-requests') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 IF p_offset<0 OR p_offset>249975 OR length(p_search)>120 OR p_status NOT IN ('all','new','contacted','scheduled','closed','overdue') THEN RAISE EXCEPTION 'Invalid request filter' USING ERRCODE='22023';END IF;
 SELECT jsonb_build_object('new',count(*) FILTER(WHERE status='new'),'open',count(*) FILTER(WHERE status<>'closed'),'overdue',count(*) FILTER(WHERE status<>'closed' AND followup_date<(now() AT TIME ZONE 'Asia/Amman')::date),'unassigned',count(*) FILTER(WHERE status<>'closed' AND owner_id IS NULL)) INTO summary FROM sponsor_call_requests;
 SELECT count(*) INTO total FROM sponsor_call_requests s WHERE strpos(lower(name||' '||email||' '||company),lower(p_search))>0 AND (p_status='all' OR status=p_status OR p_status='overdue' AND status<>'closed' AND followup_date<(now() AT TIME ZONE 'Asia/Amman')::date);
 SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC,r.id DESC),'[]') INTO result FROM
 (SELECT s.id,s.name,s.phone,s.email,s.company,s.position,s.message,s.created_at,s.status,s.owner_id,s.followup_date,s.internal_notes,s.version,s.updated_at,s.pipeline_id,coalesce(a.display_name,a.username) owner_name,j.status email_status,j.completed_at confirmation_sent_at
 FROM sponsor_call_requests s JOIN email_delivery_jobs j ON j.id=s.confirmation_job_id LEFT JOIN admin_users a ON a.id=s.owner_id
 WHERE strpos(lower(s.name||' '||s.email||' '||s.company),lower(p_search))>0 AND (p_status='all' OR s.status=p_status OR p_status='overdue' AND s.status<>'closed' AND s.followup_date<(now() AT TIME ZONE 'Asia/Amman')::date)
 ORDER BY s.created_at DESC,s.id DESC LIMIT 25 OFFSET p_offset) r;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',coalesce(display_name,username)) ORDER BY coalesce(display_name,username)),'[]') INTO owners FROM admin_users WHERE status='active' AND admin_has_page(id,'/admin/sponsor-call-requests');
 RETURN jsonb_build_object('items',result,'total',total,'pageSize',25,'owners',owners,'summary',summary);
END $$;
CREATE FUNCTION public.admin_update_sponsor_call(p_admin uuid,p_id uuid,p_version integer,p_status text,p_owner uuid,p_due date,p_notes text,p_convert boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE current_call sponsor_call_requests;new_deal uuid;
BEGIN
 IF NOT admin_has_page(p_admin,'/admin/sponsor-call-requests') OR p_convert AND NOT admin_has_page(p_admin,'/admin/sponsor-pipeline') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 IF p_owner IS NOT NULL AND NOT admin_has_page(p_owner,'/admin/sponsor-call-requests') THEN RAISE EXCEPTION 'Owner cannot access enquiries' USING ERRCODE='22023';END IF;
 IF p_status IS NULL OR p_status NOT IN ('new','contacted','scheduled','closed') OR p_notes IS NULL OR length(p_notes)>4000 THEN RAISE EXCEPTION 'Invalid follow-up' USING ERRCODE='22023';END IF;
 SELECT * INTO current_call FROM sponsor_call_requests WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not found' USING ERRCODE='P0002';END IF;
 IF current_call.version IS DISTINCT FROM p_version THEN
  IF current_call.version=p_version+1 AND ROW(current_call.status,current_call.owner_id,current_call.followup_date,current_call.internal_notes) IS NOT DISTINCT FROM ROW(p_status,p_owner,p_due,p_notes) AND (NOT p_convert OR current_call.pipeline_id IS NOT NULL) THEN RETURN jsonb_build_object('success',true,'pipelineId',current_call.pipeline_id,'replayed',true);END IF;
  RAISE EXCEPTION 'This enquiry changed. Refresh before saving.' USING ERRCODE='40001';
 END IF;
 IF p_convert AND current_call.pipeline_id IS NULL THEN
  new_deal:=gen_random_uuid();
  INSERT INTO sponsor_pipeline(id,company_name,industry,contact_name,contact_email,stage,expected_value,confidence_percentage,notes)
  VALUES(new_deal,current_call.company,'',current_call.name,current_call.email,'lead',0,50,'Incoming call request: '||current_call.message);
  INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json) VALUES(p_admin,'SPONSOR_ENQUIRY_CONVERTED','SYSTEM',p_id::text,'Administrator added enquiry to sponsor pipeline',jsonb_build_object('pipelineId',new_deal));
 END IF;
 UPDATE sponsor_call_requests SET status=p_status,owner_id=p_owner,followup_date=p_due,internal_notes=p_notes,pipeline_id=coalesce(pipeline_id,new_deal),version=version+1,updated_at=clock_timestamp() WHERE id=p_id RETURNING * INTO current_call;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json) VALUES(p_admin,'SPONSOR_CALL_FOLLOWUP','SYSTEM',p_id::text,'Administrator recorded partnership follow-up',jsonb_build_object('status',p_status,'owner',p_owner,'dueDate',p_due,'version',current_call.version));
 RETURN jsonb_build_object('success',true,'pipelineId',current_call.pipeline_id,'replayed',false);
END $$;
CREATE FUNCTION public.admin_save_sponsor_deal(p_admin uuid,p_id uuid,p_version integer,p_fields jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE previous sponsor_pipeline;saved sponsor_pipeline;merged jsonb;
BEGIN
 IF NOT admin_has_page(p_admin,'/admin/sponsor-pipeline') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501';END IF;
 IF p_id IS NULL OR p_version IS NULL OR p_version<0 OR jsonb_typeof(p_fields)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_fields) k WHERE k NOT IN ('company_name','industry','contact_name','contact_email','stage','expected_value','confidence_percentage','notes','assigned_admin_id')) THEN RAISE EXCEPTION 'Invalid deal fields' USING ERRCODE='22023';END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('sponsor:'||p_id::text,0));
 SELECT * INTO previous FROM sponsor_pipeline WHERE id=p_id FOR UPDATE;
 IF FOUND THEN
  IF previous.version IS DISTINCT FROM p_version THEN
   IF previous.version=p_version+1 AND to_jsonb(previous)@>p_fields THEN RETURN to_jsonb(previous);END IF;
   RAISE EXCEPTION 'This deal changed. Refresh before saving.' USING ERRCODE='40001';END IF;
  merged:=to_jsonb(previous)||p_fields;
 ELSE
  IF p_version<>0 THEN RAISE EXCEPTION 'Deal not found' USING ERRCODE='P0002';END IF;
  merged:=jsonb_build_object('company_name','','industry','','contact_name','','contact_email','','stage','lead','expected_value',0,'confidence_percentage',50,'notes','')||p_fields;
 END IF;
 IF merged->>'assigned_admin_id' IS NOT NULL AND NOT admin_has_page((merged->>'assigned_admin_id')::uuid,'/admin/sponsor-pipeline') THEN RAISE EXCEPTION 'Owner cannot access pipeline' USING ERRCODE='22023';END IF;
 IF previous.id IS NOT NULL THEN
  UPDATE sponsor_pipeline SET company_name=merged->>'company_name',industry=merged->>'industry',contact_name=merged->>'contact_name',contact_email=merged->>'contact_email',stage=merged->>'stage',expected_value=(merged->>'expected_value')::numeric,confidence_percentage=(merged->>'confidence_percentage')::integer,notes=merged->>'notes',assigned_admin_id=(merged->>'assigned_admin_id')::uuid WHERE id=p_id RETURNING * INTO saved;
 ELSE
  INSERT INTO sponsor_pipeline(id,company_name,industry,contact_name,contact_email,stage,expected_value,confidence_percentage,notes,assigned_admin_id) VALUES(p_id,merged->>'company_name',merged->>'industry',merged->>'contact_name',merged->>'contact_email',merged->>'stage',(merged->>'expected_value')::numeric,(merged->>'confidence_percentage')::integer,merged->>'notes',(merged->>'assigned_admin_id')::uuid) RETURNING * INTO saved;
 END IF;
 INSERT INTO audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json) VALUES(p_admin,CASE WHEN p_version=0 THEN 'SPONSOR_DEAL_CREATED' ELSE 'SPONSOR_DEAL_UPDATED' END,'SYSTEM',p_id::text,'Administrator saved sponsorship deal',jsonb_build_object('company',saved.company_name,'stage',saved.stage,'expectedValue',saved.expected_value,'version',saved.version));
 RETURN to_jsonb(saved);
END $$;
REVOKE ALL ON FUNCTION public.admin_call_workflow_report(uuid,text,text,integer),public.admin_update_sponsor_call(uuid,uuid,integer,text,uuid,date,text,boolean),public.admin_save_sponsor_deal(uuid,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_call_workflow_report(uuid,text,text,integer),public.admin_update_sponsor_call(uuid,uuid,integer,text,uuid,date,text,boolean),public.admin_save_sponsor_deal(uuid,uuid,integer,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';COMMIT;
