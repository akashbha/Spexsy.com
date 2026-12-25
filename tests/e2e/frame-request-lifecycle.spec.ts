import { expect, test } from '@playwright/test';
import { loginStaffInBrowser, registerCustomerInBrowser } from './helpers';

test.describe('Frame Request Lifecycle E2E', () => {
  test('customer submits request, Kengeri manager updates & completes, Mallathalli employee is denied', async ({
    browser,
  }) => {
    const custCtx = await browser.newContext();
    const custPage = await custCtx.newPage();
    const suffix = Date.now().toString().slice(-4);
    await registerCustomerInBrowser(custPage, {
      fullName: 'FR Lifecycle',
      mobileNumber: `98462${suffix}2`,
      email: `fr.life.${suffix}@example.com`,
    });

    const prodRes = await custPage.request.get('/api/v1/products/prism-01-geometric');
    const prod = ((await prodRes.json()) as { data: { product: { id: string; variants: Array<{ id: string }> } } }).data.product;

    const createRes = await custPage.request.post('/api/v1/customers/me/frame-requests', {
      data: {
        productId: prod.id,
        variantId: prod.variants[0].id,
        storeId: 'spexsy-kengeri',
        customerNotes: 'Please confirm availability',
      },
    });
    expect(createRes.status()).toBe(201);
    const reqObj = ((await createRes.json()) as { data: { request: { id: string; referenceCode: string } } }).data.request;
    expect(reqObj.referenceCode).toMatch(/^SPX-FRM-/);

    // Mallathalli employee is denied
    const mallCtx = await browser.newContext();
    const mallPage = await mallCtx.newPage();
    await loginStaffInBrowser(mallPage, 'mallathalli.staff@spexsy.local');
    const deniedRes = await mallPage.request.get(`/api/v1/staff/frame-requests/${reqObj.id}`);
    expect(deniedRes.status()).toBe(403);
    await mallCtx.close();

    // Kengeri manager updates status & completes
    const kngCtx = await browser.newContext();
    const kngPage = await kngCtx.newPage();
    await loginStaffInBrowser(kngPage, 'kengeri.manager@spexsy.local');

    const updRes = await kngPage.request.patch(`/api/v1/staff/frame-requests/${reqObj.id}/status`, {
      data: { status: 'AVAILABLE_AT_STORE', customerMessage: 'Ready at Kengeri.' },
    });
    expect(updRes.status()).toBe(200);

    const compRes = await kngPage.request.patch(`/api/v1/staff/frame-requests/${reqObj.id}/status`, {
      data: { status: 'COMPLETED', customerMessage: 'Completed in studio.' },
    });
    expect(compRes.status()).toBe(200);

    const custRead = await custPage.request.get(`/api/v1/customers/me/frame-requests/${reqObj.id}`);
    const custJson = (await custRead.json()) as { data: { request: { status: string; internalNotes?: unknown } } };
    expect(custJson.data.request.status).toBe('COMPLETED');
    expect(custJson.data.request.internalNotes).toBeUndefined();

    await custCtx.close();
    await kngCtx.close();
  });
});
