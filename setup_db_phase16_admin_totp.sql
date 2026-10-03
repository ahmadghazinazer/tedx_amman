-- ============================================================================
-- Phase 16: Two-Factor Authentication (TOTP - RFC 6238) for Admin Users
-- ============================================================================

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS totp_secret TEXT,
  ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS totp_backup_codes JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS totp_verified_at TIMESTAMPTZ;

-- Index for fast status checking
CREATE INDEX IF NOT EXISTS idx_admin_users_totp_enabled ON admin_users(totp_enabled);
