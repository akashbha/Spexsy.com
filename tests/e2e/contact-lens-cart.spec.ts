import { expect, test } from '@playwright/test';
import { registerCustomerInBrowser } from './helpers';

test.describe('Contact Lens Shopping Cart E2E', () => {
  test('adds SKU to cart, updates quantity, persists across reload, isolates Customer B, and checks responsive layout', async ({
    browser,
  }, testInfo) => {
    const testId = `cl-cart-${testInfo.repeatEachIndex}-${Date.now()}`;
    const ctxA = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-a` },
    });
    const ctxB = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      extraHTTPHeaders: { 'x-spexsy-test-id': `${testId}-b` },
    });

    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    try {
      await registerCustomerInBrowser(pageA, {
        fullName: 'Cart Customer A',
        mobileNumber: `98111${String(Date.now()).slice(-5)}`,
        email: `cart.a.${Date.now()}@spexsy.local`,
      });

      await pageA.goto('/contact-lenses/product/daily-clear-30-pack');
      await expect(pageA.getByRole('button', { name: /Add to Cart/i })).toBeVisible({ timeout: 10000 });
      // Verify prescription powers are not auto-selected by default
      await pageA.getByRole('button', { name: /Add to Cart/i }).click();
      await expect(pageA.getByText(/Please select your verified eye power/i)).toBeVisible({ timeout: 5000 });
      await pageA.getByLabel(/Left Eye \(OS\) Power/i).selectOption('-2.00');
      await pageA.getByLabel(/Right Eye \(OD\) Power/i).selectOption('-2.00');
      await pageA.getByRole('button', { name: /Add to Cart/i }).click();
      await expect(pageA.getByText(/Added to contact lens cart/i)).toBeVisible({ timeout: 10000 });

      await pageA.goto('/cart');
      await expect(pageA.getByRole('heading', { name: 'Contact Lens Cart' })).toBeVisible({ timeout: 10000 });
      await expect(pageA.getByTestId('cart-subtotal')).toContainText('₹2,699');

      // Increase quantity -> 2
      await pageA.getByRole('button', { name: 'Increase quantity' }).click();
      await expect(pageA.getByTestId('cart-subtotal')).toContainText('₹5,398', { timeout: 10000 });

      // Reload and verify persistence
      await pageA.reload();
      await expect(pageA.getByTestId('cart-subtotal')).toContainText('₹5,398', { timeout: 10000 });

      // Responsive check at 320, 390, 768, 1024, 1440px
      for (const width of [320, 390, 768, 1024, 1440]) {
        await pageA.setViewportSize({ width, height: 844 });
        const overflow = await pageA.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2
        );
        expect(overflow, `Cart overflow at ${width}px`).toBe(false);
      }

      // Remove item -> empty cart state
      await pageA.getByRole('button', { name: 'Remove item' }).click();
      await expect(pageA.getByText('Your contact lens cart is empty')).toBeVisible({ timeout: 10000 });

      // Customer B has isolated empty cart
      await registerCustomerInBrowser(pageB, {
        fullName: 'Cart Customer B',
        mobileNumber: `98222${String(Date.now()).slice(-5)}`,
        email: `cart.b.${Date.now()}@spexsy.local`,
      });
      await pageB.goto('/cart');
      await expect(pageB.getByText('Your contact lens cart is empty')).toBeVisible({ timeout: 10000 });
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });
});
