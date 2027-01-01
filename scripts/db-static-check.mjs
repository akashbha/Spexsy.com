import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const migrationsDir = path.resolve('db/migrations');
const files = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();

const expected = [
  '001_spexsy_loyalty_and_requests.sql',
  '002_identity_and_staff.sql',
  '003_stores_and_catalog.sql',
  '004_appointments_and_availability.sql',
  '005_loyalty_integrity.sql',
  '006_requests_and_fulfilment.sql',
  '007_prescriptions_and_repairs.sql',
  '008_customer_engagement.sql',
  '009_rls_and_permissions.sql',
  '010_indexes_and_integrity.sql',
  '011_phase3_reconciliation.sql',
  '012_final_schema_reconciliation.sql',
  '013_atomic_rpcs_and_reconciliation.sql',
  '014_supabase_storage_buckets.sql',
  '015_identity_and_session_aal.sql',
  '016_auth_sessions_grants.sql',
  '017_atomic_business_rpcs.sql',
  '018_coin_redemption_rpc_reconcile.sql',
  '019_welcome_voucher_atomic_rpcs.sql',
  '020_production_service_role_grants.sql',
  '021_repair_workflow_persistence.sql',
  '022_welcome_voucher_30d_policy.sql',
  '023_welcome_voucher_verified_email_policy.sql',
  '024_loyalty_atomic_ledger_and_adjustments.sql',
  '025_frame_requests_data_model_finalization.sql',
  '026_frame_requests_atomic_rpcs.sql',
  '027_lens_order_transactions.sql',
  '028_admin_engagement_modules.sql',
  '029_verified_customer_identity.sql',
  '030_branch_availability.sql',
  '031_prescription_studio.sql',
  '032_appointment_proposed_reschedule.sql',
  '033_atomic_slot_calendar.sql',
];

assert.deepEqual(files, expected, 'Migration files must match sequential 001..031 order');

const createdTables = new Set();
const rlsEnabledTables = new Set();

for (const file of files) {
  const sql = readFileSync(path.join(migrationsDir, file), 'utf8');

  for (const m of sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z_]+)/gi)) {
    createdTables.add(m[1]);
  }
  for (const m of sql.matchAll(/ALTER TABLE\s+([a-z_]+)\s+ENABLE ROW LEVEL SECURITY/gi)) {
    rlsEnabledTables.add(m[1]);
  }

  const sqlNoComments = sql.replace(/--.*$/gm, '');
  // Ensure every SECURITY DEFINER function pins search_path
  for (const definition of sqlNoComments.split(/CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\b/i).slice(1)) {
    const header = definition.split(/\bAS\s+\$[\w]*\$/i)[0];
    if (/SECURITY\s+DEFINER/i.test(header)) {
      assert(/SET\s+search_path\s*(?:=|TO\b)/i.test(header), 'Missing pinned search_path in ' + file);
    }
  }

  // Ensure no hardcoded default passwords
  assert(!/password\s*[:=]\s*['"][^'"]+['"]/i.test(sql), `Hardcoded password detected in ${file}`);
}

const missingRls = [...createdTables].filter((t) => !rlsEnabledTables.has(t));
assert.deepEqual(missingRls, [], `Tables missing ENABLE ROW LEVEL SECURITY: ${missingRls.join(', ')}`);

console.log({
  migrations: files.length,
  tablesCreated: createdTables.size,
  rlsEnabledTables: rlsEnabledTables.size,
  status: 'STATIC_CHECKS_PASSED',
});
