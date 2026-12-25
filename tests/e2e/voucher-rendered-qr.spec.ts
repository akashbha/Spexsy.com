import { expect, test } from '@playwright/test';
import jsQR from 'jsqr';
// @ts-expect-error pngjs has no declaration file
import { PNG } from 'pngjs';
import { DEV_STAFF_ACCOUNTS, loginStaffInBrowser, registerCustomerInBrowser } from './helpers';

test.describe('Browser-Rendered Voucher QR & In-Store Redemption E2E', () => {
  test('decodes actual rendered QR pixels with jsQR, validates & redeems via staff, and confirms REDEEMED on customer reload', async ({
    browser,
  }) => {
    const customerContext = await browser.newContext();
    const customerPage = await customerContext.newPage();

    const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(customerPage, {
      fullName: 'Meera QR E2E',
      mobileNumber: mobile,
      email: `meera.qr.${mobile}@example.com`,
    });
    const claimRes = await customerPage.request.post('/api/v1/customers/me/vouchers/welcome/claim', {
      data: {},
    });
    expect(claimRes.status()).toBe(201);
    await customerPage.goto('/account?tab=rewards');
    const claimJson = (await claimRes.json()) as {
      data: {
        voucher: {
          displayCode: string;
          qrToken: string;
          discountAmountPaise: number;
          minPurchasePaise: number;
          status: string;
        };
      };
    };
    const issuedVoucher = claimJson.data.voucher;
    expect(issuedVoucher.qrToken).toMatch(/^spxv1_/);
    expect(issuedVoucher.discountAmountPaise).toBe(50000);
    expect(issuedVoucher.minPurchasePaise).toBe(200000);

    // Locate the rendered QR element on the customer voucher card and capture its pixels
    const qrLocator = customerPage.getByTestId('welcome-voucher-qr').first();
    await expect(qrLocator).toBeVisible();
    const pngBuffer = await qrLocator.screenshot();
    const png = PNG.sync.read(pngBuffer);
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded).not.toBeNull();
    expect(decoded!.data).toBe(issuedVoucher.qrToken);

    // Authenticate authorized Kengeri staff in a separate browser context
    const staffContext = await browser.newContext();
    const staffPage = await staffContext.newPage();
    await loginStaffInBrowser(staffPage, DEV_STAFF_ACCOUNTS.kengeriManager);

    // Validate below-minimum purchase (₹1,999) is rejected
    const belowMinRes = await staffPage.request.post('/api/v1/staff/vouchers/redeem', {
      data: {
        codeOrToken: decoded!.data,
        storeId: 'spexsy-kengeri',
        eligibleBillPaise: 199900,
        invoiceReference: 'INV-QR-1999',
        purchaseCategory: 'Spectacles',
      },
    });
    expect(belowMinRes.status()).toBe(400);

    // Validate the exact decoded QR value at ₹2,000 through the staff voucher validation endpoint
    const validateRes = await staffPage.request.post('/api/v1/staff/vouchers/validate', {
      data: { codeOrToken: decoded!.data, storeId: 'spexsy-kengeri', eligibleBillPaise: 200000 },
    });
    expect(validateRes.status()).toBe(200);
    const validateJson = (await validateRes.json()) as { data: { valid: boolean } };
    expect(validateJson.data.valid).toBe(true);

    // Redeem the voucher at ₹2,000
    const redeemRes = await staffPage.request.post('/api/v1/staff/vouchers/redeem', {
      data: {
        codeOrToken: decoded!.data,
        storeId: 'spexsy-kengeri',
        eligibleBillPaise: 200000,
        invoiceReference: 'INV-QR-2000',
        purchaseCategory: 'Spectacles',
      },
    });
    if (redeemRes.status() !== 200) {
      throw new Error(`redeem failed with ${redeemRes.status()}: ${await redeemRes.text()}`);
    }
    expect(redeemRes.status()).toBe(200);

    // Duplicate redemption must be rejected
    const dupRes = await staffPage.request.post('/api/v1/staff/vouchers/redeem', {
      data: {
        codeOrToken: decoded!.data,
        storeId: 'spexsy-kengeri',
        eligibleBillPaise: 200000,
        invoiceReference: 'INV-QR-2000-DUP',
        purchaseCategory: 'Spectacles',
      },
    });
    expect(dupRes.status()).toBe(409);

    // Refresh customer account and confirm REDEEMED status
    await customerPage.goto('/account?tab=rewards');
    await expect(customerPage.getByText(/REDEEMED/i).first()).toBeVisible();

    await customerContext.close();
    await staffContext.close();
  });
});
