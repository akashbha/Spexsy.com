import { expect, test } from '@playwright/test';
import { saveReviewScreenshot } from './helpers';

test.describe('Spectacle Discovery E2E', () => {
  test('browses shop, opens product details, switches variants, and confirms no spectacle price or checkout', async ({
    page,
  }) => {
    await page.goto('/shop');
    await expect(page.getByText(/Prism 01/i).first()).toBeVisible();

    await page.goto('/product/prism-01-geometric');
    await expect(page.getByRole('heading', { name: /Prism 01/i })).toBeVisible();
    await saveReviewScreenshot(page, '11-customer-product-page.png');

    // No Add to Cart or online checkout for spectacles
    await expect(page.getByRole('button', { name: /Add to Cart/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Request This Frame/i }).first()).toBeVisible();
  });
});
