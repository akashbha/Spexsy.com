import { expect, test } from '@playwright/test';
import { DEV_STAFF_ACCOUNTS, loginStaffInBrowser, registerCustomerInBrowser } from './helpers';

test.describe('Phase 6 Multi-Session Customer <-> Admin Synchronization', () => {
  test('syncs customer profile/address, verified purchase, birthday privilege, referrals, feedback and enquiries across customer and admin contexts', async ({
    browser,
  }) => {
    const customerContext = await browser.newContext();
    const adminContext = await browser.newContext();
    const custPage = await customerContext.newPage();
    const adminPage = await adminContext.newPage();

    const suffix = Date.now().toString().slice(-5);
    const fullName = `Phase6 Guest ${suffix}`;
    const email = `phase6.${suffix}@example.com`;
    const mobileNumber = `98451${suffix}`;

    try {
      // 1. Customer registers in isolated browser context and reloads page (session persists)
      await registerCustomerInBrowser(custPage, { fullName, mobileNumber, email });
      await expect(custPage.getByRole('heading', { name: new RegExp(fullName) })).toBeVisible();
      await custPage.reload();
      await expect(custPage.getByRole('heading', { name: new RegExp(fullName) })).toBeVisible();

      // 2. Customer updates birth month & saves address in Profile Settings, persisting across reload
      await Promise.all([
        custPage.waitForResponse(
          (res) => res.url().includes('/api/v1/customers/me/addresses') && res.request().method() === 'GET'
        ),
        custPage.goto('/account?tab=profile'),
      ]);
      await custPage.getByRole('button', { name: /\+ Add Address/i }).click();
      await custPage.getByLabel('Recipient name').fill(fullName);
      await custPage.getByLabel('Recipient mobile number').fill(mobileNumber);
      await custPage.getByLabel('6-digit PIN code').fill('560060');
      await custPage.getByLabel('Street address').fill('24 Outer Ring Road Kengeri');
      await custPage.getByLabel('Locality').fill('Kengeri');
      const addrPostPromise = custPage.waitForResponse(
        (res) => res.url().includes('/api/v1/customers/me/addresses') && res.request().method() === 'POST'
      );
      const addrGetPromise = custPage.waitForResponse(
        (res) => res.url().includes('/api/v1/customers/me/addresses') && res.request().method() === 'GET'
      );
      await custPage.getByRole('button', { name: /Save Address/i }).click();
      const addrPostRes = await addrPostPromise;
      expect(addrPostRes.status()).toBe(201);
      const addrGetRes = await addrGetPromise;
      expect(addrGetRes.status()).toBe(200);
      const addrGetJson = (await addrGetRes.json()) as {
        data?: { addresses?: Array<{ addressLine?: string }> };
      };
      expect(addrGetJson.data?.addresses?.some((a) => a.addressLine === '24 Outer Ring Road Kengeri')).toBe(true);
      await expect(custPage.getByText(/24 Outer Ring Road Kengeri/i)).toBeVisible();
      await custPage.reload();
      await expect(custPage.getByText(/24 Outer Ring Road Kengeri/i)).toBeVisible();

      // 3. Customer claims Birthday Privilege & confirms Referrals initially locked
      await custPage.goto('/account?tab=rewards');
      await custPage.getByRole('button', { name: /Claim Birthday Privilege Code/i }).click();
      await expect(custPage.getByText(/SPX-BDAY-/i)).toBeVisible();
      await custPage.goto('/referrals');
      await expect(custPage.getByText(/LOCKED · REQUIRES STAFF-VERIFIED PURCHASE/i)).toBeVisible();

      // 4. Admin signs in separately on /dashboard -> Module 10 verifies purchase
      await loginStaffInBrowser(adminPage, DEV_STAFF_ACCOUNTS.admin);
      await adminPage.getByRole('button', { name: '10 Customers & Purchases' }).click();
      await adminPage.getByLabel('Search customers').fill(fullName);
      await expect(adminPage.locator('p', { hasText: fullName }).first()).toBeVisible({ timeout: 10000 });

      adminPage.once('dialog', (dialog) => dialog.accept());
      await adminPage.getByLabel('Purchase summary').fill('Progressive Spectacles Order');
      await adminPage.getByRole('button', { name: /Verify Purchase/i }).click();
      await expect(adminPage.getByText(/SPX-PUR-/i).first()).toBeVisible({ timeout: 10000 });

      // 5. Admin opens Module 11 Birthday Privileges and verifies/redeems customer code
      await adminPage.getByRole('button', { name: '11 Birthday Privileges' }).click();
      await adminPage.getByLabel('Search birthday privileges').fill(fullName);
      await expect(adminPage.locator('p', { hasText: fullName }).first()).toBeVisible({ timeout: 10000 });
      adminPage.once('dialog', (dialog) => dialog.accept());
      await adminPage.getByRole('button', { name: /Verify & Redeem \(Kengeri\)/i }).first().click();
      await expect(adminPage.getByText(/Redeemed at SPEXSY Kengeri/i).first()).toBeVisible({ timeout: 10000 });

      // 6. Customer reloads /referrals (now unlocked!), submits friend invite -> Admin verifies in Module 12
      await custPage.goto('/referrals');
      await expect(custPage.getByText(/UNLOCKED · VERIFIED MEMBER REFERRAL/i)).toBeVisible({ timeout: 10000 });
      await custPage.getByLabel(/Friend’s First Name/i).fill('Rohan Friend');
      await custPage.getByLabel(/Friend’s Mobile/i).fill(`98452${suffix}`);
      await custPage.getByRole('button', { name: /Log Referral Invite/i }).click();
      await expect(custPage.getByText(/Rohan Friend/i)).toBeVisible({ timeout: 10000 });

      await adminPage.getByRole('button', { name: '12 Referrals' }).click();
      await adminPage.getByLabel('Search referrals').fill('Rohan Friend');
      await expect(adminPage.getByText(/Rohan Friend/i).first()).toBeVisible({ timeout: 10000 });
      await adminPage.getByRole('button', { name: /Mark Verified/i }).first().click();
      await expect(adminPage.getByText(/updated to "verified"/i)).toBeVisible({ timeout: 10000 });

      // 7. Customer submits feedback + callback -> Admin resolves in Module 13
      await custPage.goto('/feedback');
      await custPage.getByLabel(/Optional Written Feedback/i).fill('Clean checkup and fitting experience');
      await custPage.getByLabel(/Request a follow-up callback/i).check();
      await custPage.getByRole('button', { name: /Submit Post-Visit Feedback/i }).click();
      await expect(custPage.getByText(/Thank you for sharing your feedback/i)).toBeVisible({ timeout: 10000 });

      await adminPage.getByRole('button', { name: '13 Feedback & Callbacks' }).click();
      await expect(adminPage.getByText(/Clean checkup and fitting experience/i).first()).toBeVisible({ timeout: 10000 });
      await adminPage.getByRole('button', { name: /Mark Callback Completed/i }).first().click();
      await expect(adminPage.getByText(/Callback Resolved/i).first()).toBeVisible({ timeout: 10000 });

      // 8. Admin checks Module 05 Analytics & Module 14 Audit Log
      await adminPage.getByRole('button', { name: '05 Loyalty Analytics' }).click();
      await expect(adminPage.getByText(/Registered Customers \(Scoped\)/i)).toBeVisible({ timeout: 10000 });
      await adminPage.getByRole('button', { name: '14 Reminders, Stores & Audit' }).click();
      await expect(adminPage.getByText(/verified_purchase\.logged/i).first()).toBeVisible({ timeout: 10000 });
    } finally {
      await customerContext.close();
      await adminContext.close();
    }
  });
});
