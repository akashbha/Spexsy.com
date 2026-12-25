import { expect, test } from '@playwright/test';
import { registerCustomerInBrowser, saveReviewScreenshot } from './helpers';

test.describe('Welcome Voucher E2E', () => {
  test('displays welcome popup on homepage, navigates to claim, and renders voucher card', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 8_000 });
    await saveReviewScreenshot(page, '01-welcome-popup.png');

    await page.getByRole('button', { name: /Claim My ₹500 Voucher/i }).click();
    await expect(page).toHaveURL(/\/account\?mode=register/);

    const uniqueSuffix = Date.now().toString().slice(-4);
    await registerCustomerInBrowser(page, {
      fullName: 'Voucher Guest',
      mobileNumber: `98453${uniqueSuffix}3`,
      email: `voucher.${uniqueSuffix}@example.com`,
    });

    await page.goto('/account?tab=rewards');
    await expect(page.getByText(/Welcome Voucher/i).first()).toBeVisible();
    await saveReviewScreenshot(page, '05-voucher-card.png');
  });
});
