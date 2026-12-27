import { describe, expect, it, vi } from 'vitest';
import { SupabaseAppointmentRepository } from '../../server/repositories/supabase/SupabaseAppointmentRepository.js';

const visit = { id: 'a', store_id: 'spexsy-kengeri', status: 'confirmed', mobile_number: '123', reference_code: 'ref' };
const scope = [visit.store_id];
function setup() {
  const db = {
    select: vi.fn(async (table: string) => table === 'appointments' ? [visit] : []),
    update: vi.fn(async (_table, _filter, patch) => [{ ...visit, ...patch }]),
    insert: vi.fn(),
  };
  return { db, repo: new SupabaseAppointmentRepository(db as never) };
}

describe('production appointment adapter', () => {
  it('filters the staff queue and counts confirmed appointments', async () => {
    const { repo } = setup();
    const result = await repo.listStaffAppointments({ allowedStoreIds: scope, search: 'REF' });
    expect(result.summary.confirmed).toBe(1);
    expect(result.items[0].customerPhone).toBe('123');
    expect((await repo.listStaffAppointments({ allowedStoreIds: scope, status: 'PENDING' })).items).toEqual([]);
  });
  it.each([['complete','COMPLETED'], ['no_show','NO_SHOW']])('saves %s only from confirmed', async (action, status) => {
    const { repo, db } = setup();
    const saved = await repo.transitionStaffAppointment('a', scope, 'staff', action);
    expect(saved.status).toBe(status);
    expect(db.update.mock.calls[0][1]).toContain('&status=eq.confirmed');
  });
  it('rejects unsupported changes and unavailable slots without writing', async () => {
    const { repo, db } = setup();
    await expect(repo.transitionStaffAppointment('a', scope, 'staff', 'check_in')).rejects.toThrow();
    await expect(repo.updateSlotConfig(scope[0], {})).rejects.toThrow();
    await expect(repo.rescheduleCustomerAppointment('c', 'a', { id: scope[0] }, { dateIst: '2027-01-01', timeSlot: 'invalid' })).rejects.toThrow();
    expect(db.update).not.toHaveBeenCalled();
  });
});
