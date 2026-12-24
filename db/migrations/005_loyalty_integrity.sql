-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 005_loyalty_integrity.sql
-- Purpose: Integer-Paise Monetary Precision, Configurable Pending Rules,
--          Verified Purchases, Referral Single-Attribution Lock, and Atomic
--          Voucher / Daily Check-In / Coin Redemption Transactions.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend reward_configurations with Configurable Pending Client Rules
-- -----------------------------------------------------------------------------
ALTER TABLE reward_configurations
  ADD COLUMN IF NOT EXISTS welcome_voucher_min_bill_paise INTEGER CHECK (welcome_voucher_min_bill_paise IS NULL OR welcome_voucher_min_bill_paise >= 0),
  ADD COLUMN IF NOT EXISTS max_coins_per_visit_paise INTEGER CHECK (max_coins_per_visit_paise IS NULL OR max_coins_per_visit_paise >= 0),
  ADD COLUMN IF NOT EXISTS referral_reward_coins INTEGER CHECK (referral_reward_coins IS NULL OR referral_reward_coins >= 0),
  ADD COLUMN IF NOT EXISTS referral_reward_voucher_paise INTEGER CHECK (referral_reward_voucher_paise IS NULL OR referral_reward_voucher_paise >= 0),
  ADD COLUMN IF NOT EXISTS updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL;

-- -----------------------------------------------------------------------------
-- 2. Extend welcome_vouchers, voucher_redemptions, coin_redemption_requests
--    with Integer Paise & Staff Foreign Keys
-- -----------------------------------------------------------------------------
ALTER TABLE welcome_vouchers
  ADD COLUMN IF NOT EXISTS amount_paise INTEGER NOT NULL DEFAULT 50000 CHECK (amount_paise > 0),
  ADD COLUMN IF NOT EXISTS min_bill_paise INTEGER CHECK (min_bill_paise IS NULL OR min_bill_paise >= 0),
  ADD COLUMN IF NOT EXISTS redeemed_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL;

ALTER TABLE voucher_redemptions
  ADD COLUMN IF NOT EXISTS bill_amount_paise INTEGER CHECK (bill_amount_paise IS NULL OR bill_amount_paise >= 0),
  ADD COLUMN IF NOT EXISTS discount_applied_paise INTEGER NOT NULL DEFAULT 50000 CHECK (discount_applied_paise > 0),
  ADD COLUMN IF NOT EXISTS verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE RESTRICT;

ALTER TABLE coin_transactions
  ADD COLUMN IF NOT EXISTS equivalent_paise INTEGER,
  ADD COLUMN IF NOT EXISTS acted_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL;

ALTER TABLE coin_redemption_requests
  ADD COLUMN IF NOT EXISTS equivalent_paise INTEGER CHECK (equivalent_paise IS NULL OR equivalent_paise > 0),
  ADD COLUMN IF NOT EXISTS verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL;

-- -----------------------------------------------------------------------------
-- 3. Verified In-Store Purchases & Referral Single-Attribution Guard
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS verified_purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  bill_reference TEXT,
  amount_paise INTEGER CHECK (amount_paise IS NULL OR amount_paise >= 0),
  summary TEXT NOT NULL,
  verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE RESTRICT,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verified_purchases_customer ON verified_purchases(customer_id, verified_at DESC);

ALTER TABLE referrals
  ADD COLUMN IF NOT EXISTS verified_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verified_purchase_id UUID REFERENCES verified_purchases(id) ON DELETE SET NULL;

-- Ensure a friend's mobile hash can only be actively attributed once across all referrers
CREATE UNIQUE INDEX IF NOT EXISTS uq_referral_global_friend_mobile
  ON referrals(friend_mobile_hash)
  WHERE status <> 'rejected_abuse';

