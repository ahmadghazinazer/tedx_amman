-- Apply after phases 17, 18, 20, 26 and 27, before deploying the admin queue endpoint.
-- Does not send mail or alter existing delivery states.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
CREATE OR REPLACE FUNCTION public.admin_email_queue_action(p_batch uuid,p_admin uuid,p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  selected_batch public.email_delivery_batches;
  actor_role text;
  changed integer;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('retry','cancel') THEN
    RAISE EXCEPTION 'Invalid queue action' USING ERRCODE='22023';
  END IF;
  SELECT role INTO actor_role FROM public.admin_users WHERE id=p_admin AND status='active' FOR SHARE;
  IF actor_role IS NULL OR actor_role NOT IN ('Super Admin','Communications Lead','Ticketing Manager') THEN
    RAISE EXCEPTION 'Not authorized to manage email delivery' USING ERRCODE='42501';
  END IF;
  SELECT * INTO selected_batch FROM public.email_delivery_batches WHERE id=p_batch FOR UPDATE;
  IF NOT FOUND OR (actor_role <> 'Super Admin' AND selected_batch.requested_by <> p_admin)
    OR (actor_role='Ticketing Manager' AND selected_batch.email_type NOT IN ('INTERVIEW_PHASE2_BULK','INTERVIEW_DECISION','INTERVIEW_REMINDER','INTERVIEW_SCHEDULING_REMINDER')) THEN
    RAISE EXCEPTION 'Batch not found' USING ERRCODE='P0002';
  END IF;
  -- Lock only eligible jobs. A message already claimed by a worker cannot be recalled.
  -- Serializing identical actions prevents a double click from retrying a job twice.
  PERFORM id FROM public.email_delivery_jobs WHERE batch_id=p_batch
    AND status=CASE WHEN p_action='retry' THEN 'FAILED' ELSE 'QUEUED' END
    ORDER BY id FOR UPDATE;
  IF p_action='retry' THEN
    IF selected_batch.created_at < now()-interval '7 days' THEN
      RAISE EXCEPTION 'This batch has expired. Compose a new message.' USING ERRCODE='22023';
    END IF;
    IF selected_batch.payload IS NULL AND EXISTS(SELECT 1 FROM public.email_delivery_jobs
      WHERE batch_id=p_batch AND status='FAILED' AND payload IS NULL) THEN
      RAISE EXCEPTION 'Retry content has expired. Compose a new message.' USING ERRCODE='22023';
    END IF;
    -- Keep the original encrypted payload and interview token unchanged.
    UPDATE public.email_delivery_jobs SET status='QUEUED',attempts=0,next_attempt_at=now(),last_error=NULL,
      claimed_at=NULL,lease_token=NULL,completed_at=NULL WHERE batch_id=p_batch AND status='FAILED';
  ELSE
    UPDATE public.email_delivery_jobs SET status='CANCELLED' WHERE batch_id=p_batch AND status='QUEUED';
  END IF;
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed>0 THEN
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json)
    VALUES(p_admin,CASE WHEN p_action='retry' THEN 'EMAIL_QUEUE_RETRY' ELSE 'EMAIL_QUEUE_CANCEL' END,
      'SYSTEM',p_batch::text,'Administrator requested email queue action',jsonb_build_object('changed',changed));
  END IF;
  -- Audit failure rolls back the entire action; REVIEW/SENT/SENDING are never retried.
  RETURN jsonb_build_object('success',true,'changed',changed);
END $$;
REVOKE ALL ON FUNCTION public.admin_email_queue_action(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_email_queue_action(uuid,uuid,text) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_contact_status(p_id uuid,p_admin uuid,p_status text,p_previous text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE current_message public.contact_messages; actor_role text;
BEGIN
  SELECT role INTO actor_role FROM public.admin_users WHERE id=p_admin AND status='active' FOR SHARE;
  IF actor_role IS DISTINCT FROM 'Super Admin' THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('new','unread','in_progress','pending','replied','resolved','spam') THEN
    RAISE EXCEPTION 'Invalid message status' USING ERRCODE='22023';
  END IF;
  SELECT * INTO current_message FROM public.contact_messages WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Message not found' USING ERRCODE='P0002'; END IF;
  IF current_message.status IS DISTINCT FROM p_previous THEN
    RAISE EXCEPTION 'Message changed. Refresh before updating its status.' USING ERRCODE='22023';
  END IF;
  IF current_message.status IS DISTINCT FROM p_status THEN
    UPDATE public.contact_messages SET status=p_status WHERE id=p_id RETURNING * INTO current_message;
    INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json)
    VALUES(p_admin,'CONTACT_MESSAGE_STATUS','contact_messages',p_id::text,'Administrator updated message status',
      jsonb_build_object('previousStatus',p_previous,'status',p_status));
  END IF;
  RETURN to_jsonb(current_message);
END $$;
REVOKE ALL ON FUNCTION public.admin_contact_status(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_contact_status(uuid,uuid,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.admin_delete_sponsor_deal(p_id uuid,p_admin uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE deleted_deal public.sponsor_pipeline; actor_role text;
BEGIN
  SELECT role INTO actor_role FROM public.admin_users WHERE id=p_admin AND status='active' FOR SHARE;
  IF actor_role IS NULL OR actor_role NOT IN ('Super Admin','Communications Lead') THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
  END IF;
  DELETE FROM public.sponsor_pipeline WHERE id=p_id RETURNING * INTO deleted_deal;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deal not found' USING ERRCODE='P0002'; END IF;
  INSERT INTO public.audit_logs(admin_id,action,entity_type,entity_id,reason,new_value_json)
  VALUES(p_admin,'SPONSOR_DEAL_DELETED','SYSTEM',p_id::text,'Administrator deleted sponsorship deal',
    jsonb_build_object('company',deleted_deal.company_name,'stage',deleted_deal.stage,'expectedValue',deleted_deal.expected_value));
  RETURN jsonb_build_object('success',true);
END $$;
REVOKE ALL ON FUNCTION public.admin_delete_sponsor_deal(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_sponsor_deal(uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
