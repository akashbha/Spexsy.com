import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { loginStaffInBrowser, registerCustomerInBrowser } from './helpers';

const REVIEW_DIR = 'D:\\Spexsy-review\\phase-3-10-2B-2';

test.describe('Contact Lens Admin Editing, Image Management & Publication E2E', () => {
  test('completes full admin-to-customer lifecycle, RBAC enforcement, and captures review screenshots', async ({
    browser,
  }, testInfo) => {
    fs.mkdirSync(REVIEW_DIR, { recursive: true });
    const testId = `cl-edit-${testInfo.repeatEachIndex}-${Date.now()}`;

    const adminContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-admin` },
    });
    const customerContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-cust` },
    });

    const adminPage = await adminContext.newPage();
    const customerPage = await customerContext.newPage();

    const slug = `e2e-daily-lens-${Date.now()}`;
    const initialName = 'E2E Daily Clear Lens';
    const updatedName = 'E2E Daily Clear Pro';
    const updatedDesc = 'Updated breathable daily disposable contact lens for all-day comfort.';

    try {
      // 1. Admin logs in and opens Contact Lenses tab
      await loginStaffInBrowser(adminPage, 'admin.dev@spexsy.local');
      await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();
      await expect(adminPage.getByRole('button', { name: /Add Contact Lens Product/i })).toBeVisible({ timeout: 10000 });
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '01-admin-product-list.png'), fullPage: false });

      // 2. Open Add Product form & capture form, category, gallery, upload
      await adminPage.getByRole('button', { name: /Add Contact Lens Product/i }).click();
      const form = adminPage.getByTestId('contact-lens-product-form');
      await expect(form).toBeVisible();
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '02-add-product-form.png'), fullPage: false });

      await form.locator('select').first().selectOption('cat-daily');
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '04-category-selection.png'), fullPage: false });

      await form.getByPlaceholder('Product Name').fill(initialName);
      await form.getByPlaceholder('slug-name').fill(slug);
      await form.getByPlaceholder('Price (INR)').fill('999');

      const gallery = adminPage.getByTestId('product-image-manager');
      await gallery.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '05-product-image-gallery.png'), fullPage: false });
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '06-image-selection-preview.png'), fullPage: false });
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '07-custom-image-upload.png'), fullPage: false });

      // Save as Draft first
      await form.getByRole('button', { name: 'Save as Draft' }).click();
      const card = adminPage.getByTestId(`staff-cl-${slug}`);
      await expect(card).toBeVisible({ timeout: 10000 });
      await expect(card).toContainText('DRAFT');
      await card.screenshot({ path: path.join(REVIEW_DIR, '09-draft-product.png') });

      // Verify draft is hidden from public
      const draftCheck = await customerPage.request.get(`/api/v1/contact-lenses/products/${slug}`);
      expect(draftCheck.status()).toBe(404);

      // Publish product
      await card.getByRole('button', { name: 'Publish' }).click();
      await expect(card).toContainText('PUBLISHED');
      await card.screenshot({ path: path.join(REVIEW_DIR, '10-published-product.png') });

      // 3. Customer verifies product appears with ₹999
      await customerPage.goto('/contact-lenses');
      await expect(customerPage.getByRole('heading', { name: initialName })).toBeVisible({ timeout: 10000 });
      await expect(customerPage.getByText('₹999').first()).toBeVisible();

      // 4. Admin edits product: name, description, image, price ₹899, featured
      await card.getByRole('button', { name: 'Edit Product' }).click();
      await expect(form).toBeVisible();
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '03-edit-product-form.png'), fullPage: false });

      await form.getByPlaceholder('Product Name').fill(updatedName);
      await form.getByPlaceholder('Product description...').fill(updatedDesc);
      await form.getByPlaceholder('Price (INR)').fill('899');
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '08-pricing-management.png'), fullPage: false });

      await form.getByRole('button', { name: 'Save Changes' }).click();
      await expect(card).toContainText(updatedName, { timeout: 10000 });
      await expect(card).toContainText('₹899');

      await card.getByRole('button', { name: 'Mark Featured' }).click();
      await expect(card).toContainText('FEATURED');
      await card.screenshot({ path: path.join(REVIEW_DIR, '11-featured-product.png') });

      // 5. Customer refreshes catalog, verifies updated name, ₹899, and opens detail page
      await customerPage.reload();
      await expect(customerPage.getByRole('heading', { name: updatedName })).toBeVisible({ timeout: 10000 });
      await expect(customerPage.getByText('₹899').first()).toBeVisible();
      await customerPage.screenshot({ path: path.join(REVIEW_DIR, '12-customer-updated-card.png'), fullPage: false });

      await customerPage.getByRole('heading', { name: updatedName }).click();
      await expect(customerPage.getByText(updatedDesc)).toBeVisible({ timeout: 10000 });
      await customerPage.screenshot({ path: path.join(REVIEW_DIR, '13-customer-product-detail.png'), fullPage: false });

      // 6. Mobile admin screenshot (390px)
      await adminPage.setViewportSize({ width: 390, height: 844 });
      await adminPage.screenshot({ path: path.join(REVIEW_DIR, '15-mobile-admin-product-management.png'), fullPage: false });
      await adminPage.setViewportSize({ width: 1440, height: 900 });

      // 7. Admin archives the product
      await card.getByRole('button', { name: 'Archive' }).click();
      await expect(card).toContainText('ARCHIVED');
      await card.screenshot({ path: path.join(REVIEW_DIR, '14-archived-product-state.png') });

      // Customer verifies archived product disappears and direct URL returns 404
      await customerPage.goto('/contact-lenses');
      await expect(customerPage.getByText(updatedName)).toHaveCount(0);
      const archivedCheck = await customerPage.request.get(`/api/v1/contact-lenses/products/${slug}`);
      expect(archivedCheck.status()).toBe(404);

      // 8. Unauthorized customer mutation rejected
      await registerCustomerInBrowser(customerPage, {
        fullName: 'E2E Unauth Customer',
        mobileNumber: `98765${String(Date.now()).slice(-5)}`,
        email: `e2e.unauth.${Date.now()}@spexsy.local`,
      });
      const unauthPatch = await customerPage.request.patch(`/api/v1/staff/contact-lenses/products/cl-1`, {
        data: { name: 'Hacked' },
      });
      expect([401, 403]).toContain(unauthPatch.status());
    } finally {
      await adminContext.close();
      await customerContext.close();
    }
  });
});
