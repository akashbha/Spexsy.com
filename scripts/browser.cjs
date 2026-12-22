const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict');
(async () => {
  const { pages } = await import('../dist-ssr/render.js');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const base = 'http://127.0.0.1:' + (process.env.PORT || 4211);
  const errors = [];
  try {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      geolocation: { latitude: 12.95922, longitude: 77.49207 },
      permissions: ['geolocation'],
    });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push([page.url(), e.message.slice(0, 170)]));
    page.on('response', (r) => {
      if (r.status() >= 400 && r.url().startsWith(base)) errors.push([r.status(), r.url()]);
    });
    page.setDefaultTimeout(7000);
    for (const path of Object.keys(pages)) {
      await ctx.clearCookies();
      const response = await page.goto(base + path, { waitUntil: 'domcontentloaded' });
      assert.equal(response.status(), 200);
      await page.waitForSelector('main h1');
      await page.waitForFunction(() => document.querySelector('title')?.dataset.seo === '');
      await page.evaluate(() => localStorage.clear());
      const r = await page.reload({ waitUntil: 'load' });
      assert.equal(r.status(), 200);
      await page.waitForSelector('main h1');
      assert.equal(
        await page.locator('link[rel=canonical]').getAttribute('href'),
        'https://www.spexsy.in' + path,
      );
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
    }
    console.log('Direct + refresh', Object.keys(pages).length);
    for (const [query, count] of [['cooling glass', 2], ['eye glass', 4]]) {
      await page.goto(base + '/shop?q=' + encodeURIComponent(query));
      await page.getByText('Showing ' + count + ' of 10 studio frames').waitFor();
    }
    await page.goto(base + '/stores');
    for (const [query, branch] of [['kengeri near opticals', 'Kengeri'], ['mallathalli near spexsy', 'Mallathalli']]) {
      await page.getByRole('searchbox').fill(query);
      await page.getByRole('button', { name: new RegExp('SPEXSY ' + branch + ' ·') }).waitFor();
    }
    await page
      .getByText(/(Open now|Closed) · IST/)
      .first()
      .waitFor();
    await page.getByRole('searchbox').fill('ಕೆಂಗೇರಿ');
    await page.getByRole('button', { name: /SPEXSY Kengeri · 23/ }).waitFor();
    await page.getByRole('searchbox').fill('Invalid place');
    await page.getByText(/No matching store/).waitFor();
    await page.getByRole('searchbox').fill('560060');
    await page.getByRole('button', { name: /SPEXSY Kengeri · 23/ }).click();
    await page.getByRole('button', { name: 'Use My Location' }).click();
    await page.getByText(/Mallathalli is closest/).waitFor();
    assert(await page.locator('a[href="tel:+917204258824"]').count());
    assert(await page.locator('a[href^="https://wa.me/917204258824"]').count());
    await page.getByRole('button', { name: 'Book Eye Checkup', exact: true }).first().click();
    await page.waitForURL('**/book?store=spexsy-mallathalli');
    await page.getByText('Book an Eye Checkup in Bengaluru', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByText(/Time Slots for Mallathalli/).waitFor();
    await page.goto(base + '/contact-lenses');
    await page
      .getByText(/(Open now|Closed) · IST/)
      .first()
      .waitFor();
    await page.getByLabel(/Or choose a nearby/).selectOption({ label: 'Kengeri Bus Terminal metro' });
    await page
      .getByText(/Kengeri Bus Terminal metro ·/)
      .first()
      .waitFor();
    await page.getByRole('button', { name: 'Use My Location' }).click();
    await page
      .getByText(/Estimated delivery area for/)
      .first()
      .waitFor();
    await ctx.clearPermissions();
    await ctx.grantPermissions([], { origin: base });
    await ctx.setGeolocation(null);
    await page.goto(base + '/stores');
    await page
      .getByText(/(Open now|Closed) · IST/)
      .first()
      .waitFor();
    await page.getByRole('button', { name: 'Use My Location' }).click();
    await page.getByText(/Location unavailable/).waitFor({ timeout: 12000 });
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const p of ['/', '/shop', '/book', '/contact-lenses', '/stores', '/stores/bengaluru-kengeri']) {
      await page.goto(base + p);
      await page.waitForSelector('main h1');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), p);
    }
    console.log('Locator, branch actions, delivery and desktop passed');
  } finally {
    console.log('Errors', errors.length, errors.slice(0, 5));
    await browser.close();
  }
  assert(!errors.length);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
