-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 033_atomic_slot_calendar.sql
-- Purpose:
--   1. Include 'reschedule_proposed' in active slot occupancy for branch_slots
--      and enforce_branch_slot so proposed-reschedule bookings retain their slot.
--   2. Provide atomic transactional update_studio_slot_calendar RPC for
--      capacity, operating hours, blocked slots, holidays, and closures with
--      full conflict and capacity-reduction protection.
-- Forward-only additive migration. Do not modify 001-032.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.branch_slots(p_store text, p_day date)
RETURNS TABLE(label text, capacity integer, remaining integer, reason text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
WITH hours AS (
  SELECT coalesce(h.opens_at, CASE WHEN s.id='spexsy-kengeri' THEN time '11:00' ELSE time '10:30' END) AS opens,
    coalesce(h.closes_at, CASE WHEN s.id='spexsy-kengeri' THEN time '21:30' ELSE time '21:00' END) AS closes,
    coalesce(h.is_closed,false) OR EXISTS (
      SELECT FROM store_holidays_and_closures c WHERE c.store_id=s.id AND c.is_active
      AND p_day BETWEEN c.closure_date AND coalesce(c.end_date,c.closure_date)
    ) AS closed
  FROM store_configurations s LEFT JOIN store_operating_hours h
    ON h.store_id=s.id AND h.day_of_week=extract(dow FROM p_day)
  WHERE s.id=p_store AND s.is_active
), configured AS (
  SELECT DISTINCT ON (time_slot) time_slot, max_capacity, is_active
  FROM store_slot_configs WHERE store_id=p_store AND
    (day_of_week IS NULL OR day_of_week=extract(dow FROM p_day))
  ORDER BY time_slot, day_of_week NULLS LAST
), candidates AS (
  SELECT time_slot, max_capacity::integer FROM configured WHERE is_active
  UNION ALL
  SELECT t, 1 FROM unnest(ARRAY['10:30 AM','11:00 AM','11:30 AM','12:30 PM','02:30 PM',
    '03:30 PM','04:30 PM','05:30 PM','06:30 PM']) t WHERE NOT EXISTS (SELECT FROM configured)
), availability AS (
  SELECT time_slot, max_capacity,
    greatest(0, max_capacity - (
      SELECT count(*)::int FROM appointments a
      WHERE a.store_id=p_store
        AND a.appointment_date=p_day
        AND a.time_slot=candidates.time_slot
        AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in')
    )) AS free,
    CASE WHEN closed THEN 'Store closed on selected date'
      WHEN EXISTS (SELECT FROM store_blocked_slots b WHERE b.store_id=p_store AND
        b.blocked_date=p_day AND b.time_slot=candidates.time_slot) THEN 'Slot blocked by studio'
      WHEN p_day + time_slot::time <= now() AT TIME ZONE 'Asia/Kolkata' THEN 'Time has passed'
    END AS blocked
  FROM candidates CROSS JOIN hours WHERE time_slot::time >= opens AND time_slot::time < closes
)
SELECT time_slot, max_capacity, CASE WHEN blocked IS NULL THEN free ELSE 0 END,
  coalesce(blocked, CASE WHEN free=0 THEN 'Fully booked' END)
FROM availability ORDER BY time_slot::time;
$$;
REVOKE ALL ON FUNCTION public.branch_slots(text, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.branch_slots(text, date) TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_branch_slot() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status NOT IN ('pending','confirmed','reschedule_proposed','checked_in') THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.status IN ('pending','confirmed','reschedule_proposed','checked_in')
     AND (OLD.store_id,OLD.appointment_date,OLD.time_slot) =
         (NEW.store_id,NEW.appointment_date,NEW.time_slot) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('slot_calendar:' || NEW.store_id));
  PERFORM pg_advisory_xact_lock(hashtext(NEW.store_id || ':' || NEW.appointment_date::text || ':' || NEW.time_slot));
  IF NOT EXISTS (SELECT FROM public.branch_slots(NEW.store_id,NEW.appointment_date)
                 WHERE label=NEW.time_slot AND remaining>0) THEN
    RAISE EXCEPTION 'Studio slot unavailable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_branch_slot() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_studio_slot_calendar(
  p_store_id text,
  p_staff_id uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_confirm boolean := coalesce((p_payload->>'confirmActiveConflicts')::boolean, false);
  v_default_cap integer;
  v_interval integer;
  v_prev_cap integer;
  v_rule jsonb;
  v_dow integer;
  v_closed boolean;
  v_opens time;
  v_closes time;
  v_conflicts integer;
  v_over_cap record;
  v_block jsonb;
  v_holiday jsonb;
  v_closure jsonb;
  v_override record;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM store_configurations WHERE id = p_store_id) THEN
    RAISE EXCEPTION 'Studio not found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('slot_calendar:' || p_store_id));

  -- 1. Validate capacity reduction against active future bookings (never allowed even with confirm)
  IF p_payload ? 'defaultCapacity' THEN
    v_default_cap := (p_payload->>'defaultCapacity')::integer;
    SELECT count(*) INTO v_conflicts FROM store_slot_configs WHERE store_id = p_store_id AND day_of_week IS NULL;
    SELECT a.appointment_date, a.time_slot, count(*)::int AS cnt
      INTO v_over_cap
      FROM appointments a
      WHERE a.store_id = p_store_id
        AND a.appointment_date >= v_today
        AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in')
      GROUP BY a.appointment_date, a.time_slot
      HAVING count(*) > v_default_cap
      LIMIT 1;
    IF FOUND THEN
      RAISE EXCEPTION 'Cannot reduce capacity for % on % below % active booking(s).',
        v_over_cap.time_slot, v_over_cap.appointment_date, v_over_cap.cnt
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF p_payload ? 'slotCapacityOverrides' THEN
    IF NOT EXISTS (SELECT 1 FROM store_slot_configs WHERE store_id = p_store_id AND day_of_week IS NULL) THEN
      INSERT INTO store_slot_configs (id, store_id, day_of_week, time_slot, duration_mins, max_capacity, is_active)
      SELECT gen_random_uuid(), p_store_id, NULL, t, 30, 1, true
      FROM unnest(ARRAY['10:30 AM','11:00 AM','11:30 AM','12:30 PM','02:30 PM','03:30 PM','04:30 PM','05:30 PM','06:30 PM']) t
      ON CONFLICT (store_id, day_of_week, time_slot) DO NOTHING;
    END IF;
    FOR v_override IN SELECT key, value::text::integer AS cap FROM jsonb_each(p_payload->'slotCapacityOverrides')
    LOOP
      IF position('|' IN v_override.key) > 0 THEN
        RAISE EXCEPTION 'Date-specific capacity overrides are not supported by the database schema.' USING ERRCODE = '22023';
      END IF;
      SELECT a.appointment_date, a.time_slot, count(*)::int AS cnt
        INTO v_over_cap
        FROM appointments a
        WHERE a.store_id = p_store_id
          AND a.appointment_date >= v_today
          AND a.time_slot = v_override.key
          AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in')
        GROUP BY a.appointment_date, a.time_slot
        HAVING count(*) > v_override.cap
        LIMIT 1;
      IF FOUND THEN
        RAISE EXCEPTION 'Cannot reduce capacity for % on % below % active booking(s).',
          v_over_cap.time_slot, v_over_cap.appointment_date, v_over_cap.cnt
          USING ERRCODE = '23514';
      END IF;
    END LOOP;
  END IF;

  -- 2. Validate operating hours conflicts before any writes
  IF p_payload ? 'operatingHours' THEN
    FOR v_rule IN SELECT * FROM jsonb_array_elements(p_payload->'operatingHours')
    LOOP
      v_dow := (v_rule->>'dayOfWeek')::integer;
      v_closed := coalesce((v_rule->>'isClosed')::boolean, false);
      IF NOT v_closed THEN
        v_opens := (v_rule->>'opensAt')::time;
        v_closes := (v_rule->>'closesAt')::time;
        IF v_closes <= v_opens THEN
          RAISE EXCEPTION 'Closing time must be after opening time.' USING ERRCODE = '22023';
        END IF;
        SELECT count(*)::int INTO v_conflicts
          FROM appointments a
          WHERE a.store_id = p_store_id
            AND a.appointment_date >= v_today
            AND extract(dow FROM a.appointment_date)::integer = v_dow
            AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in')
            AND (a.time_slot::time < v_opens OR a.time_slot::time >= v_closes);
        IF v_conflicts > 0 AND NOT v_confirm THEN
          RAISE EXCEPTION 'ACTIVE_BOOKING_CONFLICT: Shortening operating hours affects % active upcoming appointment(s). Confirm to proceed without cancelling existing bookings.', v_conflicts
            USING ERRCODE = 'P0001';
        END IF;
      ELSE
        SELECT count(*)::int INTO v_conflicts
          FROM appointments a
          WHERE a.store_id = p_store_id
            AND a.appointment_date >= v_today
            AND extract(dow FROM a.appointment_date)::integer = v_dow
            AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in');
        IF v_conflicts > 0 AND NOT v_confirm THEN
          RAISE EXCEPTION 'ACTIVE_BOOKING_CONFLICT: Closing this weekday affects % active upcoming appointment(s). Confirm to proceed without cancelling existing bookings.', v_conflicts
            USING ERRCODE = 'P0001';
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- 3. Validate blockSlot / addHoliday / addClosure conflicts before any writes
  IF p_payload ? 'blockSlot' THEN
    v_block := p_payload->'blockSlot';
    SELECT count(*)::int INTO v_conflicts
      FROM appointments a
      WHERE a.store_id = p_store_id
        AND a.appointment_date = (v_block->>'dateIst')::date
        AND a.time_slot = (v_block->>'timeSlot')
        AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in');
    IF v_conflicts > 0 AND NOT v_confirm THEN
      RAISE EXCEPTION 'ACTIVE_BOOKING_CONFLICT: Slot % on % has % active booking(s). Confirm to block new bookings without cancelling existing ones.',
        (v_block->>'timeSlot'), (v_block->>'dateIst'), v_conflicts
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF p_payload ? 'addHoliday' THEN
    v_holiday := p_payload->'addHoliday';
    SELECT count(*)::int INTO v_conflicts
      FROM appointments a
      WHERE a.store_id = p_store_id
        AND a.appointment_date = (v_holiday->>'dateIst')::date
        AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in');
    IF v_conflicts > 0 AND NOT v_confirm THEN
      RAISE EXCEPTION 'ACTIVE_BOOKING_CONFLICT: Date % has % active appointment(s). Confirm holiday without silently cancelling existing bookings.',
        (v_holiday->>'dateIst'), v_conflicts
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF p_payload ? 'addClosure' THEN
    v_closure := p_payload->'addClosure';
    IF (v_closure->>'endDateIst')::date < (v_closure->>'startDateIst')::date THEN
      RAISE EXCEPTION 'Closure end date must be on or after start date.' USING ERRCODE = '22023';
    END IF;
    SELECT count(*)::int INTO v_conflicts
      FROM appointments a
      WHERE a.store_id = p_store_id
        AND a.appointment_date BETWEEN (v_closure->>'startDateIst')::date AND (v_closure->>'endDateIst')::date
        AND a.status IN ('pending','confirmed','reschedule_proposed','checked_in');
    IF v_conflicts > 0 AND NOT v_confirm THEN
      RAISE EXCEPTION 'ACTIVE_BOOKING_CONFLICT: Closure range % to % has % active appointment(s). Confirm closure without silently cancelling existing bookings.',
        (v_closure->>'startDateIst'), (v_closure->>'endDateIst'), v_conflicts
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  -- 4. Apply all validated writes atomically
  IF p_payload ? 'defaultCapacity' OR p_payload ? 'slotIntervalMins' THEN
    v_interval := coalesce((p_payload->>'slotIntervalMins')::integer, 30);
    IF NOT EXISTS (SELECT 1 FROM store_slot_configs WHERE store_id = p_store_id) THEN
      INSERT INTO store_slot_configs (id, store_id, day_of_week, time_slot, duration_mins, max_capacity, is_active)
      SELECT gen_random_uuid(), p_store_id, NULL, t, v_interval, coalesce(v_default_cap, 1), true
      FROM unnest(ARRAY['10:30 AM','11:00 AM','11:30 AM','12:30 PM','02:30 PM','03:30 PM','04:30 PM','05:30 PM','06:30 PM']) t
      ON CONFLICT (store_id, day_of_week, time_slot) DO NOTHING;
    ELSE
      SELECT mode() WITHIN GROUP (ORDER BY max_capacity) INTO v_prev_cap FROM store_slot_configs
        WHERE store_id = p_store_id;
      UPDATE store_slot_configs
      SET max_capacity = CASE WHEN v_default_cap IS NOT NULL AND max_capacity = v_prev_cap THEN v_default_cap ELSE max_capacity END,
          duration_mins = CASE WHEN p_payload ? 'slotIntervalMins' THEN v_interval ELSE duration_mins END
      WHERE store_id = p_store_id;
    END IF;
  END IF;

  IF p_payload ? 'slotCapacityOverrides' THEN
    IF NOT EXISTS (SELECT 1 FROM store_slot_configs WHERE store_id = p_store_id) THEN
      INSERT INTO store_slot_configs (id, store_id, day_of_week, time_slot, duration_mins, max_capacity, is_active)
      SELECT gen_random_uuid(), p_store_id, NULL, t, 30, 1, true
      FROM unnest(ARRAY['10:30 AM','11:00 AM','11:30 AM','12:30 PM','02:30 PM','03:30 PM','04:30 PM','05:30 PM','06:30 PM']) t
      ON CONFLICT (store_id, day_of_week, time_slot) DO NOTHING;
    END IF;
    FOR v_override IN SELECT key, value::text::integer AS cap FROM jsonb_each(p_payload->'slotCapacityOverrides')
    LOOP
      IF EXISTS (SELECT 1 FROM store_slot_configs WHERE store_id = p_store_id AND time_slot = v_override.key AND day_of_week IS NOT NULL) THEN
        UPDATE store_slot_configs
        SET max_capacity = greatest(1, v_override.cap), is_active = (v_override.cap > 0)
        WHERE store_id = p_store_id AND time_slot = v_override.key AND day_of_week IS NOT NULL;
      ELSE
        INSERT INTO store_slot_configs (id, store_id, day_of_week, time_slot, duration_mins, max_capacity, is_active)
        VALUES (gen_random_uuid(), p_store_id, NULL, v_override.key, 30, greatest(1, v_override.cap), v_override.cap > 0)
        ON CONFLICT (store_id, day_of_week, time_slot) DO UPDATE
        SET max_capacity = greatest(1, EXCLUDED.max_capacity), is_active = EXCLUDED.is_active;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'operatingHours' THEN
    FOR v_rule IN SELECT * FROM jsonb_array_elements(p_payload->'operatingHours')
    LOOP
      v_dow := (v_rule->>'dayOfWeek')::integer;
      v_closed := coalesce((v_rule->>'isClosed')::boolean, false);
      INSERT INTO store_operating_hours (id, store_id, day_of_week, opens_at, closes_at, is_closed)
      VALUES (
        gen_random_uuid(), p_store_id, v_dow,
        CASE WHEN v_closed THEN NULL ELSE (v_rule->>'opensAt')::time END,
        CASE WHEN v_closed THEN NULL ELSE (v_rule->>'closesAt')::time END,
        v_closed
      )
      ON CONFLICT (store_id, day_of_week) DO UPDATE
      SET opens_at = EXCLUDED.opens_at, closes_at = EXCLUDED.closes_at, is_closed = EXCLUDED.is_closed;
    END LOOP;
  END IF;

  IF p_payload ? 'blockSlot' THEN
    v_block := p_payload->'blockSlot';
    INSERT INTO store_blocked_slots (id, store_id, blocked_date, time_slot, reason, blocked_by_staff_id)
    VALUES (gen_random_uuid(), p_store_id, (v_block->>'dateIst')::date, v_block->>'timeSlot', v_block->>'reason', p_staff_id)
    ON CONFLICT (store_id, blocked_date, time_slot) DO NOTHING;
  END IF;

  IF p_payload ? 'unblockSlotId' THEN
    DELETE FROM store_blocked_slots WHERE id = (p_payload->>'unblockSlotId')::uuid AND store_id = p_store_id;
  END IF;

  IF p_payload ? 'addHoliday' THEN
    v_holiday := p_payload->'addHoliday';
    INSERT INTO store_holidays_and_closures (id, store_id, closure_date, end_date, closure_type, reason, is_active, created_by_staff_id)
    VALUES (gen_random_uuid(), p_store_id, (v_holiday->>'dateIst')::date, (v_holiday->>'dateIst')::date, 'holiday', v_holiday->>'reason', true, p_staff_id);
  END IF;

  IF p_payload ? 'removeHolidayId' THEN
    DELETE FROM store_holidays_and_closures WHERE id = (p_payload->>'removeHolidayId')::uuid AND store_id = p_store_id;
  END IF;

  IF p_payload ? 'addClosure' THEN
    v_closure := p_payload->'addClosure';
    INSERT INTO store_holidays_and_closures (id, store_id, closure_date, end_date, closure_type, reason, is_active, created_by_staff_id)
    VALUES (gen_random_uuid(), p_store_id, (v_closure->>'startDateIst')::date, (v_closure->>'endDateIst')::date, 'temporary_closure', v_closure->>'reason', true, p_staff_id);
  END IF;

  IF p_payload ? 'removeClosureId' THEN
    DELETE FROM store_holidays_and_closures WHERE id = (p_payload->>'removeClosureId')::uuid AND store_id = p_store_id;
  END IF;

  INSERT INTO staff_activity_logs (staff_id, store_id, activity_type, summary, metadata)
  VALUES (p_staff_id, p_store_id, 'SLOT_CALENDAR_UPDATED', 'Updated slot & calendar configuration for ' || p_store_id, jsonb_build_object('storeId', p_store_id));

  RETURN jsonb_build_object('ok', true, 'storeId', p_store_id);
