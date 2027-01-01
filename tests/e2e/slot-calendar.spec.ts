import { expect, test } from '@playwright/test';
import {
  DEV_STAFF_ACCOUNTS,
  createIsolatedContext,
  loginStaffInBrowser,
} from './helpers';

test.describe('Staff Slot Calendar Management & Isolation E2E', () => {
  test('admin configures studio slots, blocks/unblocks, manages holidays, persists reload, and enforces restricted staff isolation', async ({
    browser,
  }, testInfo) => {
    const adminCtx = await createIsolatedContext(browser, testInfo, {
      viewport: { width: 1280, height: 800 },
    });
    const malCtx = await createIsolatedContext(browser, testInfo, {
      viewport: { width: 390, height: 844 },
    });
    const adminPage = await adminCtx.newPage();
    const malPage = await malCtx.newPage();

    // 1. Admin opens 07 Slot Calendar, tests rapid studio switching, and selects tomorrow IST
    await loginStaffInBrowser(adminPage, DEV_STAFF_ACCOUNTS.admin);
    await adminPage.getByRole('button', { name: '07 Slot Calendar' }).click();
    const panel = adminPage.getByTestId('staff-slot-calendar-panel');
    await expect(panel).toBeVisible();

    const storeSelect = panel.getByLabel('Select store for slot configuration');
    await storeSelect.selectOption('spexsy-mallathalli');
    await storeSelect.selectOption('spexsy-kengeri');
    await expect(storeSelect).toHaveValue('spexsy-kengeri');

    await panel.getByLabel('Next day').click();
    const selectedDate = await panel.getByLabel('Calendar date (IST)').inputValue();

    // 2. Block 11:00 AM via the Block Specific Slot form and verify persistence across reload
    await panel.getByLabel('Block slot date').fill(selectedDate);
    await panel.getByLabel('Block slot time').fill('11:00 AM');
    await panel.getByLabel('Block slot reason').fill('Calibration window');
    const [blockRes] = await Promise.all([
      adminPage.waitForResponse(
        (r) => r.url().includes('/api/v1/staff/appointments/slots') && r.request().method() === 'PATCH'
      ),
      panel.getByRole('button', { name: 'Block Slot' }).click(),
    ]);
    if (blockRes.status() === 409) {
      await adminPage.getByRole('dialog', { name: /Confirm Slot Block/i }).getByRole('button', { name: 'Confirm Change' }).click();
    }
    await expect(panel.getByText(`${selectedDate} · 11:00 AM (Calibration window)`)).toBeVisible();

    await adminPage.reload();
    await adminPage.getByRole('button', { name: '07 Slot Calendar' }).click();
    await expect(adminPage.getByText(`${selectedDate} · 11:00 AM (Calibration window)`)).toBeVisible();

    // Unblock cleanly
    const blockedRow = adminPage.getByText(`${selectedDate} · 11:00 AM (Calibration window)`).locator('..');
    await blockedRow.getByRole('button', { name: 'Unblock' }).click();
    await expect(adminPage.getByText(`${selectedDate} · 11:00 AM (Calibration window)`)).toHaveCount(0);

    // 3. Add and remove a holiday cleanly
    await adminPage.getByLabel('Holiday date').fill(selectedDate);
    await adminPage.getByLabel('Holiday reason').fill('Inventory Audit Day');
    const [holidayRes] = await Promise.all([
      adminPage.waitForResponse(
        (r) => r.url().includes('/api/v1/staff/appointments/slots') && r.request().method() === 'PATCH'
      ),
      adminPage.getByRole('button', { name: 'Add Holiday' }).click(),
    ]);
    if (holidayRes.status() === 409) {
      await adminPage.getByRole('dialog', { name: /Confirm Studio Holiday/i }).getByRole('button', { name: 'Confirm Change' }).click();
    }
    await expect(adminPage.getByText(`${selectedDate} — Inventory Audit Day`)).toBeVisible();
    const holidayRow = adminPage.getByText(`${selectedDate} — Inventory Audit Day`).locator('..');
    await holidayRow.getByRole('button', { name: 'Remove' }).click();
    await expect(adminPage.getByText(`${selectedDate} — Inventory Audit Day`)).toHaveCount(0);

    // 4. Restricted Kengeri Manager on mobile 390x844 sees only SPEXSY Kengeri and no overflow
    await loginStaffInBrowser(malPage, DEV_STAFF_ACCOUNTS.kengeriManager);
    await malPage.getByRole('button', { name: '07 Slot Calendar' }).click();
    const malPanel = malPage.getByTestId('staff-slot-calendar-panel');
    await expect(malPanel).toBeVisible();
    const storeOptions = await malPanel
      .getByLabel('Select store for slot configuration')
      .locator('option')
      .allTextContents();
    expect(storeOptions).toEqual(['SPEXSY Kengeri']);

    // Restricted manager cannot modify Mallathalli slot configuration (403)
    const forbiddenPatch = await malPage.request.patch('/api/v1/staff/appointments/slots', {
      data: { storeId: 'spexsy-mallathalli', defaultCapacity: 3 },
    });
    expect(forbiddenPatch.status()).toBe(403);

    const hasOverflow = await malPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);

    await adminCtx.close();
    await malCtx.close();
  });
});
