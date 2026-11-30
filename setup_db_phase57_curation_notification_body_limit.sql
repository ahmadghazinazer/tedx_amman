-- Keep optional WhatsApp notifications within the existing 4,000-character queue limit.
BEGIN;
CREATE OR REPLACE FUNCTION public.curation_commit_notification(p_id uuid,p_batch uuid,p_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE n curation_notifications;m curation_members;actor uuid;job uuid;BEGIN
 SELECT * INTO n FROM curation_notifications WHERE id=p_id FOR UPDATE;IF NOT FOUND OR n.status<>'PENDING' THEN RETURN false;END IF;
 IF NOT curation_notification_eligible(n.id) THEN UPDATE curation_notifications SET status='CANCELLED',completed_at=now() WHERE id=n.id;RETURN false;END IF;
 SELECT * INTO m FROM curation_members WHERE admin_id=n.member_id;SELECT admin_id INTO actor FROM curation_members WHERE curation_is_management(admin_id) ORDER BY admin_id LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'Curation management identity is missing';END IF;job:=gen_random_uuid();
 IF n.channel='email' THEN
  IF p_payload->>'version'<>'1' OR coalesce(p_payload->>'ciphertext','')='' THEN RAISE EXCEPTION 'Encrypted notification required' USING ERRCODE='22023';END IF;
  INSERT INTO email_delivery_batches(id,request_key,requested_by,fingerprint,subject,email_type,payload) VALUES(p_batch,n.id,actor,n.id::text,'TEDxAmman — '||n.subject,'CURATION_NOTIFICATION',p_payload);
  INSERT INTO email_delivery_jobs(id,batch_id,recipient,context) VALUES(job,p_batch,lower(m.email),jsonb_build_object('kind','CURATION_NOTIFICATION','notificationId',n.id));
  UPDATE curation_notifications SET status='QUEUED',email_job_id=job WHERE id=n.id;
 ELSE
  IF EXISTS(SELECT 1 FROM whatsapp_messages WHERE contact_id=m.whatsapp_contact_id AND direction='outbound' AND status IN('QUEUED','SENDING','REVIEW')) OR(SELECT count(*) FROM whatsapp_messages WHERE direction='outbound' AND created_at>now()-interval '24 hours')>=100 THEN UPDATE curation_notifications SET due_at=now()+interval '10 minutes' WHERE id=n.id;RETURN false;END IF;
  INSERT INTO whatsapp_messages(id,request_id,requested_by,contact_id,direction,kind,body,status) VALUES(job,n.id,actor,m.whatsapp_contact_id,'outbound','announcement',left(n.body,3500)||E'\n\nhttps://tedxamman.org/admin/curation\nTEDxAmman Management Team','QUEUED');
  UPDATE curation_notifications SET status='QUEUED',whatsapp_message_id=job WHERE id=n.id;
 END IF;
 INSERT INTO audit_logs(action,entity_type,entity_id,reason) VALUES('CURATION_NOTIFICATION_QUEUED','CURATION_NOTIFICATION',n.id::text,'Authorized internal notification and unique delivery job committed atomically');RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.curation_commit_notification(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.curation_commit_notification(uuid,uuid,jsonb) TO service_role;
COMMIT;
