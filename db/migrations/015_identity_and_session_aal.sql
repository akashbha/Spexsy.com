-- Phase 4.4C.3: Identity UUID binding & session AAL persistence
-- Forward-only migration (preserves 001-014)

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS auth_user_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_auth_user_id_unique
  ON public.customers (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

ALTER TABLE public.staff_users
  ADD COLUMN IF NOT EXISTS auth_user_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS idx_staff_users_auth_user_id_unique
  ON public.staff_users (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

ALTER TABLE public.auth_sessions
  ADD COLUMN IF NOT EXISTS auth_user_id uuid,
  ADD COLUMN IF NOT EXISTS aal text NOT NULL DEFAULT 'aal1';
