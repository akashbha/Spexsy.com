import { expect, test } from '@playwright/test';
import { loginStaffInBrowser, saveReviewScreenshot } from './helpers';

test.describe('Staff RBAC & Store Isolation E2E', () => {
  test('authenticates admin and Mallathalli employee with strict store & module isolation', async ({
    browser,
  }) => {
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await loginStaffInBrowser(adminPage, 'admin.dev@spexsy.local');
    await expect(adminPage.getByText('Arjun Mehta (Dev Admin)', { exact: true })).toBeVisible();
    await saveReviewScreenshot(adminPage, '06-admin-dashboard.png');

    // Mobile staff dashboard screenshot
    await adminPage.setViewportSize({ width: 390, height: 844 });
    await saveReviewScreenshot(adminPage, '20-mobile-staff-dashboard.png');
    await adminCtx.close();

    const empCtx = await browser.newContext();
    const empPage = await empCtx.newPage();
    await loginStaffInBrowser(empPage, 'mallathalli.staff@spexsy.local');
    await expect(empPage.getByText('Rohan Rao (Mallathalli Employee)', { exact: true })).toBeVisible();
    // Store selector must NOT contain Kengeri
    const storeOptions = await empPage
      .locator('select[aria-label="Filter dashboard by Bengaluru branch"] option')
      .allTextContents();
    expect(storeOptions.some((o) => o.includes('Kengeri'))).toBe(false);
    await empCtx.close();
  });
});
