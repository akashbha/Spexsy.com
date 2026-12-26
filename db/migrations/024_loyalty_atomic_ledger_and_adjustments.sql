-- Forward-only migration 024:
-- 1. Ensure loyalty_daily_check_in reads daily_checkin_coins from reward_configurations and atomically writes coin_transactions.
-- 2. Ensure process_coin_redemption atomically writes a coin_transactions ledger entry on approval.
-- 3. Add adjust_loyalty_coins_atomic with held_coins protection, idempotency, canonical store_id, and atomic ledger persistence.

CREATE OR REPLACE FUNCTION loyalty_daily_check_in(p_customer_id text)
RETURNS loyalty_wallets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_wallet loyalty_wallets;
  v_checkin_coins integer;
BEGIN
  SELECT COALESCE(daily_checkin_coins, 1) INTO v_checkin_coins
  FROM reward_configurations
  WHERE id = 1;

  IF v_checkin_coins IS NULL OR v_checkin_coins < 1 THEN
    v_checkin_coins := 1;
  END IF;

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
    balance = balance + v_checkin_coins,
    total_earned = total_earned + v_checkin_coins,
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

  INSERT INTO coin_transactions (
    customer_id,
    transaction_type,
    coins_delta,
    balance_after,
    reference_code,
    description
  ) VALUES (
    p_customer_id::uuid,
    'daily_checkin',
    v_checkin_coins,
    v_wallet.balance,
    'CHK-' || to_char(v_today, 'YYYYMMDD'),
    'Daily IST check-in reward'
  );

  RETURN v_wallet;
END;
$$;

CREATE OR REPLACE FUNCTION process_coin_redemption(
  p_redemption_id text,
  p_staff_id text,
  p_status text,
  p_invoice_ref text DEFAULT NULL
)
RETURNS coin_redemption_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req coin_redemption_requests;
  v_wallet loyalty_wallets;
  v_target_status text;
BEGIN
  v_target_status := CASE
    WHEN p_status IN ('APPROVED', 'approved_redeemed') THEN 'approved_redeemed'
    WHEN p_status IN ('REJECTED', 'rejected') THEN 'rejected'
    ELSE NULL
  END;
  IF v_target_status IS NULL THEN
    RAISE EXCEPTION 'Invalid redemption decision status.';
  END IF;

  SELECT * INTO v_req
  FROM coin_redemption_requests
  WHERE id = p_redemption_id::uuid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption request not found.';
  END IF;

  IF v_req.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'Redemption request already processed.';
  END IF;

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = v_req.customer_id::text
  FOR UPDATE;

  IF NOT FOUND OR v_wallet.held_coins < v_req.coins_requested THEN
    RAISE EXCEPTION 'Wallet held_coins state is inconsistent.';
  END IF;

  IF v_target_status = 'approved_redeemed' THEN
    IF v_wallet.balance < v_req.coins_requested THEN
      RAISE EXCEPTION 'Wallet balance is lower than redemption coins.';
    END IF;
    UPDATE loyalty_wallets
    SET balance = balance - v_req.coins_requested,
        held_coins = held_coins - v_req.coins_requested,
        total_redeemed = total_redeemed + v_req.coins_requested,
        updated_at = now()
    WHERE customer_id = v_req.customer_id::text
    RETURNING * INTO v_wallet;

    INSERT INTO coin_transactions (
      customer_id,
      transaction_type,
      coins_delta,
      balance_after,
      reference_code,
      description,
      store_id,
      acted_by_staff
    ) VALUES (
      v_req.customer_id,
      'in_store_redemption',
      -v_req.coins_requested,
      v_wallet.balance,
      COALESCE(NULLIF(trim(p_invoice_ref), ''), v_req.reference_code),
      'In-store coin redemption approved',
      v_req.store_id,
      p_staff_id
    );
  ELSE
    UPDATE loyalty_wallets
    SET held_coins = held_coins - v_req.coins_requested,
        updated_at = now()
    WHERE customer_id = v_req.customer_id::text;
  END IF;

  UPDATE coin_redemption_requests
  SET status = v_target_status,
      verified_by_staff = p_staff_id,
      staff_note = p_invoice_ref,
      resolved_at = now()
  WHERE id = p_redemption_id::uuid
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_coin_transactions_adjustment_idem
  ON coin_transactions (customer_id, reference_code)
  WHERE transaction_type IN ('staff_credit_adjustment', 'staff_debit_adjustment');

