-- Phase 4.5B.1: Corrected Atomic PostgreSQL Business Transaction RPCs
-- Forward-only migration (preserves 001-016)

-- 1. Coin Redemption Hold (atomic wallet hold + unique reference + request insert)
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
  v_ref text := 'SPX-COIN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
BEGIN
  IF p_coins IS NULL OR p_coins <= 0 THEN
    RAISE EXCEPTION 'Redemption coins must be positive.';
  END IF;

  IF p_store_id NOT IN ('kengeri', 'mallathalli') THEN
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
    id, reference, customer_id, coins, store_id, status, created_at, updated_at
  ) VALUES (
    v_id, v_ref, p_customer_id, p_coins, p_store_id, 'PENDING', now(), now()
  )
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

-- 2. Cancel Coin Redemption (atomic hold release, strict balance check)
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
  WHERE id = p_redemption_id AND customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Redemption request not found.';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'Only pending redemption requests can be cancelled.';
  END IF;

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND OR v_wallet.held_coins < v_req.coins THEN
    RAISE EXCEPTION 'Wallet held_coins state is inconsistent.';
  END IF;

  UPDATE loyalty_wallets
  SET held_coins = held_coins - v_req.coins,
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

-- 3. Staff Process Coin Redemption (uses acted_by_staff_id, strict balance & hold check)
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

  SELECT * INTO v_wallet
  FROM loyalty_wallets
  WHERE customer_id = v_req.customer_id
  FOR UPDATE;

  IF NOT FOUND OR v_wallet.held_coins < v_req.coins THEN
    RAISE EXCEPTION 'Wallet held_coins state is inconsistent.';
  END IF;

  IF p_status = 'APPROVED' THEN
    IF v_wallet.balance < v_req.coins THEN
      RAISE EXCEPTION 'Wallet balance is lower than redemption coins.';
    END IF;
    UPDATE loyalty_wallets
    SET balance = balance - v_req.coins,
        held_coins = held_coins - v_req.coins,
        total_redeemed = total_redeemed + v_req.coins,
        updated_at = now()
    WHERE customer_id = v_req.customer_id;
  ELSE
    UPDATE loyalty_wallets
    SET held_coins = held_coins - v_req.coins,
        updated_at = now()
    WHERE customer_id = v_req.customer_id;
  END IF;

  UPDATE coin_redemption_requests
  SET status = p_status,
      acted_by_staff_id = p_staff_id,
      invoice_ref = p_invoice_ref,
      updated_at = now()
  WHERE id = p_redemption_id
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

