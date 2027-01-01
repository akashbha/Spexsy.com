import { expect, test } from '@playwright/test';
import { registerCustomerInBrowser, saveReviewScreenshot } from './helpers';

test.describe('Customer Account E2E', () => {
  test('registers Customer A, manages profile/address/preferences, persists across reload, logs out, and isolates Customer B', async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const pageA = await contextA.newPage();

    const uniqueSuffix = Date.now().toString().slice(-4);
    const mobileA = `98451${uniqueSuffix}1`;
    await registerCustomerInBrowser(pageA, {
      fullName: 'Asha E2E',
      mobileNumber: mobileA,
      email: `asha.e2e.${uniqueSuffix}@example.com`,
    });
    await saveReviewScreenshot(pageA, '03-customer-dashboard.png');

    // Dismiss welcome voucher unlocked modal if present
    const unlockedModal = pageA.getByRole('dialog', { name: /Welcome Voucher Unlocked/i });
    if (await unlockedModal.isVisible().catch(() => false)) {
      await unlockedModal.getByRole('button').first().click();
    }

    // Open Profile & Settings tab
    await pageA.getByRole('button', { name: /Profile & Settings/i }).click();
    await pageA.locator('#prof-fullname').fill('Asha E2E Updated');
    await pageA.locator('#prof-store').selectOption('spexsy-mallathalli');
    const [patchRes] = await Promise.all([
      pageA.waitForResponse(
        (res) => res.url().includes('/api/v1/customers/me') && res.request().method() === 'PATCH'
      ),
      pageA.getByRole('button', { name: /Save Profile/i }).click(),
    ]);
    expect(patchRes.status()).toBe(200);
    await expect(pageA.getByText('Hello, Asha E2E Updated')).toBeVisible();

    // Editing/opening/closing an address must not discard unsaved profile edits
    await pageA.locator('#prof-fullname').fill('Asha Unsaved Profile Draft');
    await pageA.getByRole('button', { name: /\+ Add Address/i }).click();
    await expect(pageA.locator('#prof-fullname')).toHaveValue('Asha Unsaved Profile Draft');
    await pageA.getByPlaceholder('Recipient Name').fill('Asha E2E Updated');
    await pageA.getByPlaceholder('10-digit Mobile').fill(mobileA);
    await pageA.getByPlaceholder('6-digit PIN (e.g. 560060)').fill('560060');
    await pageA.getByPlaceholder('House / Flat / Street Address').fill('12 Kengeri Main Rd');
    await pageA.getByPlaceholder('Locality').fill('Kengeri');
    const [addrPostRes] = await Promise.all([
      pageA.waitForResponse(
        (res) => res.url().includes('/api/v1/customers/me/addresses') && res.request().method() === 'POST'
      ),
      pageA.getByRole('button', { name: /Save Address/i }).click(),
    ]);
    expect(addrPostRes.status()).toBe(201);
    await expect(pageA.getByText('12 Kengeri Main Rd')).toBeVisible();
    await expect(pageA.locator('#prof-fullname')).toHaveValue('Asha Unsaved Profile Draft');
    await saveReviewScreenshot(pageA, '04-profile-management.png');

    // Reload and verify persistence
    await pageA.reload();
    await expect(pageA.getByText('Hello, Asha E2E Updated')).toBeVisible();
    await pageA.getByRole('button', { name: /Profile & Settings/i }).click();
    await expect(pageA.getByText('12 Kengeri Main Rd')).toBeVisible();

    // Mobile viewport check
    await pageA.setViewportSize({ width: 390, height: 844 });
    await saveReviewScreenshot(pageA, '19-mobile-customer-dashboard.png');

    // Logout
    await pageA.getByRole('button', { name: /Sign Out/i }).click();
    await expect(pageA.getByRole('button', { name: /Create Account/i })).toBeVisible();
    await saveReviewScreenshot(pageA, '02-customer-login.png');

    // Customer B in separate context must not see Customer A's data
    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    await registerCustomerInBrowser(pageB, {
      fullName: 'Vikram E2E',
      mobileNumber: `98452${uniqueSuffix}2`,
      email: `vikram.e2e.${uniqueSuffix}@example.com`,
    });
    await expect(pageB.getByRole('heading', { name: 'Hello, Vikram E2E' })).toBeVisible();
    await expect(pageB.getByText('Asha E2E Updated')).not.toBeVisible();

    await contextA.close();
    await contextB.close();
  });
});
