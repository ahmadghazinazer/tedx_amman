-- =========================================================================
-- Phase 4 Migration: Payment Tracking, Tags, Ticket Inventory
-- =========================================================================

-- 1. Enhanced payment tracking on orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(255);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_date TIMESTAMP WITH TIME ZONE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS amount_received DECIMAL(10,2);

-- 2. Tags and notes on tickets
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]';
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS notes TEXT;

-- 3. Ticket inventory / capacity tracking
CREATE TABLE IF NOT EXISTS ticket_inventory (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ticket_type VARCHAR(100) UNIQUE NOT NULL,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_capacity INTEGER NOT NULL DEFAULT 0,
    sold INTEGER DEFAULT 0,
    gifted INTEGER DEFAULT 0,
    reserved INTEGER DEFAULT 0,
    visibility VARCHAR(20) DEFAULT 'public', -- public, hidden, internal
    status VARCHAR(20) DEFAULT 'active', -- active, sold_out, closed, coming_soon
    start_at TIMESTAMP WITH TIME ZONE,
    end_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. RLS for ticket_inventory
ALTER TABLE ticket_inventory ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable read for authenticated users only" ON ticket_inventory;
CREATE POLICY "Enable read for authenticated users only" ON ticket_inventory FOR SELECT USING ( auth.role() = 'authenticated' );
DROP POLICY IF EXISTS "Enable all for service role" ON ticket_inventory;
CREATE POLICY "Enable all for service role" ON ticket_inventory FOR ALL USING (true);

-- 5. Seed initial ticket inventory from config (safe to re-run)
INSERT INTO ticket_inventory (ticket_type, price, total_capacity, status)
VALUES
  ('Class C Maxima', 40, 0, 'active'),
  ('Class B Media', 65, 0, 'active'),
  ('Class A Prima', 85, 0, 'active'),
  ('Orchestra Class (VIP)', 150, 0, 'active'),
  ('Networking Class + Luxury Dinner', 177, 0, 'active')
ON CONFLICT (ticket_type) DO NOTHING;
