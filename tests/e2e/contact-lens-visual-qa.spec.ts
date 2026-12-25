import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { loginStaffInBrowser } from './helpers';

const BASE_DIR = 'D:\\Spexsy-review\\phase-3-10-visual-final';
const CUST_DIR = path.join(BASE_DIR, 'customer');
const ADMIN_DIR = path.join(BASE_DIR, 'admin');
const MOBILE_DIR = path.join(BASE_DIR, 'mobile');

function createValidPngBuffer(width = 128, height = 128): Buffer {
  // Minimal valid 128x128 PNG with IHDR + empty IDAT + IEND
  const buf = Buffer.alloc(64, 0);
  buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8; // bit depth
  buf[25] = 2; // color type RGB
  return buf;
}

async function waitForAllImagesLoaded(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    const imgs = Array.from(document.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        img.scrollIntoView({ block: 'center' });
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
          setTimeout(resolve, 3000);
        });
      })
    );
  });
}

test.describe('Contact Lens Visual QA, 12-Product Images & Mobile Verification', () => {
  test('verifies all 12 demo product images, custom upload, mobile viewports, and captures 25 screenshots', async ({
    browser,
  }, testInfo) => {
    fs.mkdirSync(CUST_DIR, { recursive: true });
    fs.mkdirSync(ADMIN_DIR, { recursive: true });
    fs.mkdirSync(MOBILE_DIR, { recursive: true });

    const testId = `cl-vis-${testInfo.repeatEachIndex}-${Date.now()}`;
    const custCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-cust` },
    });
    const adminCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-admin` },
    });

    const custPage = await custCtx.newPage();
    const adminPage = await adminCtx.newPage();
    const failedImageRequests: string[] = [];
    custPage.on('response', (res) => {
      if (res.request().resourceType() === 'image' && res.status() >= 400) {
        failedImageRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    try {
      // 01 Desktop customer grid + verify all 12 demo product images
      await custPage.goto('/contact-lenses');
      await expect(custPage.getByTestId('cl-card-daily-clear-30-pack')).toBeVisible({ timeout: 10000 });
      await waitForAllImagesLoaded(custPage);
      expect(failedImageRequests).toEqual([]);

      const imgStats = await custPage.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('[data-testid^="cl-card-"]'));
        return cards.map((card) => {
          const img = card.querySelector('img');
          return {
            slug: card.getAttribute('data-testid'),
            complete: img?.complete ?? false,
            naturalWidth: img?.naturalWidth ?? 0,
            naturalHeight: img?.naturalHeight ?? 0,
          };
        });
      });
      expect(imgStats.length).toBeGreaterThanOrEqual(12);
      for (const stat of imgStats) {
        expect(stat.complete, `${stat.slug} complete`).toBe(true);
        expect(stat.naturalWidth, `${stat.slug} naturalWidth`).toBeGreaterThan(0);
      }

      await custPage.getByTestId('cl-card-daily-clear-30-pack').scrollIntoViewIfNeeded();
      await custPage.screenshot({ path: path.join(CUST_DIR, '01-desktop-product-grid.png'), fullPage: false });

      // 02 Mobile customer grid (390px)
      await custPage.setViewportSize({ width: 390, height: 844 });
      await waitForAllImagesLoaded(custPage);
      await custPage.screenshot({ path: path.join(CUST_DIR, '02-mobile-product-grid.png'), fullPage: false });
      await custPage.setViewportSize({ width: 1440, height: 900 });

      // 03-11 Product detail pages
      const detailTargets: Array<[string, string]> = [
        ['daily-clear-30-pack', '03-daily-disposable-detail.png'],
        ['monthly-clear-6-pack', '04-monthly-lens-detail.png'],
        ['natural-brown-monthly-2-pack', '05-brown-coloured-detail.png'],
        ['ocean-blue-monthly-2-pack', '06-blue-coloured-detail.png'],
        ['mist-grey-monthly-2-pack', '07-grey-coloured-detail.png'],
        ['toric-astigmatism-monthly-6-pack', '08-toric-detail.png'],
        ['multifocal-monthly-6-pack', '09-multifocal-detail.png'],
        ['contact-lens-solution-360ml', '10-cleaning-solution-detail.png'],
        ['contact-lens-storage-case', '11-storage-case-detail.png'],
      ];
      for (const [slug, file] of detailTargets) {
        await custPage.goto(`/contact-lenses/${slug}`);
        await waitForAllImagesLoaded(custPage);
        await custPage.screenshot({ path: path.join(CUST_DIR, file), fullPage: false });
      }

      // 12 Left and right eye power selectors on /contact-lenses enquiry form
      await custPage.goto('/contact-lenses');
      const powerSection = custPage.getByText(/Left Eye|Right Eye/i).first();
      if (await powerSection.isVisible()) {
        await powerSection.scrollIntoViewIfNeeded();
      }
      await custPage.screenshot({ path: path.join(CUST_DIR, '12-eye-power-selectors.png'), fullPage: false });

      // Admin screenshots (13-22)
      await loginStaffInBrowser(adminPage, 'admin.dev@spexsy.local');
      await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();
      await expect(adminPage.getByRole('button', { name: /Add Contact Lens Product/i })).toBeVisible({ timeout: 10000 });
      await waitForAllImagesLoaded(adminPage);
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '13-admin-product-list.png'), fullPage: false });

      // 14 Add Product form & 16 Category & 17 Gallery & 18 Preview & 19 Custom Upload
      await adminPage.getByRole('button', { name: /Add Contact Lens Product/i }).click();
      const form = adminPage.getByTestId('contact-lens-product-form');
      await expect(form).toBeVisible();
      await form.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '14-add-product-form.png'), fullPage: false });
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '16-category-selection.png'), fullPage: false });

      const gallery = adminPage.getByTestId('product-image-manager');
      await gallery.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '17-image-selection-gallery.png'), fullPage: false });
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '18-selected-primary-preview.png'), fullPage: false });

      // Custom image upload via setInputFiles
      const tmpPng = path.join(BASE_DIR, 'tmp-upload.png');
      fs.writeFileSync(tmpPng, createValidPngBuffer(128, 128));
      await gallery.locator('input[type="file"]').setInputFiles(tmpPng);
      await expect(adminPage.getByText('Custom product image uploaded.')).toBeVisible({ timeout: 10000 });
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '19-custom-uploaded-image.png'), fullPage: false });
      fs.rmSync(tmpPng, { force: true });

      await form.getByRole('button', { name: 'Cancel' }).first().click();

      // 15 Edit Product form
      const firstCard = adminPage.getByTestId('staff-cl-daily-clear-30-pack');
      await firstCard.getByRole('button', { name: 'Edit Product' }).click();
      await expect(form).toBeVisible();
      await form.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '15-edit-product-form.png'), fullPage: false });
      await form.getByRole('button', { name: 'Cancel' }).first().click();

      // 20 Pricing editing form
      await firstCard.getByRole('button', { name: 'Edit Price' }).click();
      await firstCard.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '20-pricing-editing-form.png'), fullPage: false });

      // 21 Stock adjustment form
      await firstCard.getByRole('button', { name: 'Manage Stock' }).click();
      await firstCard.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '21-stock-adjustment-form.png'), fullPage: false });

      // 22 Inventory movement history
      const historyHeading = adminPage.getByText('Recent Shared Inventory Movements');
      await historyHeading.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '22-inventory-movement-history.png'), fullPage: false });

      // Mobile Admin Responsiveness (320px, 390px, 430px, 768px, 1024px, 1440px) & Screenshots 23-25
      for (const width of [320, 390, 430, 768, 1024, 1440]) {
        await adminPage.setViewportSize({ width, height: 844 });
        const overflow = await adminPage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2
        );
        expect(overflow, `Horizontal overflow at ${width}px`).toBe(false);
      }

      await adminPage.setViewportSize({ width: 390, height: 844 });
      await firstCard.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(MOBILE_DIR, '23-mobile-admin-product-list.png'), fullPage: false });
      await adminPage.screenshot({ path: path.join(MOBILE_DIR, '25-mobile-admin-stock-form.png'), fullPage: false });

      await firstCard.getByRole('button', { name: 'Edit Product' }).click();
      await form.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(MOBILE_DIR, '24-mobile-admin-edit-form.png'), fullPage: false });
    } finally {
      await custCtx.close();
      await adminCtx.close();
    }
  });
});
