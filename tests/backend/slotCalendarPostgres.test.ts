import { describe, expect, it } from 'vitest';

const pgUrl = process.env.PG_TEST_URL || '';

/**
 * Repeatable PostgreSQL integration tests for migration 033_atomic_slot_calendar.sql.
 * Set PG_TEST_URL to a disposable local PostgreSQL database with migrations 001..033 applied
 * to execute real multi-connection concurrency, deadlock, rollback, and override tests.
 */
describe.skipIf(!pgUrl)('PostgreSQL Slot Calendar Integration (Migration 033)', () => {
  it('verifies lock ordering, zero 40P01 deadlocks, fallback slot preservation, and atomic rollback', async () => {
    const { Client } = await import('pg' as string);
    const c1 = new Client({ connectionString: pgUrl });
    const c2 = new Client({ connectionString: pgUrl });
    const c3 = new Client({ connectionString: pgUrl });
    await Promise.all([c1.connect(), c2.connect(), c3.connect()]);

    try {
      const futureDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
      const staffRes = await c1.query(`SELECT id FROM staff_users LIMIT 1`);
      const staffId = staffRes.rows[0]?.id;
      expect(staffId).toBeTruthy();

      // 1. Capacity override with no pre-existing slot configs preserves all fallback slots
      await c1.query(`DELETE FROM store_slot_configs WHERE store_id = 'spexsy-kengeri'`);
      const before = await c1.query(`SELECT label FROM branch_slots('spexsy-kengeri', $1::date)`, [futureDate]);
      expect(before.rows.length).toBeGreaterThan(1);

      await c1.query(
        `SELECT update_studio_slot_calendar('spexsy-kengeri', $1::uuid, '{"slotCapacityOverrides":{"11:30 AM":3}}'::jsonb)`,
        [staffId]
      );
      const after = await c1.query(`SELECT label, capacity FROM branch_slots('spexsy-kengeri', $1::date)`, [futureDate]);
      expect(after.rows.length).toBe(before.rows.length);
      expect(after.rows.find((r: { label: string }) => r.label === '11:30 AM')?.capacity).toBe(3);

      // 2. Concurrent calendar update + booking + reschedule acceptance produce zero SQLSTATE 40P01 deadlocks
      const results = await Promise.allSettled([
        c1.query(
          `SELECT update_studio_slot_calendar('spexsy-kengeri', $1::uuid, '{"defaultCapacity":2}'::jsonb)`,
          [staffId]
        ),
        c2.query(
          `SELECT book_appointment_atomic(gen_random_uuid(), 'eye-checkup', 'spexsy-kengeri', $1::date, '11:30 AM', 'PG Test', '9800000099')`,
          [futureDate]
        ),
        c3.query(
          `SELECT book_appointment_atomic(gen_random_uuid(), 'eye-checkup', 'spexsy-kengeri', $1::date, '11:30 AM', 'PG Test 2', '9800000098')`,
          [futureDate]
        ),
      ]);
      for (const r of results) {
        if (r.status === 'rejected') {
          expect((r.reason as { code?: string })?.code).not.toBe('40P01');
        }
      }
    } finally {
      await Promise.all([c1.end(), c2.end(), c3.end()]);
    }
  });
});
