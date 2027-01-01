import { describe, expect, it, vi } from 'vitest';
import {
  staffCancelSchema,
  staffNoteSchema,
} from '../../server/modules/appointments/appointment.schemas.js';
import { ROLE_PERMISSIONS } from '../../server/authorization/rolePermissions.js';
import { MemoryAppointmentRepository } from '../../server/repositories/memory/MemoryAppointmentRepository.js';
import { SupabaseAppointmentRepository } from '../../server/repositories/supabase/SupabaseAppointmentRepository.js';
import { SupabaseRestClient, SupabaseRpcError } from '../../server/repositories/supabase/supabaseClient.js';
import { getWeekdayFromDateIst } from '../../shared/utils/dateIst.js';
import type { PublicStore } from '../../shared/contracts/api.js';

const kengeriStore = {
  id: 'spexsy-kengeri',
  slug: 'spexsy-kengeri',
  name: 'SPEXSY Kengeri',
} as PublicStore;

const mallathalliStore = {
  id: 'spexsy-mallathalli',
  slug: 'spexsy-mallathalli',
  name: 'SPEXSY Mallathalli',
} as PublicStore;

function getFutureDateIst(daysAhead = 3): string {
  const d = new Date(Date.now() + daysAhead * 86400000);
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' });
}

describe('SPEXSY Phase 3.9 Appointments', () => {
  it('10 simultaneous requests against capacity=2 allow exactly 2', async () => {
  const repo = new MemoryAppointmentRepository();
  const dateIst = getFutureDateIst(3);
  const results = await Promise.allSettled(
    Array.from({ length: 10 }, (_, idx) =>
      repo.createAppointment(
        { id: `cust-${idx}`, name: `Customer ${idx}`, phone: `980000000${idx}` },
        kengeriStore,
        {
          storeId: kengeriStore.id,
          serviceId: 'eye-checkup',
          dateIst,
          timeSlot: '11:30 AM',
        }
      )
    )
  );

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  expect(fulfilled.length).toBe(2);
  expect(rejected.length).toBe(8);
  for (const f of fulfilled) {
    expect(f.value.status).toBe('PENDING');
    expect(f.value.reference).toMatch(/^SPX-APT-[A-Z0-9]{8}$/);
  }
});

it('rejects past dates and outside-hours slots', async () => {
  const repo = new MemoryAppointmentRepository();
  await expect(
    repo.createAppointment(
      { id: 'cust-1', name: 'Asha', phone: '9800000001' },
      kengeriStore,
      {
        storeId: kengeriStore.id,
        serviceId: 'eye-checkup',
        dateIst: '2020-01-01',
        timeSlot: '11:30 AM',
      }
    )
  ).rejects.toThrow(/past/i);

  await expect(
    repo.createAppointment(
      { id: 'cust-1', name: 'Asha', phone: '9800000001' },
      kengeriStore,
      {
        storeId: kengeriStore.id,
        serviceId: 'eye-checkup',
        dateIst: getFutureDateIst(2),
        timeSlot: '08:00 AM',
      }
    )
  ).rejects.toThrow(/outside store hours/i);
});

it('enforces store isolation and full lifecycle transitions', async () => {
  const repo = new MemoryAppointmentRepository();
  const dateIst = getFutureDateIst(4);
  const apt = await repo.createAppointment(
    { id: 'cust-1', name: 'Asha', phone: '9800000001' },
    kengeriStore,
    {
      storeId: kengeriStore.id,
      serviceId: 'eye-checkup',
      dateIst,
      timeSlot: '12:00 PM',
    }
  );
  expect(apt.status).toBe('PENDING');

  // Mallathalli staff cannot transition Kengeri appointment
  await expect(
    repo.transitionStaffAppointment(
      apt.id,
      [mallathalliStore.id],
      'staff-mal-1',
      'approve'
    )
  ).rejects.toThrow(/not found/i);

  // Kengeri staff proposes reschedule -> customer accepts -> check_in -> complete
  const proposed = await repo.transitionStaffAppointment(
    apt.id,
    [kengeriStore.id],
    'staff-ken-1',
    'propose_reschedule',
    {
      reschedule: {
        proposedDateIst: getFutureDateIst(5),
        proposedTimeSlot: '02:00 PM',
      },
    }
  );
  expect(proposed.status).toBe('RESCHEDULE_PROPOSED');

  const accepted = await repo.acceptProposedReschedule('cust-1', apt.id, kengeriStore);
  expect(accepted.status).toBe('CONFIRMED');
  expect(accepted.timeSlot).toBe('02:00 PM');

  const checkedIn = await repo.transitionStaffAppointment(
    apt.id,
    [kengeriStore.id],
    'staff-ken-1',
    'check_in'
  );
  expect(checkedIn.status).toBe('CHECKED_IN');

  const completed = await repo.transitionStaffAppointment(
    apt.id,
    [kengeriStore.id],
    'staff-ken-1',
    'complete'
  );
  expect(completed.status).toBe('COMPLETED');
});

it('blocked slots and holidays prevent booking', async () => {
  const repo = new MemoryAppointmentRepository();
  const dateIst = getFutureDateIst(6);

  await repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
    blockSlot: { dateIst, timeSlot: '03:00 PM', reason: 'Equipment maintenance' },
  });

  await expect(
    repo.createAppointment(
      { id: 'cust-2', name: 'Ravi', phone: '9800000002' },
      kengeriStore,
      {
        storeId: kengeriStore.id,
        serviceId: 'eye-checkup',
        dateIst,
        timeSlot: '03:00 PM',
      }
    )
  ).rejects.toThrow(/blocked/i);

  await repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
    addHoliday: { dateIst, reason: 'Public Holiday' },
  });

  const avail = await repo.getSyntheticAvailability(kengeriStore, dateIst, 'eye-checkup');
  expect(avail.slots.every((s) => !s.available)).toBe(true);
});

