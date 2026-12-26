-- Forward-only migration 021: Repair workflow persistence (staff notes, collection instructions, status history)
-- Requires explicit approval before applying to spexsy-dev or spexsy-prod.

ALTER TABLE IF EXISTS repair_requests
  ADD COLUMN IF NOT EXISTS staff_note TEXT,
  ADD COLUMN IF NOT EXISTS collection_instructions TEXT;

CREATE TABLE IF NOT EXISTS repair_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_id TEXT NOT NULL REFERENCES repair_requests(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  updated_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_repair_status_history_repair_id
  ON repair_status_history(repair_id, created_at DESC);

ALTER TABLE repair_status_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'repair_status_history' AND policyname = 'service_role_all_repair_status_history'
  ) THEN
    CREATE POLICY service_role_all_repair_status_history
      ON repair_status_history
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

GRANT ALL ON TABLE repair_status_history TO service_role;