-- -----------------------------------------------------------------------------
-- 4. Atomic Loyalty Transaction Functions (Asia/Kolkata IST & Row Locking)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_daily_checkin_atomic(p_customer_id UUID)
RETURNS TABLE(checkin_date_ist DATE, coins_awarded INTEGER, new_balance INTEGER, new_streak INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today_ist DATE;
  v_coins INTEGER;
  v_wallet coin_wallets%ROWTYPE;
  v_next_streak INTEGER;
  v_new_balance INTEGER;
  v_ref TEXT;
BEGIN
  v_today_ist := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;

  SELECT daily_checkin_coins INTO v_coins FROM reward_configurations WHERE id = 1;
  v_coins := COALESCE(v_coins, 1);

  -- Ensure wallet row exists and lock it
  INSERT INTO coin_wallets (customer_id) VALUES (p_customer_id)
  ON CONFLICT (customer_id) DO NOTHING;

  SELECT * INTO v_wallet FROM coin_wallets WHERE customer_id = p_customer_id FOR UPDATE;

  -- Insert daily check-in; uq_daily_checkin_customer_ist prevents double-claim
  v_next_streak := CASE
    WHEN v_wallet.last_checkin_date_ist = v_today_ist - 1 THEN v_wallet.current_streak_days + 1
    ELSE 1
  END;

  INSERT INTO daily_checkins (customer_id, checkin_date_ist, coins_awarded, streak_day_number)
  VALUES (p_customer_id, v_today_ist, v_coins, v_next_streak);

  v_new_balance := v_wallet.current_balance + v_coins;

  UPDATE coin_wallets
  SET current_balance = v_new_balance,
      total_earned = total_earned + v_coins,
      current_streak_days = v_next_streak,
      longest_streak_days = GREATEST(longest_streak_days, v_next_streak),
      last_checkin_date_ist = v_today_ist,
      updated_at = NOW()
  WHERE customer_id = p_customer_id;

  v_ref := 'CHK-' || TO_CHAR(v_today_ist, 'YYYYMMDD') || '-' || SUBSTR(p_customer_id::TEXT, 1, 6);

  INSERT INTO coin_transactions (
    customer_id, transaction_type, coins_delta, balance_after,
    reference_code, description
  ) VALUES (
    p_customer_id, 'daily_checkin', v_coins, v_new_balance,
    v_ref, 'Daily Check-In (' || v_today_ist::TEXT || ' IST)'
  );

  RETURN QUERY SELECT v_today_ist, v_coins, v_new_balance, v_next_streak;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_coin_redemption_atomic(
  p_customer_id UUID,
  p_coins_requested INTEGER,
  p_store_id TEXT,
  p_customer_note TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet coin_wallets%ROWTYPE;
  v_coin_inr NUMERIC(6, 2);
  v_min_coins INTEGER;
  v_available INTEGER;
  v_req_id UUID;
  v_ref TEXT;
  v_qr TEXT;
BEGIN
  IF p_coins_requested <= 0 THEN
    RAISE EXCEPTION 'Coins requested must be positive.';
  END IF;

  SELECT coin_inr_value, min_coins_to_redeem INTO v_coin_inr, v_min_coins
  FROM reward_configurations WHERE id = 1;

  IF p_coins_requested < COALESCE(v_min_coins, 1) THEN
    RAISE EXCEPTION 'Minimum % coins required to redeem.', COALESCE(v_min_coins, 1);
  END IF;

  SELECT * INTO v_wallet FROM coin_wallets WHERE customer_id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Coin wallet not found for customer.';
  END IF;

  v_available := v_wallet.current_balance - v_wallet.pending_redemption_hold;
  IF v_available < p_coins_requested THEN
    RAISE EXCEPTION 'Insufficient available coins (% available, % requested).', v_available, p_coins_requested;
  END IF;

  UPDATE coin_wallets
  SET pending_redemption_hold = pending_redemption_hold + p_coins_requested,
      updated_at = NOW()
  WHERE customer_id = p_customer_id;

  v_ref := 'COIN-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8));
  v_qr := 'SPX-COIN-' || encode(gen_random_bytes(12), 'hex');

  INSERT INTO coin_redemption_requests (
    customer_id, reference_code, qr_opaque_token, coins_requested,
    equivalent_inr, equivalent_paise, store_id, customer_note
  ) VALUES (
    p_customer_id, v_ref, v_qr, p_coins_requested,
    ROUND(p_coins_requested * v_coin_inr, 2),
    ROUND(p_coins_requested * v_coin_inr * 100)::INTEGER,
    p_store_id, p_customer_note
  )
  RETURNING id INTO v_req_id;

  RETURN v_req_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_welcome_voucher_atomic(
  p_voucher_code TEXT,
  p_store_id TEXT,
  p_staff_id UUID,
  p_bill_reference TEXT DEFAULT NULL,
  p_bill_amount_paise INTEGER DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_voucher welcome_vouchers%ROWTYPE;
  v_redemption_id UUID;
  v_staff_name TEXT;
BEGIN
  SELECT full_name INTO v_staff_name
  FROM staff_users WHERE id = p_staff_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active staff operator required.';
  END IF;

  SELECT * INTO v_voucher
  FROM welcome_vouchers
  WHERE voucher_code = p_voucher_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Welcome voucher % not found.', p_voucher_code;
  END IF;

  IF v_voucher.status <> 'available' THEN
    RAISE EXCEPTION 'Welcome voucher % is already %.', p_voucher_code, v_voucher.status;
  END IF;

  IF v_voucher.expires_at < NOW() THEN
    UPDATE welcome_vouchers SET status = 'expired' WHERE id = v_voucher.id;
    RAISE EXCEPTION 'Welcome voucher % has expired.', p_voucher_code;
  END IF;

  IF v_voucher.min_bill_paise IS NOT NULL AND p_bill_amount_paise IS NOT NULL AND p_bill_amount_paise < v_voucher.min_bill_paise THEN
    RAISE EXCEPTION 'Bill amount does not meet minimum voucher requirement.';
  END IF;

  UPDATE welcome_vouchers
  SET status = 'redeemed',
      redeemed_at = NOW(),
      redeemed_store_id = p_store_id,
      redeemed_by_staff = v_staff_name,
      redeemed_by_staff_id = p_staff_id
  WHERE id = v_voucher.id;

  INSERT INTO voucher_redemptions (
    voucher_id, customer_id, store_id, verified_by_staff, verified_by_staff_id,
    bill_reference, bill_amount_paise, discount_applied_paise
  ) VALUES (
    v_voucher.id, v_voucher.customer_id, p_store_id, v_staff_name, p_staff_id,
    p_bill_reference, p_bill_amount_paise, v_voucher.amount_paise
  )
  RETURNING id INTO v_redemption_id;

  RETURN v_redemption_id;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_daily_checkin_atomic(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_coin_redemption_atomic(UUID, INTEGER, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.redeem_welcome_voucher_atomic(TEXT, TEXT, UUID, TEXT, INTEGER) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.claim_daily_checkin_atomic(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.request_coin_redemption_atomic(UUID, INTEGER, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.redeem_welcome_voucher_atomic(TEXT, TEXT, UUID, TEXT, INTEGER) TO service_role;

-- Enable RLS immediately
ALTER TABLE reward_configurations ENABLE ROW LEVEL SECURITY;
ALTER TABLE voucher_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE verified_purchases ENABLE ROW LEVEL SECURITY;
