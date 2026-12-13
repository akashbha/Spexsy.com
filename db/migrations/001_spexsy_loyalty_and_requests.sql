-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 001_spexsy_loyalty_and_requests.sql
-- Target: PostgreSQL 15+ / Supabase
-- Scope: Customer Loyalty, ₹500 Welcome Vouchers, SPEXSY Coins & Daily Check-In,
--        Frame Requests, Contact Lens Requests, 3 km Delivery Eligibility,
--        Referrals, Appointments, Store Configurations, and Staff Audit Logs.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Store Configurations (Bengaluru Studios: Kengeri & Mallathalli)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS store_configurations (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  locality TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  verification_status TEXT NOT NULL DEFAULT 'provisional'
    CHECK (verification_status IN ('provisional', 'verified')),
  address_text TEXT NOT NULL,
  hours_text TEXT NOT NULL,
  phone_text TEXT NOT NULL,
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  delivery_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 3.00 CHECK (delivery_radius_km > 0),
  local_delivery_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  store_pickup_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. Customers & Verification State
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  member_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  mobile_number TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  mobile_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_store_id TEXT REFERENCES store_configurations(id),
  birth_month SMALLINT CHECK (birth_month BETWEEN 1 AND 12),
  sms_updates BOOLEAN NOT NULL DEFAULT TRUE,
  email_updates BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers(mobile_number);
CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email);

-- -----------------------------------------------------------------------------
-- 3. Configurable Reward Rules (No hardcoded unapproved commercial claims)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reward_configurations (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  welcome_voucher_amount_inr INTEGER NOT NULL DEFAULT 500 CHECK (welcome_voucher_amount_inr > 0),
  welcome_voucher_validity_days INTEGER NOT NULL DEFAULT 90 CHECK (welcome_voucher_validity_days > 0),
  welcome_voucher_terms TEXT NOT NULL DEFAULT 'Valid for eligible in-store redemption at SPEXSY Kengeri or Mallathalli. Subject to store verification; commercial terms configurable by SPEXSY.',
  daily_checkin_coins INTEGER NOT NULL DEFAULT 1 CHECK (daily_checkin_coins >= 1),
  coin_inr_value NUMERIC(6, 2) NOT NULL DEFAULT 1.00 CHECK (coin_inr_value > 0),
  min_coins_to_redeem INTEGER NOT NULL DEFAULT 1 CHECK (min_coins_to_redeem >= 1),
  max_coins_per_visit INTEGER, -- NULL = no fixed cap until store policy finalized
  coin_expiry_days INTEGER,    -- NULL = no expiry unless configured by store policy
  coin_stackable_with_voucher BOOLEAN NOT NULL DEFAULT FALSE,
  referral_reward_summary TEXT NOT NULL DEFAULT 'Eligible reward credited per official SPEXSY referral policy after friend completes a staff-verified studio purchase.',
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO reward_configurations (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. ₹500 Welcome Vouchers & Atomic Redemptions (Strictly 1 per customer)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS welcome_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL UNIQUE REFERENCES customers(id) ON DELETE RESTRICT,
  voucher_code TEXT NOT NULL UNIQUE,
  qr_opaque_token TEXT NOT NULL UNIQUE, -- Opaque identifier only; never embeds raw PII
  amount_inr INTEGER NOT NULL DEFAULT 500 CHECK (amount_inr > 0),
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'redeemed', 'expired')),
  terms_summary TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  redeemed_at TIMESTAMPTZ,
  redeemed_store_id TEXT REFERENCES store_configurations(id),
  redeemed_by_staff TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS voucher_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  voucher_id UUID NOT NULL UNIQUE REFERENCES welcome_vouchers(id) ON DELETE RESTRICT,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  verified_by_staff TEXT NOT NULL,
  bill_reference TEXT,
  notes TEXT,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_welcome_vouchers_code ON welcome_vouchers(voucher_code);
CREATE INDEX IF NOT EXISTS idx_welcome_vouchers_qr ON welcome_vouchers(qr_opaque_token);

-- -----------------------------------------------------------------------------
-- 5. SPEXSY Coins Wallets, Immutable Ledger, Daily Check-Ins & Redemptions
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coin_wallets (
  customer_id UUID PRIMARY KEY REFERENCES customers(id) ON DELETE RESTRICT,
  current_balance INTEGER NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  pending_redemption_hold INTEGER NOT NULL DEFAULT 0 CHECK (pending_redemption_hold >= 0),
  total_earned INTEGER NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
  total_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (total_redeemed >= 0),
  current_streak_days INTEGER NOT NULL DEFAULT 0 CHECK (current_streak_days >= 0),
  longest_streak_days INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak_days >= 0),
  last_checkin_date_ist DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_wallet_hold_le_balance CHECK (pending_redemption_hold <= current_balance)
);

-- Daily Check-In uniqueness strictly enforced per customer per Asia/Kolkata date
CREATE TABLE IF NOT EXISTS daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  checkin_date_ist DATE NOT NULL, -- Computed server-side via (NOW() AT TIME ZONE 'Asia/Kolkata')::date
  coins_awarded INTEGER NOT NULL DEFAULT 1 CHECK (coins_awarded > 0),
  streak_day_number INTEGER NOT NULL DEFAULT 1 CHECK (streak_day_number >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_daily_checkin_customer_ist UNIQUE (customer_id, checkin_date_ist)
);

