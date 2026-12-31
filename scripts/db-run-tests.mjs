import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const offlineOnly = process.argv.includes('--offline-only');

const migrationsDir = path.resolve('db/migrations');
const supabaseRepoDir = path.resolve('server/repositories/supabase');
const verifySqlPath = path.resolve('db/tests/verify_database.sql');

function fail(msg) {
  console.error(`[db:verify] FAIL: ${msg}`);
  process.exit(1);
}

console.log('[db:verify] Running Phase A: Migration, Schema, RPC & Repository Parity Verification...');

assert.ok(existsSync(verifySqlPath), 'Missing db/tests/verify_database.sql');
const verifySql = readFileSync(verifySqlPath, 'utf8');
assert.ok(/^\s*(?:--.*\n)*BEGIN;/m.test(verifySql), 'verify_database.sql must wrap assertions in a transaction (BEGIN;)');
assert.ok(/\bROLLBACK;\s*$/m.test(verifySql), 'verify_database.sql must roll back synthetic test rows (ROLLBACK;)');

const migrationFiles = readdirSync(migrationsDir)
  .filter((f) => /^\d{3}_.*\.sql$/.test(f))
  .sort();
assert.ok(migrationFiles.length >= 27, `Expected >= 27 migrations, found ${migrationFiles.length}`);

const schemaTables = new Set([
  // Created across 001..027; dynamically populated below as well
]);
const schemaFunctions = new Set();
const allMigrationSql = [];