END;
$$;
REVOKE ALL ON FUNCTION public.update_studio_slot_calendar(text, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_studio_slot_calendar(text, uuid, jsonb) TO service_role;

-- Align book_appointment_atomic lock acquisition order (studio calendar lock -> slot lock)
-- and active occupancy statuses with enforce_branch_slot and update_studio_slot_calendar.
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
  -- Acquire studio calendar lock BEFORE slot lock (matches enforce_branch_slot & update_studio_slot_calendar)
  PERFORM pg_advisory_xact_lock(hashtext('slot_calendar:' || p_store_id));
  PERFORM pg_advisory_xact_lock(hashtext(p_store_id || ':' || p_appointment_date::TEXT || ':' || p_time_slot));

  IF NOT EXISTS (SELECT 1 FROM store_configurations WHERE id = p_store_id AND is_active = TRUE) THEN
    RAISE EXCEPTION 'Store % is not active or does not exist.', p_store_id;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM store_holidays_and_closures
    WHERE store_id = p_store_id
      AND is_active = TRUE
      AND p_appointment_date BETWEEN closure_date AND COALESCE(end_date, closure_date)
  ) INTO v_is_closed;

  IF v_is_closed THEN
    RAISE EXCEPTION 'Store % is closed on %.', p_store_id, p_appointment_date;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM store_blocked_slots
    WHERE store_id = p_store_id
      AND blocked_date = p_appointment_date
      AND time_slot = p_time_slot
  ) INTO v_is_blocked;

  IF v_is_blocked THEN
    RAISE EXCEPTION 'Slot % on % at % is blocked.', p_time_slot, p_appointment_date, p_store_id;
  END IF;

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

  SELECT COUNT(*) INTO v_active_count
  FROM appointments
  WHERE store_id = p_store_id
    AND appointment_date = p_appointment_date
    AND time_slot = p_time_slot
    AND status IN ('pending', 'confirmed', 'reschedule_proposed', 'checked_in');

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
