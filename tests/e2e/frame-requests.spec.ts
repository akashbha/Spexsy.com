import { expect, test } from '@playwright/test';
import { registerCustomerInBrowser, saveReviewScreenshot } from './helpers';

test.describe('Frame Request E2E', () => {
  test('submits frame request via RequestFrameModal and receives SPX-FRM reference', async ({
    page,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-4);
    await registerCustomerInBrowser(page, {
      fullName: 'Frame Guest',
      mobileNumber: `98454${uniqueSuffix}4`,
      email: `frame.${uniqueSuffix}@example.com`,
    });

    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/auth/session')),
      page.goto('/product/prism-01-geometric'),
    ]);
    await page.getByRole('button', { name: /Request This Frame/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await saveReviewScreenshot(page, '12-frame-request-form.png');

    await page.getByRole('button', { name: /Submit Frame Request/i }).click();
    await expect(page.getByText(/SPX-FRM-/i).first()).toBeVisible({ timeout: 10_000 });
    await saveReviewScreenshot(page, '13-frame-request-success.png');
  });
});
