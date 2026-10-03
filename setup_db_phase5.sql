-- =========================================================================
-- Phase 5 Migration: Standalone Invoice System
-- =========================================================================

-- 1. Make order_id optional for standalone invoices
-- (order_id already allows NULL by default in the schema, but the FK constraint exists)

-- 2. Add standalone invoice fields
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS buyer_name VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS buyer_email VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS buyer_phone VARCHAR(50);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS company_name VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS company_address TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS line_items JSONB DEFAULT '[]';
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS subtotal DECIMAL(10,2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS discount_amount DECIMAL(10,2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS discount_description VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS tax_amount DECIMAL(10,2) DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS due_date DATE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(255);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS ticket_type VARCHAR(100);
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS ticket_qty INTEGER DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS payment_instructions TEXT;

-- 3. RLS for invoices (ensure service role can do everything)
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for service role" ON invoices;
CREATE POLICY "Enable all for service role" ON invoices FOR ALL USING (true);
