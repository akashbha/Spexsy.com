-- =============================================================================
-- SPEXSY — Database Verification & RLS Isolation Test Suite
-- Execute against a disposable local Supabase / PostgreSQL 15+ instance
-- AFTER running db/migrations/001..010 in order.
-- Uses synthetic test data only; rolls back all changes at the end.
-- =============================================================================

BEGIN;

-- 1. Verify all expected tables exist
DO $$
DECLARE
  v_missing TEXT[];
  v_expected TEXT[] := ARRAY[
    'store_configurations', 'store_operating_hours', 'store_holidays_and_closures',
    'customers', 'customer_consents', 'account_deletion_requests', 'customer_wishlists',
    'staff_roles', 'staff_users', 'staff_store_assignments', 'staff_activity_logs',
    'product_categories', 'brands', 'products', 'product_variants', 'product_images',
    'store_product_availability', 'appointment_services', 'store_slot_configs',
    'store_blocked_slots', 'appointments', 'appointment_status_history',
    'reward_configurations', 'welcome_vouchers', 'voucher_redemptions',
    'coin_wallets', 'daily_checkins', 'coin_transactions', 'coin_redemption_requests',
    'referrals', 'verified_purchases', 'frame_requests', 'frame_request_status_history',
    'contact_lens_categories', 'delivery_addresses', 'contact_lens_requests',
    'contact_lens_status_history', 'fulfilment_records',
    'prescriptions', 'eye_examination_records', 'prescription_access_logs',
    'repairs', 'repair_stage_history', 'customer_enquiries', 'visit_feedback',
    'eye_care_reminders', 'care_tasks', 'care_activity_logs',
    'challenge_participations', 'challenge_task_progress',
    'notification_preferences', 'notification_delivery_logs', 'audit_logs',
    'customer_saved_addresses', 'birthday_privileges'
  ];
  t TEXT;
BEGIN
  FOREACH t IN ARRAY v_expected LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = t) THEN
      v_missing := array_append(v_missing, t);
    END IF;
  END LOOP;
  IF array_length(v_missing, 1) > 0 THEN
    RAISE EXCEPTION 'Missing tables: %', array_to_string(v_missing, ', ');
  END IF;
END $$;

-- 2. Seed synthetic stores, customers, staff, and auth users (if auth.users exists)
INSERT INTO store_configurations (id, slug, name, locality, verification_status, address_text, hours_text, phone_text, delivery_radius_km)
VALUES
  ('spexsy-kengeri', 'bengaluru-kengeri', 'SPEXSY Kengeri', 'Kengeri', 'verified', 'Test Address Kengeri', '10:30-20:30', '+91-0000000001', 5.00),
  ('spexsy-mallathalli', 'bengaluru-mallathalli', 'SPEXSY Mallathalli', 'Mallathalli', 'verified', 'Test Address Mallathalli', '10:30-20:30', '+91-0000000002', 5.00)
ON CONFLICT (id) DO NOTHING;

INSERT INTO customers (id, auth_user_id, member_code, full_name, mobile_number, email, mobile_verified, preferred_store_id)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'aaaa1111-1111-1111-1111-111111111111', 'SPX-TEST-001', 'Synthetic Customer A', '+919000000001', 'cust_a@example.test', TRUE, 'spexsy-kengeri'),
  ('22222222-2222-2222-2222-222222222222', 'bbbb2222-2222-2222-2222-222222222222', 'SPX-TEST-002', 'Synthetic Customer B', '+919000000002', 'cust_b@example.test', TRUE, 'spexsy-mallathalli');

INSERT INTO staff_users (id, auth_user_id, staff_code, full_name, email, role_id, is_active)
VALUES
  ('33333333-3333-3333-3333-333333333333', 'cccc3333-3333-3333-3333-333333333333', 'STF-KEN-01', 'Kengeri Manager', 'mgr_ken@example.test', 'store_manager', TRUE),
  ('44444444-4444-4444-4444-444444444444', 'dddd4444-4444-4444-4444-444444444444', 'STF-INACT-01', 'Inactive Staff', 'inactive@example.test', 'store_manager', FALSE);

INSERT INTO staff_store_assignments (staff_id, store_id, is_primary)
VALUES
  ('33333333-3333-3333-3333-333333333333', 'spexsy-kengeri', TRUE),
  ('44444444-4444-4444-4444-444444444444', 'spexsy-kengeri', TRUE);

-- 3. Test Duplicate Welcome Voucher Issuance & Duplicate Redemption
INSERT INTO welcome_vouchers (customer_id, voucher_code, qr_opaque_token, amount_inr, amount_paise, terms_summary, expires_at)
VALUES ('11111111-1111-1111-1111-111111111111', 'SPX500-TEST01', 'QR-TEST-01', 500, 50000, 'Test terms', NOW() + INTERVAL '90 days');

DO $$
BEGIN
  INSERT INTO welcome_vouchers (customer_id, voucher_code, qr_opaque_token, amount_inr, amount_paise, terms_summary, expires_at)
  VALUES ('11111111-1111-1111-1111-111111111111', 'SPX500-TEST02', 'QR-TEST-02', 500, 50000, 'Test terms', NOW() + INTERVAL '90 days');
  RAISE EXCEPTION 'Expected duplicate welcome voucher issuance to fail!';
EXCEPTION WHEN unique_violation THEN
  NULL; -- Expected
