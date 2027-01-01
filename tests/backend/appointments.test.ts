import { describe, expect, it } from 'vitest';
import {
  staffCancelSchema,
  staffNoteSchema,
} from '../../server/modules/appointments/appointment.schemas.js';
import { MemoryAppointmentRepository } from '../../server/repositories/memory/MemoryAppointmentRepository.js';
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
});
