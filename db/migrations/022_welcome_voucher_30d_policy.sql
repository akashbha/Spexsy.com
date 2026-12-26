-- Forward-only migration 022: Align reward_configurations.welcome_voucher_validity_days to 30 days
-- Preserves existing issued welcome_vouchers.expires_at records.
-- Requires explicit approval before applying to spexsy-dev or spexsy-prod.

ALTER TABLE reward_configurations
  ALTER COLUMN welcome_voucher_validity_days SET DEFAULT 30;

UPDATE reward_configurations
SET
  welcome_voucher_validity_days = 30,
  updated_at = now()
WHERE id = 1 OR welcome_voucher_validity_days IS DISTINCT FROM 30;
