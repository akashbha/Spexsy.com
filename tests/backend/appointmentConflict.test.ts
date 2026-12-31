import { afterEach, expect, it, vi } from 'vitest';
import { SupabaseAppointmentRepository } from '../../server/repositories/supabase/SupabaseAppointmentRepository.js';
import { SupabaseRestClient } from '../../server/repositories/supabase/supabaseClient.js';

const db = new SupabaseRestClient({ url: 'https://example.invalid', serviceRoleKey: 'test', publishableKey: '' });
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['P0001', 'Slot capacity (1) reached for studio on day at time.'],
  ['23514', 'Studio slot unavailable'],
  ['P0001', 'Store studio is closed on day.'],
  ['P0001', 'Slot time on day at studio is blocked.'],
])('reports a safe, retryable booking conflict for %s %s', async (code, message) => {
  vi.stubGlobal('fetch', async () => Response.json({ code, message }, { status: 400 }));
  await expect(db.rpc('book_appointment_atomic')).rejects.toMatchObject({
    statusCode: 409, code: 'SLOT_UNAVAILABLE', message: 'That time is no longer available. Please select another slot.',
  });
});

it('distinguishes reschedule conflicts from unrelated constraints', async () => {
  const update = () => db.update('appointments', 'id=eq.test', {});
  vi.stubGlobal('fetch', async () => Response.json({code:'23514',message:'Studio slot unavailable'}, {status:400}));
  await expect(update()).rejects.toMatchObject({statusCode:409,code:'SLOT_UNAVAILABLE'});
  vi.stubGlobal('fetch', async () => Response.json({code:'23514',message:'Other constraint'}, {status:400}));
  await expect(update()).rejects.toThrow('Supabase UPDATE appointments failed (400)');
});

it('returns the same conflict when availability changes before the reschedule write', async () => {
  const request = vi.fn(async () => Response.json([{label:'10:30 AM',capacity:1,remaining:0}]));
  vi.stubGlobal('fetch', request);
  const repo = new SupabaseAppointmentRepository(db);
  await expect(repo.rescheduleCustomerAppointment('customer', 'visit', {id:'spexsy-mallathalli'},
    {dateIst:'2027-02-06', timeSlot:'10:30 AM'})).rejects.toMatchObject({statusCode:409, code:'SLOT_UNAVAILABLE'});
  expect(request).toHaveBeenCalledTimes(1);
});
