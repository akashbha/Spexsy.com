-- Forward-only migration 023: Verified Email / Google OAuth Welcome Voucher Eligibility
-- DO NOT APPLY REMOTELY UNTIL CLIENT APPROVAL IS CONFIRMED.
-- Preserves mobile_verified as an independent field and preserves existing issued vouchers.

CREATE OR REPLACE FUNCTION issue_welcome_voucher_atomic(p_customer_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer RECORD;
  v_existing RECORD;
  v_code TEXT;
  v_voucher RECORD;
BEGIN
  SELECT id, mobile_verified, email_verified
  INTO v_customer
  FROM customers
  WHERE id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'CUSTOMER_NOT_FOUND');
  END IF;

  IF NOT (COALESCE(v_customer.email_verified, false) OR COALESCE(v_customer.mobile_verified, false)) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'VERIFICATION_REQUIRED');
  END IF;

  SELECT *
  INTO v_existing
  FROM welcome_vouchers
  WHERE customer_id = p_customer_id
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', true, 'alreadyIssued', true, 'voucher', to_jsonb(v_existing));
  END IF;

  v_code := 'SPX-WEL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  INSERT INTO welcome_vouchers (
    customer_id,
    code,
    discount_amount_paise,
    min_purchase_paise,
    status,
    terms_text,
    expires_at
  )
  VALUES (
    p_customer_id,
    v_code,
    50000,
    200000,
    'ACTIVE',
    '₹500 off on minimum ₹2,000 in-store spectacle purchase. Valid 30 days. One per lifetime.',
    now() + interval '30 days'
  )
  RETURNING * INTO v_voucher;

  RETURN jsonb_build_object('ok', true, 'alreadyIssued', false, 'voucher', to_jsonb(v_voucher));
END;
$$;
