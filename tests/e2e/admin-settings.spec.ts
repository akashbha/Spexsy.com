import { expect, test } from '@playwright/test';
import { DEV_STAFF_ACCOUNTS, loginStaffInBrowser } from './helpers';

test('admin settings persist through the correct APIs and respect staff permissions', async ({ page }) => {
  await loginStaffInBrowser(page, DEV_STAFF_ACCOUNTS.admin);
  const open = () => page.getByRole('button', { name: /Vouchers & Coins/ }).click();
  await open();
  for (const [label, path] of [
    ['Daily Check-In Coins', '/api/v1/staff/loyalty/config'],
    ['Voucher Validity (Days)', '/api/v1/staff/rewards/config'],
  ]) {
    const field = page.getByLabel(label, { exact: true });
    await expect(field).toBeEnabled();
    const original = await field.inputValue();
    const other = label.startsWith('Daily') ? '3' : '31';
    for (const value of [other, original]) {
      await field.fill(value);
      const response = page.waitForResponse(r => r.url().endsWith(path) && r.request().method() === 'PATCH');
      await page.getByRole('button', { name: 'Save ' + label }).click();
      expect((await response).ok()).toBeTruthy();
      await expect(field.locator('xpath=ancestor::form')).toContainText('Saved');
      await page.reload();
      await open();
      await expect(field).toHaveValue(value);
    }
  }
});

test('admin can update delivery and restore the original setting', async ({ page }) => {
  await loginStaffInBrowser(page, DEV_STAFF_ACCOUNTS.admin);
  await page.getByRole('button', { name: '04 Contact Lenses' }).click();
  await page.getByRole('button', { name: 'Delivery & Pickup' }).click();
  const toggle = page.getByRole('button', { name: /^(Enable|Disable) Delivery$/ }).first();
  const initial = await toggle.innerText();
  for (const expected of [initial === 'Enable Delivery' ? 'Disable Delivery' : 'Enable Delivery', initial]) {
    const patch = page.waitForResponse(r => r.url().includes('/staff/delivery/config/') && r.request().method() === 'PATCH');
    await toggle.click();
    expect((await patch).ok()).toBeTruthy();
    await expect(toggle).toHaveText(expected);
  }
});

test('associate can verify vouchers without coin management controls', async ({ page }) => {
  await loginStaffInBrowser(page, DEV_STAFF_ACCOUNTS.mallathalliStaff);
  await page.getByRole('button', { name: /Vouchers & Coins/ }).click();
  await expect(page.getByRole('button', { name: 'Verify Voucher' })).toBeEnabled();
  await expect(page.getByLabel('Transaction studio')).toHaveValue('spexsy-mallathalli');
  await expect(page.getByText('Record Audited Coin Adjustment')).toHaveCount(0);
  await expect(page.getByText('Configurable Loyalty Rules')).toHaveCount(0);
  await page.getByRole('button', { name: '04 Contact Lenses' }).click();
  await expect(page.getByRole('button', { name: 'Catalog & Inventory' })).toHaveCount(0);
  await expect(page.getByText('No contact lens orders found.')).toBeVisible();
  await page.getByRole('button', { name: 'Delivery & Pickup' }).click();
  await expect(page.getByText(/Delivery: (Enabled|Disabled)/)).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Toggle Radius/ })).toHaveCount(0);
});
