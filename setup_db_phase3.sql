-- =========================================================================
-- Phase 3 Migration: Per-Email Promo Limits & Ticket Types Management
-- =========================================================================

-- 1. Add per-email usage limit to promo_codes
ALTER TABLE promo_codes ADD COLUMN IF NOT EXISTS max_uses_per_email INT DEFAULT NULL;
-- NULL means unlimited per-email usage, a number limits how many times a single email can use this code.

COMMENT ON COLUMN promo_codes.max_uses_per_email IS 'Maximum number of times a single buyer email can use this promo code. NULL = unlimited.';
