import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';

const pgUrl = process.env.PG_TEST_URL || '';

function assertDisposableLocalPg(url: string): void {
  const parsed = new URL(url);
  if (parsed.search || !['postgres:', 'postgresql:'].includes(parsed.protocol) || !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
    throw new Error(`Expected a local PostgreSQL URL without query parameters. Host: ${parsed.hostname}`);
  }
}

/**
 * Repeatable PostgreSQL integration tests for migration 033_atomic_slot_calendar.sql.
 * Requires PG_TEST_URL pointing to a disposable local PostgreSQL instance (localhost/127.0.0.1)
 * with migrations 001..033 applied, no other connections, and local CREATEDB privileges.
 * The test writes only to its own temporary clone so immutable audit rows stay protected.
 */
describe.skipIf(!pgUrl)('PostgreSQL Slot Calendar Integration (Migration 033)', () => {
  it('preserves custom weekday schedules, prevents 40P01 deadlocks, and rolls back failed writes', async () => {
    assertDisposableLocalPg(pgUrl);
    const { Client } = await import('pg' as string);
    const template = new Client({ connectionString: pgUrl });
    const clone = 'spexsy_calendar_' + crypto.randomUUID().replaceAll('-', '');
    const target = new URL(pgUrl);
    target.pathname = '/' + clone;
    const [c1, c2, c3] = Array.from({ length: 3 }, () => new Client({ connectionString: target.href }));
    let created = false;
    const stamp = Date.now();
    const storeId = `spexsy-pg-test-${stamp}`;
    const staffId = crypto.randomUUID();
    const staffCode = `PG-${String(stamp).slice(-6)}`;
    const cust1Id = crypto.randomUUID();
    const cust2Id = crypto.randomUUID();
    const futureDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    const dow = new Date(`${futureDate}T00:00:00Z`).getUTCDay();

    try {
      await template.connect();
      const source = await template.query('SELECT quote_ident(current_database()) AS db');
      await template.query(`CREATE DATABASE "${clone}" TEMPLATE ${source.rows[0].db}`);
      created = true;
      await Promise.all([c1.connect(), c2.connect(), c3.connect()]);
      await c1.query(
        `INSERT INTO store_configurations (id, name, slug, is_active, locality, address_text, hours_text, phone_text)
         VALUES ($1, 'PG Test Studio', $1, true, 'Test locality', 'Test address', 'Test hours', '0000000000')`,
        [storeId]
      );
      await c1.query(
        `INSERT INTO staff_users (id, staff_code, email, full_name, role_id, is_active) VALUES ($1, $2, $3, 'PG Staff', 'admin', true)`,
        [staffId, staffCode, `pg.staff.${stamp}@spexsy.local`]
      );
      await c1.query(
        `INSERT INTO customers (id, full_name, email, member_code)
         VALUES ($1, 'PG Cust 1', $2, $5), ($3, 'PG Cust 2', $4, $6)`,
        [cust1Id, `pg.c1.${stamp}@spexsy.local`, cust2Id, `pg.c2.${stamp}@spexsy.local`, `A-${stamp}`, `B-${stamp}`]
      );

      // 1. Custom weekday schedule preservation (1 slot stays 1 slot after override & defaultCapacity)
      await c1.query(
        `INSERT INTO store_slot_configs (id, store_id, day_of_week, time_slot, duration_mins, max_capacity, is_active)
         VALUES (gen_random_uuid(), $1, $2, '11:30 AM', 30, 1, true)`,
        [storeId, dow]
      );
      const before = await c1.query(`SELECT label FROM branch_slots($1, $2::date)`, [storeId, futureDate]);
      expect(before.rows).toHaveLength(1);

      await c1.query(
        `SELECT update_studio_slot_calendar($1, $2::uuid, '{"slotCapacityOverrides":{"11:30 AM":2}}'::jsonb)`,
        [storeId, staffId]
      );
      const afterOverride = await c1.query(`SELECT label, capacity FROM branch_slots($1, $2::date)`, [storeId, futureDate]);
      expect(afterOverride.rows).toHaveLength(1);
      expect(afterOverride.rows[0].capacity).toBe(2);

      await c1.query(
        `SELECT update_studio_slot_calendar($1, $2::uuid, '{"defaultCapacity":2}'::jsonb)`,
        [storeId, staffId]
      );
      const afterDefault = await c1.query(`SELECT label FROM branch_slots($1, $2::date)`, [storeId, futureDate]);
      expect(afterDefault.rows).toHaveLength(1);

      // 2. Invalid closure dates are rejected before writes
      await expect(
        c1.query(
          `SELECT update_studio_slot_calendar($1, $2::uuid, '{"defaultCapacity":4,"addClosure":{"startDateIst":"2027-05-10","endDateIst":"2027-05-05","reason":"Bad"}}'::jsonb)`,
          [storeId, staffId]
        )
      ).rejects.toMatchObject({ code: '22023' });
      const afterRollback = await c1.query(`SELECT capacity FROM branch_slots($1, $2::date)`, [storeId, futureDate]);
      expect(afterRollback.rows[0].capacity).toBe(2);

      // Fail after the capacity update, while casting the unblock ID to UUID.
      await expect(c1.query(
        `SELECT update_studio_slot_calendar($1, $2::uuid, '{"defaultCapacity":4,"unblockSlotId":"invalid"}'::jsonb)`,
        [storeId, staffId]
      )).rejects.toMatchObject({ code: '22P02' });
      const restored = await c1.query('SELECT capacity FROM branch_slots($1, $2::date)', [storeId, futureDate]);
      expect(restored.rows).toEqual([{ capacity: 2 }]);

      // 3. Concurrent calendar update + booking + proposed reschedule acceptance (distinct original & proposed slots)
      await c1.query(
        `INSERT INTO store_slot_configs (id, store_id, day_of_week, time_slot, duration_mins, max_capacity, is_active)
         VALUES (gen_random_uuid(), $1, $2, '02:30 PM', 30, 2, true)`,
        [storeId, dow]
      );
      const apt1Res = await c1.query(
        `SELECT book_appointment_atomic($1::uuid, 'eye-checkup', $2, $3::date, '11:30 AM', 'PG Cust 1', '9800000091') AS id`,
        [cust1Id, storeId, futureDate]
      );
      const apt1Id = apt1Res.rows[0].id;
      await c1.query(
        `UPDATE appointments SET status = 'reschedule_proposed', proposed_date = $1::date, proposed_time_slot = '02:30 PM' WHERE id = $2::uuid`,
        [futureDate, apt1Id]
      );

      const results = await Promise.allSettled([
        c1.query(
          `SELECT update_studio_slot_calendar($1, $2::uuid, '{"defaultCapacity":2}'::jsonb)`,
          [storeId, staffId]
        ),
        c2.query(
          `UPDATE appointments SET status = 'confirmed', appointment_date = proposed_date, time_slot = proposed_time_slot,
           proposed_date = NULL, proposed_time_slot = NULL
           WHERE id = $1::uuid AND status = 'reschedule_proposed' RETURNING time_slot, status`,
          [apt1Id]
        ),
        c3.query(
          `SELECT book_appointment_atomic($1::uuid, 'eye-checkup', $2, $3::date, '02:30 PM', 'PG Cust 2', '9800000092')`,
          [cust2Id, storeId, futureDate]
        ),
      ]);
      // Capacity is two. Both appointments and the calendar update must succeed.
      for (const result of results) {
        if (result.status === 'rejected') throw result.reason;
      }
      expect(results[1]).toMatchObject({
        status: 'fulfilled', value: { rows: [{ time_slot: '02:30 PM', status: 'confirmed' }] }
      });
      await expect(c1.query(
        `SELECT book_appointment_atomic($1, 'eye-checkup', $2, $3::date, '02:30 PM', 'PG Cust 1', '9800000091')`,
        [cust1Id, storeId, futureDate]
      )).rejects.toMatchObject({ code: 'P0001', message: expect.stringContaining('Slot capacity (2) reached') });

      const occ = await c1.query(
        `SELECT count(*)::int AS cnt FROM appointments WHERE store_id = $1 AND appointment_date = $2::date AND time_slot = '02:30 PM' AND status IN ('pending','confirmed','reschedule_proposed','checked_in')`,
        [storeId, futureDate]
      );
      expect(occ.rows[0].cnt).toBe(2);
    } finally {
      try {
        await Promise.all([c1.end(), c2.end(), c3.end()]);
      } finally {
        try {
          if (created) await template.query(`DROP DATABASE "${clone}"`);
        } finally {
          await template.end();
        }
      }
    }
  }, 30_000);
});
