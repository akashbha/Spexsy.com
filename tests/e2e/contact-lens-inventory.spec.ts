import { expect, test } from '@playwright/test';
import { DEV_STAFF_ACCOUNTS, createIsolatedContext, loginStaffInBrowser } from './helpers';

test.describe('Contact Lens Admin Pricing & Shared Inventory E2E', () => {
  test('admin updates price, adjusts shared stock (+25, -7, 0, +20), and syncs customer catalog', async ({
    browser,
  }, testInfo) => {
    const adminCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();

    await loginStaffInBrowser(adminPage, DEV_STAFF_ACCOUNTS.admin);
    await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();

    await adminPage.getByRole('button', { name: /Add Contact Lens Product/i }).click();
    const slug = `inv-cl-${Date.now()}`;
    await adminPage.getByPlaceholder('Product Name').fill('Daily Inventory Test Lens');
    await adminPage.getByPlaceholder('slug-name').fill(slug);
    await adminPage.getByPlaceholder('Price (INR)').fill('999');
    await adminPage.getByPlaceholder('Stock').fill('50');
    await adminPage.getByRole('button', { name: /^Create$/i }).click();

    const staffCard = adminPage.getByTestId(`staff-cl-${slug}`);
    await expect(staffCard).toBeVisible();

    // Update price ₹999 -> ₹899
    await staffCard.getByRole('button', { name: /Edit Price/i }).click();
    await staffCard.getByLabel('New Price INR').fill('899');
    await staffCard.getByRole('button', { name: /Save Price/i }).click();
    await expect(staffCard).toContainText('₹899');

    // Add 25 -> 75
    await staffCard.getByRole('button', { name: /Manage Stock/i }).click();
    await staffCard.getByLabel('Adjustment quantity').fill('25');
    await staffCard.getByRole('button', { name: /Apply Adjustment/i }).click();
    await expect(staffCard).toContainText('Available: 75');

    // Reduce 7 -> 68
    await staffCard.getByRole('button', { name: /Manage Stock/i }).click();
    await staffCard.getByLabel('Adjustment mode').selectOption('reduce');
    await staffCard.getByLabel('Adjustment quantity').fill('7');
    await staffCard.getByRole('button', { name: /Apply Adjustment/i }).click();
    await expect(staffCard).toContainText('Available: 68');

    // Correct to 0 -> OUT_OF_STOCK
    await staffCard.getByRole('button', { name: /Manage Stock/i }).click();
    await staffCard.getByLabel('Adjustment mode').selectOption('correct');
    await staffCard.getByLabel('Adjustment quantity').fill('0');
    await staffCard.getByRole('button', { name: /Apply Adjustment/i }).click();
    await expect(staffCard).toContainText('OUT_OF_STOCK');

    // Customer sees ₹899 and Out of Stock
    const custCtx = await createIsolatedContext(browser, testInfo);
    const custPage = await custCtx.newPage();
    await custPage.goto('/contact-lenses');
    const custCard = custPage.getByTestId(`cl-card-${slug}`);
    await expect(custCard).toContainText('₹899');
    await expect(custCard).toContainText('Out of Stock');

    // Restore 20 -> Available
    await staffCard.getByRole('button', { name: /Manage Stock/i }).click();
    await staffCard.getByLabel('Adjustment mode').selectOption('add');
    await staffCard.getByLabel('Adjustment quantity').fill('20');
    await staffCard.getByRole('button', { name: /Apply Adjustment/i }).click();
    await expect(staffCard).toContainText('Available: 20');

    await custPage.reload();
    await expect(custCard).toContainText('Available');

    await adminCtx.close();
    await custCtx.close();
  });
});
