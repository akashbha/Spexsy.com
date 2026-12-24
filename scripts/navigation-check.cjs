// Run against npm run preview with playwright-core on NODE_PATH.
const { chromium, firefox, webkit } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const base = 'http://127.0.0.1:4211';
const engine = process.argv[2] || 'chrome';
const capture = process.argv.includes('--capture');
fs.mkdirSync('tmp/navigation', { recursive: true });
(async () => {
  const b = await { chrome: chromium, firefox, webkit }[engine].launch(
    engine === 'chrome' ? { channel: 'chrome' } : {},
  );
  const errors = [];
  let p;
  try {
    const prepare = (page) => {
      p = page;
      p.setDefaultTimeout(8000);
      p.on('pageerror', (e) => errors.push(e.message));
    };
    const wait = (ms) => p.waitForTimeout(ms);
    const loc = (s) => p.locator(s).first();
    const click = (s) => loc(s).click();
    const snap = async (name) => {
      await wait(500);
      if (capture) await p.screenshot({ path: 'tmp/navigation/' + name + '.png' });
    };
    const escape = async () => {
      await p.locator('dialog[open]').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('dialog[open]').waitFor({ state: 'hidden' });
    };
    prepare(await b.newPage());
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await wait(800);
    for (const width of [320, 360, 375, 390, 430, 768, 820, 1024, 1280, 1366, 1440, 1920]) {
      await p.setViewportSize({ width, height: 844 });
      await wait(350);
      const issues = await p.evaluate(() => {
        const elements = [
          ...document.querySelectorAll('.sx-row > *, .sx-dock > a,.sx-dock > button'),
        ].filter((e) => e.clientWidth);
        return elements
          .filter(
            (e) =>
              e.getBoundingClientRect().right > innerWidth + 1 ||
              e.scrollWidth > e.clientWidth + 1 ||
              elements.some(
                (a) =>
                  a !== e &&
                  a.parentNode === e.parentNode &&
                  a.getBoundingClientRect().left > e.getBoundingClientRect().left &&
                  a.getBoundingClientRect().left < e.getBoundingClientRect().right - 1,
              ),
          )
          .map((e) => e.className)
          .concat(document.documentElement.scrollWidth > innerWidth ? ['overflow'] : []);
      });
      if (issues.length) errors.push([width, issues]);
    }
    console.log('widths', errors);
    await p.setViewportSize({ width: 1280, height: 850 });
    for (let i = 0; i < 5; i++) {
      const trigger = p.locator('.sx-desktop>div>button').nth(i);
      await trigger.hover();
      await p.locator('.sx-mega').waitFor();
      await loc('.sx-mega a').hover();
      if (i === 1) await snap('eyewear');
      await p.keyboard.press('Escape');
      await p.locator('.sx-mega').waitFor({ state: 'hidden' });
    }
    await p.mouse.move(1, 500);
    await p.evaluate(() => scrollTo({ top: 240, behavior: 'instant' }));
    await p.waitForFunction(() => document.querySelector('.sx-header').offsetHeight === 64);
    assert.equal(await loc('.sx-header').evaluate((e) => e.offsetHeight), 64);
    await click('.sx-tools [aria-label=Search]');
    await p.locator('dialog input').fill('mint');
    await p.locator('dialog a[href^="/product/"]').first().waitFor();
    await escape();
    await click('.sx-tools [aria-label=Search]');
    await p.locator('dialog input').fill('zzzznoresults');
    await p.getByText(/No matches yet/).waitFor();
    await click('[aria-label="Clear search"]');
    await p.mouse.click(10, 510);
    await p.locator('dialog').waitFor({ state: 'hidden' });
    assert.notEqual(
      await p.evaluate(() => getComputedStyle(document.documentElement).overflowY),
      'hidden',
    );
    console.log('desktop passed');
    await p.close();
    prepare(
      await b.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        ...(capture
          ? { recordVideo: { dir: 'tmp/navigation', size: { width: 390, height: 844 } } }
          : {}),
      }),
    );
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await wait(1100);
    await click('[aria-label="Open menu"]');
    await snap('menu');
    await p.goBack();
    await p.locator('dialog').waitFor({ state: 'hidden' });
    await p.goForward();
    await p.locator('dialog').waitFor();
    await escape();
    await click('.sx-dock button:has-text("Search")');
    await p.locator('dialog input').fill('round');
    await snap('search');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await p.waitForURL('**/product/*');
    await snap('product');
    await p.goBack();
    await p.locator('dialog input').waitFor();
    assert.equal(await p.locator('dialog input').inputValue(), 'round');
    await escape();
    console.log('menu and search passed');
    const explore = loc('.sx-dock a[href="/shop"]');
    await explore.dispatchEvent('pointerdown', { pointerType: 'touch', isPrimary: true });
    await wait(600);
    await p.getByRole('dialog', { name: 'Explore shortcuts' }).waitFor();
    await escape();
    await explore.tap();
    await p.locator('[aria-label=category].sx-tabs').waitFor();
    await p.evaluate(() => {
      const el = document.querySelector('.sx-tabs>div');
      for (const [type, x] of [
        ['touchstart', 230],
        ['touchmove', 130],
        ['touchend', 95],
      ]) {
        const touch = { target: el, clientX: x, clientY: 350 };
        el.dispatchEvent(
          Object.assign(new Event(type, { bubbles: true }), {
            touches: type === 'touchend' ? [] : [touch],
            changedTouches: [touch],
          }),
        );
      }
    });
    await p.waitForURL('**/shop?category=Eyeglasses');
    await click('.sx-chip:has-text("Filters")');
    await click('dialog button:has-text("Round")');
    await snap('filter');
    await click('.sx-foot button');
    await p.waitForURL(/shape=Round/);
    await wait(400);
    await click('[aria-label^="Save "]');
    await loc('.sx-grid button[aria-label^=Remove] svg.fill-current').waitFor();
    await click('.sx-dock button:has-text("Saved")');
    await p.locator('.sx-item').first().waitFor();
    await escape();
    await click('.sx-grid button:has-text("Compare")');
    await click('.sx-compare');
    await snap('compare');
    await escape();
    await click('[aria-label^="Quick preview"]');
    await escape();
    await loc('.sx-grid a').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await wait(500);
    const before = await p.evaluate(() => scrollY);
    await click('.sx-grid a');
    await p.waitForURL('**/product/*');
    await click('.sx-tabs button:has-text("Lens options")');
    await p.waitForURL(/info=lenses/);
    await loc('main h1').evaluate((el) => {
      for (const [type, x] of [
        ['touchstart', 65],
        ['touchmove', 240],
        ['touchend', 250],
      ]) {
        const t = { target: el, clientX: x, clientY: 310 };
        el.dispatchEvent(
          Object.assign(new Event(type, { bubbles: true }), {
            touches: type === 'touchend' ? [] : [t],
            changedTouches: [t],
          }),
        );
      }
    });
    await wait(650);
    assert.match(p.url(), /shape=Round/);
    const after = await p.evaluate(() => scrollY);
    console.log('filters, saved, compare, product and restoration', before, after);
    if (Math.abs(before - after) > 5) errors.push('scroll restoration');
    await click('.sx-chip:has-text("Sort")');
    await p.locator('dialog select').selectOption('name');
    await p.waitForFunction(() => document.querySelector('dialog select')?.value === 'name');
    await click('.sx-foot button');
    await p.waitForURL(/sortBy=name/, { waitUntil: 'commit' });
    console.log('sort passed', p.url());
    await p.goto(base + '/product/prism-01-geometric', { waitUntil: 'domcontentloaded' });
    await click('.sx-product-request');
    await p.locator('dialog[aria-label="Request This Frame"]').waitFor();
    await escape();
    await p.goto(base + '/book', { waitUntil: 'domcontentloaded' });
    await click('.sx-book-actions button:last-child');
    await wait(600);
    await snap('booking');
    await click('.sx-book-actions button:first-child');
    await wait(500);
    assert(await loc('.sx-book-actions button:first-child').isDisabled());
    for (let i = 0; i < 3; i++) {
      await click('.sx-book-actions button:last-child');
      await wait(650);
    }
    const name = p.getByPlaceholder('Ananya Sharma');
    await name.fill('Sample Customer');
    await click('.sx-book-actions button:first-child');
    await wait(650);
    await click('.sx-book-actions button:last-child');
    await wait(650);
    assert.equal(await name.inputValue(), 'Sample Customer');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await click('[aria-label="Choose a store"]');
    await p.locator('dialog').waitFor();
    assert.equal(await loc('dialog').evaluate((e) => getComputedStyle(e).animationName), 'none');
    await escape();
    console.log('booking, stores and reduced motion passed');
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(p.url(), e, errors);
    process.exitCode = 1;
    await p.screenshot({ path: 'tmp/navigation/fail-' + engine + '.png' });
  } finally {
    const video = p?.video();
    await p?.context().close();
    if (video) await video.saveAs('tmp/navigation/preview.webm');
    await b.close();
  }
})();
