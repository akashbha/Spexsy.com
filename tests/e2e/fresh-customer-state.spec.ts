import { expect, test } from '@playwright/test';
import { registerCustomerInBrowser } from './helpers';

test.describe('Fresh Customer Initial State E2E', () => {
  test('new customer starts with zero appointments, prescriptions, repairs, frame requests, and ELIGIBLE welcome voucher', async ({
    page,
  }) => {
    const suffix = Date.now().toString().slice(-4);
    await registerCustomerInBrowser(page, {
      fullName: 'Fresh Customer',
      mobileNumber: `98463${suffix}3`,
      email: `fresh.${suffix}@example.com`,
    });

    const dashRes = await page.request.get('/api/v1/customers/me/dashboard');
    expect(dashRes.status()).toBe(200);
    const dash = ((await dashRes.json()) as { data: any }).data;
    expect(dash.modules.appointments.count).toBe(0);
    expect(dash.modules.prescriptions.count).toBe(0);
    expect(dash.modules.repairs.count).toBe(0);
    expect(dash.modules.frameRequests.count).toBe(0);

    const eligRes = await page.request.get('/api/v1/customers/me/vouchers/welcome/eligibility');
    expect(eligRes.status()).toBe(200);
    const elig = ((await eligRes.json()) as { data: { eligible: boolean; reason: string } }).data;
    expect(elig.eligible).toBe(true);
    expect(elig.reason).toBe('ELIGIBLE');
  });
});
