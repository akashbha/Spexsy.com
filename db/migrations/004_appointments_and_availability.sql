-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 004_appointments_and_availability.sql
-- Purpose: Appointment Services, Configurable Slot Capacity, Blocked Slots,
--          Status History, and Atomic Concurrency-Safe Booking/Rescheduling.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Appointment Services & Store Slot Capacity Configuration
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointment_services (
  id TEXT PRIMARY KEY CHECK (
    id IN (
      'eye-checkup',
      'eyewear-consultation',
      'frame-trial',
      'lens-consultation',
      'fitting-adjustment',
      'eyewear-repair',
      'contact-lens-consultation'
    )
  ),
  name TEXT NOT NULL,
  duration_mins SMALLINT NOT NULL CHECK (duration_mins > 0),
  summary TEXT NOT NULL,
  in_store_only BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

INSERT INTO appointment_services (id, name, duration_mins, summary, in_store_only, is_active, sort_order) VALUES
  ('eye-checkup', 'Eye Checkup', 30, 'Comprehensive in-store vision testing and prescription assessment.', TRUE, TRUE, 1),
  ('eyewear-consultation', 'Eyewear Consultation', 25, 'Guided frame styling matched to face shape and daily comfort.', TRUE, TRUE, 2),
  ('frame-trial', 'In-Store Frame Trial', 20, 'Try on shortlisted SPEXSY frames side by side.', TRUE, TRUE, 3),
  ('lens-consultation', 'Lens Consultation', 20, 'Compare clear, anti-reflective, polarised, tinted, and photochromic lenses.', TRUE, TRUE, 4),
  ('fitting-adjustment', 'Frame Fitting & Adjustment', 15, 'Precision nose-pad tuning, temple balancing, and ultrasonic refresh.', TRUE, TRUE, 5),
  ('eyewear-repair', 'Eyewear Repair', 20, 'Hinge screw replacement, alignment assessment, and frame care evaluation.', TRUE, TRUE, 6),
  ('contact-lens-consultation', 'Contact Lens Consultation', 25, 'Guided contact lens fitting, material & replacement-schedule advice.', TRUE, TRUE, 7)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS store_slot_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id TEXT NOT NULL REFERENCES store_configurations(id) ON DELETE CASCADE,
  day_of_week SMALLINT CHECK (day_of_week BETWEEN 0 AND 6), -- NULL = applies to all open days
  time_slot TEXT NOT NULL,
  duration_mins SMALLINT NOT NULL DEFAULT 30 CHECK (duration_mins > 0),
  max_capacity SMALLINT NOT NULL DEFAULT 1 CHECK (max_capacity >= 1),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_store_slot_config UNIQUE NULLS NOT DISTINCT (store_id, day_of_week, time_slot)
);

CREATE TABLE IF NOT EXISTS store_blocked_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id TEXT NOT NULL REFERENCES store_configurations(id) ON DELETE CASCADE,
  blocked_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  reason TEXT,
  blocked_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_store_blocked_slot UNIQUE (store_id, blocked_date, time_slot)
);

-- -----------------------------------------------------------------------------
-- 2. Extend appointments & Add Status History
-- -----------------------------------------------------------------------------
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check;

