-- Apply before deploying the 10 MB organizer CV limit. No existing files or registrations change.
BEGIN;
DO $organizer_cv_limit$
DECLARE
  previous_limit bigint;
  bucket_is_public boolean;
BEGIN
  SELECT file_size_limit, public INTO STRICT previous_limit, bucket_is_public
  FROM storage.buckets WHERE id = 'organizer-documents' FOR UPDATE;
  IF bucket_is_public OR previous_limit IS NULL OR previous_limit NOT IN (5242880, 10485760) THEN
    RAISE EXCEPTION 'Unexpected organizer bucket configuration; review before changing limits';
  END IF;
  IF previous_limit <> 10485760 THEN
    UPDATE storage.buckets SET file_size_limit = 10485760 WHERE id = 'organizer-documents';
    INSERT INTO public.audit_logs(action, entity_type, entity_id, old_value_json, new_value_json, reason)
    VALUES ('ORGANIZER_UPLOAD_LIMIT_UPDATED', 'STORAGE_BUCKET', 'organizer-documents',
      jsonb_build_object('file_size_limit', previous_limit, 'public', false),
      jsonb_build_object('file_size_limit', 10485760, 'public', false),
      'User authorized 10 MB required CV uploads; private access and MIME restrictions preserved.');
  END IF;
END $organizer_cv_limit$;
COMMIT;
