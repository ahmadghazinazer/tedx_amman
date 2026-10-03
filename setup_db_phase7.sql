-- ═══════════════════════════════════════════════════════════════
-- TEDxAmman Database Migration
-- Phase 7: COD Support, Atomic Promo Codes, Newsletter Table
-- ═══════════════════════════════════════════════════════════════

-- 1. Add delivery_address column to orders table (required for COD payments)
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS delivery_address TEXT;

-- 2. Add notes column to orders table (stores payment reference info)
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS notes TEXT;

-- ═══════════════════════════════════════════════════════════════
-- 3. Atomic promo code increment function
--    Prevents race conditions when two purchases happen simultaneously
--    Returns the new count, or -1 if the limit has been reached
-- ═══════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION increment_promo_usage(promo_id UUID)
RETURNS INTEGER AS $$
DECLARE
  new_count INTEGER;
  max_limit INTEGER;
BEGIN
  -- Atomic read + update in one statement
  UPDATE promo_codes
  SET current_uses = COALESCE(current_uses, 0) + 1,
      quantity_used = COALESCE(quantity_used, 0) + 1
  WHERE id = promo_id
    AND status = 'active'
  RETURNING current_uses INTO new_count;

  -- Check if we've exceeded the limit
  SELECT COALESCE(max_uses, quantity_limit) INTO max_limit
  FROM promo_codes WHERE id = promo_id;

  IF max_limit IS NOT NULL AND new_count > max_limit THEN
    -- Roll back the increment
    UPDATE promo_codes
    SET current_uses = current_uses - 1,
        quantity_used = quantity_used - 1
    WHERE id = promo_id;
    RETURN -1; -- Signal that limit was exceeded
  END IF;

  RETURN COALESCE(new_count, 0);
END;
$$ LANGUAGE plpgsql;

-- ═══════════════════════════════════════════════════════════════
-- 4. Newsletter Subscribers Table (persistent, replaces file-based storage)
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  subscribed_at TIMESTAMPTZ DEFAULT now(),
  status VARCHAR(20) DEFAULT 'active' -- active, unsubscribed
);

-- Allow anonymous inserts (for the newsletter form)
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "newsletter_anon_insert" ON newsletter_subscribers
  FOR INSERT WITH CHECK (true);

-- Only service_role can read/update (admin dashboard, unsubscribe)
CREATE POLICY "newsletter_service_read" ON newsletter_subscribers
  FOR SELECT USING (false);

CREATE POLICY "newsletter_service_update" ON newsletter_subscribers
  FOR UPDATE USING (false);

-- Index for duplicate checking
CREATE INDEX IF NOT EXISTS idx_newsletter_email ON newsletter_subscribers(email);