ALTER TABLE appointments
  ADD COLUMN IF NOT EXISTS trial_frame_ids TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS rescheduled_from_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS no_show_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'fk_appointments_service' AND table_name = 'appointments'
  ) THEN
    ALTER TABLE appointments
      ADD CONSTRAINT fk_appointments_service
      FOREIGN KEY (service_id) REFERENCES appointment_services(id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS appointment_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  changed_by_customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  changed_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointment_history_apt ON appointment_status_history(appointment_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Concurrency-Safe Atomic Booking & Rescheduling RPCs
--    Uses transaction-scoped advisory locks per (store_id, date, time_slot)
--    so concurrent requests cannot exceed configured store_slot_configs.max_capacity.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.book_appointment_atomic(
  p_customer_id UUID,
  p_service_id TEXT,
  p_store_id TEXT,
  p_appointment_date DATE,
  p_time_slot TEXT,
  p_customer_name TEXT,
  p_mobile_number TEXT,
  p_email TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_trial_frame_ids TEXT[] DEFAULT '{}'::TEXT[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_dow SMALLINT;
  v_max_capacity SMALLINT;
  v_active_count INTEGER;
  v_is_closed BOOLEAN;
  v_is_blocked BOOLEAN;
  v_new_id UUID;
  v_ref TEXT;
BEGIN
  -- Serialize concurrent attempts for the exact store + date + slot
  PERFORM pg_advisory_xact_lock(hashtext(p_store_id || ':' || p_appointment_date::TEXT || ':' || p_time_slot));

  -- Verify store exists and is active
  IF NOT EXISTS (SELECT 1 FROM store_configurations WHERE id = p_store_id AND is_active = TRUE) THEN
    RAISE EXCEPTION 'Store % is not active or does not exist.', p_store_id;
  END IF;

  -- Check holidays / temporary closures
  SELECT EXISTS (
    SELECT 1 FROM store_holidays_and_closures
    WHERE store_id = p_store_id
      AND is_active = TRUE
      AND p_appointment_date BETWEEN closure_date AND COALESCE(end_date, closure_date)
  ) INTO v_is_closed;

  IF v_is_closed THEN
    RAISE EXCEPTION 'Store % is closed on %.', p_store_id, p_appointment_date;
  END IF;

  -- Check blocked slot
  SELECT EXISTS (
    SELECT 1 FROM store_blocked_slots
    WHERE store_id = p_store_id
      AND blocked_date = p_appointment_date
      AND time_slot = p_time_slot
  ) INTO v_is_blocked;

  IF v_is_blocked THEN
    RAISE EXCEPTION 'Slot % on % at % is blocked.', p_time_slot, p_appointment_date, p_store_id;
  END IF;

  -- Resolve configured slot capacity (day-specific overrides default NULL day_of_week; fallback 1)
  v_dow := EXTRACT(DOW FROM p_appointment_date)::SMALLINT;
  SELECT max_capacity INTO v_max_capacity
  FROM store_slot_configs
  WHERE store_id = p_store_id
    AND time_slot = p_time_slot
    AND is_active = TRUE
    AND (day_of_week = v_dow OR day_of_week IS NULL)
  ORDER BY day_of_week NULLS LAST
  LIMIT 1;

  v_max_capacity := COALESCE(v_max_capacity, 1);

  -- Count active (pending/confirmed) appointments in this slot
  SELECT COUNT(*) INTO v_active_count
  FROM appointments
  WHERE store_id = p_store_id
    AND appointment_date = p_appointment_date
    AND time_slot = p_time_slot
    AND status IN ('pending', 'confirmed');

  IF v_active_count >= v_max_capacity THEN
    RAISE EXCEPTION 'Slot capacity (%) reached for % on % at %.', v_max_capacity, p_time_slot, p_appointment_date, p_store_id;
  END IF;

  v_ref := 'SPX-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8));

  INSERT INTO appointments (
    reference_code, customer_id, service_id, store_id, appointment_date,
    time_slot, customer_name, mobile_number, email, notes, trial_frame_ids, status
  ) VALUES (
    v_ref, p_customer_id, p_service_id, p_store_id, p_appointment_date,
    p_time_slot, p_customer_name, p_mobile_number, p_email, p_notes, COALESCE(p_trial_frame_ids, '{}'::TEXT[]), 'pending'
  )
  RETURNING id INTO v_new_id;

  INSERT INTO appointment_status_history (appointment_id, previous_status, new_status, note, changed_by_customer_id)
  VALUES (v_new_id, NULL, 'pending', 'Appointment requested', p_customer_id);

  RETURN v_new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.book_appointment_atomic(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.book_appointment_atomic(UUID, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT[]) TO service_role;

-- Enable RLS immediately
ALTER TABLE appointment_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_slot_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_blocked_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_status_history ENABLE ROW LEVEL SECURITY;
