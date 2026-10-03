-- 1. Admin Users Table
CREATE TABLE IF NOT EXISTS admin_users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'Admin', -- Super Admin, Admin, Finance, Check-in Scanner, Read-only Viewer
  status VARCHAR(20) DEFAULT 'active', -- active, inactive
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login_at TIMESTAMP WITH TIME ZONE
);

-- 2. Audit Logs Table
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_id UUID REFERENCES admin_users(id),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100),
  old_value_json JSONB,
  new_value_json JSONB,
  reason TEXT,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Promo Codes Table (Updated)
CREATE TABLE IF NOT EXISTS promo_codes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  code VARCHAR(50) UNIQUE NOT NULL,
  discount_type VARCHAR(20) NOT NULL, -- 'percentage' or 'fixed'
  discount_value DECIMAL NOT NULL,
  quantity_limit INTEGER DEFAULT NULL,
  quantity_used INTEGER DEFAULT 0,
  start_at TIMESTAMP WITH TIME ZONE,
  end_at TIMESTAMP WITH TIME ZONE,
  allowed_ticket_types JSONB, -- Array of allowed types or NULL for all
  status VARCHAR(20) DEFAULT 'active', -- active, inactive, deleted
  created_by_admin_id UUID REFERENCES admin_users(id),
  deleted_or_deactivated_by_admin_id UUID REFERENCES admin_users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Orders / Payments Table (Updated)
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(50) PRIMARY KEY, -- e.g., 'ORD-DCA9D740'
  buyer_name VARCHAR(255) NOT NULL,
  buyer_email VARCHAR(255) NOT NULL,
  buyer_phone VARCHAR(50) NOT NULL,
  ticket_qty INTEGER NOT NULL,
  base_cost DECIMAL NOT NULL,
  promo_code_id UUID REFERENCES promo_codes(id),
  discount_amount DECIMAL DEFAULT 0,
  service_charge DECIMAL DEFAULT 0,
  net_amount DECIMAL NOT NULL,
  payment_method VARCHAR(50) DEFAULT 'credit_card',
  cliq_alias VARCHAR(100),
  payment_gateway VARCHAR(100),
  gateway_reference VARCHAR(255),
  currency VARCHAR(10) DEFAULT 'JOD',
  payment_status VARCHAR(50) DEFAULT 'PAID', -- PAID, UNPAID, ABANDONED, REFUNDED
  manually_updated_by_admin_id UUID REFERENCES admin_users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  paid_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Invoices Table
CREATE TABLE IF NOT EXISTS invoices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  invoice_number VARCHAR(100) UNIQUE NOT NULL,
  order_id VARCHAR(50) REFERENCES orders(id),
  attendee_id UUID, -- If we want to tie invoice to a specific attendee
  amount DECIMAL NOT NULL,
  currency VARCHAR(10) DEFAULT 'JOD',
  invoice_status VARCHAR(50) DEFAULT 'ISSUED', -- ISSUED, PAID, CANCELLED
  generated_by_admin_id UUID REFERENCES admin_users(id),
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  pdf_url TEXT
);

-- 6. Tickets Table (Updated with full schema)
CREATE TABLE IF NOT EXISTS tickets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_number VARCHAR(100) UNIQUE,
  order_id VARCHAR(50) REFERENCES orders(id),
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone_number VARCHAR(50),
  sex VARCHAR(20),
  age INTEGER,
  organization VARCHAR(255),
  job_title VARCHAR(255),
  ticket_type VARCHAR(100) NOT NULL,
  status VARCHAR(50) DEFAULT 'VALID', -- VALID, CANCELLED
  qr_code TEXT, -- base64 or URL
  price_original DECIMAL DEFAULT 0,
  discount_amount DECIMAL DEFAULT 0,
  final_amount DECIMAL DEFAULT 0,
  payment_status VARCHAR(50) DEFAULT 'PAID', -- PAID, PENDING, WAIVED
  issue_type VARCHAR(50) DEFAULT 'purchased', -- purchased, gifted, manual, complimentary, custom_price
  created_by_admin_id UUID REFERENCES admin_users(id),
  emailed_at TIMESTAMP WITH TIME ZONE,
  scanned_at TIMESTAMP WITH TIME ZONE,
  scanned_by_admin_id UUID REFERENCES admin_users(id),
  scan_status VARCHAR(50) DEFAULT 'NOT_SCANNED', -- NOT_SCANNED, SCANNED
  cancelled_at TIMESTAMP WITH TIME ZONE,
  cancelled_by_admin_id UUID REFERENCES admin_users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- If tables exist, you can use these ALTER TABLE statements to add missing columns safely instead of dropping tables
ALTER TABLE tickets
ADD COLUMN IF NOT EXISTS ticket_number VARCHAR(100) UNIQUE,
ADD COLUMN IF NOT EXISTS order_id VARCHAR(50) REFERENCES orders(id),
ADD COLUMN IF NOT EXISTS organization VARCHAR(255),
ADD COLUMN IF NOT EXISTS job_title VARCHAR(255),
ADD COLUMN IF NOT EXISTS qr_code TEXT,
ADD COLUMN IF NOT EXISTS price_original DECIMAL DEFAULT 0,
ADD COLUMN IF NOT EXISTS discount_amount DECIMAL DEFAULT 0,
ADD COLUMN IF NOT EXISTS final_amount DECIMAL DEFAULT 0,
ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'PAID',
ADD COLUMN IF NOT EXISTS issue_type VARCHAR(50) DEFAULT 'purchased',
ADD COLUMN IF NOT EXISTS created_by_admin_id UUID REFERENCES admin_users(id),
ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS scanned_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS scanned_by_admin_id UUID REFERENCES admin_users(id),
ADD COLUMN IF NOT EXISTS scan_status VARCHAR(50) DEFAULT 'NOT_SCANNED',
ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS cancelled_by_admin_id UUID REFERENCES admin_users(id);

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS payment_gateway VARCHAR(100),
ADD COLUMN IF NOT EXISTS gateway_reference VARCHAR(255),
ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'JOD',
ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'PAID',
ADD COLUMN IF NOT EXISTS manually_updated_by_admin_id UUID REFERENCES admin_users(id),
ADD COLUMN IF NOT EXISTS paid_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

ALTER TABLE promo_codes
ADD COLUMN IF NOT EXISTS quantity_limit INTEGER DEFAULT NULL,
ADD COLUMN IF NOT EXISTS quantity_used INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS start_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS end_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS allowed_ticket_types JSONB,
ADD COLUMN IF NOT EXISTS created_by_admin_id UUID REFERENCES admin_users(id),
ADD COLUMN IF NOT EXISTS deleted_or_deactivated_by_admin_id UUID REFERENCES admin_users(id),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
