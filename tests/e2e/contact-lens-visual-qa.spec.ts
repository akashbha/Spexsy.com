import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { expect, test } from '@playwright/test';
import { loginStaffInBrowser } from './helpers';

const BASE_DIR = 'D:\\Spexsy-review\\phase-3-10-verified-final';
const CUST_DIR = path.join(BASE_DIR, 'customer');
const ADMIN_DIR = path.join(BASE_DIR, 'admin');
const MOBILE_DIR = path.join(BASE_DIR, 'mobile');

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createValidPngBuffer(width = 64, height = 64): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(rowSize * height, 0);
  for (let y = 0; y < height; y++) {
    const offset = y * rowSize;
    raw[offset] = 0; // filter none
    for (let x = 0; x < width; x++) {
      raw[offset + 1 + x * 3] = 52;
      raw[offset + 2 + x * 3] = 72;
      raw[offset + 3 + x * 3] = 245;
    }
  }
  const idat = zlib.deflateSync(raw);
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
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
  test('returns not-found state for invalid contact lens product slug', async ({ page }) => {
    await page.goto('/contact-lenses/product/non-existent-slug-check');
    await expect(page.getByText(/Page not found|not found/i).first()).toBeVisible({ timeout: 10000 });
  });

  test('verifies all 12 demo product detail pages, custom upload lifecycle, mobile viewports, and captures screenshots', async ({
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
      // Fetch published products from API
      const apiRes = await custPage.request.get('/api/v1/contact-lenses/products');
      expect(apiRes.status()).toBe(200);
      const apiJson = (await apiRes.json()) as {
        data: { items: Array<{ slug: string; name: string; sellingPricePaise: number; packSize: string; images: Array<{ url: string; isPrimary: boolean }> }> };
      };
      const products = apiJson.data.items;
      expect(products.length).toBeGreaterThanOrEqual(12);

      // 01 Desktop customer grid
      await custPage.goto('/contact-lenses');
      await expect(custPage.getByTestId(`cl-card-${products[0].slug}`)).toBeVisible({ timeout: 10000 });
      await waitForAllImagesLoaded(custPage);
      expect(failedImageRequests).toEqual([]);

      await custPage.getByTestId(`cl-card-${products[0].slug}`).scrollIntoViewIfNeeded();
      await custPage.screenshot({ path: path.join(CUST_DIR, '01-desktop-product-grid.png'), fullPage: false });

      // 02 Mobile customer grid (390px) — scroll to actual product catalog
      await custPage.setViewportSize({ width: 390, height: 844 });
      await custPage.getByTestId(`cl-card-${products[0].slug}`).scrollIntoViewIfNeeded();
      await waitForAllImagesLoaded(custPage);
      await custPage.screenshot({ path: path.join(CUST_DIR, '02-mobile-product-grid.png'), fullPage: false });
      await custPage.setViewportSize({ width: 1440, height: 900 });

      // Click View Details from catalog for first product
      await custPage.getByTestId(`cl-card-${products[0].slug}`).getByRole('link', { name: /View Details/i }).click();
      await expect(custPage).toHaveURL(new RegExp(`/contact-lenses/product/${products[0].slug}$`));

      // Verify all 12 published product detail pages + direct navigation + reload
      for (let i = 0; i < products.length; i++) {
        const p = products[i];
        await custPage.goto(`/contact-lenses/product/${p.slug}`);
        await expect(custPage.getByRole('heading', { name: p.name })).toBeVisible({ timeout: 10000 });
        const formattedPrice = `₹${Math.round(p.sellingPricePaise / 100).toLocaleString('en-IN')}`;
        await expect(custPage.getByText(formattedPrice).first()).toBeVisible();
        await expect(custPage.getByText(p.packSize).first()).toBeVisible();
        await expect(custPage.getByText(/Page not found/i)).toHaveCount(0);

        await waitForAllImagesLoaded(custPage);
        const primaryUrl = (p.images.find((img) => img.isPrimary) ?? p.images[0])?.url;
        const detailImg = custPage.locator('main img, div img').first();
        await expect(detailImg).toBeVisible();
        const imgSrc = await detailImg.getAttribute('src');
        expect(imgSrc).toBe(primaryUrl);
        expect(imgSrc).not.toContain('neutral-placeholder.svg');

        const padded = String(i + 3).padStart(2, '0');
        await custPage.screenshot({
          path: path.join(CUST_DIR, `${padded}-detail-${p.slug}.png`),
          fullPage: false,
        });
      }

      // 15 Eye power selectors on /contact-lenses enquiry form
      await custPage.goto('/contact-lenses');
      const powerSection = custPage.getByText(/Left Eye|Right Eye/i).first();
      if (await powerSection.isVisible()) {
        await powerSection.scrollIntoViewIfNeeded();
      }
      await custPage.screenshot({ path: path.join(CUST_DIR, '15-eye-power-selectors.png'), fullPage: false });

      // Admin screenshots & Custom Upload Lifecycle
      await loginStaffInBrowser(adminPage, 'admin.dev@spexsy.local');
      await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();
      await expect(adminPage.getByRole('button', { name: /Add Contact Lens Product/i })).toBeVisible({ timeout: 10000 });
      await waitForAllImagesLoaded(adminPage);
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '16-admin-product-list.png'), fullPage: false });

      // Edit first product: upload custom PNG, set as primary, save, reload, verify on customer, then restore
      const firstCard = adminPage.getByTestId(`staff-cl-${products[0].slug}`);
      await firstCard.getByRole('button', { name: 'Edit Product' }).click();
      const form = adminPage.getByTestId('contact-lens-product-form');
      await expect(form).toBeVisible();
      await form.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '17-edit-product-form.png'), fullPage: false });

      const gallery = adminPage.getByTestId('product-image-manager');
      await gallery.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '18-image-selection-gallery.png'), fullPage: false });

      const tmpPng = path.join(BASE_DIR, 'tmp-upload.png');
      fs.writeFileSync(tmpPng, createValidPngBuffer(128, 128));
      await gallery.locator('input[type="file"]').setInputFiles(tmpPng);
      await expect(adminPage.getByText('Custom product image uploaded.')).toBeVisible({ timeout: 10000 });
      fs.rmSync(tmpPng, { force: true });

      // Set newly uploaded image (last) as Primary
      await gallery.getByRole('button', { name: 'Set Primary' }).last().click();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '19-custom-uploaded-primary.png'), fullPage: false });

      await form.getByRole('button', { name: 'Save Changes' }).click();
      await expect(adminPage.getByText(/Updated .* successfully/i)).toBeVisible({ timeout: 10000 });
      // Wait for transient notification to auto-dismiss
      await expect(adminPage.getByText(/Updated .* successfully/i)).toHaveCount(0, { timeout: 6000 });

      // Reload admin dashboard and verify custom uploaded image persists
      await adminPage.reload();
      await adminPage.getByRole('button', { name: '04 Contact Lenses' }).click();
      await expect(firstCard.locator('img')).toHaveAttribute('src', /\/api\/v1\/contact-lenses\/uploads\/cl-img-.*\.png/);

      // Verify customer catalog & detail page show the uploaded image
      await custPage.goto(`/contact-lenses/product/${products[0].slug}`);
      await expect(custPage.locator('img').first()).toHaveAttribute('src', /\/api\/v1\/contact-lenses\/uploads\/cl-img-.*\.png/);

      // Restore original primary image & remove test image
      await firstCard.getByRole('button', { name: 'Edit Product' }).click();
      await gallery.getByRole('button', { name: 'Set Primary' }).first().click();
      await gallery.getByTitle('Remove Image').last().click();
      await form.getByRole('button', { name: 'Save Changes' }).click();
      await expect(adminPage.getByText(/Updated .* successfully/i)).toHaveCount(0, { timeout: 6000 });

      // Pricing & Stock adjustment & History screenshots
      await firstCard.getByRole('button', { name: 'Edit Price' }).click();
      await firstCard.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '20-pricing-editing-form.png'), fullPage: false });

      await firstCard.getByRole('button', { name: 'Manage Stock' }).click();
      await firstCard.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '21-stock-adjustment-form.png'), fullPage: false });

      const historyHeading = adminPage.getByText('Recent Shared Inventory Movements');
      await historyHeading.scrollIntoViewIfNeeded();
      await adminPage.screenshot({ path: path.join(ADMIN_DIR, '22-inventory-movement-history.png'), fullPage: false });

      // Mobile Admin Responsiveness (320, 390, 430, 768, 1024, 1440) & Screenshots 23-25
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
