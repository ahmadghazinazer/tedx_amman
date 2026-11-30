-- Apply after phase 70. Only the encrypted, HMAC-authenticated JWE is retained.
BEGIN;
CREATE TABLE public.bae_webhook_quarantine (
  digest bytea PRIMARY KEY,
  ciphertext text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.bae_webhook_quarantine ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bae_webhook_quarantine FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.quarantine_bae_notification(p_ciphertext text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.require_bae_environment('production');
  IF p_ciphertext IS NULL OR octet_length(p_ciphertext) > 524288 OR
     p_ciphertext !~ '^[A-Za-z0-9_-]+([.][A-Za-z0-9_-]+){4}$' THEN
    RAISE EXCEPTION 'Invalid notification ciphertext' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.bae_webhook_quarantine(digest,ciphertext)
    VALUES (sha256(convert_to(p_ciphertext,'UTF8')),p_ciphertext)
    ON CONFLICT (digest) DO NOTHING;
END;
$$;
CREATE FUNCTION public.prune_bae_notification_quarantine()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS $$
  DELETE FROM public.bae_webhook_quarantine WHERE received_at < now() - interval '7 days';
$$;
REVOKE ALL ON FUNCTION public.quarantine_bae_notification(text), public.prune_bae_notification_quarantine()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.quarantine_bae_notification(text), public.prune_bae_notification_quarantine()
  TO service_role;
COMMIT;
