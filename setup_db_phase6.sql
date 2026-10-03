-- ═══════════════════════════════════════════════════════════════
-- TEDxAmman Payment Anti-Fraud Layer
-- Phase 6: Payment Session Tracking
-- ═══════════════════════════════════════════════════════════════

-- Payment sessions table - tracks every payment attempt
-- Used to prevent fake COMPLETED status from frontend
CREATE TABLE IF NOT EXISTS payment_sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id TEXT UNIQUE NOT NULL,                    -- Our internal tracking ID (PS-XXXXXXXX)
  bank_token_hash TEXT,                               -- SHA256 hash of bank's session token (first 32 chars)
  expected_amount DECIMAL(10,3) NOT NULL,              -- Amount we told the bank
  currency TEXT DEFAULT 'JOD',
  ticket_type TEXT,                                    -- Which ticket tier
  quantity INTEGER DEFAULT 1,
  client_ip TEXT,                                      -- IP that initiated the session
  status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'EXPIRED', 'FAILED', 'CANCELLED')),
  consumed_at TIMESTAMPTZ,                             -- When the session was used to issue tickets
  consumed_by_order TEXT,                               -- Order ID that consumed this session
  expires_at TIMESTAMPTZ NOT NULL,                     -- Session expires after 30 minutes
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Index for fast lookup during purchase verification
CREATE INDEX IF NOT EXISTS idx_payment_sessions_session_id ON payment_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_payment_sessions_status ON payment_sessions(status);
CREATE INDEX IF NOT EXISTS idx_payment_sessions_expires ON payment_sessions(expires_at);

-- Auto-expire old sessions (can be called by a cron or checked inline)
-- This view shows suspicious activity
CREATE OR REPLACE VIEW payment_session_stats AS
SELECT
  client_ip,
  COUNT(*) as total_sessions,
  COUNT(*) FILTER (WHERE status = 'COMPLETED') as completed,
  COUNT(*) FILTER (WHERE status = 'PENDING') as pending,
  COUNT(*) FILTER (WHERE status = 'EXPIRED') as expired,
  COUNT(*) FILTER (WHERE status = 'FAILED') as failed,
  MIN(created_at) as first_session,
  MAX(created_at) as last_session
FROM payment_sessions
WHERE created_at > now() - interval '24 hours'
GROUP BY client_ip
ORDER BY total_sessions DESC;

-- RLS: Only service role can read/write payment sessions
ALTER TABLE payment_sessions ENABLE ROW LEVEL SECURITY;

-- No public access at all
CREATE POLICY "payment_sessions_no_public_access" ON payment_sessions
  FOR ALL USING (false);

-- Enable update trigger
CREATE OR REPLACE FUNCTION update_payment_sessions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_payment_sessions_updated_at
BEFORE UPDATE ON payment_sessions
FOR EACH ROW EXECUTE FUNCTION update_payment_sessions_updated_at();

-- Grant service role full access (bypasses RLS)
-- The service_role key is only used server-side in Netlify Functions
