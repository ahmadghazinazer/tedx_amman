-- ============================================================================
-- Phase 10: Website operations, invitation lifecycle, limited admin users,
-- and encrypted runtime SMTP profiles
-- Apply after setup_db.sql and phases 2 through 9.
-- ============================================================================

-- --------------------------------------------------------------------------
-- Per-page operational controls
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS page_controls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_key VARCHAR(80) UNIQUE NOT NULL,
  path VARCHAR(180) UNIQUE NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  state VARCHAR(20) NOT NULL DEFAULT 'live'
    CHECK (state IN ('live', 'hidden', 'paused', 'stopped')),
  public_message VARCHAR(500),
  state_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (path LIKE '/%')
);

INSERT INTO page_controls (page_key, path, display_name) VALUES
  ('home', '/', 'Home'),
  ('about', '/about', 'About'),
  ('speakers', '/speakers', 'Speakers'),
  ('schedule', '/schedule', 'Conference Schedule'),
  ('tickets', '/tickets', 'Tickets'),
  ('past-talks', '/past-talks', 'Past Talks'),
  ('sponsors', '/sponsors', 'Sponsors'),
  ('contact', '/contact', 'Contact'),
  ('location', '/location', 'Venue'),
  ('join-team', '/join-team', 'Join the Team'),
  ('gathering', '/gathering', 'Community Gathering'),
  ('faq', '/faq', 'Frequently Asked Questions'),
  ('legal', '/legal', 'Legal'),
  ('ourteam', '/ourteam', 'Our Team'),
  ('publishtalk', '/publishtalk', 'Publish a Talk'),
  ('nominate', '/nominate', 'Speaker Nomination'),
  ('deadsea', '/deadsea', 'Dead Sea'),
  ('theme', '/theme', 'Conference Theme'),
  ('legacy', '/legacy', '2025 Legacy'),
  ('media', '/media', 'Media'),
  ('invite', '/invite', 'Free Ticket Invitation'),
  ('org-invite', '/org-invite', 'Organizer Invitation')
ON CONFLICT (page_key) DO UPDATE SET
  path = EXCLUDED.path,
  display_name = EXCLUDED.display_name;

-- --------------------------------------------------------------------------
-- Invitation tokens. Plaintext tokens are never stored.
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invitation_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash CHAR(64) UNIQUE NOT NULL,
  token_last4 CHAR(4) NOT NULL,
  token_type VARCHAR(24) NOT NULL CHECK (token_type IN ('free_ticket', 'organizer')),
  label VARCHAR(200) NOT NULL,
  invitee_name VARCHAR(200),
  invitee_email VARCHAR(320),
  notes TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'revoked', 'exhausted', 'deleted')),
  max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses BETWEEN 1 AND 1000),
  use_count INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
  expires_at TIMESTAMPTZ,
  last_used_at TIMESTAMPTZ,
  created_by_admin_id UUID NOT NULL REFERENCES admin_users(id),
  revoked_by_admin_id UUID REFERENCES admin_users(id),
  revoked_at TIMESTAMPTZ,
  revocation_reason VARCHAR(500),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (use_count <= max_uses)
);

CREATE INDEX IF NOT EXISTS invitation_tokens_type_status_idx
  ON invitation_tokens (token_type, status, created_at DESC);
