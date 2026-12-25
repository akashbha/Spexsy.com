import { expect, test } from '@playwright/test';
import { createIsolatedContext } from './helpers';

test.describe('Contact Lens Catalog & Pricing Isolation E2E', () => {
  test('guest can browse /contact-lenses and view contact lens prices while spectacles omit prices', async ({
    browser,
  }, testInfo) => {
    const ctx = await createIsolatedContext(browser, testInfo);
    const page = await ctx.newPage();

    await page.goto('/contact-lenses');
    await expect(page.getByRole('heading').first()).toBeVisible();

    const clRes = await page.request.get('/api/v1/contact-lenses/products');
    expect(clRes.status()).toBe(200);
    const clJson = (await clRes.json()) as {
      data: { items: Array<{ name: string; sellingPricePaise: number }> };
    };
    expect(clJson.data.items.length).toBe(12);
    expect(clJson.data.items[0].sellingPricePaise).toBeGreaterThan(0);

    // Spectacles must omit pricing
    const specRes = await page.request.get('/api/v1/products');
    expect(specRes.status()).toBe(200);
    const specJson = (await specRes.json()) as { data: { products: Array<Record<string, unknown>> } };
    expect(specJson.data.products.length).toBeGreaterThan(0);
    expect(specJson.data.products[0].priceInr).toBeUndefined();

    await ctx.close();
  });
});
