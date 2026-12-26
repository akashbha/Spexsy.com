import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryCareRepository } from '../../server/repositories/memory/MemoryCareRepository.js';
import { ForbiddenError, NotFoundError } from '../../server/errors/AppError.js';
import { assertStaffPermission } from '../../server/authorization/authorize.js';

describe('Optical Care Integrity (Repairs, Prescriptions, Reminders)', () => {
  let care: MemoryCareRepository;

  beforeEach(() => {
    care = new MemoryCareRepository();
  });

  it('persists repair creation, staff status update, and customer history', async () => {
    const rep = await care.createRepair('cust-1', {
      storeId: 'kengeri',
      issueDescription: 'Temple hinge alignment',
    });
    expect(rep.status).toBe('SUBMITTED');

    const updated = await care.updateRepair(rep.id, {
      status: 'READY_FOR_COLLECTION',
      estimatePaise: 15000,
    });
    expect(updated.status).toBe('READY_FOR_COLLECTION');
    expect(updated.estimatePaise).toBe(15000);

    const list = await care.listRepairs('cust-1');
    expect(list).toHaveLength(1);
    expect(list[0].status).toBe('READY_FOR_COLLECTION');
  });

  it('persists prescription submission, staff review, and customer history', async () => {
    const rx = await care.createPrescription('cust-2', {
      odSphere: '-2.00',
      osSphere: '-1.75',
      practitionerName: 'Dr. Rao',
    });
    expect(rx.status).toBe('SUBMITTED');

    const reviewed = await care.reviewPrescription(rx.id, {
      status: 'VERIFIED',
      reviewNote: 'Approved for progressive lenses',
    });
    expect(reviewed.status).toBe('VERIFIED');
    expect(reviewed.reviewNote).toBe('Approved for progressive lenses');

    const staffList = await care.listPrescriptions();
    expect(staffList.some((p) => p.id === rx.id)).toBe(true);
  });

  it('persists reminder creation, customer update/cancellation, and enforces ownership', async () => {
    const rem = await care.createReminder('cust-3', {
      title: 'Annual Eye Checkup',
      category: 'EYE_CHECKUP',
      dueDateIst: '2027-02-01',
      enabled: true,
    });
    const updated = await care.updateReminder(rem.id, { enabled: false }, 'cust-3');
    expect(updated.enabled).toBe(false);

    await expect(
      care.updateReminder(rem.id, { enabled: true }, 'other-customer')
    ).rejects.toThrow(NotFoundError);
  });

  it('enforces RBAC permissions for prescription review and reminder management', () => {
    const readOnlyStaff = {
      staffId: 'staff-ro',
      isActive: true,
      roleCode: 'store_associate',
    } as unknown as Parameters<typeof assertStaffPermission>[0];

    expect(() => assertStaffPermission(readOnlyStaff, 'prescriptions:manage')).toThrow(ForbiddenError);
    expect(() => assertStaffPermission(readOnlyStaff, 'appointments:manage')).toThrow(ForbiddenError);
  });
});
