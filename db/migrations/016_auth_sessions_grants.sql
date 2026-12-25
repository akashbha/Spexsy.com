-- Phase 4.5: Explicit service_role grants for auth_sessions
-- Forward-only migration (preserves 001-015)

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE auth_sessions TO service_role;
