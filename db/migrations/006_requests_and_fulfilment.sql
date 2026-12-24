-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 006_requests_and_fulfilment.sql
-- Purpose: Extend Frame Requests, Contact Lens Requests, Delivery Eligibility,
--          and Immutable Request Status History.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend frame_requests & Add Status History
-- -----------------------------------------------------------------------------
ALTER TABLE frame_requests
  ADD COLUMN IF NOT EXISTS reference_image_mime TEXT,
  ADD COLUMN IF NOT EXISTS reference_image_bytes INTEGER CHECK (reference_image_bytes IS NULL OR reference_image_bytes > 0),
  ADD COLUMN IF NOT EXISTS updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS frame_request_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  frame_request_id UUID NOT NULL REFERENCES frame_requests(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT NOT NULL,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_by_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_frame_request_history ON frame_request_status_history(frame_request_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Extend contact_lens_requests & Add Status History
--    Note: delivery_radius_applied_km records the store radius used at request
--    time (3 km in 001 vs 5 km in current storesData.ts — pending confirmation).
-- -----------------------------------------------------------------------------
ALTER TABLE contact_lens_requests
  ADD COLUMN IF NOT EXISTS prescription_file_name TEXT,
  ADD COLUMN IF NOT EXISTS prescription_mime TEXT,
  ADD COLUMN IF NOT EXISTS prescription_bytes INTEGER CHECK (prescription_bytes IS NULL OR prescription_bytes > 0),
  ADD COLUMN IF NOT EXISTS delivery_radius_applied_km NUMERIC(5, 2),
  ADD COLUMN IF NOT EXISTS calculated_distance_km NUMERIC(6, 2),
  ADD COLUMN IF NOT EXISTS updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS contact_lens_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_lens_request_id UUID NOT NULL REFERENCES contact_lens_requests(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT NOT NULL,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_by_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cl_request_history ON contact_lens_status_history(contact_lens_request_id, created_at DESC);

-- Enable RLS immediately
ALTER TABLE contact_lens_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE fulfilment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE frame_request_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_lens_status_history ENABLE ROW LEVEL SECURITY;
