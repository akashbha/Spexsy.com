-- Forward-only migration 025:
-- Finalize frame_requests data model: variant_id, customer_visible_message,
-- assigned_staff_id, idempotency_key, and persistent frame_request_status_history.

ALTER TABLE frame_requests
  ADD COLUMN IF NOT EXISTS variant_id TEXT,
  ADD COLUMN IF NOT EXISTS customer_visible_message TEXT,
  ADD COLUMN IF NOT EXISTS assigned_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_frame_requests_customer_idem
  ON frame_requests (customer_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS frame_request_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  frame_request_id UUID NOT NULL REFERENCES frame_requests(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  actor_kind TEXT NOT NULL CHECK (actor_kind IN ('customer', 'staff')),
  actor_id TEXT NOT NULL,
  store_id TEXT NOT NULL,
  customer_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_frame_request_status_history_req
  ON frame_request_status_history (frame_request_id, created_at ASC);

ALTER TABLE frame_request_status_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE frame_request_status_history FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE frame_request_status_history TO service_role;
