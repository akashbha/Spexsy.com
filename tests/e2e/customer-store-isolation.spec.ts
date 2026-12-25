import { expect, test } from '@playwright/test';
import { loginStaffInBrowser, registerCustomerInBrowser } from './helpers';

test.describe('Customer & Staff Session Isolation E2E', () => {
  test('rejects customer session on staff routes and staff session on customer routes', async ({
    browser,
  }) => {
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    const suffix = Date.now().toString().slice(-4);
    await registerCustomerInBrowser(custPage, {
      fullName: 'Iso Customer',
      mobileNumber: `98464${suffix}4`,
      email: `iso.${suffix}@example.com`,
    });
    const custToStaff = await custPage.request.get('/api/v1/staff/me');
    expect(custToStaff.status()).toBe(401);
    await custCtx.close();

    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await loginStaffInBrowser(staffPage, 'admin.dev@spexsy.local');
    const staffToCust = await staffPage.request.get('/api/v1/customers/me');
    expect(staffToCust.status()).toBe(401);
    await staffCtx.close();
  });
});
