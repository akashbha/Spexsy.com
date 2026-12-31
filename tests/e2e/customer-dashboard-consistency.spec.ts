import { expect, test } from '@playwright/test';
import { createIsolatedContext, registerCustomerInBrowser, selectAvailableAppointmentSlot } from './helpers';

test.describe('Customer Dashboard Data Consistency & Isolation E2E', () => {
  test('verifies Customer A activity, Customer B isolation, and official support email', async ({
    browser,
  }, testInfo) => {
    const ctxA = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const pageA = await ctxA.newPage();

    const mobileA = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(pageA, {
      fullName: 'Asha Consistency A',
      mobileNumber: mobileA,
      email: `asha.a.${mobileA}@example.com`,
    });

    // Initial fresh state
    await expect(pageA.getByRole('button', { name: 'Appointments & Orders (0)' })).toBeVisible();
    await expect(pageA.getByRole('link', { name: /0 Coins/i }).first()).toBeVisible();

    // Verify official support email in footer
    const supportLink = pageA.locator('a[href="mailto:spexsy.support@gmail.com"]').first();
    await expect(supportLink).toBeVisible();
    await expect(supportLink).toHaveText('spexsy.support@gmail.com');

    // Book 1 appointment for Customer A
    await pageA.goto('/book');
    await pageA.getByRole('button', { name: /Continue/i }).click();
    await pageA.getByRole('button', { name: /Continue/i }).click();
    await selectAvailableAppointmentSlot(pageA, testInfo.repeatEachIndex + 1);
    await pageA.getByRole('button', { name: /Continue/i }).click();
    await pageA.getByPlaceholder('Ananya Sharma').fill('Asha Consistency A');
    await pageA.getByPlaceholder('98765 43210').fill(mobileA);
    await pageA.locator('input[type="checkbox"]').check();
    await pageA.getByRole('button', { name: /Continue/i }).click();

    const [aptRes] = await Promise.all([
      pageA.waitForResponse(
        (r) => r.url().includes('/api/v1/customers/me/appointments') && r.request().method() === 'POST'
      ),
      pageA.locator('button[type="submit"]').click(),
    ]);
    expect(aptRes.status()).toBe(201);

    await pageA.goto('/account?tab=appointments');
    await expect(pageA.getByRole('button', { name: 'Appointments & Orders (1)' })).toBeVisible();

    // Customer B in isolated context
    const ctxB = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const pageB = await ctxB.newPage();
    const mobileB = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(pageB, {
      fullName: 'Rohan Consistency B',
      mobileNumber: mobileB,
      email: `rohan.b.${mobileB}@example.com`,
    });

    await pageB.goto('/account?tab=appointments');
    await expect(pageB.getByRole('button', { name: 'Appointments & Orders (0)' })).toBeVisible();
    await expect(pageB.getByText('No studio appointments yet.')).toBeVisible();
    await expect(pageB.getByText('Asha Consistency A')).toHaveCount(0);

    await ctxA.close();
    await ctxB.close();
  });
});
