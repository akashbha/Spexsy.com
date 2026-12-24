# SPEXSY — Database Migration & Recovery Guide

## 1. Execution Order (Supabase CLI / PostgreSQL 15+)

Migrations in `db/migrations/` are strictly sequential and idempotent where appropriate:

1. `001_spexsy_loyalty_and_requests.sql` *(Original baseline — preserved unchanged)*
2. `002_identity_and_staff.sql`
3. `003_stores_and_catalog.sql`
4. `004_appointments_and_availability.sql`
5. `005_loyalty_integrity.sql`
6. `006_requests_and_fulfilment.sql`
7. `007_prescriptions_and_repairs.sql`
8. `008_customer_engagement.sql`
9. `009_rls_and_permissions.sql`
10. `010_indexes_and_integrity.sql`

## 2. Supabase CLI Compatibility

To run against a clean local Supabase stack (once Docker & Supabase CLI are available):
```bash
supabase start
# Copy or link db/migrations/*.sql into supabase/migrations/ (or run via psql in order 001..010)
```
> **Note:** `002_identity_and_staff.sql` guards `auth.users` foreign keys with `IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users')` so the migrations can also be tested on vanilla PostgreSQL 15+ if `auth` schema is mocked.

## 3. Backup & Recovery Considerations

- **Immutable Ledgers:** `coin_transactions`, `voucher_redemptions`, `audit_logs`, `staff_activity_logs`, and `prescription_access_logs` are protected against `UPDATE`/`DELETE` at the trigger level (`prevent_immutable_row_change`).
- **Private Storage:** Prescription files and frame/repair photos live in private Supabase Storage buckets (`spexsy-prescriptions-private`). Database backups must be paired with object storage versioning/retention policies.
- **Point-in-Time Recovery (PITR):** Enable Supabase PITR before production launch to protect against accidental administrative changes.
