-- =========================================================================
-- Phase 5: Enhance email_logs with metadata for Sponsor Outreach
-- =========================================================================

-- Add a JSONB metadata column to store extra details like sponsor name, industry, etc.
ALTER TABLE email_logs ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;
