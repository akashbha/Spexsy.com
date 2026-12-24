-- =============================================================================
-- SPEXSY — Beyond Vision
-- Migration: 002_identity_and_staff.sql
-- Purpose: Customer Auth & DPDP Consent, Multi-Store Staff RBAC, and
--          Non-Recursive Security Helper Functions.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend customers for Supabase Auth, Account Status, and Lifecycle
-- -----------------------------------------------------------------------------
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active'
    CHECK (account_status IN ('active', 'suspended', 'deletion_requested', 'deleted')),
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints
      WHERE constraint_name = 'fk_customers_auth_user' AND table_name = 'customers'
    ) THEN
      ALTER TABLE customers
        ADD CONSTRAINT fk_customers_auth_user
        FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
    END IF;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 2. Customer DPDP Consent Records & Deletion Requests
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL CHECK (
    consent_type IN (
      'privacy_policy',
      'terms_of_service',
      'sms_updates',
      'email_updates',
      'whatsapp_updates',
      'prescription_processing',
      'geolocation_delivery'
    )
  ),
  policy_version TEXT NOT NULL DEFAULT 'v1.0',
  granted BOOLEAN NOT NULL,
  source_channel TEXT NOT NULL DEFAULT 'web',
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customer_consents_customer ON customer_consents(customer_id, consent_type, created_at DESC);

CREATE TABLE IF NOT EXISTS account_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'under_review', 'completed', 'rejected')),
  reviewed_by_staff_id UUID,
  resolution_note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_deletion_requests_status ON account_deletion_requests(status, requested_at DESC);

-- -----------------------------------------------------------------------------
-- 3. Staff Roles, Staff Profiles & Multi-Store Assignments
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_roles (
  id TEXT PRIMARY KEY CHECK (
    id IN ('admin', 'store_manager', 'optometrist', 'workshop_specialist', 'store_associate')
  ),
  display_name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  can_manage_staff BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_reward_config BOOLEAN NOT NULL DEFAULT FALSE,
  can_approve_coin_adjustments BOOLEAN NOT NULL DEFAULT FALSE,
  can_review_prescriptions BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_repairs BOOLEAN NOT NULL DEFAULT FALSE,
  can_redeem_vouchers BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_appointments BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_all_stores BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO staff_roles (
  id, display_name, description,
  can_manage_staff, can_manage_reward_config, can_approve_coin_adjustments,
  can_review_prescriptions, can_manage_repairs, can_redeem_vouchers,
  can_manage_appointments, can_view_all_stores
) VALUES
  ('admin', 'Administrator', 'Full multi-store operations, configuration, and staff governance.', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE),
  ('store_manager', 'Store Manager', 'Full operational control for assigned Bengaluru studio(s).', FALSE, FALSE, TRUE, TRUE, TRUE, TRUE, TRUE, FALSE),
  ('optometrist', 'Optometrist', 'Clinical eye checkups, prescription verification, and contact lens consults.', FALSE, FALSE, FALSE, TRUE, FALSE, FALSE, TRUE, FALSE),
  ('workshop_specialist', 'Workshop Specialist', 'Eyewear repair intake, stage progression, and fitting adjustments.', FALSE, FALSE, FALSE, FALSE, TRUE, FALSE, FALSE, FALSE),
  ('store_associate', 'Store Associate', 'Front-desk appointments, frame/contact-lens requests, and voucher verification.', FALSE, FALSE, FALSE, FALSE, FALSE, TRUE, TRUE, FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS staff_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  staff_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role_id TEXT NOT NULL REFERENCES staff_roles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deactivated_at TIMESTAMPTZ
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.table_constraints
      WHERE constraint_name = 'fk_staff_users_auth_user' AND table_name = 'staff_users'
    ) THEN
      ALTER TABLE staff_users
        ADD CONSTRAINT fk_staff_users_auth_user
        FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
    END IF;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS staff_store_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  store_id TEXT NOT NULL REFERENCES store_configurations(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_by_staff_id UUID REFERENCES staff_users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_staff_store_assignment UNIQUE (staff_id, store_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_store_assignments_staff ON staff_store_assignments(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_store_assignments_store ON staff_store_assignments(store_id);

CREATE TABLE IF NOT EXISTS staff_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES staff_users(id) ON DELETE RESTRICT,
  store_id TEXT REFERENCES store_configurations(id),
  activity_type TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_activity_staff ON staff_activity_logs(staff_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. Non-Recursive Security Helper Functions (SECURITY DEFINER, pinned search_path)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_customer_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT id
  FROM public.customers
  WHERE auth_user_id = auth.uid()
    AND account_status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_staff_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT id
  FROM public.staff_users
  WHERE auth_user_id = auth.uid()
    AND is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_active_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users su
    JOIN public.staff_roles sr ON sr.id = su.role_id
    WHERE su.auth_user_id = auth.uid()
      AND su.is_active = TRUE
      AND (su.is_super_admin = TRUE OR sr.id = 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.staff_has_store_access(p_store_id TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users su
    JOIN public.staff_roles sr ON sr.id = su.role_id
    LEFT JOIN public.staff_store_assignments ssa
      ON ssa.staff_id = su.id AND ssa.store_id = p_store_id
    WHERE su.auth_user_id = auth.uid()
      AND su.is_active = TRUE
      AND (
        su.is_super_admin = TRUE
        OR sr.can_view_all_stores = TRUE
        OR ssa.id IS NOT NULL
      )
  );
$$;

REVOKE ALL ON FUNCTION public.current_customer_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_staff_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_staff() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_staff_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.staff_has_store_access(TEXT) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.current_customer_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_staff_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.staff_has_store_access(TEXT) TO authenticated;

-- Protect all new tables immediately with RLS
ALTER TABLE customer_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_store_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_activity_logs ENABLE ROW LEVEL SECURITY;
