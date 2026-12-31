import { expect, test } from '@playwright/test';
import {
  DEV_STAFF_ACCOUNTS,
  createIsolatedContext,
  loginStaffInBrowser,
  registerCustomerInBrowser,
} from './helpers';

test.describe('SPEXSY Full-Stack Audit Regressions E2E', () => {
  test('redirects /admin to /dashboard, exercises Workshop Specialist RBAC and live Admin Overview/Analytics/Operations', async ({
    browser,
  }, testInfo) => {
    const custCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1280, height: 800 } });
    const wsCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1280, height: 800 } });
    const adminCtx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1280, height: 800 } });

    const custPage = await custCtx.newPage();
    const wsPage = await wsCtx.newPage();
    const adminPage = await adminCtx.newPage();

    const adminConsoleErrors: string[] = [];
    adminPage.on('console', (msg) => {
      if (msg.type() === 'error') adminConsoleErrors.push(msg.text());
    });

    const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(custPage, {
      fullName: 'Audit Repair Customer',
      mobileNumber: mobile,
      email: `repair.audit.${mobile}@example.com`,
    });

    // Submit a Kengeri repair request via authenticated customer API & verify in customer UI
    const repairCreate = await custPage.request.post('/api/v1/customers/me/repairs', {
      data: {
        storeId: 'kengeri',
        issueDescription: 'Titanium frame bridge solder repair audit test.',
      },
    });
    expect(repairCreate.status()).toBe(201);
    const createdRepair = ((await repairCreate.json()) as any).data.repair;

    // Verify /admin redirects to /dashboard cleanly
    await wsPage.goto('/admin');
    await expect(wsPage).toHaveURL(/\/dashboard$/);

    // Log in as Workshop Specialist
    await loginStaffInBrowser(wsPage, 'workshop.dev@spexsy.local');
    await expect(wsPage.getByRole('button', { name: '09 Repairs Workshop' })).toBeVisible();
    await expect(wsPage.getByRole('button', { name: '02 Vouchers & Coins' })).toHaveCount(0);
    await expect(wsPage.getByRole('button', { name: '14 Reminders, Stores & Audit' })).toHaveCount(0);

    await wsPage.getByRole('button', { name: '09 Repairs Workshop' }).click();
    await expect(wsPage.getByText(createdRepair.reference)).toBeVisible({ timeout: 10_000 });

    wsPage.once('dialog', (dialog) => dialog.accept());
    await wsPage.getByRole('button', { name: 'UNDER INSPECTION' }).first().click();
    await expect(wsPage.getByText('Updated status to UNDER INSPECTION.')).toBeVisible({ timeout: 10_000 });

    // Customer visits /repairs and sees auto-loaded ticket with Inspecting status
    await custPage.goto('/repairs');
    await expect(custPage.getByText(createdRepair.reference).first()).toBeVisible({ timeout: 10_000 });
    await expect(custPage.getByText('Inspecting').first()).toBeVisible({ timeout: 10_000 });

    // Admin inspects Overview, Loyalty Analytics, and Operations without 403/console errors
    await loginStaffInBrowser(adminPage, DEV_STAFF_ACCOUNTS.admin);
    await expect(adminPage.getByText(/Live Studio Overview/i)).toBeVisible({ timeout: 10_000 });

    await adminPage.getByRole('button', { name: '05 Loyalty Analytics' }).click();
    await expect(adminPage.getByText(/Authoritative Store & Voucher Metrics/i)).toBeVisible({ timeout: 10_000 });

    await adminPage.getByRole('button', { name: '14 Reminders, Stores & Audit' }).click();
    await expect(adminPage.getByText(/Staff Accounts & Role Assignment/i)).toBeVisible({ timeout: 10_000 });
    await expect(adminPage.getByText(/Server Staff Audit Log/i)).toBeVisible({ timeout: 10_000 });

    expect(adminConsoleErrors).toEqual([]);

    await custCtx.close();
    await wsCtx.close();
    await adminCtx.close();
  });

  test('persists frame requests across reload, cancels cleanly, and keeps WhatsApp offers separate from vouchers', async ({
    browser,
  }, testInfo) => {
    const ctx = await createIsolatedContext(browser, testInfo, { viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    const mobile = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    await registerCustomerInBrowser(page, {
      fullName: 'Offers Persistence Audit',
      mobileNumber: mobile,
      email: `offers.audit.${mobile}@example.com`,
    });

    // Open Offers Modal from homepage and inspect Student Offer without claiming voucher or submitting DB enquiry
    await page.goto('/');
    await page.getByTestId('offers-trigger').getByRole('button', { name: /Explore 3 in-store offers/i }).click();
    const dialog = page.getByRole('dialog', { name: /SPEXSY Exclusives/i });
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('offer-card-student-offer').getByRole('button', { name: /Check Student Offer/i }).click();
    await dialog.getByTestId('offer-branch-spexsy-mallathalli').click();
    const waHref = await dialog.getByTestId('offer-continue-whatsapp').getAttribute('href');
    expect(waHref).toContain('https://wa.me/917204258824?text=');
    await page.keyboard.press('Escape');

    // Confirm voucher remains unclaimed and customer requests start at 0
    const voucherRes = await page.request.get('/api/v1/customers/me/vouchers/welcome');
    expect(voucherRes.status()).toBe(200);
    expect(((await voucherRes.json()) as any).data.voucher).toBeNull();

    // Create a server-backed frame request via RequestFrameModal on /shop
    await page.goto('/shop');
    const requestButtons = page.getByRole('button', { name: /Request Frame/i });
    await requestButtons.first().click();

    await page.getByRole('button', { name: /Submit Frame Request to Studio/i }).click();
    await expect(page.getByText(/SPX-FRM-/i).first()).toBeVisible({ timeout: 10_000 });
    const refText = (await page.getByText(/SPX-FRM-/i).first().innerText()).match(/SPX-FRM-[A-Z0-9]+/i)?.[0];
    expect(refText).toBeTruthy();

    // Reload /account?tab=requests -> persisted SPX-FRM remains visible and cancellable
    await page.goto('/account?tab=requests');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'My Frame Requests (1)' })).toBeVisible({ timeout: 10_000 });
    const card = page.getByTestId(`customer-frame-request-${refText}`);
    await expect(card).toBeVisible({ timeout: 10_000 });
    await card.getByRole('button', { name: 'Cancel Request' }).click();
    await expect(card.getByText('CANCELLED', { exact: true })).toBeVisible({ timeout: 10_000 });

    await page.reload();
    await expect(
      page.getByTestId(`customer-frame-request-${refText}`).getByText('CANCELLED', { exact: true })
    ).toBeVisible({
      timeout: 10_000,
    });

    await ctx.close();
  });
});
