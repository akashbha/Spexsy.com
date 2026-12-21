# SPEXSY SEO audit · 21 December 2026

## Reproduction

Unauthenticated HTTPS HEAD requests to www.spexsy.in returned the following before changes.

| Path | Live response | Finding |
| --- | --- | --- |
| / | 200 | Vercel served a 3,641-byte shell |
| /shop | 404 | Vercel NOT_FOUND |
| /book | 404 | Vercel NOT_FOUND |
| /contact-lenses | 404 | Vercel NOT_FOUND |
| /spexsy-missing-test | 404 | Correct for unknown paths |

The root cause was the gap between React Router's browser history and a single HTML output on static hosting. A universal rewrite would also turn unknown URLs into homepage responses. The old client wildcard returned HomePage. No evidence of a sitewide robots block was found. Actual indexing and manual actions require Search Console.

## Findings and disposition

| Priority | Baseline | Change |
| --- | --- | --- |
| Critical | No initial page body, one generic title, relative social image, Organization only, no canonical | React 19 static prerender, shared head registry, absolute metadata and linked entities |
| Critical | Direct deep links failed, missing route fallback showed home in app | Emit known paths, Vercel clean URLs, real 404 and explicit redirects |
| Critical | Demo login, synthetic vault, wallet and staff state, no live scheduling or production identity | Server-gated preview shells and role checks. Private backend and individual identity still required |
| High | Provisional neighbourhood pins, unverified 3 km delivery, same concept visuals for both studios, toast-only directions | Confirmed owner numbers and Maps details, branch CTAs, distance estimates, concept labels |
| High | No sitemap or robots file. Facets, search, sample catalogue and personal pages mixed with public navigation | Build-time allowlist, filters canonicalised and noindexed, authenticated routes excluded |
| High | Client-only metadata hook could leave an old description or sharing card after navigation | Central route metadata and breadcrumbs. Replaced hook across page components |
| Medium | Existing image component required alt but some variant labels were vague, missing intrinsic sizes, large contact lens JPEG imports | Descriptive variants, AVIF, dimensions, responsive sources and WebP fallback |
| Medium | External font CSS and eager interactive widgets. Video metadata could request large MP4s | Local variable fonts, viewport loading, CSS entrance animations, deferred playback |
| Medium | Five accordion summaries lacked distinct guide URLs. No dedicated collection landing pages. | 15 guide routes with related links and four collection pages |

Initial HTML lacked headings and navigable links on every page. The final HTTP checks enforce one H1 per generated route and inspect local links and images. No initial missing-alt count was recorded. The baseline local Lighthouse run found contrast issues, small touch targets and invalid robots content from SPA fallback. See SEO_TEST_REPORT.md for measurements.

## Verification boundaries

The SQL migration is a blueprint. The browser's demo data is not a business record. No live customer, prescription, voucher, stock, price or review information was imported. Confirm services and policies per branch before launch. Preserve existing domains and inspect historic indexed URLs in Search Console before adding redirects. See [Google's JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) and [Vercel configuration](https://vercel.com/docs/project-configuration/vercel-json).
