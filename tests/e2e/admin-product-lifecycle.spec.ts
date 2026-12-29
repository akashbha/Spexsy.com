import { expect, test } from '@playwright/test';
import { loginStaffInBrowser } from './helpers';

test.describe('Admin Product Lifecycle E2E', () => {
  test('creates draft spectacle in StaffCatalogModule, publishes, verifies public API, and archives', async ({
    browser,
  }) => {
    const adminCtx = await browser.newContext();
    const adminPage = await adminCtx.newPage();
    await loginStaffInBrowser(adminPage, 'admin.dev@spexsy.local');

    await adminPage.getByRole('button', { name: /15 Catalog & Availability/i }).click();
    await adminPage.getByRole('button', { name: /Add Product/i }).click();

    const suffix = Date.now().toString().slice(-4);
    const prodName = `SPEXSY Lifecycle ${suffix}`;
    const sku = `SPX-LC-${suffix}`;
    const slug = `spexsy-lifecycle-${suffix}`;

    await adminPage.getByPlaceholder('Product Name').fill(prodName);
    await adminPage.getByPlaceholder('SKU (e.g. SPX-TST-01)').fill(sku);
    await adminPage.getByPlaceholder('Product description').fill('Lifecycle test spectacle.');
    await adminPage.locator('select').nth(2).selectOption('draft');
    await adminPage.getByRole('button', { name: /Create Spectacle/i }).click();

    await expect(adminPage.getByText(prodName).first()).toBeVisible();

    const availability = adminPage.getByLabel('Midnight Black / kengeri').first();
    await availability.selectOption('available');
    await expect(availability).toHaveValue('available');
    await availability.selectOption('unavailable');
    await expect(availability).toHaveValue('unavailable');

    // Draft hidden publicly
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    const draftRes = await custPage.request.get(`/api/v1/products/${slug}`);
    expect(draftRes.status()).toBe(404);

    // Publish
    await adminPage.getByRole('button', { name: 'Publish' }).first().click();
    await expect(adminPage.getByText(/Updated product status to published/i)).toBeVisible();

    const pubRes = await custPage.request.get(`/api/v1/products/${slug}`);
    expect(pubRes.status()).toBe(200);

    // Archive
    await adminPage.getByRole('button', { name: 'Archive' }).first().click();
    await expect(adminPage.getByText(/Updated product status to archived/i)).toBeVisible();

    const archRes = await custPage.request.get(`/api/v1/products/${slug}`);
    expect(archRes.status()).toBe(404);

    await adminCtx.close();
    await custCtx.close();
  });
});
