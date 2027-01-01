-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 032_appointment_proposed_reschedule.sql
-- Purpose: Add proposed_date, proposed_time_slot, and full lifecycle status
--          support (including reschedule_proposed, checked_in, declined) on
--          public.appointments. Additive, forward-only migration.
-- =============================================================================

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS proposed_date DATE,
  ADD COLUMN IF NOT EXISTS proposed_time_slot TEXT;

ALTER TABLE public.appointments
  DROP CONSTRAINT IF EXISTS appointments_status_check;

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (
    status IN (
      'pending',
      'confirmed',
      'reschedule_proposed',
      'checked_in',
      'completed',
      'declined',
      'cancelled',
      'no_show'
    )
  );
