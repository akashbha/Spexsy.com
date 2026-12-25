-- Phase 4.5B: Atomic PostgreSQL Business Transaction RPCs
-- Forward-only migration (preserves 001-016)

-- 1. Coin Redemption Hold (atomic wallet hold + request insert)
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
  v_id text := 'red-' || replace(gen_random_uuid()::text, '-', '');
BEGIN
  IF p_coins IS NULL OR p_coins <= 0 THEN
    RAISE EXCEPTION 'Redemption coins must be positive.';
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
    id, customer_id, coins, store_id, status, created_at, updated_at
  ) VALUES (
    v_id, p_customer_id, p_coins, p_store_id, 'PENDING', now(), now()
  )
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

-- 2. Cancel Coin Redemption (atomic hold release)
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
BEGIN
  SELECT * INTO v_req
  FROM coin_redemption_requests
  WHERE id = p_redemption_id AND customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption request not found.';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Only pending redemption requests can be cancelled.';
  END IF;

  UPDATE loyalty_wallets
  SET held_coins = GREATEST(0, held_coins - v_req.coins),
      updated_at = now()
  WHERE customer_id = p_customer_id;

  UPDATE coin_redemption_requests
  SET status = 'CANCELLED',
      updated_at = now()
  WHERE id = p_redemption_id
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

-- 3. Staff Process Coin Redemption (atomic approve/reject)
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
BEGIN
  IF p_status NOT IN ('APPROVED', 'REJECTED') THEN
    RAISE EXCEPTION 'Invalid redemption decision status.';
  END IF;

  SELECT * INTO v_req
  FROM coin_redemption_requests
  WHERE id = p_redemption_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption request not found.';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Redemption request already processed.';
  END IF;

  IF p_status = 'APPROVED' THEN
    UPDATE loyalty_wallets
    SET balance = GREATEST(0, balance - v_req.coins),
        held_coins = GREATEST(0, held_coins - v_req.coins),
        total_redeemed = total_redeemed + v_req.coins,
        updated_at = now()
    WHERE customer_id = v_req.customer_id;
  ELSE
    UPDATE loyalty_wallets
    SET held_coins = GREATEST(0, held_coins - v_req.coins),
        updated_at = now()
    WHERE customer_id = v_req.customer_id;
  END IF;

  UPDATE coin_redemption_requests
  SET status = p_status,
      processed_by_staff_id = p_staff_id,
      invoice_ref = p_invoice_ref,
      updated_at = now()
  WHERE id = p_redemption_id
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

-- 4. Atomic Contact Lens Inventory Adjustment
CREATE OR REPLACE FUNCTION adjust_contact_lens_inventory_atomic(
  p_variant_id text,
  p_delta integer,
  p_reason text,
  p_staff_id text
)
RETURNS contact_lens_variants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_variant contact_lens_variants;
  v_next_stock integer;
BEGIN
  SELECT * INTO v_variant
  FROM contact_lens_variants
  WHERE id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contact lens variant not found.';
  END IF;

  v_next_stock := v_variant.stock_quantity + p_delta;
  IF v_next_stock < 0 THEN
    RAISE EXCEPTION 'Insufficient stock: adjustment would result in negative inventory.';
  END IF;

  UPDATE contact_lens_variants
  SET stock_quantity = v_next_stock,
      updated_at = now()
  WHERE id = p_variant_id
  RETURNING * INTO v_variant;

  INSERT INTO contact_lens_inventory_movements (
    id, variant_id, delta_quantity, reason, performed_by_staff_id, created_at
  ) VALUES (
    'mov-' || replace(gen_random_uuid()::text, '-', ''),
    p_variant_id,
    p_delta,
    COALESCE(p_reason, 'adjustment'),
    p_staff_id,
    now()
  );

  RETURN v_variant;
END;
$$;

-- 5. Atomic Contact Lens Order Placement (stock reservation + order + items + cart clear)
CREATE OR REPLACE FUNCTION place_contact_lens_order_atomic(
  p_customer_id text,
  p_order_id text,
  p_reference text,
  p_assigned_store_id text,
  p_fulfilment_method text,
  p_delivery_address text,
  p_special_delivery_request_id text,
  p_subtotal_paise integer,
  p_delivery_charge_paise integer,
  p_payment_method text,
  p_payment_status text,
  p_order_status text,
  p_items jsonb
)
RETURNS contact_lens_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order contact_lens_orders;
  v_item jsonb;
  v_variant contact_lens_variants;
  v_qty integer;
  v_variant_id text;
BEGIN
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_variant_id := v_item->>'variantId';
    v_qty := (v_item->>'quantity')::integer;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid order item quantity.';
    END IF;

    SELECT * INTO v_variant
    FROM contact_lens_variants
    WHERE id = v_variant_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Variant % not found.', v_variant_id;
    END IF;

    IF v_variant.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for variant %.', v_variant_id;
    END IF;

    UPDATE contact_lens_variants
    SET stock_quantity = stock_quantity - v_qty,
        updated_at = now()
    WHERE id = v_variant_id;
  END LOOP;

  INSERT INTO contact_lens_orders (
    id, reference, customer_id, assigned_store_id, fulfilment_method,
    delivery_address, special_delivery_request_id,
    subtotal_paise, delivery_charge_paise, total_payable_paise,
    payment_method, payment_status, order_status, created_at, updated_at
  ) VALUES (
    p_order_id, p_reference, p_customer_id, p_assigned_store_id, p_fulfilment_method,
    p_delivery_address, p_special_delivery_request_id,
    p_subtotal_paise, p_delivery_charge_paise, p_subtotal_paise + p_delivery_charge_paise,
    p_payment_method, p_payment_status, p_order_status, now(), now()
  )
  RETURNING * INTO v_order;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    INSERT INTO contact_lens_order_items (
      id, order_id, product_id, variant_id, product_name, sku,
      quantity, unit_price_paise, line_subtotal_paise
    ) VALUES (
      'oi-' || replace(gen_random_uuid()::text, '-', ''),
      p_order_id,
      v_item->>'productId',
      v_item->>'variantId',
      v_item->>'productName',
      v_item->>'sku',
      (v_item->>'quantity')::integer,
      (v_item->>'unitPricePaise')::integer,
      (v_item->>'lineSubtotalPaise')::integer
    );
  END LOOP;

  DELETE FROM customer_cart_items WHERE customer_id = p_customer_id;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION create_coin_redemption(text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION cancel_coin_redemption(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION process_coin_redemption(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION adjust_contact_lens_inventory_atomic(text, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION place_contact_lens_order_atomic(text, text, text, text, text, text, text, integer, integer, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION create_coin_redemption(text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION cancel_coin_redemption(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION process_coin_redemption(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION adjust_contact_lens_inventory_atomic(text, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION place_contact_lens_order_atomic(text, text, text, text, text, text, text, integer, integer, text, text, text, jsonb) TO service_role;
