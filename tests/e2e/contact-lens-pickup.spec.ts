import { expect, test } from '@playwright/test';
import { registerCustomerInBrowser } from './helpers';

test('pickup checkout opens persisted customer history and cancellation survives reload', async ({ page }) => {
  const stamp = Date.now();
  await registerCustomerInBrowser(page, {
    fullName: 'Pickup Customer',
    mobileNumber: '98333' + String(stamp).slice(-5),
    email: 'pickup.' + stamp + '@spexsy.local',
  });
  await page.goto('/contact-lenses/product/daily-clear-30-pack');
  await page.getByLabel(/Left Eye \(OS\) Power/i).selectOption('-2.00');
  await page.getByLabel(/Right Eye \(OD\) Power/i).selectOption('-2.00');
  await page.getByRole('button', {name:/Add to Cart/i}).click();
  await expect(page.getByText(/Added to contact lens cart/i)).toBeVisible();
  await page.goto('/cart');
  await page.getByRole('link', {name:'Proceed to Checkout'}).click();
  await page.getByRole('button', {name:'Place Order'}).click();
  const heading = page.getByRole('heading', {name:/Order Placed/});
  await expect(heading).toBeVisible();
  const reference = (await heading.innerText()).split(': ')[1];
  await page.getByRole('link', {name:'View in Account'}).click();
  const history = page.getByTestId('customer-contact-lens-orders');
  await expect(history).toContainText(reference);
  await history.getByRole('button', {name:'Cancel Order'}).click();
  await expect(history).toContainText('CANCELLED');
  await page.reload();
  await expect(history).toContainText('CANCELLED');
});
