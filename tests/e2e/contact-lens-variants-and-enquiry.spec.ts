import { expect, test } from '@playwright/test';
import { loginStaffInBrowser } from './helpers';

test.describe('Contact Lens Multi-Variant & Customer Selection E2E', () => {
  test('admin adds second SKU variant, customer selects variant and eye, and solutions omit power selectors', async ({
    browser,
  }, testInfo) => {
    const testId = `cl-var-${testInfo.repeatEachIndex}-${Date.now()}`;
    const adminCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-admin` },
    });
    const custCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-cust` },
    });

    const adminPage = await adminCtx.newPage();
    const custPage = await custCtx.newPage();
    const newSku = `SPX-CL-VAR-${Date.now().toString().slice(-5)}`;

    try {
      await loginStaffInBrowser(adminPage, 'admin.dev@spexsy.local');
      await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();
      const card = adminPage.getByTestId('staff-cl-daily-clear-30-pack');
      await expect(card).toBeVisible({ timeout: 10000 });

      await card.getByRole('button', { name: 'Add Variant' }).click();
      const varForm = adminPage.getByTestId('add-variant-form-daily-clear-30-pack');
      await expect(varForm).toBeVisible();
      await varForm.getByPlaceholder('Variant SKU').fill(newSku);
      await varForm.getByPlaceholder('Variant Label (e.g. -2.00 SPH)').fill('-2.50 SPH');
      await varForm.getByPlaceholder('Variant Price (INR)').fill('2799');
      await varForm.getByPlaceholder('Sphere Power (e.g. -2.00)').fill('-2.50');
      await varForm.getByRole('button', { name: 'Save Variant' }).click();

      const varList = adminPage.getByTestId('staff-variants-daily-clear-30-pack');
      await expect(varList).toContainText(newSku, { timeout: 10000 });
      await expect(varList).toContainText('-2.50 SPH');

      // Customer selects the new variant and Left Eye Only
      await custPage.goto('/contact-lenses/product/daily-clear-30-pack');
      await expect(custPage.getByRole('button', { name: /-2\.50 SPH/i })).toBeVisible({ timeout: 10000 });
      await custPage.getByRole('button', { name: /-2\.50 SPH/i }).click();
      await custPage.getByLabel(/Eye Selection/i).selectOption('left');
      const reqLink = custPage.getByRole('link', { name: /Request Contact Lenses/i });
      const href = await reqLink.getAttribute('href');
      expect(href).toContain(`sku=${newSku}`);
      expect(href).toContain('eye=left');

      // Accessory/solution omits eye/power selectors
      await custPage.goto('/contact-lenses/product/contact-lens-storage-case');
      await expect(custPage.locator('h1')).toBeVisible({ timeout: 10000 });
      await expect(custPage.getByLabel(/Eye Selection/i)).toHaveCount(0);
    } finally {
      await adminCtx.close();
      await custCtx.close();
    }
  });
});
