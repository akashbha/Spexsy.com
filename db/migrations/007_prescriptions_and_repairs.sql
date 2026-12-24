-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 007_prescriptions_and_repairs.sql
-- Purpose: Private Prescription Vault, Eye Examination Records, Access Audit
--          Logs, and 5-Stage Eyewear Repair Workshop Tracking.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Prescriptions (Private Storage Object References Only — Never Public URLs)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  storage_bucket TEXT NOT NULL DEFAULT 'spexsy-prescriptions-private',
  storage_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  file_mime TEXT NOT NULL CHECK (file_mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  file_size_bytes INTEGER NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  issue_date DATE,
  expiry_date DATE,
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'reviewed', 'expired', 'archived')),
  customer_notes TEXT,
  staff_review_note TEXT,
  reviewed_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_rx_dates CHECK (expiry_date IS NULL OR issue_date IS NULL OR expiry_date >= issue_date)
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_customer ON prescriptions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_store_status ON prescriptions(store_id, status);

-- Minimal in-store eye examination summary linked to appointment & optometrist
CREATE TABLE IF NOT EXISTS eye_examination_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  optometrist_staff_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE RESTRICT,
  examined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  od_sphere NUMERIC(5, 2),
  od_cylinder NUMERIC(5, 2),
  od_axis SMALLINT CHECK (od_axis IS NULL OR od_axis BETWEEN 0 AND 180),
  od_add NUMERIC(4, 2),
  os_sphere NUMERIC(5, 2),
  os_cylinder NUMERIC(5, 2),
  os_axis SMALLINT CHECK (os_axis IS NULL OR os_axis BETWEEN 0 AND 180),
  os_add NUMERIC(4, 2),
  pd_mm NUMERIC(4, 1) CHECK (pd_mm IS NULL OR pd_mm BETWEEN 40.0 AND 85.0),
  clinical_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_eye_exams_customer ON eye_examination_records(customer_id, examined_at DESC);

-- Immutable audit trail for every staff prescription access / signed-URL generation
CREATE TABLE IF NOT EXISTS prescription_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id UUID NOT NULL REFERENCES prescriptions(id) ON DELETE RESTRICT,
  accessed_by_staff_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE RESTRICT,
  access_reason TEXT NOT NULL,
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rx_access_logs_rx ON prescription_access_logs(prescription_id, accessed_at DESC);

-- -----------------------------------------------------------------------------
-- 2. Eyewear Repairs & 5-Stage Workshop History
--    Matches frontend RepairStage: Received, Inspecting, In Repair,
--    Ready for Pickup, Collected (+ Cancelled).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS repairs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  store_id TEXT NOT NULL REFERENCES store_configurations(id),
  frame_model TEXT NOT NULL,
  issue_description TEXT NOT NULL,
  photo_storage_path TEXT,
  photo_file_name TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (
    status IN ('received', 'inspecting', 'in_repair', 'ready_for_pickup', 'collected', 'cancelled')
  ),
  staff_note TEXT,
  collection_instructions TEXT,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_repairs_customer ON repairs(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repairs_store_status ON repairs(store_id, status);

CREATE TABLE IF NOT EXISTS repair_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_id UUID NOT NULL REFERENCES repairs(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (
    stage IN ('received', 'inspecting', 'in_repair', 'ready_for_pickup', 'collected', 'cancelled')
  ),
  note TEXT NOT NULL,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_by_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_repair_history_repair ON repair_stage_history(repair_id, created_at DESC);

-- Enable RLS immediately
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE eye_examination_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescription_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE repairs ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_stage_history ENABLE ROW LEVEL SECURITY;
