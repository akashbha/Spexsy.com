import { pages, origin, privatePaths } from '../dist-ssr/render.js';
import assert from 'node:assert/strict';
const base = process.argv[2] || 'http://127.0.0.1:4211';
const titles = new Set(),
  descriptions = new Set(),
  links = new Set(),
  assets = new Set();
const sitemap = await (await fetch(base + '/sitemap.xml')).text();
const robots = await (await fetch(base + '/robots.txt')).text();
const inbound = new Map();
assert(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));
assert.deepEqual(
  [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((x) => x[1]).sort(),
  Object.keys(pages)
    .filter((p) => pages[p].index)
    .map((p) => origin + p)
    .sort(),
);
for (const [path, p] of Object.entries(pages)) {
  const response = await fetch(base + path, {
    redirect: 'manual',
    headers: { 'user-agent': 'WhatsApp/2.0' },
  });
  assert.equal(response.status, 200, path);
  const html = await response.text();
  if (p.index) {
    for (const [, target] of html.matchAll(/<a [^>]*?href="(\/[^"?#]*)"/g)) {
      if (target === path) continue;
      if (!inbound.has(target)) inbound.set(target, new Set());
      inbound.get(target).add(path);
    }
  }
  assert(!/3 km local delivery|exact verified street address pending|<meta name="keywords"/i.test(html),path);
  assert(html.includes('property="og:image" content="https://www.spexsy.in/'),path);
  assert(html.includes('name="twitter:card" content="summary_large_image"'),path);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, path);
  const title = html.match(/<title data-seo>(.*?)<\/title>/)?.[1];
  const description = html.match(/name="description" content="([^"]+)"/)?.[1];
  assert(title && description && !titles.has(title) && !descriptions.has(description), path);
  titles.add(title);
  descriptions.add(description);
  assert.equal((html.match(/<link\b[^>]*rel="canonical"/gi) || []).length, 1, path);
  assert(html.includes('rel="canonical" href="' + origin + path + '"'), path);
  assert(html.includes('name="robots" content="' + (p.index ? 'index' : 'noindex')), path);
  const graph = JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1])['@graph'];
  assert(graph.some((x) => x.url === origin + path && x['@type'] === 'WebPage'));
  if (path === '/') {
    assert.equal(title, 'SPEXSY Bengaluru | Optical Stores in Kengeri &amp; Mallathalli');
    assert(html.includes('>SPEXSY Optical Stores in Bengaluru</h1>'));
    const brand = graph.find(x => x['@type'] === 'Organization');
    assert.equal(brand.url, origin + '/');
    assert.equal(brand['@id'], origin + '/#organization');
    assert.equal(graph.find(x => x['@type'] === 'WebSite').publisher['@id'], brand['@id']);
    assert.deepEqual(brand.department.map(x => x.url).sort(),
      Object.keys(pages).filter(p => p.startsWith('/stores/')).map(p => origin + p).sort());
    assert(!/\bspexsy\.com\b/i.test(html));
  }
  if (path.startsWith('/stores/'))
    assert(
      graph.some(
        (x) =>
          x['@type'] === 'Optician' &&
          x.address.postalCode &&
          x.telephone &&
          x.geo.latitude &&
          x.hasMap?.startsWith('https://maps.app.goo.gl/') &&
          x.openingHoursSpecification.length === 7,
      ),
    );
  for (const [, url] of html.matchAll(/<a [^>]*?href="(\/[^"]*)"/g)) links.add(url.split(/[?#]/)[0]);
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) assert(img.includes('alt='), path);
  for (const [, url] of html.matchAll(/(?:src|poster)="(\/[^"]+)"/g)) assets.add(url);
  for (const [, url] of html.matchAll(/(\/eyewear\/[\w-]+\.avif)/g)) assets.add(url);
}
for (const [path, page] of Object.entries(pages)) {
  if (page.index) assert(inbound.get(path)?.size >= 2, 'Insufficient linking pages: ' + path);
}
for (const url of links) assert(pages[url] || privatePaths.includes(url), url);
for (const url of assets) assert.equal((await fetch(base + url, { method: 'HEAD' })).status, 200, url);
for (const path of privatePaths) {
  const res = await fetch(base + path);
  assert(
    [200, 401, 403, 503].includes(res.status) &&
      (res.headers.get('x-robots-tag') || '').includes('noindex'),
    path
  );
}
for (const path of [
  '/404',
  '/missing-page',
  '/stores/bengaluru-marathahalli',
  '/product/no-frame',
  '/learn/unknown',
])
  assert.equal((await fetch(base + path)).status, 404, path);
assert.equal((await fetch(base+'/?s=70192658')).status,410);
assert.equal((await fetch(base+'/?items/59326067512281414.sthml')).status,410);
assert.equal((await fetch(base+'/?utm_source=google')).status,200);
console.log({
  pages: titles.size,
  links: links.size,
  assets: assets.size,
  protected: privatePaths.length,
});
