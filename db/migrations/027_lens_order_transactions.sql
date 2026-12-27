-- Additive rollout. Release 4515977 continues to use the 017 RPCs until cutover.
BEGIN;
ALTER TABLE public.contact_lens_orders ADD COLUMN checkout_key text;
CREATE UNIQUE INDEX lens_checkout_once ON public.contact_lens_orders(customer_id, checkout_key)
  WHERE checkout_key IS NOT NULL;

CREATE FUNCTION public.place_lens_order_v2(
  p_customer_id text,
  p_order_id text,
  p_reference text,
  p_assigned_store_id text,
  p_fulfilment_method text,
  p_delivery_address text,
  p_special_delivery_request_id text,
  p_payment_method text,
  p_checkout_key text,
  p_expected_cart jsonb,
  p_expected_charge integer
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_order contact_lens_orders;
  v_ids text[] := '{}';
  p_order_status text := 'CONFIRMED';
  p_payment_status text := CASE WHEN p_payment_method='COD' THEN 'COD_PENDING' ELSE 'PENDING' END;
  v_cart_row record;
  v_subtotal integer := 0;
  v_delivery_charge integer := 0;
  v_item_count integer := 0;
  v_store_cfg store_delivery_configs;
  v_special_req special_delivery_requests;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('lens:' || p_customer_id, 0));
  IF p_checkout_key IS NOT NULL THEN
    SELECT * INTO v_order FROM contact_lens_orders
    WHERE customer_id = p_customer_id AND checkout_key = p_checkout_key;
    IF FOUND THEN RETURN v_order.id; END IF;
  END IF;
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
      c.quantity, c.saved_unit_price_paise, v.product_id AS variant_product,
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
    ORDER BY c.variant_id, c.id
    FOR UPDATE OF c, v, p
  LOOP
    v_item_count := v_item_count + 1;
    v_ids := array_append(v_ids, v_cart_row.cart_item_id);
    IF v_cart_row.eye_selection <> 'none' THEN p_order_status := 'PENDING_REVIEW'; END IF;
    IF v_cart_row.product_id <> v_cart_row.variant_product
      OR v_cart_row.saved_unit_price_paise <> v_cart_row.selling_price_paise
      OR v_cart_row.quantity > 20
      OR (p_expected_cart -> v_cart_row.cart_item_id) IS DISTINCT FROM
        jsonb_build_array(v_cart_row.variant_id, v_cart_row.quantity, v_cart_row.selling_price_paise)
    THEN RAISE EXCEPTION 'Cart changed'; END IF;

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
    WHERE id = v_cart_row.variant_id AND stock_on_hand - reserved_quantity >= v_cart_row.quantity;
    IF NOT FOUND THEN RAISE EXCEPTION 'Insufficient available stock'; END IF;

    v_subtotal := v_subtotal + (v_cart_row.selling_price_paise * v_cart_row.quantity);
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Cannot place an order with an empty cart.';
  END IF;

  IF v_item_count <> (SELECT count(*) FROM jsonb_object_keys(p_expected_cart)) THEN
    RAISE EXCEPTION 'Cart changed';
  END IF;

  -- Server-authoritative delivery charge calculation
  IF p_fulfilment_method = 'STORE_PICKUP' THEN
    v_delivery_charge := 0;
  ELSIF p_special_delivery_request_id IS NOT NULL THEN
    SELECT * INTO v_special_req
    FROM special_delivery_requests
    WHERE id = p_special_delivery_request_id AND customer_id = p_customer_id FOR UPDATE;

    IF NOT FOUND OR v_special_req.status <> 'APPROVED'
      OR v_special_req.delivery_address IS DISTINCT FROM p_delivery_address
      OR coalesce(v_special_req.assigned_store_id,v_special_req.preferred_store_id) <> p_assigned_store_id
      OR EXISTS (SELECT 1 FROM contact_lens_orders WHERE special_delivery_request_id=p_special_delivery_request_id)
    THEN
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

  IF v_delivery_charge IS DISTINCT FROM p_expected_charge THEN
    RAISE EXCEPTION 'Delivery charge changed';
  END IF;
  INSERT INTO contact_lens_orders (
    checkout_key,
    id, reference, customer_id, assigned_store_id, fulfilment_method,
    delivery_address, special_delivery_request_id,
    subtotal_paise, delivery_charge_paise, total_payable_paise,
    payment_method, payment_status, order_status, created_at, updated_at
  ) VALUES (
    p_checkout_key, p_order_id, p_reference, p_customer_id, p_assigned_store_id, p_fulfilment_method,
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
  WHERE c.customer_id = p_customer_id AND c.id = ANY(v_ids);

  DELETE FROM customer_cart_items WHERE customer_id = p_customer_id AND id = ANY(v_ids);
  INSERT INTO contact_lens_order_history(order_id,status,acted_by)
    VALUES (p_order_id,p_order_status,p_customer_id);

  RETURN v_order.id;
END;
$$;

CREATE FUNCTION public.transition_lens_order_v2(
  p_id text, p_actor text, p_status text, p_payment text, p_note text, p_customer text
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  current_order contact_lens_orders;
  expected text;
BEGIN
  SELECT * INTO current_order FROM contact_lens_orders WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR (p_customer IS NOT NULL AND
    (current_order.customer_id <> p_customer OR p_status IS DISTINCT FROM 'CANCELLED' OR p_payment IS NOT NULL))
  THEN RAISE EXCEPTION 'Order not accessible'; END IF;
  IF p_status = current_order.order_status THEN RETURN p_id; END IF;
  IF current_order.order_status = 'CANCELLED' THEN RAISE EXCEPTION 'Order cancelled'; END IF;
  IF p_status IS NOT NULL THEN
    expected := CASE current_order.order_status
      WHEN 'PENDING_REVIEW' THEN 'CONFIRMED'
      WHEN 'CONFIRMED' THEN 'PREPARING'
      WHEN 'PREPARING' THEN CASE WHEN current_order.fulfilment_method='STORE_PICKUP'
        THEN 'READY_FOR_PICKUP' ELSE 'OUT_FOR_DELIVERY' END
      WHEN 'READY_FOR_PICKUP' THEN 'COLLECTED'
      WHEN 'OUT_FOR_DELIVERY' THEN 'DELIVERED' END;
    IF p_status = 'CANCELLED' THEN
      PERFORM cancel_contact_lens_order_atomic(p_id,current_order.customer_id);
    ELSIF p_status IS DISTINCT FROM expected THEN
      RAISE EXCEPTION 'Invalid transition';
    ELSIF p_status IN ('COLLECTED','DELIVERED') THEN
      PERFORM complete_contact_lens_order_atomic(p_id,p_status,p_actor);
    ELSE
      UPDATE contact_lens_orders SET order_status=p_status,updated_at=now() WHERE id=p_id;
    END IF;
    INSERT INTO contact_lens_order_history(order_id,status,acted_by,note)
      VALUES(p_id,p_status,p_actor,p_note);
  END IF;
  IF p_payment IS NOT NULL THEN
    UPDATE contact_lens_orders SET payment_status=p_payment,updated_at=now() WHERE id=p_id;
  END IF;
  RETURN p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.place_lens_order_v2(text,text,text,text,text,text,text,text,text,jsonb,integer),
  public.transition_lens_order_v2(text,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_lens_order_v2(text,text,text,text,text,text,text,text,text,jsonb,integer),
  public.transition_lens_order_v2(text,text,text,text,text,text) TO service_role;
COMMIT;
