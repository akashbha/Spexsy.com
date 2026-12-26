-- Forward-only migration 022: Align reward_configurations.validity_days to 30 days
-- Preserves existing issued welcome_vouchers.expires_at records.
-- Requires explicit approval before applying to spexsy-dev or spexsy-prod.

UPDATE reward_configurations
SET
  validity_days = 30,
  updated_at = now()
WHERE validity_days IS DISTINCT FROM 30;