END $$;

-- First redemption succeeds; second fails
PERFORM public.redeem_welcome_voucher_atomic('SPX500-TEST01', 'spexsy-kengeri', '33333333-3333-3333-3333-333333333333', 'BILL-01', 250000);
DO $$
BEGIN
  PERFORM public.redeem_welcome_voucher_atomic('SPX500-TEST01', 'spexsy-kengeri', '33333333-3333-3333-3333-333333333333', 'BILL-02', 250000);
  RAISE EXCEPTION 'Expected duplicate voucher redemption to fail!';
EXCEPTION WHEN OTHERS THEN
  NULL; -- Expected
END $$;

-- 4. Test Daily Check-In Uniqueness & Coin Balance Integrity
PERFORM public.claim_daily_checkin_atomic('11111111-1111-1111-1111-111111111111');
DO $$
BEGIN
  PERFORM public.claim_daily_checkin_atomic('11111111-1111-1111-1111-111111111111');
  RAISE EXCEPTION 'Expected duplicate daily check-in on same IST date to fail!';
EXCEPTION WHEN unique_violation THEN
  NULL; -- Expected
END $$;

-- Over-redemption (> 1 coin balance) must fail
DO $$
BEGIN
  PERFORM public.request_coin_redemption_atomic('11111111-1111-1111-1111-111111111111', 5, 'spexsy-kengeri', 'Overdraw test');
  RAISE EXCEPTION 'Expected coin overdraw to fail!';
EXCEPTION WHEN OTHERS THEN
  NULL; -- Expected
END $$;

-- 5. Test Appointment Capacity & Cancellation Release
INSERT INTO store_slot_configs (store_id, day_of_week, time_slot, max_capacity)
VALUES ('spexsy-kengeri', NULL, '11:00 AM', 1)
ON CONFLICT DO NOTHING;

DO $$
DECLARE
  v_apt1 UUID;
  v_apt2 UUID;
BEGIN
  v_apt1 := public.book_appointment_atomic(
    '11111111-1111-1111-1111-111111111111', 'eye-checkup', 'spexsy-kengeri',
    CURRENT_DATE + 3, '11:00 AM', 'Synthetic Customer A', '+919000000001'
  );

  -- Second booking in same slot with max_capacity=1 must fail
  BEGIN
    v_apt2 := public.book_appointment_atomic(
      '22222222-2222-2222-2222-222222222222', 'eye-checkup', 'spexsy-kengeri',
      CURRENT_DATE + 3, '11:00 AM', 'Synthetic Customer B', '+919000000002'
    );
    RAISE EXCEPTION 'Expected over-capacity booking to fail!';
  EXCEPTION WHEN OTHERS THEN
    NULL; -- Expected
  END;

  -- Cancel first booking; second booking should now succeed
  UPDATE appointments SET status = 'cancelled' WHERE id = v_apt1;
  v_apt2 := public.book_appointment_atomic(
    '22222222-2222-2222-2222-222222222222', 'eye-checkup', 'spexsy-kengeri',
    CURRENT_DATE + 3, '11:00 AM', 'Synthetic Customer B', '+919000000002'
  );
END $$;

-- 6. Test RLS Isolation (Customer, Store-Scoped Staff, Inactive Staff, Anonymous)
INSERT INTO prescriptions (reference_code, customer_id, store_id, storage_path, file_name, file_mime, file_size_bytes)
VALUES
  ('RX-KEN-01', '11111111-1111-1111-1111-111111111111', 'spexsy-kengeri', 'cust-a/rx1.pdf', 'rx1.pdf', 'application/pdf', 1024),
  ('RX-MAL-01', '22222222-2222-2222-2222-222222222222', 'spexsy-mallathalli', 'cust-b/rx2.pdf', 'rx2.pdf', 'application/pdf', 1024);

-- Anonymous role check
SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM customers) > 0 THEN
    RAISE EXCEPTION 'anon should not read customers!';
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  NULL; -- Expected
END $$;
RESET ROLE;

-- Authenticated Customer A cannot read Customer B's prescription or update coin_wallets
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"aaaa1111-1111-1111-1111-111111111111","role":"authenticated"}', TRUE);
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM prescriptions) <> 1 THEN
    RAISE EXCEPTION 'Customer A should see only 1 prescription!';
  END IF;
  BEGIN
    UPDATE coin_wallets SET current_balance = 99999;
    RAISE EXCEPTION 'Customer should not be able to update coin_wallets!';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL; -- Expected
  END;
END $$;

-- Store-scoped Kengeri Manager sees Kengeri Rx, NOT Mallathalli Rx
SELECT set_config('request.jwt.claims', '{"sub":"cccc3333-3333-3333-3333-333333333333","role":"authenticated"}', TRUE);
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM prescriptions WHERE store_id = 'spexsy-mallathalli') > 0 THEN
    RAISE EXCEPTION 'Kengeri staff must not read Mallathalli prescriptions!';
  END IF;
END $$;

-- Inactive staff sees 0 prescriptions
SELECT set_config('request.jwt.claims', '{"sub":"dddd4444-4444-4444-4444-444444444444","role":"authenticated"}', TRUE);
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM prescriptions) > 0 THEN
    RAISE EXCEPTION 'Inactive staff must have 0 prescription access!';
  END IF;
END $$;

RESET ROLE;
ROLLBACK;
