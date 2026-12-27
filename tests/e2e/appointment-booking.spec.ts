import { expect, test } from '@playwright/test';
import { DEV_STAFF_ACCOUNTS, createIsolatedContext, loginStaffInBrowser, registerCustomerInBrowser, selectAvailableAppointmentSlot } from './helpers';

test.describe('Appointment Booking & Staff Approval', () => {
  test('public can explore /book, authenticated customer submits PENDING booking, staff approves and completes', async ({
    browser,
  }, testInfo) => {
    const customerContext = await createIsolatedContext(browser, testInfo);
    const customerPage = await customerContext.newPage();

    // 1. Public exploration of /book
    await customerPage.goto('/book');
    await expect(customerPage.getByRole('heading', { name: /Book an Eye Checkup/i })).toBeVisible();

    // 2. Register & authenticate customer
    const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(customerPage, {
      fullName: 'Asha Appointment E2E',
      mobileNumber: mobile,
      email: `asha.${mobile}@example.com`,
    });

    // 3. Submit booking on /book
    await customerPage.goto('/book');
    await customerPage.getByRole('button', { name: /Continue/i }).click(); // Step 1 -> 2
    await expect(customerPage.getByRole('heading', {name: /Choose a studio supporting/i})).toBeVisible();
    await customerPage.getByRole('button', { name: /Continue/i }).click(); // Step 2 -> 3
    // Ensure a time slot is selected on Step 3 if none is preselected
    await selectAvailableAppointmentSlot(customerPage, testInfo.repeatEachIndex);
    await customerPage.getByRole('button', { name: /Continue/i }).click(); // Step 3 -> 4
    await customerPage.getByPlaceholder('Ananya Sharma').fill('Asha Appointment E2E');
    await customerPage.getByPlaceholder('98765 43210').fill(mobile);
    await customerPage.locator('input[type="checkbox"]').check();
    await customerPage.getByRole('button', { name: /Continue/i }).click(); // Step 4 -> 5

    const createResPromise = customerPage.waitForResponse(
      (r) => r.url().includes('/api/v1/customers/me/appointments') && r.request().method() === 'POST'
    );
    await customerPage.locator('button[type="submit"]').click();
    const createRes = await createResPromise;
    if (createRes.status() !== 201) {
      throw new Error(`Expected 201, got ${createRes.status()}: ${await createRes.text()}`);
    }
    expect(createRes.status()).toBe(201);
    const createJson = (await createRes.json()) as { data: { appointment: { reference: string; status: string } } };
    const reference = createJson.data.appointment.reference;
    expect(reference).toMatch(/^SPX-APT-[A-Z0-9]{8}$/);
    expect(createJson.data.appointment.status).toBe('PENDING');

    // 4. Customer sees PENDING appointment in /account?tab=appointments
    await customerPage.goto('/account?tab=appointments');
    const card = customerPage.getByTestId(`customer-appointment-${reference}`);
    await expect(card).toBeVisible();
    await expect(card).toContainText('PENDING');

    // 5. Staff approves, checks in, and completes
    const staffContext = await createIsolatedContext(browser, testInfo);
    const staffPage = await staffContext.newPage();
    await loginStaffInBrowser(staffPage, DEV_STAFF_ACCOUNTS.kengeriManager);
    await staffPage.getByRole('button', { name: /Appointments/i }).first().click();

    const staffCard = staffPage.getByTestId(`staff-appointment-${reference}`);
    await expect(staffCard).toBeVisible();
    await staffCard.getByRole('button', { name: /Approve/i }).click();
    await expect(staffCard).toContainText('CONFIRMED');

    await staffCard.getByRole('button', { name: /Check In/i }).click();
    await expect(staffCard).toContainText('CHECKED_IN');

    await staffCard.getByRole('button', { name: /Complete/i }).click();
    await expect(staffCard).toContainText('COMPLETED');

    await customerContext.close();
    await staffContext.close();
  });
});
