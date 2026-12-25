-- =============================================================================
-- SPEXSY — Migration 013: Atomic RPCs & Loyalty/Care Tables Reconciliation
-- Forward-only migration; preserves 001-012 unchanged.
-- =============================================================================

CREATE TABLE IF NOT EXISTS loyalty_wallets (
  customer_id text PRIMARY KEY,
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  held_coins integer NOT NULL DEFAULT 0 CHECK (held_coins >= 0),
  total_earned integer NOT NULL DEFAULT 0 CHECK (total_earned >= 0),
  total_redeemed integer NOT NULL DEFAULT 0 CHECK (total_redeemed >= 0),
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_check_in_ist_date date,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS coin_redemption_requests (
  id text PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  customer_id text NOT NULL,
  coins integer NOT NULL CHECK (coins > 0),
  store_id text NOT NULL CHECK (store_id IN ('kengeri', 'mallathalli')),
  status text NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  invoice_ref text,
  acted_by_staff_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_reminders (
  id text PRIMARY KEY,
  customer_id text NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  due_date_ist date NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_prescriptions (
  id text PRIMARY KEY,
  customer_id text NOT NULL,
  od_sphere text,
  od_cylinder text,
  od_axis text,
  od_add text,
  os_sphere text,
  os_cylinder text,
  os_axis text,
  os_add text,
  prescribed_date date,
  practitioner_name text,
  status text NOT NULL,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS repair_requests (
  id text PRIMARY KEY,
  reference text NOT NULL UNIQUE,
  customer_id text NOT NULL,
  store_id text NOT NULL CHECK (store_id IN ('kengeri', 'mallathalli')),
  issue_description text NOT NULL,
  status text NOT NULL,
  estimate_paise integer CHECK (estimate_paise IS NULL OR estimate_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE loyalty_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_redemption_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_requests ENABLE ROW LEVEL SECURITY;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

CREATE OR REPLACE FUNCTION loyalty_daily_check_in(p_customer_id text)
RETURNS loyalty_wallets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_wallet loyalty_wallets;
BEGIN
  INSERT INTO loyalty_wallets (customer_id)
  VALUES (p_customer_id)
  ON CONFLICT (customer_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = p_customer_id
  FOR UPDATE;

  IF v_wallet.last_check_in_ist_date = v_today THEN
    RAISE EXCEPTION 'Daily check-in already claimed for today (IST).';
  END IF;

  UPDATE loyalty_wallets
  SET
    balance = balance + 1,
    total_earned = total_earned + 1,
    current_streak = CASE
      WHEN last_check_in_ist_date = (v_today - 1) THEN current_streak + 1
      ELSE 1
    END,
    longest_streak = GREATEST(
      longest_streak,
      CASE WHEN last_check_in_ist_date = (v_today - 1) THEN current_streak + 1 ELSE 1 END
    ),
    last_check_in_ist_date = v_today,
    updated_at = now()
  WHERE customer_id = p_customer_id
  RETURNING * INTO v_wallet;

  RETURN v_wallet;
END;
$$;

REVOKE ALL ON FUNCTION loyalty_daily_check_in(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION loyalty_daily_check_in(text) TO service_role;
