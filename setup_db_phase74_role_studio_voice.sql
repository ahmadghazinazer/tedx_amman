-- Event recordings live separately from participants’ uploads and their retention rules.
BEGIN;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('role-studio-voices', 'role-studio-voices', false, 1048576, ARRAY['audio/mpeg'])
ON CONFLICT (id) DO UPDATE SET public = false,
  file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS role_studio_voice_private_objects ON storage.objects;
CREATE POLICY role_studio_voice_private_objects ON storage.objects AS RESTRICTIVE FOR ALL
TO anon, authenticated USING (bucket_id <> 'role-studio-voices') WITH CHECK (bucket_id <> 'role-studio-voices');
COMMIT;