CREATE TABLE IF NOT EXISTS coin_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL CHECK (
    transaction_type IN (
      'daily_checkin',
      'in_store_redemption',
      'staff_credit_adjustment',
      'staff_debit_adjustment',
      'referral_reward',
      'expiry'
    )
  ),
  coins_delta INTEGER NOT NULL CHECK (coins_delta <> 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_code TEXT NOT NULL,
  description TEXT NOT NULL,
  store_id TEXT REFERENCES store_configurations(id),
  acted_by_staff TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coin_tx_customer ON coin_transactions(customer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS coin_redemption_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  reference_code TEXT NOT NULL UNIQUE,
  qr_opaque_token TEXT NOT NULL UNIQUE,
  coins_requested INTEGER NOT NULL CHECK (coins_requested > 0),
  equivalent_inr NUMERIC(10, 2) NOT NULL CHECK (equivalent_inr > 0),
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  status TEXT NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'approved_redeemed', 'rejected', 'cancelled')),
  customer_note TEXT,
  staff_note TEXT,
  verified_by_staff TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coin_redemption_status ON coin_redemption_requests(status, store_id);

-- -----------------------------------------------------------------------------
-- 6. Referrals (Anti-Self-Referral & Duplicate Guards)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  referral_code TEXT NOT NULL,
  friend_name TEXT NOT NULL,
  friend_mobile_hash TEXT NOT NULL, -- Salted hash / normalized phone to prevent duplicate or self-referral
  friend_contact_masked TEXT NOT NULL,
  referred_customer_id UUID REFERENCES customers(id),
  status TEXT NOT NULL DEFAULT 'invited'
    CHECK (status IN ('invited', 'visited_studio', 'verified', 'rejected_abuse')),
  store_id TEXT REFERENCES store_configurations(id),
  verified_purchase_ref TEXT,
  reward_note TEXT NOT NULL,
  verified_by_staff TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_referral_friend_unique UNIQUE (referrer_customer_id, friend_mobile_hash),
  CONSTRAINT chk_no_self_referral CHECK (referred_customer_id IS NULL OR referred_customer_id <> referrer_customer_id)
);

-- -----------------------------------------------------------------------------
-- 7. Eyewear Frame Requests (Offline Discovery -> In-Store Trial)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS frame_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT,
  product_id TEXT,
  frame_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Eyeglasses', 'Sunglasses', 'Computer', 'Kids')),
  preferred_shape TEXT NOT NULL,
  preferred_colour TEXT,
  preferred_material TEXT,
  reference_image_storage_path TEXT, -- Private bucket object path for uploaded inspiration photo
  preferred_store_id TEXT NOT NULL REFERENCES store_configurations(id),
  customer_notes TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (
    status IN (
      'submitted',
      'under_review',
      'availability_confirmed',
      'ready_for_store_visit',
      'completed',
      'unavailable',
      'cancelled'
    )
  ),
  staff_notes TEXT,
  updated_by_staff TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_frame_requests_store_status ON frame_requests(preferred_store_id, status);

-- -----------------------------------------------------------------------------
-- 8. Contact Lens Categories, Delivery Addresses, Requests & Fulfilment
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_lens_categories (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  replacement_schedule TEXT NOT NULL,
  summary TEXT NOT NULL,
  care_guidance TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS delivery_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  address_line_1 TEXT NOT NULL,
  landmark TEXT,
  locality TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  pincode TEXT NOT NULL,
  latitude NUMERIC(9, 6) NOT NULL,
  longitude NUMERIC(9, 6) NOT NULL,
  nearest_store_id TEXT NOT NULL REFERENCES store_configurations(id),
  calculated_distance_km NUMERIC(6, 2) NOT NULL,
  eligible_for_local_delivery BOOLEAN NOT NULL,
  delivery_instructions TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_lens_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT,
  category_id TEXT NOT NULL REFERENCES contact_lens_categories(id),
  option_label TEXT NOT NULL,
  quantity_boxes INTEGER NOT NULL CHECK (quantity_boxes BETWEEN 1 AND 24),
  prescription_summary TEXT,
  prescription_storage_path TEXT, -- Private encrypted bucket path; staff-only signed URLs
  fulfilment_mode TEXT NOT NULL CHECK (fulfilment_mode IN ('local_delivery', 'store_pickup')),
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  delivery_address_id UUID REFERENCES delivery_addresses(id),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (
    status IN (
      'submitted',
      'under_review',
      'confirmed',
      'preparing',
      'ready_for_pickup',
      'out_for_delivery',
      'completed',
      'cancelled',
      'unavailable'
    )
  ),
  prescription_verified BOOLEAN NOT NULL DEFAULT FALSE,
  staff_notes TEXT,
  updated_by_staff TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_delivery_requires_address CHECK (
    (fulfilment_mode = 'local_delivery' AND delivery_address_id IS NOT NULL)
    OR (fulfilment_mode = 'store_pickup')
  )
);

CREATE TABLE IF NOT EXISTS fulfilment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_lens_request_id UUID NOT NULL REFERENCES contact_lens_requests(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  note TEXT NOT NULL,
  updated_by_staff TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cl_requests_store_status ON contact_lens_requests(store_id, status);

-- -----------------------------------------------------------------------------
-- 9. Appointments (Includes Contact Lens Consultation) & Staff Audit Logs
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  service_id TEXT NOT NULL CHECK (
    service_id IN (
      'eye-checkup',
      'eyewear-consultation',
      'frame-trial',
      'lens-consultation',
      'fitting-adjustment',
      'eyewear-repair',
      'contact-lens-consultation'
    )
  ),
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  appointment_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT,
  notes TEXT,
  linked_frame_request_id UUID REFERENCES frame_requests(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_staff_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  target_reference TEXT NOT NULL,
  store_id TEXT REFERENCES store_configurations(id),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);

-- -----------------------------------------------------------------------------
-- 10. Row-Level Security (RLS) Baseline Templates (Enable in Production)
-- -----------------------------------------------------------------------------
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE welcome_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_redemption_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE frame_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Note: Attach Supabase auth.uid() customer-owner read policies and
-- JWT custom-claim staff-role write policies before enabling production traffic.
