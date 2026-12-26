-- Forward-only migration 023: Verified Email / Google OAuth Welcome Voucher Eligibility
-- DO NOT APPLY REMOTELY UNTIL CLIENT APPROVAL IS CONFIRMED.
-- Preserves 019_welcome_voucher_atomic_rpcs.sql signature, RETURNS welcome_vouchers,
-- column names, status ('available'), 30-day expiry, and existing issued vouchers.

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

  IF NOT (COALESCE(v_customer.email_verified, false) OR COALESCE(v_customer.mobile_verified, false)) THEN
    RAISE EXCEPTION 'Verified email or mobile number is required before issuing a welcome voucher.';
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
    amount_inr, amount_paise, min_bill_paise,
    status, terms_summary,
    issued_at, expires_at
  ) VALUES (
    p_customer_id,
    v_code,
    v_qr,
    500,
    50000,
    200000,
    'available',
    '₹500 off on minimum ₹2,000 in-store spectacle purchase. Valid 30 days. One per lifetime.',
    now(),
    now() + interval '30 days'
  )
  RETURNING * INTO v_voucher;

  RETURN v_voucher;
END;
$$;

REVOKE ALL ON FUNCTION issue_welcome_voucher_atomic(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION issue_welcome_voucher_atomic(uuid) TO service_role;