CREATE INDEX IF NOT EXISTS invitation_tokens_expiry_idx
  ON invitation_tokens (expires_at) WHERE expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS invitation_token_uses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id UUID NOT NULL REFERENCES invitation_tokens(id) ON DELETE RESTRICT,
  access_jti UUID UNIQUE NOT NULL,
  used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip_address VARCHAR(64) NOT NULL,
  user_agent TEXT,
  participant_name VARCHAR(240),
  participant_email VARCHAR(320),
  completion_status VARCHAR(32) NOT NULL DEFAULT 'ACCESS_GRANTED'
    CHECK (completion_status IN ('ACCESS_GRANTED', 'FORM_SUBMITTED', 'COMPLETED')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS invitation_token_uses_token_time_idx
  ON invitation_token_uses (token_id, used_at DESC);

CREATE TABLE IF NOT EXISTS invitation_access_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_type VARCHAR(24) NOT NULL CHECK (token_type IN ('free_ticket', 'organizer')),
  ip_address VARCHAR(64) NOT NULL,
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS invitation_access_attempts_ip_time_idx
  ON invitation_access_attempts (ip_address, created_at DESC);

CREATE TABLE IF NOT EXISTS invitation_token_audit (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  token_id UUID REFERENCES invitation_tokens(id) ON DELETE RESTRICT,
  action VARCHAR(80) NOT NULL,
  admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  actor_username VARCHAR(100),
  old_value_json JSONB,
  new_value_json JSONB,
  reason TEXT,
  ip_address VARCHAR(64),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS invitation_token_audit_token_time_idx
  ON invitation_token_audit (token_id, created_at DESC);

-- Atomically validate and consume one invitation use. This function is only
-- callable with the service-role credential from a Netlify Function.
CREATE OR REPLACE FUNCTION consume_invitation_token(
  p_token_hash CHAR(64),
  p_token_type VARCHAR(24),
  p_ip_address VARCHAR(64),
  p_user_agent TEXT,
  p_access_jti UUID
) RETURNS TABLE (
  token_id UUID,
  label VARCHAR(200),
  invitee_name VARCHAR(200),
  invitee_email VARCHAR(320),
  remaining_uses INTEGER,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  token_row invitation_tokens%ROWTYPE;
  next_use_count INTEGER;
BEGIN
  SELECT * INTO token_row
  FROM invitation_tokens
  WHERE token_hash = p_token_hash
    AND token_type = p_token_type
  FOR UPDATE;

  IF NOT FOUND
    OR token_row.status <> 'active'
    OR token_row.use_count >= token_row.max_uses
    OR (token_row.expires_at IS NOT NULL AND token_row.expires_at <= NOW()) THEN
    RETURN;
  END IF;

  next_use_count := token_row.use_count + 1;

  UPDATE invitation_tokens
  SET
    use_count = next_use_count,
    last_used_at = NOW(),
    updated_at = NOW(),
    status = CASE WHEN next_use_count >= max_uses THEN 'exhausted' ELSE 'active' END
  WHERE id = token_row.id;

  INSERT INTO invitation_token_uses (
    token_id, access_jti, ip_address, user_agent
  ) VALUES (
    token_row.id, p_access_jti, p_ip_address, p_user_agent
  );

  INSERT INTO invitation_token_audit (
    token_id, action, new_value_json, reason, ip_address, user_agent
  ) VALUES (
    token_row.id,
    'TOKEN_USED',
    jsonb_build_object('use_count', next_use_count, 'access_jti', p_access_jti),
    'Invitation access granted by the server',
    p_ip_address,
    p_user_agent
  );

  RETURN QUERY SELECT
    token_row.id,
    token_row.label,
    token_row.invitee_name,
    token_row.invitee_email,
    token_row.max_uses - next_use_count,
    token_row.expires_at;
END;
$$;

CREATE OR REPLACE FUNCTION complete_invitation_token_use(
  p_access_jti UUID,
  p_participant_name VARCHAR(240),
  p_participant_email VARCHAR(320),
  p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  use_row invitation_token_uses%ROWTYPE;
BEGIN
  SELECT * INTO use_row
  FROM invitation_token_uses
  WHERE access_jti = p_access_jti
  FOR UPDATE;

  IF NOT FOUND THEN RETURN NULL; END IF;
  IF use_row.completion_status = 'COMPLETED' THEN RETURN NULL; END IF;

  UPDATE invitation_token_uses
  SET participant_name = p_participant_name,
      participant_email = p_participant_email,
      completion_status = 'COMPLETED',
      metadata = COALESCE(p_metadata, '{}'::jsonb)
  WHERE id = use_row.id;

  INSERT INTO invitation_token_audit (
    token_id, action, new_value_json, reason
  ) VALUES (
    use_row.token_id,
    'INVITATION_COMPLETED',
    jsonb_build_object('participant_name', p_participant_name, 'participant_email', p_participant_email),
    'Invitation workflow completed'
  );

  RETURN use_row.token_id;
END;
$$;

-- --------------------------------------------------------------------------
-- Limited administrator accounts
-- --------------------------------------------------------------------------
ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS email VARCHAR(320),
  ADD COLUMN IF NOT EXISTS created_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_unique
  ON admin_users (LOWER(email)) WHERE email IS NOT NULL;

-- --------------------------------------------------------------------------
-- Encrypted SMTP profiles. Password encryption/decryption happens exclusively
-- inside Netlify Functions using SMTP_CONFIG_ENCRYPTION_KEY.
-- --------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS smtp_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_name VARCHAR(120) UNIQUE NOT NULL,
  host VARCHAR(255) NOT NULL,
  port INTEGER NOT NULL CHECK (port BETWEEN 1 AND 65535),
  secure BOOLEAN NOT NULL DEFAULT TRUE,
  username VARCHAR(320) NOT NULL,
  from_name VARCHAR(160) NOT NULL DEFAULT 'TEDxAmman',
  encrypted_password TEXT NOT NULL,
  encryption_iv VARCHAR(64) NOT NULL,
  encryption_tag VARCHAR(64) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'inactive'
    CHECK (status IN ('active', 'inactive', 'disabled')),
  last_tested_at TIMESTAMPTZ,
  last_test_status VARCHAR(20),
  last_error VARCHAR(500),
  created_by_admin_id UUID NOT NULL REFERENCES admin_users(id),
  updated_by_admin_id UUID REFERENCES admin_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS smtp_profiles_one_active_idx
  ON smtp_profiles ((status)) WHERE status = 'active';

CREATE OR REPLACE FUNCTION activate_smtp_profile(
  p_profile_id UUID,
  p_admin_id UUID
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM smtp_profiles WHERE id = p_profile_id AND status <> 'disabled') THEN
    RETURN NULL;
  END IF;

  UPDATE smtp_profiles
  SET status = 'inactive', updated_at = NOW(), updated_by_admin_id = p_admin_id
  WHERE status = 'active' AND id <> p_profile_id;

  UPDATE smtp_profiles
  SET status = 'active', updated_at = NOW(), updated_by_admin_id = p_admin_id
  WHERE id = p_profile_id;

  RETURN p_profile_id;
END;
$$;

-- --------------------------------------------------------------------------
-- Lock every operational table away from direct public/browser access.
-- --------------------------------------------------------------------------
ALTER TABLE page_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_token_uses ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_access_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_token_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE smtp_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "page_controls_no_direct_access" ON page_controls;
CREATE POLICY "page_controls_no_direct_access" ON page_controls FOR ALL USING (FALSE) WITH CHECK (FALSE);
DROP POLICY IF EXISTS "invitation_tokens_no_direct_access" ON invitation_tokens;
CREATE POLICY "invitation_tokens_no_direct_access" ON invitation_tokens FOR ALL USING (FALSE) WITH CHECK (FALSE);
DROP POLICY IF EXISTS "invitation_token_uses_no_direct_access" ON invitation_token_uses;
CREATE POLICY "invitation_token_uses_no_direct_access" ON invitation_token_uses FOR ALL USING (FALSE) WITH CHECK (FALSE);
DROP POLICY IF EXISTS "invitation_access_attempts_no_direct_access" ON invitation_access_attempts;
CREATE POLICY "invitation_access_attempts_no_direct_access" ON invitation_access_attempts FOR ALL USING (FALSE) WITH CHECK (FALSE);
DROP POLICY IF EXISTS "invitation_token_audit_no_direct_access" ON invitation_token_audit;
CREATE POLICY "invitation_token_audit_no_direct_access" ON invitation_token_audit FOR ALL USING (FALSE) WITH CHECK (FALSE);
DROP POLICY IF EXISTS "smtp_profiles_no_direct_access" ON smtp_profiles;
CREATE POLICY "smtp_profiles_no_direct_access" ON smtp_profiles FOR ALL USING (FALSE) WITH CHECK (FALSE);

REVOKE ALL ON FUNCTION consume_invitation_token(CHAR, VARCHAR, VARCHAR, TEXT, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION consume_invitation_token(CHAR, VARCHAR, VARCHAR, TEXT, UUID)
  TO service_role;
REVOKE ALL ON FUNCTION complete_invitation_token_use(UUID, VARCHAR, VARCHAR, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION complete_invitation_token_use(UUID, VARCHAR, VARCHAR, JSONB)
  TO service_role;
REVOKE ALL ON FUNCTION activate_smtp_profile(UUID, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION activate_smtp_profile(UUID, UUID)
  TO service_role;
