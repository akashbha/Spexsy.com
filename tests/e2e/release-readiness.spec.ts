import { test, expect } from '@playwright/test';
import { loginStaffInBrowser, DEV_STAFF_ACCOUNTS, registerCustomerInBrowser } from './helpers';

test('admin modules and restricted staff stay distinct after bundling', async ({ browser }) => {
  const admin = await browser.newPage();
  const limited = await browser.newPage();
  try {
    await loginStaffInBrowser(admin, DEV_STAFF_ACCOUNTS.admin);
    const nav = admin.locator('aside button');
    await expect(nav).toHaveCount(15);
    for (let i = 0; i < 15; i++) {
      await nav.nth(i).click();
      await expect(admin.locator('aside + section').getByRole('heading').first()).toBeVisible();
      await expect(admin.locator('aside + section')).not.toContainText('Log Demo Dispatch');
    }
    await admin.getByRole('button', { name: '08 Prescriptions' }).click();
    await admin.getByLabel('Filter dashboard by Bengaluru branch').selectOption({label:'SPEXSY Mallathalli'});
    await expect(admin.getByText('Prescription Reviews (Mallathalli)')).toBeVisible();
    await loginStaffInBrowser(limited, 'workshop.dev@spexsy.local');
    await expect(limited.getByRole('button', { name: '09 Repairs Workshop' })).toBeVisible();
    await expect(limited.getByRole('button', { name: '14 Reminders, Stores & Audit' })).toHaveCount(0);
  } finally {
    await admin.close();
    await limited.close();
  }
});

test('public booking follows studio hours and signed-in repair guidance stays signed in', async ({ page }) => {
  await page.goto('/book?service=eye-checkup');
  const next = page.getByRole('button', {name:'Continue',exact:true});
  await next.click();
  await page.getByRole('button',{name:/Kengeri/}).first().click();
  await next.click();
  await expect(page.getByRole('button',{name:/11:00 AM/}).first()).toBeVisible();
  await expect(page.getByRole('button',{name:/10:30 AM/})).toHaveCount(0);
  await registerCustomerInBrowser(page, {
    fullName:'Release Test', mobileNumber:'98123' + String(Date.now()).slice(-5),
    email:'release.' + Date.now() + '@example.invalid',
  });
  await page.goto('/repairs');
  await expect(page.getByText('No repair selected')).toBeVisible();
  await expect(page.getByRole('link',{name:'Sign In to Account'})).toHaveCount(0);
});
