-- Phase 4.6: Atomic Welcome Voucher Issuance & Redemption RPCs
-- Forward-only migration (preserves 001-018)

CREATE OR REPLACE FUNCTION issue_welcome_voucher_atomic(
  p_customer_id uuid
)
RETURNS welcome_vouchers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer customers;
  v_voucher welcome_vouchers;
  v_code text := 'SPX-WLC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_qr text := 'spxv1_' || replace(gen_random_uuid()::text, '-', '');
BEGIN
  SELECT * INTO v_customer
  FROM customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found.';
  END IF;

  IF NOT v_customer.mobile_verified THEN
    RAISE EXCEPTION 'Verified mobile number is required before issuing a welcome voucher.';
  END IF;

  SELECT * INTO v_voucher
  FROM welcome_vouchers
  WHERE customer_id = p_customer_id
  FOR UPDATE;

  IF FOUND THEN
    RAISE EXCEPTION 'Welcome voucher already issued for this customer.';
  END IF;

  INSERT INTO welcome_vouchers (
    customer_id, voucher_code, qr_opaque_token,
    amount_inr, status, terms_summary,
    issued_at, expires_at
  ) VALUES (
    p_customer_id,
    v_code,
    v_qr,
    500,
    'available',
    '₹500 off on minimum ₹2,000 in-store spectacle purchase. Valid 30 days. One per lifetime.',
    now(),
    now() + interval '30 days'
  )
  RETURNING * INTO v_voucher;

  RETURN v_voucher;
END;
$$;

CREATE OR REPLACE FUNCTION redeem_welcome_voucher_atomic(
  p_voucher_id uuid,
  p_store_id text,
  p_staff_id text,
  p_bill_amount_inr integer,
  p_invoice_ref text DEFAULT NULL
)
RETURNS welcome_vouchers
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_voucher welcome_vouchers;
  v_store_ref text;
BEGIN
  v_store_ref := CASE
    WHEN p_store_id IN ('kengeri', 'spexsy-kengeri') THEN 'spexsy-kengeri'
    WHEN p_store_id IN ('mallathalli', 'spexsy-mallathalli') THEN 'spexsy-mallathalli'
    ELSE NULL
  END;
  IF v_store_ref IS NULL THEN
    RAISE EXCEPTION 'Invalid store_id for welcome voucher redemption.';
  END IF;

  IF p_bill_amount_inr IS NULL OR p_bill_amount_inr < 2000 THEN
    RAISE EXCEPTION 'Minimum spectacle purchase of ₹2,000 is required.';
  END IF;

  SELECT * INTO v_voucher
  FROM welcome_vouchers
  WHERE id = p_voucher_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Welcome voucher not found.';
  END IF;

  IF v_voucher.status <> 'available' THEN
    RAISE EXCEPTION 'Welcome voucher is already %.', v_voucher.status;
  END IF;

  IF v_voucher.expires_at <= now() THEN
    UPDATE welcome_vouchers SET status = 'expired' WHERE id = p_voucher_id;
    RAISE EXCEPTION 'Welcome voucher has expired.';
  END IF;

  UPDATE welcome_vouchers
  SET status = 'redeemed',
      redeemed_at = now(),
      redeemed_store_id = v_store_ref,
      redeemed_by_staff = p_staff_id
  WHERE id = p_voucher_id
  RETURNING * INTO v_voucher;

  INSERT INTO voucher_redemptions (
    voucher_id, customer_id, store_id, redeemed_by_staff,
    bill_amount_inr, discount_applied_inr, invoice_reference
  ) VALUES (
    v_voucher.id, v_voucher.customer_id, v_store_ref, p_staff_id,
    p_bill_amount_inr, v_voucher.amount_inr, p_invoice_ref
  );

  RETURN v_voucher;
END;
$$;

REVOKE ALL ON FUNCTION issue_welcome_voucher_atomic(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION redeem_welcome_voucher_atomic(uuid, text, text, integer, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION issue_welcome_voucher_atomic(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION redeem_welcome_voucher_atomic(uuid, text, text, integer, text) TO service_role;
