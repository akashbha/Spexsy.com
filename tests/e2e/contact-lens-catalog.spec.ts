import { expect, test } from '@playwright/test';
import { createIsolatedContext } from './helpers';

test.describe('Contact Lens Catalog & Pricing Isolation E2E', () => {
  test('guest can browse /contact-lenses, view prices, search, open product details, while spectacles omit prices', async ({
    browser,
  }, testInfo) => {
    const ctx = await createIsolatedContext(browser, testInfo);
    const page = await ctx.newPage();

    await page.goto('/contact-lenses');
    await expect(page.getByRole('heading', { name: /Browse Contact Lenses/i })).toBeVisible();

    // Verify rendered demo products & prices
    const dailyCard = page.getByTestId('cl-card-daily-clear-30-pack');
    await expect(dailyCard).toBeVisible();
    await expect(dailyCard).toContainText('Daily Clear Contact Lenses');
    await expect(dailyCard).toContainText('₹2,699');

    await expect(page.getByTestId('cl-card-monthly-clear-3-pack')).toContainText('₹749');
    await expect(page.getByTestId('cl-card-multipurpose-solution-120ml')).toContainText('₹259');

    // Verify product image loads with naturalWidth > 0
    await dailyCard.locator('img').scrollIntoViewIfNeeded();
    await expect
      .poll(async () =>
        dailyCard.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)
      )
      .toBe(true);

    // Search filters products
    await page.getByLabel('Search contact lenses').fill('Multifocal');
    await expect(page.getByTestId('cl-card-monthly-multifocal-3-pack')).toBeVisible();
    await expect(dailyCard).toHaveCount(0);

    // Clear search and open Daily Clear detail page
    await page.getByLabel('Search contact lenses').fill('');
    await dailyCard.getByRole('link', { name: /View Details/i }).click();
    await expect(page).toHaveURL(/\/contact-lenses\/product\/daily-clear-30-pack/);
    await expect(page.getByRole('heading', { name: 'Daily Clear Contact Lenses' })).toBeVisible();
    await expect(page.getByText('₹2,699')).toBeVisible();
    await expect(page.getByLabel(/Left Eye/i)).toBeVisible();
    await expect(page.getByLabel(/Right Eye/i)).toBeVisible();

    // Lens solutions must NOT display power selectors
    await page.goto('/contact-lenses/product/multipurpose-solution-120ml');
    await expect(page.getByRole('heading', { name: 'Multipurpose Lens Solution' })).toBeVisible();
    await expect(page.getByLabel(/Left Eye/i)).toHaveCount(0);
    await expect(page.getByLabel(/Right Eye/i)).toHaveCount(0);

    // Spectacles must omit pricing
    const specRes = await page.request.get('/api/v1/products');
    expect(specRes.status()).toBe(200);
    const specJson = (await specRes.json()) as { data: { products: Array<Record<string, unknown>> } };
    expect(specJson.data.products.length).toBeGreaterThan(0);
    expect(specJson.data.products[0].priceInr).toBeUndefined();

    await ctx.close();
  });
});
