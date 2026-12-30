import { expect, test } from '@playwright/test';
import { registerTestCustomer } from './helpers';

test.describe('SPEXSY Promotional Offers & WhatsApp Enquiry E2E', () => {
  test('verifies fixed trigger, all 3 offers x 2 branches (6 WhatsApp URLs), Escape focus restore, and minimisation', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const trigger = page.getByTestId('offers-trigger');
    await expect(trigger).toBeVisible();

    const triggerBtn = trigger.getByRole('button', { name: /Explore 3 in-store offers/i });
    await triggerBtn.click();

    const dialog = page.getByRole('dialog', { name: /SPEXSY Exclusives/i });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('A little extra for your eyes.');
    await expect(dialog).toContainText(
      'Terms and eligibility apply. Contact your preferred SPEXSY store for details.',
    );

    // Confirm all 3 offer images load cleanly
    for (const id of ['buy-one-get-one', 'student-offer', 'frame-exchange']) {
      const card = dialog.getByTestId(`offer-card-${id}`);
      await expect(card).toBeVisible();
      await expect
        .poll(() =>
          card.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
        )
        .toBe(true);
    }

    // Verify all 6 offer x branch WhatsApp links cleanly without opening external windows
    const expectedMatrix = [
      {
        offerId: 'buy-one-get-one',
        cta: /Enquire on WhatsApp/i,
        branches: [
          {
            storeId: 'spexsy-kengeri',
            phone: '918553336722',
            greeting: 'Hi SPEXSY Kengeri!',
            snippet: 'Buy One Get One offer on spexsy.in',
          },
          {
            storeId: 'spexsy-mallathalli',
            phone: '917204258824',
            greeting: 'Hi SPEXSY Mallathalli!',
            snippet: 'Buy One Get One offer on spexsy.in',
          },
        ],
      },
      {
        offerId: 'student-offer',
        cta: /Check Student Offer/i,
        branches: [
          {
            storeId: 'spexsy-kengeri',
            phone: '918553336722',
            greeting: 'Hi SPEXSY Kengeri!',
            snippet: 'Student Offer',
          },
          {
            storeId: 'spexsy-mallathalli',
            phone: '917204258824',
            greeting: 'Hi SPEXSY Mallathalli!',
            snippet: 'Student Offer',
          },
        ],
      },
      {
        offerId: 'frame-exchange',
        cta: /Check Exchange Eligibility/i,
        branches: [
          {
            storeId: 'spexsy-kengeri',
            phone: '918553336722',
            greeting: 'Hi SPEXSY Kengeri!',
            snippet: 'exchange my old eyeglass frames',
          },
          {
            storeId: 'spexsy-mallathalli',
            phone: '917204258824',
            greeting: 'Hi SPEXSY Mallathalli!',
            snippet: 'exchange my old eyeglass frames',
          },
        ],
      },
    ];

    for (const offerCase of expectedMatrix) {
      await dialog.getByTestId(`offer-card-${offerCase.offerId}`).getByRole('button', { name: offerCase.cta }).click();
      await expect(dialog.getByText(/Choose your nearest SPEXSY store/i)).toBeVisible();

      for (const b of offerCase.branches) {
        await dialog.getByTestId(`offer-branch-${b.storeId}`).click();
        const waLink = dialog.getByTestId('offer-continue-whatsapp');
        await expect(waLink).toBeVisible();
        const href = await waLink.getAttribute('href');
        expect(href).toBeTruthy();
        expect(href!.startsWith(`https://wa.me/${b.phone}?text=`)).toBe(true);
        const decoded = decodeURIComponent(href!.split('text=')[1]);
        expect(decoded).toContain(b.greeting);
        expect(decoded).toContain(b.snippet);
      }

      // Edit draft before sending reflects directly in encoded WhatsApp href
      const box = dialog.getByLabel(/Message to SPEXSY Mallathalli/i);
      await box.fill('Custom visit inquiry for Frame Test');
      const customHref = await dialog.getByTestId('offer-continue-whatsapp').getAttribute('href');
      expect(decodeURIComponent(customHref!.split('text=')[1])).toBe('Custom visit inquiry for Frame Test');

      await dialog.getByRole('button', { name: /All 3 Offers/i }).click();
    }

    // Escape closes dialog and restores focus back to the trigger button
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(triggerBtn).toBeFocused({ timeout: 2000 });

    // Minimise trigger persists across reload, while navigation keeps Offers accessible
    await trigger.getByRole('button', { name: /Minimise offers button/i }).click();
    await expect(trigger).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('offers-trigger')).toHaveCount(0);

    // Re-open Offers via Account navigation dropdown after minimisation
    await page.getByRole('button', { name: /My account/i }).click();
    await page.getByRole('button', { name: /In-Store Offers \(3\)/i }).click();
    await expect(page.getByRole('dialog', { name: /SPEXSY Exclusives/i })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: /SPEXSY Exclusives/i })).toHaveCount(0);

    // Trigger remains hidden on restricted operational & checkout/auth routes
    for (const hiddenRoute of ['/dashboard', '/admin', '/cart', '/checkout', '/book', '/prescriptions', '/account']) {
      await page.goto(hiddenRoute);
      await expect(page.getByTestId('offers-trigger')).toHaveCount(0);
    }

    expect(consoleErrors).toEqual([]);
  });

  test('verifies mobile non-overlap with Assistance widget, responsive widths, and Android back dismissal', async ({
    page,
  }) => {
    for (const width of [320, 390, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow, `overflow at ${width}px`).toBe(false);

      const triggerBox = await page.getByTestId('offers-trigger').boundingBox();
      expect(triggerBox, `offers trigger missing at ${width}px`).not.toBeNull();

      if (width < 1024) {
        const assistBtn = page.locator('.sx-assistant button').first();
        await expect(assistBtn).toBeVisible();
        const assistBox = await assistBtn.boundingBox();
        const dockBox = await page.locator('nav[aria-label="Mobile navigation"]').boundingBox();
        expect(assistBox).not.toBeNull();
        expect(dockBox).not.toBeNull();
        // Left offers pill never collides horizontally with right Assistance pill and sits above dock
        expect(triggerBox!.x + triggerBox!.width).toBeLessThan(assistBox!.x - 8);
        expect(triggerBox!.y + triggerBox!.height).toBeLessThanOrEqual(dockBox!.y + 2);
      }
    }

    // Mobile bottom-sheet opens and closes on Android Back navigation (popstate)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByTestId('offers-trigger').getByRole('button', { name: /Offers \(3 available\)/i }).click();
    const dialog = page.getByRole('dialog', { name: /SPEXSY Exclusives/i });
    await expect(dialog).toBeVisible();
    await page.goBack();
    await expect(dialog).toHaveCount(0);
  });

  test('integrates Offers for you on /account customer dashboard above Quick-Access Grid and independent of ₹500 voucher', async ({
    page,
  }) => {
    const stamp = Date.now();
    await registerTestCustomer(page, {
      fullName: 'Offers Member',
      mobileNumber: '98222' + String(stamp).slice(-5),
      email: `offers.member.${stamp}@spexsy.local`,
    });

    await page.goto('/account');
    await expect(page.getByRole('heading', { name: /Hello, Offers Member/i })).toBeVisible();

    const section = page.getByTestId('dashboard-offers');
    await expect(section).toBeVisible();
    await expect(section.getByRole('heading', { name: 'Offers for you' })).toBeVisible();

    // Selecting Student Offer on dashboard opens shared modal directly on branch selector for Student Offer
    await page.getByTestId('dashboard-offer-student-offer').click();
    const dialog = page.getByRole('dialog', { name: /SPEXSY Exclusives/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Study smart. See better.')).toBeVisible();
    await expect(dialog.getByText('Choose your nearest SPEXSY store')).toBeVisible();
    await page.keyboard.press('Escape');

    // Welcome Voucher section remains completely independent and intact
    await expect(page.getByRole('heading', { name: /₹500 Welcome Voucher/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Claim ₹500 Voucher/i })).toBeVisible();
  });
});
