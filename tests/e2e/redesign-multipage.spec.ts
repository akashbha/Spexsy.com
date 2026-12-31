import { expect, test } from '@playwright/test';
import { registerTestCustomer } from './helpers';

test.describe('Multi-Page Architecture, Navigation & Local Delivery Redesign E2E', () => {
  test('verifies redesigned 6-section homepage, accurate active nav, and mobile responsiveness without overflow', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Section 1 & 2: SEO H1 and Featured Campaigns hero default campaign & manual switcher
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/SPEXSY Optical Stores in Bengaluru/i);
    const campaignRegion = page.getByRole('region', { name: /SPEXSY Featured Campaigns/i });
    await expect(campaignRegion).toContainText(/See different\./i);
    await expect(page.getByRole('tab', { name: /Statement Sunglasses/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Contact Lens Home Delivery/i })).toBeVisible();

    // Verify 7 primary homepage sections & cart icon hidden on general home page when cart empty
    await expect(page.locator('main section')).toHaveCount(7);
    await expect(page.locator('header').getByRole('link', { name: /Contact lens cart/i })).toHaveCount(0);

    // Manual campaign switching works cleanly
    await page.getByRole('tab', { name: /Contact Lens Home Delivery/i }).click();
    await expect(campaignRegion).toContainText(/Your lenses\./i);

    // Dynamic delivery radius appears on compact Section 3 (reads backend config cleanly)
    await expect(page.getByText(/within 4 km of Kengeri & Mallathalli/i)).toBeVisible({ timeout: 10000 });

    // Primary nav checks (Eyewear · Contact Lenses · Services · Our Stores · About Us)
    await expect(page.locator('nav[aria-label="Primary navigation"]').getByRole('button', { name: 'Eyewear' })).toBeVisible();
    await expect(page.locator('nav[aria-label="Primary navigation"]').getByRole('button', { name: 'Contact Lenses' })).toBeVisible();
    await expect(page.locator('nav[aria-label="Primary navigation"]').getByRole('button', { name: 'Services' })).toBeVisible();
    await expect(page.locator('nav[aria-label="Primary navigation"]').getByRole('button', { name: 'Our Stores' })).toBeVisible();
    await expect(page.locator('nav[aria-label="Primary navigation"]').getByRole('link', { name: 'About Us' })).toBeVisible();

    // Dedicated routes open and highlight only their active navigation section
    await page.goto('/services');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Clinical optometry/i);
    await expect(page.locator('nav[aria-label="Primary navigation"] button[data-active="true"]')).toHaveText(/Services/);

    await page.goto('/eyeglasses');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Eyeglasses/i);
    await expect(page.locator('nav[aria-label="Primary navigation"] button[data-active="true"]')).toHaveText(/Eyewear/);

    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/About SPEXSY/i);
    await expect(page.locator('nav[aria-label="Primary navigation"] a[data-active="true"]')).toHaveText('About Us');

    await page.goto('/contact');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Contact SPEXSY/i);

    await page.goto('/stores/bengaluru-kengeri');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Kengeri/i);
    await expect(page.locator('nav[aria-label="Primary navigation"] button[data-active="true"]')).toHaveText(/Our Stores/);

    await page.goto('/stores/bengaluru-mallathalli');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Mallathalli/i);

    // Browser back navigation restores cleanly
    await page.goBack();
    await expect(page).toHaveURL(/\/stores\/bengaluru-kengeri/);

    // Responsive check across all requested widths with zero horizontal overflow
    for (const width of [320, 375, 390, 430, 768, 820, 1024, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(overflow, `Homepage horizontal overflow at ${width}px`).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
  });

  test('verifies dedicated /contact-lenses/home-delivery PIN, boundary, denied GPS, store pickup, and category filtering', async ({
    page,
    context,
  }) => {
    await page.goto('/contact-lenses/home-delivery');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/Contact lenses delivered near you/i);
    await expect(page.getByText(/Radius: 4 km/i).first()).toBeVisible({ timeout: 10000 });

    // Invalid PIN gives helpful validation error
    await page.getByLabel(/6-digit Bengaluru PIN/i).fill('560');
    await page.getByRole('button', { name: /Check PIN/i }).click();
    await expect(page.getByText(/valid 6-digit Indian PIN code/i)).toBeVisible();

    // PIN outside radius (e.g. 560001 MG Road) clearly explains limitation & offers Store Pickup
    await page.getByLabel(/6-digit Bengaluru PIN/i).fill('560001');
    await page.getByRole('button', { name: /Check PIN/i }).click();
    await expect(page.getByText(/Outside Standard Delivery Radius/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: /Kengeri Store Pickup/i })).toBeVisible();

    // Valid PIN inside radius (560060 Kengeri) shows Eligible + Continue action
    await page.getByLabel(/6-digit Bengaluru PIN/i).fill('560060');
    await page.getByRole('button', { name: /Check PIN/i }).click();
    await expect(page.getByText(/Home Delivery Available/i)).toBeVisible({ timeout: 5000 });

    // Denied GPS shows clear fallback options instead of failing silently
    await context.clearPermissions();
    await page.route('**/*', (r) => r.continue());
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: (_ok: unknown, err: (e: { code: number; message: string }) => void) =>
            err({ code: 1, message: 'User denied Geolocation' }),
        },
        configurable: true,
      });
    });
    await page.reload();
    await page.getByRole('button', { name: /Use My Location/i }).click();
    await expect(page.getByText(/Location permission was declined/i)).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: /Choose Store Pickup/i })).toBeVisible();

    // Category cards on /contact-lenses filter catalog & open accessible Filters drawer
    await page.goto('/contact-lenses');
    await expect(page.locator('header').getByRole('link', { name: /Contact lens cart/i })).toBeVisible();
    await page.getByRole('button', { name: /Toric/i }).first().click();
    await expect(page.getByTestId('cl-card-monthly-toric-3-pack')).toBeVisible({ timeout: 8000 });

    await page.getByRole('button', { name: /^Filters/i }).click();
    await expect(page.getByRole('dialog', { name: /Filter Contact Lenses/i })).toBeVisible();
  });

  test('enforces explicit Rx power selection and completes Store Pickup contact lens order via real backend', async ({
    page,
  }) => {
    const stamp = Date.now();
    await registerTestCustomer(page, {
      fullName: 'Redesign Pickup Verify',
      mobileNumber: '98311' + String(stamp).slice(-5),
      email: `redesign.pickup.${stamp}@spexsy.local`,
    });

    await page.goto('/contact-lenses/product/daily-clear-30-pack');
    await expect(page.getByLabel(/Left Eye \(OS\) Power/i)).toHaveValue('');
    await expect(page.getByLabel(/Right Eye \(OD\) Power/i)).toHaveValue('');

    // Trying to add without selecting power blocks with accessible error
    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByText(/Please select your verified eye power/i)).toBeVisible();

    // Selecting explicit eye powers adds to cart & completes Store Pickup checkout
    await page.getByLabel(/Left Eye \(OS\) Power/i).selectOption('-2.00');
    await page.getByLabel(/Right Eye \(OD\) Power/i).selectOption('-2.00');
    await page.getByRole('button', { name: /Add to Cart/i }).click();
    await expect(page.getByText(/Added to contact lens cart/i)).toBeVisible();

    await page.goto('/cart');
    await page.getByRole('link', { name: /Proceed to Checkout/i }).click();
    await page.getByRole('button', { name: /Place Order/i }).click();
    await expect(page.getByRole('heading', { name: /Order Placed/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Order Placed/i })).not.toContainText('DEMO-CL-');
  });

  test('removes mobile number login section from /account Sign In while preserving Google & Email OTP', async ({
    page,
  }) => {
    await page.goto('/account');
    await expect(page.getByRole('heading', { name: /Welcome Back to SPEXSY/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Continue with Email/i })).toBeVisible();

    await expect(page.locator('#acc-phone')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Send Verification OTP/i })).toHaveCount(0);
    await expect(page.getByPlaceholder('98450 12345')).toHaveCount(0);

    await page.getByRole('button', { name: /Continue with Email/i }).click();
    await expect(page.locator('#acc-email-otp')).toBeVisible();
    await expect(page.getByRole('button', { name: /Send 6-Digit Code/i })).toBeVisible();
  });
});
