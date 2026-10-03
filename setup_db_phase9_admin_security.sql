-- =========================================================================
-- Phase 9: Super-admin identity, revocable sessions, and password recovery
-- =========================================================================

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(160),
  ADD COLUMN IF NOT EXISTS recovery_email VARCHAR(320),
  ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

UPDATE admin_users
SET
  username = 'ahmadnazertedxamman',
  display_name = 'Ahmad Al-Nazer',
  recovery_email = 'ahmadghazinazer@gmail.com',
  role = 'Super Admin',
  status = 'active'
WHERE LOWER(username) = 'ahmadnazertedxamman';

UPDATE admin_users
SET
  username = 'tareqsarayjitedxamman',
  display_name = 'Tareq Sarayji',
  recovery_email = 'tareqsarayji@gmail.com',
  role = 'Super Admin',
  status = 'active'
WHERE LOWER(username) = 'tareqsarayjitedxamman';

-- Provision either approved account when this is a fresh installation. These
-- are bcrypt hashes of high-entropy, discarded random values, so they are not
-- usable initial passwords. The administrator establishes a real password
-- through the personal-email OTP recovery flow. Existing hashes are preserved.
INSERT INTO admin_users (username, password_hash, role, status, display_name, recovery_email)
VALUES (
  'ahmadnazertedxamman',
  '$2b$12$cZjuX7eD3v7uLAbUaPHQweKtFKwCdNpR9A5.bNo4fDjKCGBt8m9z6',
  'Super Admin',
  'active',
  'Ahmad Al-Nazer',
  'ahmadghazinazer@gmail.com'
)
ON CONFLICT (username) DO NOTHING;

INSERT INTO admin_users (username, password_hash, role, status, display_name, recovery_email)
VALUES (
  'tareqsarayjitedxamman',
  '$2b$12$nvHuTWAJKHfa71l6ZzsXjOxx.21Ip2Edb/kG50ukOX5U7molETSRq',
  'Super Admin',
  'active',
  'Tareq Sarayji',
  'tareqsarayji@gmail.com'
)
ON CONFLICT (username) DO NOTHING;

-- No other account may retain a full-power role. Limited scanner/read-only
-- accounts remain available if the conference uses them operationally.
UPDATE admin_users
SET status = 'inactive'
WHERE role IN ('Super Admin', 'Admin')
  AND LOWER(username) NOT IN ('ahmadnazertedxamman', 'tareqsarayjitedxamman');

-- This legacy scanner credential was previously stored in a source file.
-- Deactivate it until a new, privately provisioned scanner account is created.
UPDATE admin_users
SET status = 'inactive', session_version = session_version + 1
WHERE LOWER(username) = 'scannertedxamman';

DO $$
BEGIN
  IF (
    SELECT COUNT(*) FROM admin_users
    WHERE LOWER(username) IN ('ahmadnazertedxamman', 'tareqsarayjitedxamman')
      AND role = 'Super Admin'
      AND status = 'active'
  ) <> 2 THEN
    RAISE EXCEPTION 'Both approved TEDxAmman super-admin accounts must exist before applying Phase 9';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS admin_users_recovery_email_unique
  ON admin_users (LOWER(recovery_email))
  WHERE recovery_email IS NOT NULL;

CREATE TABLE IF NOT EXISTS admin_login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username_key VARCHAR(100) NOT NULL,
  ip_address VARCHAR(64) NOT NULL,
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS admin_login_attempts_username_time_idx
  ON admin_login_attempts (username_key, created_at DESC);

CREATE INDEX IF NOT EXISTS admin_login_attempts_ip_time_idx
  ON admin_login_attempts (ip_address, created_at DESC);

CREATE TABLE IF NOT EXISTS admin_password_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  otp_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts SMALLINT NOT NULL DEFAULT 0,
  used_at TIMESTAMPTZ,
  superseded_at TIMESTAMPTZ,
  requested_ip VARCHAR(64) NOT NULL,
  requested_user_agent TEXT,
  delivery_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admin_password_reset_attempts_check CHECK (attempts BETWEEN 0 AND 10)
);

CREATE INDEX IF NOT EXISTS admin_password_reset_admin_time_idx
  ON admin_password_reset_requests (admin_id, created_at DESC);

CREATE INDEX IF NOT EXISTS admin_password_reset_ip_time_idx
  ON admin_password_reset_requests (requested_ip, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS admin_password_reset_one_active_per_admin_idx
  ON admin_password_reset_requests (admin_id)
  WHERE used_at IS NULL AND superseded_at IS NULL;

-- Verify and consume a recovery code inside one locked database transaction.
-- This prevents parallel guesses from bypassing the attempt counter.
CREATE OR REPLACE FUNCTION consume_admin_password_reset(
  p_admin_id UUID,
  p_otp_hash CHAR(64)
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reset_row admin_password_reset_requests%ROWTYPE;
BEGIN
  SELECT * INTO reset_row
  FROM admin_password_reset_requests
  WHERE admin_id = p_admin_id
    AND used_at IS NULL
    AND superseded_at IS NULL
    AND expires_at > NOW()
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND OR reset_row.attempts >= 5 THEN
    RETURN NULL;
  END IF;

  IF reset_row.otp_hash <> p_otp_hash THEN
    UPDATE admin_password_reset_requests
    SET attempts = attempts + 1
    WHERE id = reset_row.id;
    RETURN NULL;
  END IF;

  UPDATE admin_password_reset_requests
  SET used_at = NOW()
  WHERE id = reset_row.id;

  RETURN reset_row.id;
END;
$$;

REVOKE ALL ON FUNCTION consume_admin_password_reset(UUID, CHAR) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION consume_admin_password_reset(UUID, CHAR) TO service_role;

ALTER TABLE admin_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_password_reset_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_login_attempts_no_direct_access" ON admin_login_attempts;
CREATE POLICY "admin_login_attempts_no_direct_access" ON admin_login_attempts
  FOR ALL USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "admin_password_reset_no_direct_access" ON admin_password_reset_requests;
CREATE POLICY "admin_password_reset_no_direct_access" ON admin_password_reset_requests
  FOR ALL USING (FALSE) WITH CHECK (FALSE);
