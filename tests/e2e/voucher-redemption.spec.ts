import { expect, test } from '@playwright/test';
import { loginStaffInBrowser, registerTestCustomer } from './helpers';

test.describe('Voucher Redemption Lifecycle E2E', () => {
  test('claims ₹500 voucher as customer, validates & redeems at ₹2,000 as staff, rejects ₹1,999 and duplicate', async ({
    browser,
  }) => {
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    const uniqueSuffix = Date.now().toString().slice(-4);
    await registerTestCustomer(custPage, {
      fullName: 'Voucher Lifecycle',
      mobileNumber: `98461${uniqueSuffix}1`,
      email: `vch.life.${uniqueSuffix}@example.com`,
    });

    const claimRes = await custPage.request.post('/api/v1/customers/me/vouchers/welcome/claim', {
      data: {},
    });
    expect(claimRes.status()).toBe(201);
    const claimJson = (await claimRes.json()) as {
      data: { voucher: { displayCode: string; discountAmountPaise: number; minPurchasePaise: number } };
    };
    const code = claimJson.data.voucher.displayCode;
    expect(claimJson.data.voucher.discountAmountPaise).toBe(50000);
    expect(claimJson.data.voucher.minPurchasePaise).toBe(200000);

    // Staff context
    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await loginStaffInBrowser(staffPage, 'kengeri.manager@spexsy.local');

    // Validate
    const valRes = await staffPage.request.post('/api/v1/staff/vouchers/validate', {
      data: { codeOrToken: code },
    });
    expect(valRes.status()).toBe(200);

    // ₹1,999 rejected
    const belowRes = await staffPage.request.post('/api/v1/staff/vouchers/redeem', {
      data: {
        codeOrToken: code,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Spectacles',
        eligibleBillPaise: 199900,
        invoiceReference: `INV-LOW-${uniqueSuffix}`,
      },
    });
    expect(belowRes.status()).toBe(400);

    await staffPage.getByRole('button', { name: /Vouchers & Coins/ }).click();
    await staffPage.getByPlaceholder(/Enter voucher code/).fill(code);
    await staffPage.getByRole('button', { name: 'Verify Voucher' }).click();
    const confirm = staffPage.getByRole('button', { name: 'Confirm Redemption' });
    await expect(confirm).toHaveCount(1);
    await staffPage.getByPlaceholder(/Eligible bill/).fill('2000');
    await staffPage.getByPlaceholder(/Invoice ref/).fill('INV-OK-' + uniqueSuffix);
    await confirm.click();
    await expect(staffPage.getByText('Redeemed ' + code)).toBeVisible();
    await expect(confirm).toHaveCount(0);

    // Duplicate redemption rejected
    const dupRes = await staffPage.request.post('/api/v1/staff/vouchers/redeem', {
      data: {
        codeOrToken: code,
        storeId: 'spexsy-kengeri',
        purchaseCategory: 'Spectacles',
        eligibleBillPaise: 200000,
        invoiceReference: `INV-DUP-${uniqueSuffix}`,
      },
    });
    expect(dupRes.status()).toBe(409);

    // Customer sees REDEEMED status
    const custCheck = await custPage.request.get('/api/v1/customers/me/vouchers/welcome');
    const custCheckJson = (await custCheck.json()) as { data: { voucher: { status: string } } };
    expect(custCheckJson.data.voucher.status).toBe('REDEEMED');

    await custCtx.close();
    await staffCtx.close();
  });
});