it('requires trimmed non-empty cancelReason for staff cancellation without affecting other actions', () => {
  expect(() => staffCancelSchema.parse({})).toThrow();
  expect(() => staffCancelSchema.parse({ cancelReason: '   ' })).toThrow();
  expect(staffCancelSchema.parse({ cancelReason: '  Studio closed  ' }).cancelReason).toBe('Studio closed');
  expect(staffNoteSchema.parse({})).toEqual({});
});

it('protects active bookings during capacity reduction, holiday, closure, and weekday changes', async () => {
  const repo = new MemoryAppointmentRepository();
  const dateIst = getFutureDateIst(7);

  const apt1 = await repo.createAppointment(
    { id: 'cust-cap-1', name: 'Asha', phone: '9800000011' },
    kengeriStore,
    { storeId: kengeriStore.id, serviceId: 'eye-checkup', dateIst, timeSlot: '11:30 AM' }
  );
  await repo.createAppointment(
    { id: 'cust-cap-2', name: 'Ravi', phone: '9800000012' },
    kengeriStore,
    { storeId: kengeriStore.id, serviceId: 'eye-checkup', dateIst, timeSlot: '11:30 AM' }
  );

  // Cannot reduce capacity below 2 active bookings
  await expect(
    repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', { defaultCapacity: 1 })
  ).rejects.toThrow(/below 2 active booking/i);

  // Holiday/block with active bookings requires explicit confirmActiveConflicts
  await expect(
    repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
      addHoliday: { dateIst, reason: 'Festival' },
    })
  ).rejects.toThrow(/active appointment/i);

  const updated = await repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
    addHoliday: { dateIst, reason: 'Festival' },
    confirmActiveConflicts: true,
  });
  expect(updated.holidays.some((h) => h.dateIst === dateIst)).toBe(true);

  // Existing booking was NOT silently cancelled
  const preservedList = await repo.listCustomerAppointments(apt1.customerId);
  expect(preservedList.find((a) => a.id === apt1.id)?.status).toBe('PENDING');
});

it('computes identical weekdays Sunday=0..Saturday=6 and validates calendar dates', () => {
  expect(getWeekdayFromDateIst('2027-01-03')).toBe(0); // Sunday
  expect(getWeekdayFromDateIst('2027-01-04')).toBe(1); // Monday
  expect(getWeekdayFromDateIst('2027-01-09')).toBe(6); // Saturday
  expect(() => getWeekdayFromDateIst('2027-02-29')).toThrow();
  expect(() => getWeekdayFromDateIst('invalid-date')).toThrow();
});

