import { expect, test } from '@playwright/test';
import { DEV_STAFF_ACCOUNTS, createIsolatedContext, loginStaffInBrowser, navigateBookToAvailableSlot, registerCustomerInBrowser } from './helpers';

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
    await navigateBookToAvailableSlot(customerPage, { preferredSlotIndex: testInfo.repeatEachIndex });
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

  test('staff proposes reschedule, customer accepts, reload persists, staff cancels with reason, and mobile 390x844 works', async ({
    browser,
  }, testInfo) => {
    const customerContext = await createIsolatedContext(browser, testInfo, {
      viewport: { width: 390, height: 844 },
    });
    const staffContext = await createIsolatedContext(browser, testInfo, {
      viewport: { width: 390, height: 844 },
    });
    const customerPage = await customerContext.newPage();
    const staffPage = await staffContext.newPage();

    const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(customerPage, {
      fullName: 'Mobile Reschedule Customer',
      mobileNumber: mobile,
      email: `mobile.resch.${mobile}@example.com`,
    });

    await navigateBookToAvailableSlot(customerPage, { preferredSlotIndex: testInfo.repeatEachIndex });
    await customerPage.getByRole('button', { name: /Continue/i }).click();
    await customerPage.getByPlaceholder('Ananya Sharma').fill('Mobile Reschedule Customer');
    await customerPage.getByPlaceholder('98765 43210').fill(mobile);
    await customerPage.locator('input[type="checkbox"]').check();
    await customerPage.getByRole('button', { name: /Continue/i }).click();

    const [createRes] = await Promise.all([
      customerPage.waitForResponse(
        (r) => r.url().includes('/api/v1/customers/me/appointments') && r.request().method() === 'POST'
      ),
      customerPage.locator('button[type="submit"]').click(),
    ]);
    expect(createRes.status()).toBe(201);
    const reference = ((await createRes.json()) as { data: { appointment: { reference: string } } }).data.appointment.reference;

    await loginStaffInBrowser(staffPage, DEV_STAFF_ACCOUNTS.kengeriManager);
    await staffPage.getByRole('button', { name: /Appointments/i }).first().click();

    const staffCard = staffPage.getByTestId(`staff-appointment-${reference}`);
    await expect(staffCard).toBeVisible();
    await staffCard.getByRole('button', { name: 'Propose reschedule' }).click();
    const proposalDialog = staffPage.getByRole('dialog', { name: 'Propose reschedule' });
    const dayInput = proposalDialog.getByLabel('Proposed date (IST)');
    const nextDay = new Date((await dayInput.inputValue()) + 'T00:00:00Z');
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    await dayInput.fill(nextDay.toISOString().slice(0, 10));
    const timeSelect = proposalDialog.getByLabel('Available time (IST)');
    await expect(timeSelect).toBeEnabled();
    await timeSelect.selectOption({ index: 1 });
    const chosenSlot = await timeSelect.inputValue();
    await proposalDialog.getByRole('button', { name: 'Send proposal' }).click();
    await expect(staffCard).toContainText('RESCHEDULE_PROPOSED');

    // Customer accepts proposed reschedule on /account?tab=appointments and persists after reload
    await customerPage.goto('/account?tab=appointments');
    const custCard = customerPage.getByTestId(`customer-appointment-${reference}`);
    await expect(custCard).toContainText('RESCHEDULE_PROPOSED');
    await custCard.getByRole('button', { name: /Accept Proposed Slot/i }).click();
    await expect(custCard).toContainText('CONFIRMED');
    await expect(custCard).toContainText(chosenSlot);
    await customerPage.reload();
    await expect(customerPage.getByTestId(`customer-appointment-${reference}`)).toContainText('CONFIRMED');

    // Staff reloads dashboard, cancels confirmed appointment with reason, and cancellation persists
    await staffPage.reload();
    await staffPage.getByRole('button', { name: /Appointments/i }).first().click();
    const reloadedCard = staffPage.getByTestId(`staff-appointment-${reference}`);
    await reloadedCard.getByRole('button', { name: 'Cancel appointment' }).click();
    const cancelDialog = staffPage.getByRole('dialog', { name: 'Cancel appointment' });
    const confirmBtn = cancelDialog.getByRole('button', { name: 'Confirm cancellation' });
    await expect(confirmBtn).toBeDisabled();
    await cancelDialog.getByLabel('Cancellation reason').fill('Optometrist unavailable');
    await confirmBtn.click();
    await expect(reloadedCard).toContainText('CANCELLED');
    await staffPage.reload();
    await staffPage.getByRole('button', { name: /Appointments/i }).first().click();
    await expect(staffPage.getByTestId(`staff-appointment-${reference}`)).toContainText('CANCELLED');

    await customerContext.close();
    await staffContext.close();
  });
});
