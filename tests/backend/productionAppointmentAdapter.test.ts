import { describe, expect, it, vi } from 'vitest';
import { SupabaseAppointmentRepository } from '../../server/repositories/supabase/SupabaseAppointmentRepository.js';

const visit = { id: 'a', store_id: 'spexsy-kengeri', status: 'confirmed', mobile_number: '123', reference_code: 'ref' };
const scope = [visit.store_id];
function setup() {
  const db = {
    select: vi.fn(async (table: string) => table === 'appointments' ? [visit] : []),
    update: vi.fn(async (_table, _filter, patch) => [{ ...visit, ...patch }]),
    insert: vi.fn(),
    rpc: vi.fn(async () => [{ label: '11:30 AM', capacity: 2, remaining: 2, reason: null }]),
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
  it.each([['complete','COMPLETED'], ['no_show','NO_SHOW']] as const)('saves %s only from confirmed', async (action, status) => {
    const { repo, db } = setup();
    const saved = await repo.transitionStaffAppointment('a', scope, 'staff', action);
    expect(saved.status).toBe(status);
    expect(db.update.mock.calls[0][1]).toContain('&status=eq.confirmed');
  });
  it('rejects unsupported changes and unavailable slots without writing', async () => {
    const { repo, db } = setup();
    await expect(repo.transitionStaffAppointment('a', scope, 'staff', 'check_in')).rejects.toThrow();
    await expect(repo.updateSlotConfig(scope[0], 'staff', {})).rejects.toThrow();
    await expect(repo.rescheduleCustomerAppointment('c', 'a', { id: scope[0] }, { dateIst: '2027-01-01', timeSlot: 'invalid' })).rejects.toThrow();
    expect(db.update).not.toHaveBeenCalled();
  });

  it('persists staff propose_reschedule for available slots and rejects invalid acceptances', async () => {
    const { repo, db } = setup();
    const proposed = await repo.transitionStaffAppointment('a', scope, 'staff', 'propose_reschedule', {
      reschedule: { proposedDateIst: '2027-01-12', proposedTimeSlot: '11:30 AM', reason: 'Doctor shift' } as never,
    });
    expect(proposed.status).toBe('RESCHEDULE_PROPOSED');
    expect(proposed.proposedDateIst).toBe('2027-01-12');
    expect(proposed.proposedTimeSlot).toBe('11:30 AM');
    expect(db.update).toHaveBeenCalledTimes(1);

    // Rejects customer acceptance when appointment is not reschedule_proposed
    await expect(repo.acceptProposedReschedule('c', 'a', { id: scope[0] })).rejects.toThrow();
  });

  it('blocks unapproved production birthday and referral claims when ENABLE_COMMERCIAL_ENGAGEMENT_REWARDS is unset', async () => {
    const { handleEngagementRoutes } = await import('../../server/modules/engagement/engagement.routes.js');
    const { loadServerConfig } = await import('../../server/config/env.js');
    const prodConfig = { ...loadServerConfig(), appEnv: 'production' as const };
    const req = { headers: {} } as never;
    const res = {} as never;
    const url = new URL('https://www.spexsy.in/api/v1/customers/me/birthday-benefit/claim');
    await expect(
      handleEngagementRoutes(req, res, url, 'POST', {} as never, prodConfig, 'req-1')
    ).rejects.toThrow(/disabled pending client approval/i);
    const refUrl = new URL('https://www.spexsy.in/api/v1/customers/me/referrals');
    await expect(
      handleEngagementRoutes(req, res, refUrl, 'POST', {} as never, prodConfig, 'req-2')
    ).rejects.toThrow(/disabled pending client approval/i);
  });
});