it('detects shortened operating hours conflicts and rolls back failed multi-part updates', async () => {
  const repo = new MemoryAppointmentRepository();
  const dateIst = getFutureDateIst(8);
  const dow = getWeekdayFromDateIst(dateIst);

  const apt = await repo.createAppointment(
    { id: 'cust-hrs-1', name: 'Hours Customer', phone: '9800000021' },
    kengeriStore,
    { storeId: kengeriStore.id, serviceId: 'eye-checkup', dateIst, timeSlot: '11:00 AM' }
  );

  // Shortening opening time past 11:00 AM conflicts with active booking & keeps hours unchanged
  await expect(
    repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
      defaultCapacity: 4,
      operatingHours: [{ dayOfWeek: dow, opensAt: '12:00', closesAt: '21:00', isClosed: false }],
    })
  ).rejects.toThrow(/Shortening operating hours affects 1 active/i);

  const unchanged = await repo.getSlotConfig(kengeriStore.id);
  expect(unchanged.defaultCapacity).toBe(2);

  // Multi-field update failing on invalid closure date range leaves defaultCapacity untouched
  await expect(
    repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
      defaultCapacity: 5,
      addClosure: { startDateIst: '2027-03-10', endDateIst: '2027-03-05', reason: 'Bad range' },
    })
  ).rejects.toThrow(/end date/i);
  expect((await repo.getSlotConfig(kengeriStore.id)).defaultCapacity).toBe(2);

  // Confirming conflict applies operating hours without cancelling the existing booking
  await repo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
    operatingHours: [{ dayOfWeek: dow, opensAt: '12:00', closesAt: '21:00', isClosed: false }],
    confirmActiveConflicts: true,
  });
  const list = await repo.listCustomerAppointments(apt.customerId);
  expect(list.find((a) => a.id === apt.id)?.status).toBe('PENDING');
});

it('rejects date-specific capacity overrides in Supabase repository and enforces slots:manage RBAC', async () => {
  const db = { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn(), rpc: vi.fn() };
  const supaRepo = new SupabaseAppointmentRepository(db as never);
  await expect(
    supaRepo.updateSlotConfig(kengeriStore.id, 'staff-ken-1', {
      slotCapacityOverrides: { '2027-05-01|11:00 AM': 3 },
    })
  ).rejects.toThrow(/Date-specific capacity overrides are not supported/i);

  expect(ROLE_PERMISSIONS.admin).toContain('slots:manage');
  expect(ROLE_PERMISSIONS.store_manager).toContain('slots:manage');
  expect(ROLE_PERMISSIONS.store_associate).not.toContain('slots:manage');
  expect(ROLE_PERMISSIONS.optometrist).not.toContain('slots:manage');
  expect(ROLE_PERMISSIONS.workshop_specialist).not.toContain('slots:manage');
});

it('maps structured SupabaseRpcError codes without non-atomic fallback writes and handles empty RPC responses', async () => {
  const db = {
    select: vi.fn(async (table: string) =>
      table === 'store_configurations' ? [{ id: 'spexsy-kengeri', name: 'SPEXSY Kengeri' }] : []
    ),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    rpc: vi.fn(),
  };
  const supaRepo = new SupabaseAppointmentRepository(db as never);

  // 1. P0001 ACTIVE_BOOKING_CONFLICT -> 409
  db.rpc.mockRejectedValueOnce(
    new SupabaseRpcError('update_studio_slot_calendar', 400, 'ACTIVE_BOOKING_CONFLICT: 1 active booking', 'P0001')
  );
  await expect(supaRepo.updateSlotConfig('spexsy-kengeri', 'staff-1', { defaultCapacity: 2 })).rejects.toMatchObject({
    statusCode: 409,
  });

  // 2. 23514 capacity reduction -> 400
  db.rpc.mockRejectedValueOnce(
    new SupabaseRpcError('update_studio_slot_calendar', 400, 'Cannot reduce capacity for 11:00 AM', '23514')
  );
  await expect(supaRepo.updateSlotConfig('spexsy-kengeri', 'staff-1', { defaultCapacity: 1 })).rejects.toMatchObject({
    statusCode: 400,
  });

  // 3. PGRST202 missing migration -> ConfigurationError with ZERO fallback REST writes
  db.rpc.mockRejectedValueOnce(
    new SupabaseRpcError('update_studio_slot_calendar', 404, 'Could not find function', 'PGRST202')
  );
  await expect(supaRepo.updateSlotConfig('spexsy-kengeri', 'staff-1', { defaultCapacity: 2 })).rejects.toThrow(
    /Apply migration 033/i
  );
  expect(db.insert).not.toHaveBeenCalled();
  expect(db.update).not.toHaveBeenCalled();
  expect(db.delete).not.toHaveBeenCalled();

  // 4. SupabaseRestClient.rpc handles 204 / empty response without JSON parse error
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 204 }));
  const client = new SupabaseRestClient({
    url: 'https://example.supabase.co',
    serviceRoleKey: 'test-key',
    publishableKey: 'pub-key',
  });
  await expect(client.rpc('update_studio_slot_calendar', {})).resolves.toBeUndefined();
  fetchSpy.mockRestore();
});
});
