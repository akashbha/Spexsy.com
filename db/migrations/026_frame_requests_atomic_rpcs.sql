-- Forward-only migration 026:
-- Atomic PostgreSQL RPCs for frame request creation (with idempotency),
-- staff status transitions, and customer cancellation with history persistence.

CREATE OR REPLACE FUNCTION create_frame_request_atomic(
  p_customer_id text,
  p_product_id text,
  p_variant_id text,
  p_product_name_snapshot text,
  p_color_name_snapshot text,
  p_product_image_snapshot text,
  p_store_id text,
  p_customer_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid := gen_random_uuid();
  v_ref text := 'SPX-FRM-' || upper(substr(gen_random_uuid()::text, 1, 6));
  v_existing frame_requests;
  v_cust record;
  v_clean_idem text := NULLIF(trim(COALESCE(p_idempotency_key, '')), '');
BEGIN
  IF v_clean_idem IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext(p_customer_id || ':' || v_clean_idem));
    SELECT * INTO v_existing
    FROM frame_requests
    WHERE customer_id = p_customer_id::uuid
      AND idempotency_key = v_clean_idem
    LIMIT 1;
    IF FOUND THEN
      RETURN jsonb_build_object('request', to_jsonb(v_existing), 'already_existed', true);
    END IF;
  END IF;

  SELECT full_name, mobile_number, email INTO v_cust
  FROM customers
  WHERE id = p_customer_id::uuid
  LIMIT 1;

  INSERT INTO frame_requests (
    id,
    reference_code,
    customer_id,
    customer_name,
    mobile_number,
    email,
    product_id,
    variant_id,
    frame_name,
    category,
    preferred_shape,
    preferred_colour,
    reference_image_storage_path,
    preferred_store_id,
    customer_notes,
    idempotency_key,
    status
  ) VALUES (
    v_id,
    v_ref,
    p_customer_id::uuid,
    COALESCE(v_cust.full_name, 'SPEXSY Customer'),
    COALESCE(v_cust.mobile_number, ''),
    v_cust.email,
    p_product_id,
    p_variant_id,
    p_product_name_snapshot,
    'Eyeglasses',
    'Custom',
    p_color_name_snapshot,
    p_product_image_snapshot,
    p_store_id,
    p_customer_notes,
    v_clean_idem,
    'submitted'
  )
  RETURNING * INTO v_existing;

  INSERT INTO frame_request_status_history (
    frame_request_id,
    previous_status,
    new_status,
    note,
    updated_by_staff_id,
    updated_by_label
  ) VALUES (
    v_id,
    NULL,
    'RECEIVED',
    'Frame request submitted by customer',
    NULL,
    'customer:' || p_customer_id
  );

  RETURN jsonb_build_object('request', to_jsonb(v_existing), 'already_existed', false);
END;
$$;

CREATE OR REPLACE FUNCTION update_frame_request_status_atomic(
  p_id text,
  p_new_status text,
  p_staff_id text,
  p_customer_message text DEFAULT NULL
)
RETURNS frame_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req frame_requests;
  v_prev_contract text;
  v_db_status text;
BEGIN
  v_db_status := CASE p_new_status
    WHEN 'RECEIVED' THEN 'submitted'
    WHEN 'UNDER_REVIEW' THEN 'under_review'
    WHEN 'AVAILABLE_AT_STORE' THEN 'availability_confirmed'
    WHEN 'CUSTOMER_CONTACTED' THEN 'ready_for_store_visit'
    WHEN 'COMPLETED' THEN 'completed'
    WHEN 'UNAVAILABLE' THEN 'unavailable'
    WHEN 'CANCELLED' THEN 'cancelled'
    ELSE NULL
  END;
  IF v_db_status IS NULL THEN
    RAISE EXCEPTION 'Invalid frame request status: %', p_new_status;
  END IF;

  SELECT * INTO v_req
  FROM frame_requests
  WHERE id = p_id::uuid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_prev_contract := CASE v_req.status
    WHEN 'submitted' THEN 'RECEIVED'
    WHEN 'under_review' THEN 'UNDER_REVIEW'
    WHEN 'availability_confirmed' THEN 'AVAILABLE_AT_STORE'
    WHEN 'ready_for_store_visit' THEN 'CUSTOMER_CONTACTED'
    WHEN 'completed' THEN 'COMPLETED'
    WHEN 'unavailable' THEN 'UNAVAILABLE'
    WHEN 'cancelled' THEN 'CANCELLED'
    ELSE 'RECEIVED'
  END;

  UPDATE frame_requests
  SET status = v_db_status,
      updated_by_staff_id = p_staff_id::uuid,
      customer_visible_message = COALESCE(p_customer_message, customer_visible_message),
      updated_at = now()
  WHERE id = p_id::uuid
  RETURNING * INTO v_req;

  INSERT INTO frame_request_status_history (
    frame_request_id,
    previous_status,
    new_status,
    note,
    updated_by_staff_id,
    updated_by_label
  ) VALUES (
    p_id::uuid,
    v_prev_contract,
    p_new_status,
    COALESCE(p_customer_message, 'Status updated to ' || p_new_status),
    p_staff_id::uuid,
    'staff:' || p_staff_id
  );

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION cancel_frame_request_atomic(
  p_customer_id text,
  p_id text
)
RETURNS frame_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req frame_requests;
  v_prev text;
BEGIN
  SELECT * INTO v_req
  FROM frame_requests
  WHERE id = p_id::uuid
    AND customer_id = p_customer_id::uuid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_prev := v_req.status;

  UPDATE frame_requests
  SET status = 'cancelled',
      updated_at = now()
  WHERE id = p_id::uuid
    AND customer_id = p_customer_id::uuid
  RETURNING * INTO v_req;

  INSERT INTO frame_request_status_history (
    frame_request_id,
    previous_status,
    new_status,
    note,
    updated_by_staff_id,
    updated_by_label
  ) VALUES (
    p_id::uuid,
    v_prev,
    'CANCELLED',
    'Cancelled by customer',
    NULL,
    'customer:' || p_customer_id
  );

  RETURN v_req;
END;
$$;

REVOKE ALL ON FUNCTION create_frame_request_atomic(text, text, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION update_frame_request_status_atomic(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION cancel_frame_request_atomic(text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION create_frame_request_atomic(text, text, text, text, text, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION update_frame_request_status_atomic(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION cancel_frame_request_atomic(text, text) TO service_role;