-- 4. Atomic Contact Lens Inventory Adjustment (uses stock_on_hand, reserved_quantity, sku, delta, acted_by_staff_id)
CREATE OR REPLACE FUNCTION adjust_contact_lens_inventory_atomic(
  p_variant_id text,
  p_delta integer,
  p_reason text,
  p_staff_id text,
  p_note text DEFAULT NULL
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

  v_next_stock := v_variant.stock_on_hand + p_delta;
  IF v_next_stock < v_variant.reserved_quantity THEN
    RAISE EXCEPTION 'Adjustment would reduce stock_on_hand below reserved_quantity.';
  END IF;

  UPDATE contact_lens_variants
  SET stock_on_hand = v_next_stock,
      updated_at = now()
  WHERE id = p_variant_id
  RETURNING * INTO v_variant;

  INSERT INTO contact_lens_inventory_movements (
    id, sku, delta, reason, note, acted_by_staff_id, created_at
  ) VALUES (
    gen_random_uuid(),
    v_variant.sku,
    p_delta,
    COALESCE(p_reason, 'adjustment'),
    p_note,
    p_staff_id,
    now()
  );

  RETURN v_variant;
END;
$$;

-- 5. Atomic Contact Lens Order Placement (derives prices & delivery charge on server, locks deterministically, reserves stock)
CREATE OR REPLACE FUNCTION place_contact_lens_order_atomic(
  p_customer_id text,
  p_order_id text,
  p_reference text,
  p_assigned_store_id text,
  p_fulfilment_method text,
  p_delivery_address text,
  p_special_delivery_request_id text,
  p_payment_method text,
  p_payment_status text,
  p_order_status text
)
RETURNS contact_lens_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order contact_lens_orders;
  v_cart_row record;
  v_subtotal integer := 0;
  v_delivery_charge integer := 0;
  v_item_count integer := 0;
  v_store_cfg store_delivery_configs;
  v_special_req special_delivery_requests;
BEGIN
  IF p_payment_method = 'RAZORPAY' THEN
    RAISE EXCEPTION 'Online payment (Razorpay) is currently disabled.';
  END IF;

  -- Lock variants deterministically in variant_id order and compute server-authoritative subtotal
  FOR v_cart_row IN
    SELECT
      c.id AS cart_item_id,
      c.product_id,
      c.variant_id,
      c.eye_selection,
      c.prescription_summary,
      c.quantity,
      p.name AS product_name,
      p.status AS product_status,
      v.sku,
      v.label AS variant_label,
      v.pack_size,
      v.selling_price_paise,
      v.active AS variant_active,
      v.manual_unavailable,
      v.stock_on_hand,
      v.reserved_quantity
    FROM customer_cart_items c
    JOIN contact_lens_products p ON p.id = c.product_id
    JOIN contact_lens_variants v ON v.id = c.variant_id
    WHERE c.customer_id = p_customer_id
    ORDER BY c.variant_id ASC
    FOR UPDATE OF v
  LOOP
    v_item_count := v_item_count + 1;

    IF v_cart_row.product_status <> 'PUBLISHED' THEN
      RAISE EXCEPTION 'Product % is not available for purchase.', v_cart_row.product_id;
    END IF;

    IF NOT v_cart_row.variant_active OR v_cart_row.manual_unavailable THEN
      RAISE EXCEPTION 'Variant % is inactive or unavailable.', v_cart_row.sku;
    END IF;

    IF v_cart_row.quantity <= 0 THEN
      RAISE EXCEPTION 'Invalid quantity for variant %.', v_cart_row.sku;
    END IF;

    IF (v_cart_row.stock_on_hand - v_cart_row.reserved_quantity) < v_cart_row.quantity THEN
      RAISE EXCEPTION 'Insufficient available stock for SKU %.', v_cart_row.sku;
    END IF;

    UPDATE contact_lens_variants
    SET reserved_quantity = reserved_quantity + v_cart_row.quantity,
        updated_at = now()
    WHERE id = v_cart_row.variant_id;

    v_subtotal := v_subtotal + (v_cart_row.selling_price_paise * v_cart_row.quantity);
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Cannot place an order with an empty cart.';
  END IF;

  -- Server-authoritative delivery charge calculation
  IF p_fulfilment_method = 'STORE_PICKUP' THEN
    v_delivery_charge := 0;
  ELSIF p_special_delivery_request_id IS NOT NULL THEN
    SELECT * INTO v_special_req
    FROM special_delivery_requests
    WHERE id = p_special_delivery_request_id AND customer_id = p_customer_id;

    IF NOT FOUND OR v_special_req.status <> 'APPROVED' THEN
      RAISE EXCEPTION 'Special delivery request is not approved.';
    END IF;
    v_delivery_charge := COALESCE(v_special_req.custom_delivery_charge_paise, 0);
  ELSE
    SELECT * INTO v_store_cfg
    FROM store_delivery_configs
    WHERE store_id = p_assigned_store_id;

    IF NOT FOUND OR NOT v_store_cfg.delivery_enabled THEN
      RAISE EXCEPTION 'Delivery is not enabled for store %.', p_assigned_store_id;
    END IF;
    v_delivery_charge := v_store_cfg.delivery_charge_paise;
  END IF;

  INSERT INTO contact_lens_orders (
    id, reference, customer_id, assigned_store_id, fulfilment_method,
    delivery_address, special_delivery_request_id,
    subtotal_paise, delivery_charge_paise, total_payable_paise,
    payment_method, payment_status, order_status, created_at, updated_at
  ) VALUES (
    p_order_id, p_reference, p_customer_id, p_assigned_store_id, p_fulfilment_method,
    p_delivery_address, p_special_delivery_request_id,
    v_subtotal, v_delivery_charge, v_subtotal + v_delivery_charge,
    p_payment_method, p_payment_status, p_order_status, now(), now()
  )
  RETURNING * INTO v_order;

  INSERT INTO contact_lens_order_items (
    id, order_id, product_id, variant_id, sku, product_name,
    variant_label, pack_size, eye_selection, prescription_summary,
    quantity, unit_price_paise, line_subtotal_paise
  )
  SELECT
    'oi-' || replace(gen_random_uuid()::text, '-', ''),
    p_order_id,
    c.product_id,
    c.variant_id,
    v.sku,
    p.name,
    v.label,
    v.pack_size,
    c.eye_selection,
    c.prescription_summary,
    c.quantity,
    v.selling_price_paise,
    v.selling_price_paise * c.quantity
  FROM customer_cart_items c
  JOIN contact_lens_products p ON p.id = c.product_id
  JOIN contact_lens_variants v ON v.id = c.variant_id
  WHERE c.customer_id = p_customer_id;

  DELETE FROM customer_cart_items WHERE customer_id = p_customer_id;

  RETURN v_order;
END;
$$;

-- 6. Atomic Order Cancellation (releases reserved_quantity)
CREATE OR REPLACE FUNCTION cancel_contact_lens_order_atomic(
  p_order_id text,
  p_customer_id text
)
RETURNS contact_lens_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order contact_lens_orders;
  v_item record;
BEGIN
  SELECT * INTO v_order
  FROM contact_lens_orders
  WHERE id = p_order_id AND customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.order_status IN ('CANCELLED', 'DELIVERED', 'COLLECTED') THEN
    RAISE EXCEPTION 'Order cannot be cancelled from status %.', v_order.order_status;
  END IF;

  FOR v_item IN
    SELECT oi.variant_id, oi.quantity
    FROM contact_lens_order_items oi
    WHERE oi.order_id = p_order_id
    ORDER BY oi.variant_id ASC
  LOOP
    UPDATE contact_lens_variants
    SET reserved_quantity = reserved_quantity - v_item.quantity,
        updated_at = now()
    WHERE id = v_item.variant_id
      AND reserved_quantity >= v_item.quantity;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reserved quantity mismatch while cancelling order %.', p_order_id;
    END IF;
  END LOOP;

  UPDATE contact_lens_orders
  SET order_status = 'CANCELLED',
      updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

-- 7. Atomic Order Fulfilment (deducts stock_on_hand + releases reserved_quantity + writes movement)
CREATE OR REPLACE FUNCTION complete_contact_lens_order_atomic(
  p_order_id text,
  p_new_status text,
  p_staff_id text
)
RETURNS contact_lens_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order contact_lens_orders;
  v_item record;
BEGIN
  IF p_new_status NOT IN ('DELIVERED', 'COLLECTED') THEN
    RAISE EXCEPTION 'Invalid completion status %.', p_new_status;
  END IF;

  SELECT * INTO v_order
  FROM contact_lens_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.order_status IN ('CANCELLED', 'DELIVERED', 'COLLECTED') THEN
    RAISE EXCEPTION 'Order already finalized with status %.', v_order.order_status;
  END IF;

  FOR v_item IN
    SELECT oi.variant_id, oi.sku, oi.quantity
    FROM contact_lens_order_items oi
    WHERE oi.order_id = p_order_id
    ORDER BY oi.variant_id ASC
  LOOP
    UPDATE contact_lens_variants
    SET stock_on_hand = stock_on_hand - v_item.quantity,
        reserved_quantity = reserved_quantity - v_item.quantity,
        updated_at = now()
    WHERE id = v_item.variant_id
      AND stock_on_hand >= v_item.quantity
      AND reserved_quantity >= v_item.quantity;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Stock/reservation mismatch while completing order %.', p_order_id;
    END IF;

    INSERT INTO contact_lens_inventory_movements (
      id, sku, delta, reason, note, acted_by_staff_id, created_at
    ) VALUES (
      gen_random_uuid(),
      v_item.sku,
      -v_item.quantity,
      'order_fulfilled',
      'Order ' || v_order.reference,
      p_staff_id,
      now()
    );
  END LOOP;

  UPDATE contact_lens_orders
  SET order_status = p_new_status,
      updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION create_coin_redemption(text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION cancel_coin_redemption(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION process_coin_redemption(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION adjust_contact_lens_inventory_atomic(text, integer, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION place_contact_lens_order_atomic(text, text, text, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION cancel_contact_lens_order_atomic(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION complete_contact_lens_order_atomic(text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION create_coin_redemption(text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION cancel_coin_redemption(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION process_coin_redemption(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION adjust_contact_lens_inventory_atomic(text, integer, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION place_contact_lens_order_atomic(text, text, text, text, text, text, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION cancel_contact_lens_order_atomic(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION complete_contact_lens_order_atomic(text, text, text) TO service_role;
