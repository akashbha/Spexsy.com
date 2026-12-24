-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 010_indexes_and_integrity.sql
-- Purpose: Operational Indexes, Shared updated_at Triggers, and Immutability
--          Guards on Audit & Financial/Loyalty Ledgers.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Operational & Dashboard Query Indexes
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_appointments_store_date_status
  ON appointments(store_id, appointment_date, status);

CREATE INDEX IF NOT EXISTS idx_appointments_customer_created
  ON appointments(customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_frame_requests_customer_created
  ON frame_requests(customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cl_requests_customer_created
  ON contact_lens_requests(customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_coin_redemptions_customer
  ON coin_redemption_requests(customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer_status
  ON referrals(referrer_customer_id, status);

-- -----------------------------------------------------------------------------
-- 2. Shared updated_at Trigger Function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'store_configurations',
    'customers',
    'staff_users',
    'products',
    'store_product_availability',
    'appointments',
    'coin_wallets',
    'referrals',
    'frame_requests',
    'contact_lens_requests',
    'prescriptions',
    'repairs',
    'eye_care_reminders',
    'challenge_participations',
    'notification_preferences'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      t, t
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 3. Immutability Guards for Audit & Ledger Tables
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_immutable_row_change()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Rows in % are immutable and cannot be modified or deleted.', TG_TABLE_NAME;
END;
$$;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'audit_logs',
    'staff_activity_logs',
    'prescription_access_logs',
    'coin_transactions',
    'voucher_redemptions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_immutable ON public.%I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_immutable BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_row_change()',
      t, t
    );
  END LOOP;
END $$;
