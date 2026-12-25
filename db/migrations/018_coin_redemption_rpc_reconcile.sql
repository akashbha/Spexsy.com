-- Phase 4.5C: Reconcile Coin Redemption RPCs with 001 coin_redemption_requests schema
-- Forward-only migration (preserves 001-017)

CREATE OR REPLACE FUNCTION create_coin_redemption(
  p_customer_id text,
  p_coins integer,
  p_store_id text
)
RETURNS coin_redemption_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet loyalty_wallets;
  v_req coin_redemption_requests;
  v_store_ref text;
  v_ref text := 'SPX-COIN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_qr text := 'spxc1_' || replace(gen_random_uuid()::text, '-', '');
BEGIN
  IF p_coins IS NULL OR p_coins <= 0 THEN
    RAISE EXCEPTION 'Redemption coins must be positive.';
  END IF;

  v_store_ref := CASE
    WHEN p_store_id IN ('kengeri', 'spexsy-kengeri') THEN 'spexsy-kengeri'
    WHEN p_store_id IN ('mallathalli', 'spexsy-mallathalli') THEN 'spexsy-mallathalli'
    ELSE NULL
  END;
  IF v_store_ref IS NULL THEN
    RAISE EXCEPTION 'Invalid store_id for coin redemption.';
  END IF;

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND OR (v_wallet.balance - v_wallet.held_coins) < p_coins THEN
    RAISE EXCEPTION 'Insufficient available coin balance.';
  END IF;

  UPDATE loyalty_wallets
  SET held_coins = held_coins + p_coins,
      updated_at = now()
  WHERE customer_id = p_customer_id;

  INSERT INTO coin_redemption_requests (
    customer_id, reference_code, qr_opaque_token,
    coins_requested, equivalent_inr, store_id, status
  ) VALUES (
    p_customer_id::uuid, v_ref, v_qr,
    p_coins, p_coins::numeric(10,2), v_store_ref, 'pending_verification'
  )
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION cancel_coin_redemption(
  p_customer_id text,
  p_redemption_id text
)
RETURNS coin_redemption_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req coin_redemption_requests;
  v_wallet loyalty_wallets;
BEGIN
  SELECT * INTO v_req
  FROM coin_redemption_requests
  WHERE id = p_redemption_id::uuid AND customer_id = p_customer_id::uuid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption request not found.';
  END IF;

  IF v_req.status <> 'pending_verification' THEN
    RAISE EXCEPTION 'Only pending redemption requests can be cancelled.';
  END IF;

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND OR v_wallet.held_coins < v_req.coins_requested THEN
    RAISE EXCEPTION 'Wallet held_coins state is inconsistent.';
  END IF;

  UPDATE loyalty_wallets
  SET held_coins = held_coins - v_req.coins_requested,
      updated_at = now()
  WHERE customer_id = p_customer_id;

  UPDATE coin_redemption_requests
  SET status = 'cancelled',
      resolved_at = now()
  WHERE id = p_redemption_id::uuid
  RETURNING * INTO v_req;

  RETURN v_req;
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
    WHERE customer_id = v_req.customer_id::text;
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

REVOKE ALL ON FUNCTION create_coin_redemption(text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION cancel_coin_redemption(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION process_coin_redemption(text, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION create_coin_redemption(text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION cancel_coin_redemption(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION process_coin_redemption(text, text, text, text) TO service_role;
