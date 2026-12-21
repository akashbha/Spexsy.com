# Operating the SPEXSY search system

## Build and routing

Run npm run build with project dependencies installed. Vite creates the browser bundle and a separate server renderer. React's static prerender resolves the lazy routes. scripts/generate.mjs injects initial HTML, head tags and escaped JSON-LD, then writes robots.txt, sitemap.xml, 404.html and a private shell outside dist. Use npm run preview for the local HTTP implementation. The Vite development fallback does not model production status codes.

The primary domain is https://www.spexsy.in. Vercel serves extensionless static files. The apex, trailing slash and HTML variants should resolve to canonical paths. /admin redirects to /dashboard and /eye-checkup to /book. Do not add an SPA wildcard. Configure HTTPS and the www domain on the same Vercel project. No deployment was made.

## Source map

| Files | Responsibility |
| --- | --- |
| src/App.tsx, src/main.tsx, index.html, vite.config.ts, package.json | Static and browser router, hydration, build pipeline, split bundles |
| src/seo/pages.ts, Metadata.tsx, render.tsx | Metadata, canonical page inventory, JSON-LD, breadcrumbs, verification tokens, access gate |
| src/data/storesData.ts, src/seo/Locator.tsx, nearby.ts, questions.ts | Verified directory, hours, enquiry links, distance estimates, local FAQs |
| src/seo/content.ts, Editorial.tsx, src/pages/LearnPage.tsx | Category pages, company pages and guides |
| src/pages, src/context, src/components, src/services | Existing booking, store, delivery, frame, navigation, media and preview workflows |
| src/seo/images.json, public/eyewear, public/fonts, src/styles/globals.css | 40 image records, 115 AVIF files, self-hosted variable fonts and licences |
| vercel.json, api/access.js, scripts/preview.mjs | Edge routing, headers, private preview access and local HTTP checks |
| src/seo/analytics.ts, .env.example | Optional event and verification setup |

## Updating media

Keep the JPG and WebP siblings in src/assets/images. With sharp available to Node, run node scripts/images.cjs to regenerate the responsive AVIF set and dimensions. Check for filename collisions before adding new assets. Rebuild and verify image paths.

## Publishing rules

- For a new public React page add a route and corresponding pages.ts entry. Editorial topics and guides register automatically. For removals, use a 308 only if a relevant replacement exists. Rebuild after each catalogue, branch, hours or article change.
- A branch needs an active, verified directory entry, real contact details, Maps destination, valid coordinates and unique copy. Provide only approved photography in images. A concept video never represents a branch photo. Review each service list independently. Confirm the physical signage before changing names on Maps.
- All ten product records are samples. Keep isSampleProduct true until specifications, photographs and status are approved. Product entities require approved items. Offer markup remains disabled pending a reliable price and availability feed. Do not use demo priceInr values. No self-ratings or review entities.
- Guides use SPEXSY as institutional author. The initial batch shares an editorial timestamp. Update dates to match actual publication and significant revisions before release. Schedule qualified review for clinical changes. Do not describe the content as medically reviewed without sign-off.
- English uses en-IN. Kannada locality aliases work in the locator. Kannada translation drafts and the reciprocal alternate URL plan are in KEYWORD_MAPPING.md. No incomplete locale pages or hreflang are live.

## Access boundary

Private URLs are not static files. vercel.json rewrites them to api/access.js. Set distinct server-only SPEX_AUTH_MEMBER and SPEX_AUTH_STAFF values in username:random-password format with at least 16 password characters. Limit these credentials to authorised preview testers. Missing configuration fails closed with 503. A wrong role or missing credentials gets 401. Responses specify no-store and noindex. Client navigation also checks the endpoint. Development mode retains local demo access.

This is a shared role gate for the demo. It cannot establish individual customer ownership. No real records may be put in the client bundle. Before accepting real data implement per-user sessions, staff branch scope, record-level checks in every API, protected file storage, revocation, logging and retention policies. Database migrations and demo role selectors alone cannot supply these controls. Forms retain in-memory preview behaviour. Phone and WhatsApp are the live enquiry channels. No medical files, typed form fields or precise coordinates are added to outgoing links.

## Deployment checklist

1. Check out the intended revision, install the pinned dependencies and run npm run lint, npm run typecheck and npm run build. Preserve the existing package-lock.json until the team selects its lockfile policy.
2. Confirm branch facts, services, visuals, article sign-off, booking wording and customer access plan. Configure private credentials or keep the restricted previews unavailable.
3. Deploy a Vercel preview with the repository root, build command and output directory from vercel.json. Include the API function and generated dist-ssr/private.mjs through the build. Keep previews protected. Test authorisation with separate browser profiles.
4. Test the preview using node scripts/check.mjs https://preview-host and real browsers. Verify redirects, filtered headers, unknown paths and social previews. Check /api/access bundling in deployment logs.
5. Promote only after sign-off. Verify www HTTPS, apex forwarding, real 404s, production robots and sitemap. Inspect fresh WhatsApp cards and rerun live URL tests. Submit sitemap and update verified Business Profile links.
6. Monitor indexing, Maps actions, enquiries and field performance. Restore the prior deployment on routing or access regressions and repeat the smoke tests.
