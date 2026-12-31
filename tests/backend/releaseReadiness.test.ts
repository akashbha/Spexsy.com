import { expect, it, vi } from 'vitest';
import { SupabaseAppointmentRepository } from '../../server/repositories/supabase/SupabaseAppointmentRepository.js';
import { SupabaseCustomerRepository } from '../../server/repositories/supabase/SupabaseCustomerRepository.js';
import { SupabaseEngagementRepository } from '../../server/repositories/supabase/SupabaseEngagementRepository.js';
import { updateStoreDeliveryConfigSchema } from '../../server/modules/delivery/delivery.schemas.js';

const store = 'spexsy-kengeri';

it('rejects a standard radius above 4 km without disabling special requests', () => {
  expect(updateStoreDeliveryConfigSchema.safeParse({radiusKm: 4, specialDeliveryEnabled: true}).success).toBe(true);
  expect(updateStoreDeliveryConfigSchema.safeParse({radiusKm: 4.01}).success).toBe(false);
});

it('uses the same database schedule for displayed times and availability', async () => {
  const rpc = vi.fn().mockResolvedValue([
    {label:'11:00 AM', capacity: 1, remaining: 0},
    {label:'11:30 AM', capacity: 2, remaining: 1},
  ]);
  const repo = new SupabaseAppointmentRepository({rpc} as never);
  const result = await repo.getSyntheticAvailability({id:store}, '2027-07-05', null);
  expect(rpc).toHaveBeenCalledWith('branch_slots',{p_store:store,p_day:'2027-07-05'});
  expect(result.slots.map(s=>s.available)).toEqual([false,true]);
  expect(result.storeSlug).toBe('bengaluru-kengeri');
});

it('does not fall back to an email match when identity reconciliation fails', async () => {
  const rpc = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{id:'a'},{id:'b'}]);
  const repo = new SupabaseCustomerRepository({rpc} as never);
  for (let n=0;n<2;n++) expect(await repo.resolveVerifiedCustomer('uid','qa@example.invalid','QA')).toBeNull();
});

it('reads eligible birthdays without persisting rows or replacing prior claims', async () => {
  const db = {
    select: vi.fn(async (table:string) => table === 'customers'
      ? [{id:'qa',birth_month:3,preferred_store_id:store,full_name:'Test Member'}] : []),
    insert: vi.fn(), update: vi.fn(),
  };
  const repo = new SupabaseEngagementRepository(db as never, {} as never, {} as never);
  const result = await repo.listStaffBirthdayPrivileges([store],{year:2027});
  expect(result.total).toBe(1);
  expect(result.items[0].status).toBe('eligible');
  expect(db.insert).not.toHaveBeenCalled();
  expect(db.update).not.toHaveBeenCalled();
});

it('rejects stale birthday redemption without recording an audit success', async () => {
  const db = {
    select: vi.fn().mockResolvedValue([{id:'qa',store_id:store,status:'claimed'}]),
    update: vi.fn().mockResolvedValue([]),
  };
  const repo = new SupabaseEngagementRepository(db as never, {} as never, {} as never);
  await expect(repo.updateStaffBirthdayPrivilege('qa','staff',[store],{status:'redeemed'})).rejects.toThrow(/changed/);
  expect(db.update.mock.calls[0][1]).toContain('status=eq.claimed');
});
