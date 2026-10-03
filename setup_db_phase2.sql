-- =========================================================================
-- Phase 2 Compliance Migration: Audit, Email Logs, and Soft Deletes
-- =========================================================================

-- 1. Create email_logs table to track every email sent by the system
CREATE TABLE IF NOT EXISTS email_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sent_to VARCHAR(255) NOT NULL,
    email_type VARCHAR(100) NOT NULL, -- e.g., 'TICKET_QR', 'INVOICE', 'PAYMENT_REMINDER'
    sent_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL, -- null if system
    delivery_status VARCHAR(50) DEFAULT 'SENT',
    resend_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Enhance Orders Table for Compliance
ALTER TABLE orders ADD COLUMN IF NOT EXISTS admin_note TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS is_voided BOOLEAN DEFAULT FALSE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS refund_amount DECIMAL(10, 2) DEFAULT 0.00;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS invoice_status VARCHAR(50) DEFAULT 'NONE'; -- NONE, PENDING, SENT, PAID, VOIDED
ALTER TABLE orders ADD COLUMN IF NOT EXISTS original_amount DECIMAL(10, 2);

-- 3. Enhance Tickets Table for Soft Deletes and Strict Statuses
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS admin_note TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS created_by_admin_id UUID REFERENCES admin_users(id) ON DELETE SET NULL;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS issue_type VARCHAR(50) DEFAULT 'ONLINE_PURCHASE'; -- ONLINE_PURCHASE, GIFTED, MANUAL_FULL, CUSTOM_PRICE

-- 4. Enhance Audit Logs
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS admin_note TEXT;

-- 4b. Add missing promo_codes columns
ALTER TABLE promo_codes ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'active';
ALTER TABLE promo_codes ADD COLUMN IF NOT EXISTS current_uses INTEGER DEFAULT 0;

-- 5. Fix permissions for new table
ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable read for authenticated users only" ON email_logs;
CREATE POLICY "Enable read for authenticated users only" ON email_logs FOR SELECT USING ( auth.role() = 'authenticated' );
DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON email_logs;
CREATE POLICY "Enable insert for authenticated users only" ON email_logs FOR INSERT WITH CHECK ( auth.role() = 'authenticated' );
DROP POLICY IF EXISTS "Enable Service Role to bypass RLS" ON email_logs;
CREATE POLICY "Enable Service Role to bypass RLS" ON email_logs FOR ALL USING (true);
