-- One source for the public selector, staff calendar, bookings and reschedules.
CREATE OR REPLACE FUNCTION public.branch_slots(p_store text,p_day date)
RETURNS TABLE(label text,capacity integer,remaining integer,reason text)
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
  SELECT DISTINCT ON (time_slot) time_slot,max_capacity,is_active
  FROM store_slot_configs WHERE store_id=p_store AND
    (day_of_week IS NULL OR day_of_week=extract(dow FROM p_day))
  ORDER BY time_slot, day_of_week NULLS LAST
), candidates AS (
  SELECT time_slot,max_capacity::integer FROM configured WHERE is_active
  UNION ALL
  SELECT t,1 FROM unnest(ARRAY['10:30 AM','11:00 AM','11:30 AM','12:30 PM','02:30 PM',
    '03:30 PM','04:30 PM','05:30 PM','06:30 PM']) t WHERE NOT EXISTS (SELECT FROM configured)
), availability AS (
  SELECT time_slot, max_capacity,
    greatest(0,max_capacity-(SELECT count(*)::int FROM appointments a WHERE a.store_id=p_store
      AND a.appointment_date=p_day AND a.time_slot=candidates.time_slot
      AND a.status IN ('pending','confirmed','checked_in'))) AS free,
    CASE WHEN closed THEN 'Store closed on selected date'
      WHEN EXISTS (SELECT FROM store_blocked_slots b WHERE b.store_id=p_store AND
        b.blocked_date=p_day AND b.time_slot=candidates.time_slot) THEN 'Slot blocked by studio'
      WHEN p_day + time_slot::time <= now() AT TIME ZONE 'Asia/Kolkata' THEN 'Time has passed'
    END AS blocked
  FROM candidates CROSS JOIN hours WHERE time_slot::time >= opens AND time_slot::time < closes
)
SELECT time_slot,max_capacity,CASE WHEN blocked IS NULL THEN free ELSE 0 END,
  coalesce(blocked,CASE WHEN free=0 THEN 'Fully booked' END)
FROM availability ORDER BY time_slot::time;
$$;
REVOKE ALL ON FUNCTION public.branch_slots(text,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.branch_slots(text,date) TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_branch_slot() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status NOT IN ('pending','confirmed','checked_in') THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.status IN ('pending','confirmed','checked_in')
     AND (OLD.store_id,OLD.appointment_date,OLD.time_slot) =
         (NEW.store_id,NEW.appointment_date,NEW.time_slot) THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(NEW.store_id || ':' || NEW.appointment_date::text || ':' || NEW.time_slot));
  IF NOT EXISTS (SELECT FROM public.branch_slots(NEW.store_id,NEW.appointment_date)
                 WHERE label=NEW.time_slot AND remaining>0) THEN
    RAISE EXCEPTION 'Studio slot unavailable' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_branch_slot() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS enforce_studio_slot ON public.appointments;
CREATE TRIGGER enforce_studio_slot BEFORE INSERT OR UPDATE OF store_id,appointment_date,time_slot,status
  ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.enforce_branch_slot();

-- Do not rewrite existing business settings. Protect future settings changes.
ALTER TABLE public.store_delivery_configs ADD CONSTRAINT standard_radius_limit CHECK (radius_km <= 4) NOT VALID;
ALTER TABLE public.store_configurations ADD CONSTRAINT local_radius_limit CHECK (delivery_radius_km <= 4) NOT VALID;
