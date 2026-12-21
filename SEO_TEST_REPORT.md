# SPEXSY release checks · 21 December 2026

## Scope

Pre-change production headers were read from www.spexsy.in. All post-change HTTP, rendering and performance checks used a local production build. No changes were made to the public deployment, business profiles or analytics accounts. External validators received public markup snippets. No real appointments, calls or WhatsApp messages were sent.

## Automated checks

| Check | Result |
| --- | --- |
| npm run build | Passed. Vite 8.4.2 and React static prerender. 46 public HTML routes plus the 404 document |
| npm run lint and npm run typecheck | Passed. Both scripts run TypeScript with no emit. The project has no independent ESLint configuration |
| scripts/check.mjs | 46 status 200 responses with a WhatsApp user agent. 46 distinct titles and descriptions, one H1 each, www canonicals, robots directives, absolute OG images, Twitter cards, parseable JSON-LD |
| Discovery | 35 indexable sitemap URLs. Ten sample products and /care are noindex. Private routes have no static HTML. No unverified branches. robots.txt points to the sitemap |
| Navigation | 56 unique local anchor path targets in initial HTML resolve to a registered public or protected route. 94 local media references returned 200. Checked img alt presence. No broken local fragment targets found in the generated markup |
| Direct routes | /shop, /book and /contact-lenses returned 200. /missing-page, /product/no-frame, /learn/unknown and /stores/bengaluru-marathahalli returned 404 |
| Redirects | Local /shop.html and /shop/ returned 308 to /shop. /admin returned 308 to /dashboard. /eye-checkup returned 308 to /book. /shop?q=blue returned noindex |
| Access | 11 private route names, including the admin alias, denied access without configuration. scripts/access-test.mjs confirmed fail-closed 503, wrong-role and unauthenticated 401, matching-role 200 and no-store/noindex in the server handler. No production data backend tested |
| Browser | Chrome at 390 × 844 tested direct access and refresh for all 46 routes. Desktop at 1440 × 900 checked home, shop, book, contact lenses, stores and Kengeri. Checked viewport overflow, canonical retention, phone and WhatsApp hrefs, Mallathalli GPS selection, PIN and Kannada locality search, unmatched input, unavailable-location fallback, booking through slot selection and both landmark and simulated GPS delivery estimates |
| Git | git diff --check passed after whitespace cleanup. The pre-existing untracked package-lock.json was left alone |

## Google and Schema.org

- Schema.org Validator reported 0 errors and 0 warnings on representative home, Kengeri, Mallathalli and frame-size guide JSON-LD. The guide subsequently received explicit timezone offsets for Google.
- Google Rich Results Test accepted three items per store, covering breadcrumbs, local business and organization. [Kengeri result](https://search.google.com/test/rich-results/result?id=J9tzsdfLmsOdrL7tWyrj3g) and [Mallathalli result](https://search.google.com/test/rich-results/result?id=NXVgTSAgdQM34PRkePyb8A) flagged optional image and priceRange. Leave them absent until supplied.
- [Frame size guide retest](https://search.google.com/test/rich-results/result?id=XCvVcTSPzwYJkxoTpGw1zw) accepted Article and BreadcrumbList after fixing the date and time zone. Test links can expire. Rich result eligibility does not guarantee display.

## Lighthouse lab results

Lighthouse 13.9.1, headless Chrome 159 on Windows, local homepage, one run per reported condition. The original Vite preview served the baseline. The new preview used gzip for text files. Performance varies by machine, loading and cache. These are lab snapshots.

| Metric | Before mobile | Final mobile | Desktop after accessibility fixes |
| --- | ---: | ---: | ---: |
| Performance | 46 | 99 | 93 |
| Accessibility | 94 | 100 | 100 |
| Best practices | 100 | 100 | 100 |
| SEO | 92 | 100 | 100 |
| First contentful paint | 2.86 s | 0.91 s | 0.82 s |
| Largest contentful paint | 5.28 s | 0.91 s | 1.07 s |
| Total blocking time | 1,947 ms | 133 ms | 152 ms |
| Layout shift | 0.045 | 0 | 0 |
| Transfer | 978 KiB | 582 KiB | 736 KiB |

A preliminary test exposed offscreen MP4 downloads. Video preload was disabled. The first mobile browser pass also found a hydration mismatch on home. Deferring interactive panels and restoring preferences after mount removed it in the regression run. The original desktop score was not measured. Total blocking time is a lab metric. No real-user INP or 75th-percentile Core Web Vitals data was available.

## Repeat and release

Run npm run build, start npm run preview in another terminal, then run npm run test:seo and node scripts/access-test.mjs. scripts/browser.cjs requires playwright-core and a local Chrome installation. The optional PORT override selects the local preview port. Test tooling was installed outside the project. Lighthouse can be run with the performance, accessibility, best-practices and seo categories, then repeated with the desktop preset.

After deployment, test actual Vercel redirects, private API bundling, canonical host, cache headers, production robots, rich results in URL mode, real-device geolocation, WhatsApp share cards and live profile links. Check consent, analytics event deduplication and payloads against a test property before enabling measurement. Review content with branch staff and an eye-care professional. No guarantee of indexing, rankings, Maps visibility, AI inclusion or bookings.
