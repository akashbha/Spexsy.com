import { expect, test } from '@playwright/test';
import {
  DEV_STAFF_ACCOUNTS,
  createIsolatedContext,
  loginStaffInBrowser,
  navigateBookToAvailableSlot,
  registerTestCustomer,
} from './helpers';

test.describe('Admin Dashboard & Two-Store Isolation E2E', () => {
  test('enforces Kengeri/Mallathalli isolation and Admin cross-store visibility on appointments', async ({
    browser,
  }, testInfo) => {
    // 1. Customer A books at Kengeri
    const ctxA = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const pageA = await ctxA.newPage();
    const mobileA = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerTestCustomer(pageA, {
      fullName: 'Kengeri Customer A',
      mobileNumber: mobileA,
      email: `kengeri.a.${mobileA}@example.com`,
    });

    await navigateBookToAvailableSlot(pageA, { preferredSlotIndex: testInfo.repeatEachIndex });
    await pageA.getByRole('button', { name: /Continue/i }).click(); // Step 3 -> 4
    await pageA.getByPlaceholder('Ananya Sharma').fill('Kengeri Customer A');
    await pageA.getByPlaceholder('98765 43210').fill(mobileA);
    await pageA.locator('input[type="checkbox"]').check();
    await pageA.getByRole('button', { name: /Continue/i }).click(); // Step 4 -> 5

    const [resA] = await Promise.all([
      pageA.waitForResponse(
        (r) => r.url().includes('/api/v1/customers/me/appointments') && r.request().method() === 'POST'
      ),
      pageA.locator('button[type="submit"]').click(),
    ]);
    expect(resA.status()).toBe(201);
    const refA = ((await resA.json()) as { data: { appointment: { reference: string } } }).data.appointment.reference;

    // 2. Customer B books at Mallathalli
    const ctxB = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const pageB = await ctxB.newPage();
    const mobileB = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerTestCustomer(pageB, {
      fullName: 'Mallathalli Customer B',
      mobileNumber: mobileB,
      email: `mallathalli.b.${mobileB}@example.com`,
    });

    await navigateBookToAvailableSlot(pageB, {
      studioName: 'Mallathalli',
      preferredSlotIndex: testInfo.repeatEachIndex + 1,
    });
    await pageB.getByRole('button', { name: /Continue/i }).click(); // Step 3 -> 4
    await pageB.getByPlaceholder('Ananya Sharma').fill('Mallathalli Customer B');
    await pageB.getByPlaceholder('98765 43210').fill(mobileB);
    await pageB.locator('input[type="checkbox"]').check();
    await pageB.getByRole('button', { name: /Continue/i }).click(); // Step 4 -> 5

    const [resB] = await Promise.all([
      pageB.waitForResponse(
        (r) => r.url().includes('/api/v1/customers/me/appointments') && r.request().method() === 'POST'
      ),
      pageB.locator('button[type="submit"]').click(),
    ]);
    expect(resB.status()).toBe(201);
    const refB = ((await resB.json()) as { data: { appointment: { reference: string } } }).data.appointment.reference;

    // 3. Kengeri Manager sees refA, NOT refB, and approves refA
    const kenCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const kenPage = await kenCtx.newPage();
    await loginStaffInBrowser(kenPage, DEV_STAFF_ACCOUNTS.kengeriManager);
    await kenPage.getByRole('button', { name: /Appointments/i }).first().click();
    await expect(kenPage.getByTestId(`staff-appointment-${refA}`)).toBeVisible();
    await expect(kenPage.getByTestId(`staff-appointment-${refB}`)).toHaveCount(0);
    await kenPage.getByTestId(`staff-appointment-${refA}`).getByRole('button', { name: /Approve/i }).click();
    await expect(kenPage.getByTestId(`staff-appointment-${refA}`)).toContainText('CONFIRMED');

    // 4. Mallathalli Staff sees refB, NOT refA
    const malCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const malPage = await malCtx.newPage();
    await loginStaffInBrowser(malPage, DEV_STAFF_ACCOUNTS.mallathalliStaff);
    await malPage.getByRole('button', { name: /Appointments/i }).first().click();
    await expect(malPage.getByTestId(`staff-appointment-${refB}`)).toBeVisible();
    await expect(malPage.getByTestId(`staff-appointment-${refA}`)).toHaveCount(0);

    // 5. Admin sees BOTH refA and refB
    const adminCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();
    await loginStaffInBrowser(adminPage, DEV_STAFF_ACCOUNTS.admin);
    await adminPage.getByRole('button', { name: /Appointments/i }).first().click();
    await expect(adminPage.getByTestId(`staff-appointment-${refA}`)).toBeVisible();
    await expect(adminPage.getByTestId(`staff-appointment-${refB}`)).toBeVisible();

    // Staff can propose an alternative, then cancel a pending proposal.
    const row = adminPage.getByTestId(`staff-appointment-${refA}`);
    await row.getByRole('button', { name: 'Propose reschedule' }).click();
    const proposal = adminPage.getByRole('dialog', { name: 'Propose reschedule' });
    const day = proposal.getByLabel('Proposed date (IST)');
    const nextDay = new Date((await day.inputValue()) + 'T00:00:00Z');
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    await day.fill(nextDay.toISOString().slice(0, 10));
    const times = proposal.getByLabel('Available time (IST)');
    await expect(times).toBeEnabled();
    await times.selectOption({ index: 1 });
    const chosen = await times.inputValue();
    await proposal.getByRole('button', { name: 'Send proposal' }).click();
    await expect(row).toContainText('RESCHEDULE_PROPOSED');
    await expect(row).toContainText(chosen);
    await expect(row.getByRole('button', { name: 'Propose reschedule' })).toHaveCount(0);
    await row.getByRole('button', { name: 'Cancel appointment' }).click();
    const cancellation = adminPage.getByRole('dialog', { name: 'Cancel appointment' });
    const confirm = cancellation.getByRole('button', { name: 'Confirm cancellation' });
    await expect(confirm).toBeDisabled();
    await cancellation.getByLabel('Cancellation reason').fill('Studio unavailable');
    await confirm.click();
    await expect(row).toContainText('CANCELLED');
    await expect(row.getByRole('button', { name: 'Cancel appointment' })).toHaveCount(0);

    await ctxA.close();
    await ctxB.close();
    await kenCtx.close();
    await malCtx.close();
    await adminCtx.close();
  });
});
