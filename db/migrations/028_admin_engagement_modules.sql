-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 028_admin_engagement_modules.sql
-- Purpose: Real Postgres persistence for Customer Saved Addresses, Birthday
--          Privileges, Staff Feedback/Callback Resolution, Enquiry Oversight,
--          Verified Purchases metadata, and Referral Staff Audit Notes
--          (Admin Modules 05, 10, 11, 12, 13, 14).
-- Additive, backward-compatible migration preserving 001..027.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Customer Saved Addresses (Account Address Book CRUD)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_saved_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  address_line TEXT NOT NULL,
  landmark TEXT,
  locality TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  state TEXT NOT NULL DEFAULT 'Karnataka',
  pin_code TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_saved_addresses_customer
  ON customer_saved_addresses(customer_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_customer_default_saved_address
  ON customer_saved_addresses(customer_id)
  WHERE is_default = TRUE;

ALTER TABLE customer_saved_addresses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cust_saved_addr_own ON customer_saved_addresses;
CREATE POLICY cust_saved_addr_own ON customer_saved_addresses
  FOR ALL TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS staff_saved_addr_select ON customer_saved_addresses;
-- Saved addresses are private to their owner. Staff fulfillment uses order snapshots.

GRANT SELECT, INSERT, UPDATE, DELETE ON customer_saved_addresses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON customer_saved_addresses TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Birthday Privileges (Annual Customer Benefit Tracking & Redemption)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS birthday_privileges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  benefit_year SMALLINT NOT NULL CHECK (benefit_year BETWEEN 2024 AND 2100),
  birth_month SMALLINT NOT NULL CHECK (birth_month BETWEEN 1 AND 12),
  store_id TEXT REFERENCES store_configurations(id),
  reference_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'eligible'
    CHECK (status IN ('eligible', 'claimed', 'redeemed', 'expired', 'revoked')),
  benefit_description TEXT NOT NULL DEFAULT 'Complimentary birthday month eye care privilege & optical benefit at SPEXSY Kengeri or Mallathalli.',
  claimed_at TIMESTAMPTZ,
  redeemed_at TIMESTAMPTZ,
  redeemed_store_id TEXT REFERENCES store_configurations(id),
  bill_reference TEXT,
  processed_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_birthday_privilege_customer_year UNIQUE (customer_id, benefit_year)
);

CREATE INDEX IF NOT EXISTS idx_birthday_privileges_year_status
  ON birthday_privileges(benefit_year, status, birth_month);

CREATE INDEX IF NOT EXISTS idx_birthday_privileges_store
  ON birthday_privileges(store_id, created_at DESC);

ALTER TABLE birthday_privileges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cust_birthday_own_select ON birthday_privileges;
CREATE POLICY cust_birthday_own_select ON birthday_privileges
  FOR SELECT TO authenticated
  USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS staff_birthday_manage ON birthday_privileges;
CREATE POLICY staff_birthday_manage ON birthday_privileges
  FOR SELECT TO authenticated
  USING (public.is_active_staff() AND (public.is_staff_admin()
    OR (store_id IS NOT NULL AND public.staff_has_store_access(store_id))));

-- Only the checked application service can perform privilege transitions.
REVOKE ALL ON customer_saved_addresses, birthday_privileges FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON birthday_privileges FROM authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON customer_saved_addresses FROM authenticated;

GRANT SELECT ON birthday_privileges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON birthday_privileges TO service_role;

-- -----------------------------------------------------------------------------
-- 3. Additive Operational Metadata Columns on Existing Engagement Tables
-- -----------------------------------------------------------------------------
ALTER TABLE visit_feedback
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS staff_notes TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved', 'archived'));

CREATE INDEX IF NOT EXISTS idx_visit_feedback_status_created
  ON visit_feedback(status, created_at DESC);

ALTER TABLE customer_enquiries
  ADD COLUMN IF NOT EXISTS staff_notes TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE verified_purchases
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'optical_eyewear',
  ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE INDEX IF NOT EXISTS idx_verified_purchases_store_verified
  ON verified_purchases(store_id, verified_at DESC);

ALTER TABLE referrals
  ADD COLUMN IF NOT EXISTS staff_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_referrals_status_created
  ON referrals(status, created_at DESC);