for (const file of migrationFiles) {
  const sql = readFileSync(path.join(migrationsDir, file), 'utf8');
  allMigrationSql.push({ file, sql });

  for (const m of sql.matchAll(/CREATE TABLE(?:\s+IF NOT EXISTS)?\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi)) {
    schemaTables.add(m[1]);
  }
  for (const m of sql.matchAll(/CREATE(?:\s+OR REPLACE)?\s+FUNCTION\s+(?:public\.)?([a-z_][a-z0-9_]*)\s*\(/gi)) {
    schemaFunctions.add(m[1]);
  }
}

// Verify verify_database.sql v_expected tables all exist in migrations
const expectedBlock = verifySql.match(/v_expected\s+TEXT\[\]\s*:=\s*ARRAY\[([\s\S]*?)\];/);
assert.ok(expectedBlock, 'verify_database.sql must define v_expected table list');
const expectedTables = [...expectedBlock[1].matchAll(/'([a-z_][a-z0-9_]*)'/g)].map((m) => m[1]);
assert.ok(expectedTables.length >= 50, `Expected >= 50 core tables in verify_database.sql, found ${expectedTables.length}`);
const missingInMigrations = expectedTables.filter((t) => !schemaTables.has(t));
assert.deepEqual(missingInMigrations, [], `Tables in verify_database.sql missing from migrations: ${missingInMigrations.join(', ')}`);

// Verify storage buckets in 014_supabase_storage_buckets.sql vs SupabaseProductImageStorage.ts
const storageSql = readFileSync(path.join(migrationsDir, '014_supabase_storage_buckets.sql'), 'utf8');
assert.ok(storageSql.includes("'product-images'"), '014_supabase_storage_buckets.sql must configure product-images bucket');
assert.ok(storageSql.includes("'prescriptions'"), '014_supabase_storage_buckets.sql must configure private prescriptions bucket');

const storageTsPath = path.resolve('server/storage/SupabaseProductImageStorage.ts');
if (existsSync(storageTsPath)) {
  const storageTs = readFileSync(storageTsPath, 'utf8');
  assert.ok(storageTs.includes("'product-images'"), 'SupabaseProductImageStorage must target product-images bucket');
}

// Verify Supabase repositories reference valid tables and RPCs
const repoFiles = readdirSync(supabaseRepoDir).filter((f) => f.endsWith('.ts') && f !== 'supabaseClient.ts');
const tableRefIssues = [];
const rpcRefIssues = [];

for (const file of repoFiles) {
  const src = readFileSync(path.join(supabaseRepoDir, file), 'utf8');

  // Table references via this.db.select/insert/update/delete('table', ...)
  for (const m of src.matchAll(/\bthis\.db\.(?:select|insert|update|delete)(?:<[^>]+>)?\(\s*'([a-z_][a-z0-9_]*)'/g)) {
    const tableName = m[1];
    if (!schemaTables.has(tableName)) {
      tableRefIssues.push(`${file} -> unknown table "${tableName}"`);
    }
  }

  // RPC references via this.db.rpc('fn', ...)
  for (const m of src.matchAll(/\bthis\.db\.rpc(?:<[^>]+>)?\(\s*'([a-z_][a-z0-9_]*)'/g)) {
    const fnName = m[1];
    if (!schemaFunctions.has(fnName)) {
      rpcRefIssues.push(`${file} -> unknown RPC "${fnName}"`);
    }
  }
}

console.log(
  `[db:verify] Offline Contract Summary: migrations=${migrationFiles.length}, tables=${schemaTables.size}, functions=${schemaFunctions.size}, repoFiles=${repoFiles.length}`
);

if (tableRefIssues.length > 0 || rpcRefIssues.length > 0) {
  for (const issue of [...tableRefIssues, ...rpcRefIssues]) {
    console.error(`[db:verify] SCHEMA PARITY ERROR: ${issue}`);
  }
  fail(`Found ${tableRefIssues.length} unknown table reference(s) and ${rpcRefIssues.length} unknown RPC reference(s).`);
}

console.log('[db:verify] Phase A PASSED: All migrations, SQL test assertions, storage buckets, and Supabase repository bindings match.');

if (offlineOnly) {
  console.log('[db:verify] Skipping live Postgres execution because --offline-only was requested.');
  process.exit(0);
}

console.log('[db:verify] Running Phase B: Isolated Live Postgres / Supabase Verification...');

const dbUrl = (process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '').trim();
const supabaseUrl = (process.env.TEST_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
const supabaseKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const looksLocalOrTest = (urlStr) =>
  /^postgres(?:ql)?:\/\/(?:[^@]*@)?(?:127\.0\.0\.1|localhost)/i.test(urlStr) ||
  /127\.0\.0\.1|localhost/i.test(urlStr) ||
  process.env.APP_ENV === 'test';

function commandExists(cmd) {
  const res = spawnSync(cmd, ['--version'], { shell: true, encoding: 'utf8' });
  return res.status === 0;
}

const hasPsql = commandExists('psql');
let executedAnyLiveCheck = false;

if (dbUrl && hasPsql) {
  if (/prod/i.test(dbUrl) && process.env.SPEXSY_ALLOW_ISOLATED_DB_TESTS !== 'true') {
    fail('Refusing to run db:verify against a URL containing "prod". Point TEST_DATABASE_URL to an isolated local/dev DB.');
  }
  if (!looksLocalOrTest(dbUrl) && process.env.SPEXSY_ALLOW_ISOLATED_DB_TESTS !== 'true') {
    fail('Non-local DATABASE_URL detected without SPEXSY_ALLOW_ISOLATED_DB_TESTS=true safety confirmation.');
  }
  console.log('[db:verify] Executing db/tests/verify_database.sql via psql (transactional BEGIN..ROLLBACK)...');
  execFileSync('psql', [dbUrl, '-v', 'ON_ERROR_STOP=1', '-f', verifySqlPath], { stdio: 'inherit' });
  executedAnyLiveCheck = true;
}

if (supabaseUrl && supabaseKey) {
  if (/prod/i.test(supabaseUrl) && process.env.SPEXSY_ALLOW_ISOLATED_DB_TESTS !== 'true') {
    fail('Refusing to run live smoke check against a URL containing "prod". Use an isolated dev/test Supabase project.');
  }
  const tsxBin = process.platform === 'win32' ? path.resolve('node_modules/.bin/tsx.cmd') : path.resolve('node_modules/.bin/tsx');
  if (existsSync(tsxBin)) {
    console.log('[db:verify] Executing scripts/supabase-smoke-check.ts against configured Supabase instance...');
    execFileSync(tsxBin, ['scripts/supabase-smoke-check.ts'], { stdio: 'inherit' });
    executedAnyLiveCheck = true;
  } else {
    console.log('[db:verify] Note: local tsx binary not found; skipped TypeScript Supabase smoke script.');
  }
}

if (!executedAnyLiveCheck) {
  const reasons = [];
  if (!dbUrl) reasons.push('TEST_DATABASE_URL / DATABASE_URL not configured');
  if (!hasPsql) reasons.push('psql CLI not installed');
  if (!supabaseUrl || !supabaseKey) reasons.push('isolated SUPABASE_URL + SUPABASE_SECRET_KEY not configured');
  console.error(`[db:verify] LIVE_DB_VERIFICATION: BLOCKED (${reasons.join('; ')}).`);
  console.error('[db:verify] Phase A passed; run with isolated local/dev Supabase Postgres (or pass --offline-only for schema/contract check only).');
  process.exit(2);
}

console.log('[db:verify] LIVE_DB_VERIFICATION: PASSED.');
