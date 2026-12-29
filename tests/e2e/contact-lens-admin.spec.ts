import { expect, test } from '@playwright/test';
import { DEV_STAFF_ACCOUNTS, createIsolatedContext, loginStaffInBrowser } from './helpers';

test.describe('Contact Lens Admin & Shared Inventory E2E', () => {
  test('admin creates contact lens product, verifies in customer catalog, and archives it', async ({
    browser,
  }, testInfo) => {
    const adminCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();

    await loginStaffInBrowser(adminPage, DEV_STAFF_ACCOUNTS.admin);
    await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();

    await adminPage.getByRole('button', { name: /Add Contact Lens Product/i }).click();
    const slug = `demo-cl-${Date.now()}`;
    await adminPage.getByPlaceholder('Product Name').fill('Monthly Demo Test Lens');
    await adminPage.getByPlaceholder('slug-name').fill(slug);
    await adminPage.getByPlaceholder('Price (INR)').fill('999');
    await adminPage.getByPlaceholder('Stock').fill('50');
    await adminPage.getByRole('button', { name: /^Create$/i }).click();

    const staffCard = adminPage.getByTestId(`staff-cl-${slug}`);
    await expect(staffCard).toBeVisible();
    await expect(staffCard).toContainText('₹999');
    await expect(staffCard).toContainText('Available: 50');

    await staffCard.getByRole('button', { name: 'Manage Stock' }).click();
    await expect(staffCard.getByLabel('Stock variant')).toContainText('50 available');
    await staffCard.getByLabel('Adjustment quantity').fill('3');
    await staffCard.getByRole('button', { name: 'Apply Adjustment' }).click();
    await expect(staffCard).toContainText('Available: 53');

    // Customer sees published product on /contact-lenses
    const custCtx = await createIsolatedContext(browser, testInfo);
    const custPage = await custCtx.newPage();
    await custPage.goto('/contact-lenses');
    await expect(custPage.getByTestId(`cl-card-${slug}`)).toBeVisible();
    await expect(custPage.getByTestId(`cl-card-${slug}`)).toContainText('₹999');

    // Admin archives product -> disappears from customer catalog
    await staffCard.getByRole('button', { name: /Archive/i }).click();
    await expect(staffCard).toContainText('ARCHIVED');
    await custPage.reload();
    await expect(custPage.getByTestId(`cl-card-${slug}`)).toHaveCount(0);

    await adminCtx.close();
    await custCtx.close();
  });
});
