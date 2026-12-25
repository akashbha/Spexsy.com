-- Phase 4.4C.4: Identity & Session Schema Compatibility
-- Forward-only migration (preserves 001-013)

-- 1. Allow customers authenticated via email OTP or Google to exist without a mobile number
-- (PostgreSQL UNIQUE constraint permits multiple NULLs while keeping non-null numbers unique)
ALTER TABLE public.customers
  ALTER COLUMN mobile_number DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_auth_user_id_unique
  ON public.customers (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_users_auth_user_id_unique
  ON public.staff_users (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

-- 2. Create auth_sessions table for server-managed customer & staff sessions
CREATE TABLE IF NOT EXISTS auth_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type TEXT NOT NULL CHECK (subject_type IN ('customer', 'staff')),
  subject_id UUID NOT NULL,
  auth_user_id UUID,
  aal TEXT NOT NULL DEFAULT 'aal1' CHECK (aal IN ('aal1', 'aal2')),
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_token_hash
  ON public.auth_sessions (token_hash);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_subject
  ON public.auth_sessions (subject_type, subject_id);

ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role manage auth_sessions" ON auth_sessions;
CREATE POLICY "Service role manage auth_sessions"
  ON auth_sessions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