CREATE OR REPLACE FUNCTION adjust_loyalty_coins_atomic(
  p_customer_id text,
  p_delta integer,
  p_reason text,
  p_store_id text,
  p_staff_id text,
  p_idempotency_key text
)
RETURNS coin_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet loyalty_wallets;
  v_tx coin_transactions;
  v_new_balance integer;
  v_clean_reason text := trim(COALESCE(p_reason, ''));
  v_clean_idem text := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
  v_canonical_store text;
BEGIN
  IF p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'Adjustment delta must be non-zero.';
  END IF;
  IF length(v_clean_reason) = 0 THEN
    RAISE EXCEPTION 'Mandatory audit reason is required.';
  END IF;
  IF length(trim(COALESCE(p_staff_id, ''))) = 0 THEN
    RAISE EXCEPTION 'Staff actor is required.';
  END IF;
  IF v_clean_idem IS NULL THEN
    RAISE EXCEPTION 'Idempotency key is required for coin adjustments.';
  END IF;

  v_canonical_store := CASE
    WHEN trim(COALESCE(p_store_id, '')) IN ('kengeri', 'mallathalli') THEN 'spexsy-' || trim(p_store_id)
    ELSE NULLIF(trim(COALESCE(p_store_id, '')), '')
  END;

  INSERT INTO loyalty_wallets (customer_id)
  VALUES (p_customer_id)
  ON CONFLICT (customer_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = p_customer_id
  FOR UPDATE;

  SELECT * INTO v_tx
  FROM coin_transactions
  WHERE customer_id = p_customer_id::uuid
    AND reference_code = v_clean_idem
    AND transaction_type IN ('staff_credit_adjustment', 'staff_debit_adjustment')
  LIMIT 1;

  IF FOUND THEN
    IF v_tx.coins_delta <> p_delta
       OR v_tx.description <> v_clean_reason
       OR COALESCE(v_tx.store_id, '') <> COALESCE(v_canonical_store, '') THEN
      RAISE EXCEPTION 'Idempotency key already used with different adjustment details.';
    END IF;
    RETURN v_tx;
  END IF;

  v_new_balance := v_wallet.balance + p_delta;
  IF v_new_balance < 0 OR v_new_balance < v_wallet.held_coins THEN
    RAISE EXCEPTION 'Insufficient available coin balance (held_coins protected).';
  END IF;

  UPDATE loyalty_wallets
  SET balance = v_new_balance,
      total_earned = CASE WHEN p_delta > 0 THEN total_earned + p_delta ELSE total_earned END,
      total_redeemed = CASE WHEN p_delta < 0 THEN total_redeemed + abs(p_delta) ELSE total_redeemed END,
      updated_at = now()
  WHERE customer_id = p_customer_id
  RETURNING * INTO v_wallet;

  INSERT INTO coin_transactions (
    customer_id,
    transaction_type,
    coins_delta,
    balance_after,
    reference_code,
    description,
    store_id,
    acted_by_staff
  ) VALUES (
    p_customer_id::uuid,
    CASE WHEN p_delta > 0 THEN 'staff_credit_adjustment' ELSE 'staff_debit_adjustment' END,
    p_delta,
    v_new_balance,
    v_clean_idem,
    v_clean_reason,
    v_canonical_store,
    p_staff_id
  )
  RETURNING * INTO v_tx;

  RETURN v_tx;
END;
$$;

REVOKE ALL ON FUNCTION loyalty_daily_check_in(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION process_coin_redemption(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION adjust_loyalty_coins_atomic(text, integer, text, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION loyalty_daily_check_in(text) TO service_role;
GRANT EXECUTE ON FUNCTION process_coin_redemption(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION adjust_loyalty_coins_atomic(text, integer, text, text, text, text) TO service_role;
