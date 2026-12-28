# SPEXSY Final Simplification & Production Optimisation Report

**Project**: SPEXSY — Beyond Vision (`https://www.spexsy.in/`, `akashbha/Spexsy.com`)
**Branch**: `perf/final-simplification`
**Date**: 2026-12-28
**Scope**: Strictly customer-facing frontend components, styles, performance optimization, SEO verification, and QA on isolated test environments (`DATA_PROVIDER=memory`, `AUTH_PROVIDER=development`). Zero backend, server, database, migration, or production changes.

---

## 1. Repository Audit Findings

- **Stack & Tooling**: React `19.0.1`, TypeScript (`tsc --noEmit`), Vite `8.3.0`, Tailwind CSS `4.3.3`, `lucide-react`, and `motion` (`12.23.24`). No external animation libraries or bloat packages exist or were added.
- **Catalogue Flow Discovery (`SPX-P1-001` / `SPX-P2-003`)**: `SpexsyContext.tsx` initializes `products` as `[]` and fetches live inventory strictly from `/api/v1/products` (`spexsyApi.fetchProducts`), confirming zero sample-product fabrication in the storefront. When static-only previews run without `server/`, `products` remains `[]`, exposing a previously silent blank gap in `HomePage` Section 03 and a minimal single-button fallback in `ShopPage`. Both were upgraded cleanly to truthful availability states (`EmptyState` with Request Frame, Find a Store, and Retry).
- **SSR Hydration Defect Fixed**: Adding `!productsLoading` conditional rendering on `HomePage` initially triggered React hydration error `#418` because `productsLoading` initializes as `false` in SSR (`typeof window === 'undefined'`) and `true` on client mount. Fixed via post-mount `hasHydrated` state so SSR HTML and initial client hydration match cleanly (`consoleIssues: []`).
- **Pre-Existing E2E Runner Constraint**: `playwright.config.ts` does not specify `channel: 'chrome'` and Playwright's standalone headless shell binary (`chromium_headless_shell-1260`) is not pre-downloaded on the host; therefore all E2E browser runs executed via Chromium (`channel: 'chrome'`) against both static `scripts/preview.mjs` (`127.0.0.1:4211`) and the full-stack isolated in-memory server (`127.0.0.1:3000` + `127.0.0.1:3001`).

## 2. Homepage Sections: Before & After

| Before (18 `<section>` blocks + interstitials on `/`) | After (10 clean `<section>` blocks + Footer on `/`) | Status |
| :--- | :--- | :--- |
| 01. `CinematicHero` | 01. **Cinematic Hero** (`Eyeglasses`, `Contact Lenses`, `Sunglasses`) | Retained & verified |
| 1B. `DepthCarousel` (3D Perspective Rail + `760px` placeholder) | Removed from homepage (all 8 tools accessible in Nav/Homepage) | Removed |
| 02. `BrandStatementMarquee` (infinite scrolling marquee) | Removed | Removed |
| 2B. `ContinueJourney` (left fixed `pt-8 sm:pt-10` empty div when inactive) | **Conditional `ContinueJourney`** (0px height when inactive) | Fixed & Verified |
| 03. `Explore Collections` | 02. **Explore Collections** (6 silhouettes) | Retained |
| 04. `Featured Studio Lookbook` + `Recently Viewed` | 03. **Featured Eyewear** + conditional **Recently Viewed** + empty-catalogue guard | Simplified & Verified |
| 4B. `FindYourShape` + 05. `FrameFinderWidget` (two full sections) | 04. **Find Your Perfect Frame** (`5-Step Frame Quiz` + `Browse by Shape`, preserving `/#find-your-shape`) | Merged & Verified |
| 5B. `EditorialOffer` + 9B. `RewardsSummary` + global `WelcomeOfferPopup` | 08. **Membership & Welcome Voucher** (unified card + truthful `/rewards/wallet` link) | Consolidated |
| 06. `SPEXSY Lens Lab` interactive full-width section | Accessible cleanly under **Discover → Lens Lab** (`/lens-lab`) & footer | Moved |
| 07. `Contact Lenses` (`561 KB` JPG image) | 05. **Contact Lenses & Delivery** (`27.0 KB` WebP asset) | Optimised |
| 08. `Eye Checkup & Frame Trial` (`MagneticButton`) | 06. **Eye Checkup & Frame Trial** (native tactile button) | Retained & simplified |
| 8B. `Beyond Vision Lookbook` 4-photo grid collage | Removed (redundant photography) | Removed |
| 09. `Kengeri & Mallathalli Stores` + eager `LiveStoreMap` | 07. **Kengeri & Mallathalli Stores** + `OnApproach` lazy `LiveStoreMap` | Optimised |
| 10. `The Vision Edit` (`EyeBreakTimer` + `VISION_EDIT_ARTICLES`) | 09. **Eye-Care Guides** (`VISION_EDIT_ARTICLES`; timer on `/care?tab=timer`) | Simplified |
| 11. `Share Your Studio Experience` banner | Accessible via Footer (`/feedback`) & Account | Moved |
| 12. `Frequently Asked Questions` | 10. **Frequently Asked Questions** (`aria-controls` accordion) | Retained |
| 13. `Bold Appointment CTA` duplicate bottom banner | Removed (Header, Hero, Section 06, Store cards, Footer cover bookings) | Removed |

## 3. Unnecessary Sections Removed

- `BrandStatementMarquee` (`SEE CLEAR. LOOK BOLD.`) continuous marquee banner.
- `DepthCarousel` (`SPEXSY Perspective Rail`) 3D rAF/pointer physics section and `min-h-[760px]` placeholder on `/`.
- `Beyond Vision Lookbook` duplicate 4-photo gallery collage.
- Standalone `RewardsSummary` duplicate promotional section and unprompted global `WelcomeOfferPopup` modal on initial page load (`App.tsx`).
- Duplicate `Bold Appointment CTA` banner at bottom of `/`.
- Expandable `Specs` accordion clutter inside `ProductCard.tsx` (dimensions and lens compatibility remain cleanly presented on `ProductDetailPage`).

## 4. Features Moved or Merged

- **Merged**: `Find Your Frame` (`FrameFinderWidget`) + `Find Your Shape` (`FindYourShape`) unified under **Section 04: Find Your Perfect Frame** with URL hash compatibility (`/#find-your-shape` & `?shape=...` auto-activate `Browse by Shape`).
- **Moved off Homepage (Routes Preserved 100%)**:
  - `SPEXSY Lens Lab` → `/lens-lab` and `/care?tab=simulators` (linked in **Discover** mega-menu & **Footer**).
  - `20-20-20 Eye Break Timer` → `/care?tab=timer`.
  - `Post-Visit Feedback` → `/feedback` (linked in **Footer**).
  - `Rewards Wallet / Challenges / Referrals` → consolidated into **Section 08 (`EditorialOffer`)** CTA + **Account (`#sx-menu-account`)** & **Footer**.

## 5. Animations Removed

- Continuous infinite marquee keyframes (`spexsy-marquee-scroll`, `.spexsy-marquee-track`, `.spexsy-marquee-paused`) removed from `HomePage.tsx` and `src/styles/globals.css`.
- 3D `Perspective Rail` continuous `requestAnimationFrame` interpolation loop and cursor-driven hover/wheel tracking removed from homepage critical path.
- Pointer-tracking `MagneticButton` spring listeners removed from `HomePage.tsx` and `FindYourShape.tsx`.
- Continuous `motion-safe:animate-pulse` shimmer removed from `App.tsx` `RouteFallback` and `HomePage.tsx` `WidgetPlaceholder`.

## 6. Animations Retained

- **Purposeful Interaction Motion**: Desktop mega-dropdown entrance/exit transitions, mobile accordion chevron rotation, Lookbook tab `layoutId` pill transition, `ProductCard` image hover (`scale 1.025`) & wishlist heart feedback, FAQ expand/collapse accordion, `CinematicHero` poster-first Ken Burns (automatically paused when scrolled out of view, tab hidden, manually paused, or reduced-motion active), all honouring `prefers-reduced-motion`.

## 7. React Rendering Improvements

- Lazy-loaded `FindYourShape` (`17.70 kB`), `FrameFinderWidget` (`13.80 kB`), and `LiveStoreMap` (`4.09 kB`) via `React.lazy` + `IntersectionObserver` (`OnApproach`), eliminating them from initial landing paint.
- Fixed static import leakage of `LiveStoreMap` in `HomePage.tsx` by moving directions URL construction inline, eliminating Rollup `[INEFFECTIVE_DYNAMIC_IMPORT]` warning.
- Eliminated `WelcomeOfferPopup` unprompted initial `/api/v1/vouchers/public-config` network request on every route load in `App.tsx`.
- Reduced initial homepage DOM node count on Desktop `1440×900` from **`1,657`** → **`898`** (`-45.8%`) and Mobile `390×844` from **`1,655`** → **`896`** (`-45.9%`).

## 8. JavaScript Bundle Size Comparison

Measured from `vite build` (`dist/assets/`):

| Bundle / Asset | Before (`perf/final-simplification` start) | After Optimisation | Delta |
| :--- | :--- | :--- | :--- |
| Main Entry JS (`dist/assets/index-*.js`) | `299.94 kB` (`81.55 kB` gzip) | **`231.60 kB` (`62.21 kB` gzip)** | **`-68.34 kB` raw / `-19.34 kB` gzip (-23.7%)** |
| SSR Bundle (`dist-ssr/render.js`) | `425.28 kB` (`99.34 kB` gzip) | **`335.55 kB` (`76.51 kB` gzip)** | **`-89.73 kB` raw / `-22.83 kB` gzip** |
| Main CSS (`dist/assets/index-*.css`) | `123.79 kB` (`22.89 kB` gzip) | `123.08 kB` (`22.77 kB` gzip) | `-0.71 kB` raw / `-0.12 kB` gzip |
| Vite Client Build Time | `12.24s` | **`1.27s`** | **`-10.97s` faster** |

## 9. Image & Network Transfer Size Comparison

Measured via Playwright Chromium `response` telemetry (`tmp/measure-perf-baseline.cjs`) against `scripts/preview.mjs`:

| Viewport | Initial Metric | Before | After | Change |
| :--- | :--- | :--- | :--- | :--- |
| **Desktop `1440×900`** | Total Transfer / Requests | `2,188.9 KB` (`45` req) | **`1,298.3 KB` (`33` req)** | **`-890.6 KB` (-40.7%), `-12` req** |
| **Desktop `1440×900`** | Image Transfer / Count | `837.1 KB` (`19` images) | **`137.9 KB` (`11` images)** | **`-699.2 KB` (-83.5%)** |
| **Tablet `768×1024`** | Total Transfer / Requests | `2,075.1 KB` (`42` req) | **`1,282.2 KB` (`31` req)** | **`-792.9 KB` (-38.2%), `-11` req** |
| **Tablet `768×1024`** | Image Transfer / Count | `723.2 KB` (`16` images) | **`121.7 KB` (`9` images)** | **`-601.5 KB` (-83.2%)** |
| **Mobile `390×844`** | Total Transfer / Requests | `2,028.2 KB` (`42` req) | **`1,275.2 KB` (`30` req)** | **`-753.0 KB` (-37.1%), `-12` req** |
| **Mobile `390×844`** | Image Transfer / Count | `676.3 KB` (`16` images) | **`114.7 KB` (`8` images)** | **`-561.6 KB` (-83.0%)** |

Hero Posters Verified Under Budget: Eyeglasses desktop AVIF `23.9 KB` (`< 250 KB`), mobile AVIF `14.5 KB` (`< 120 KB`), thumbnail WebP `2.5 KB`. Replaced homepage Contact Lenses `561 KB` JPG with `/campaigns/contact-lenses/poster-desktop.webp` (`27.0 KB`).

## 10. Before-and-After Performance Results

Measured via Chrome `PerformanceObserver` against `scripts/preview.mjs`:

- **Desktop `1440×900`**: FCP/LCP `680 ms` → **`652 ms`** · CLS **`0`** (`0` overflow).
- **Tablet `768×1024`**: FCP/LCP `556 ms` → **`284 ms`** (`-48.9%`) · CLS **`0`** (`0` overflow).
- **Mobile `390×844`**: FCP/LCP `400 ms` → **`308 ms`** (`-23.0%`) · CLS **`0`** (`0` overflow).

## 11. Mobile, Tablet & Desktop Screenshots

- Baseline captures: [desktop](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/tmp/perf-before/home-desktop-1440.png), [tablet](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/tmp/perf-before/home-tablet-768.png), [mobile](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/tmp/perf-before/home-mobile-390.png)
- Post-optimisation captures: [desktop](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/tmp/perf-after/home-desktop-1440.png), [tablet](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/tmp/perf-after/home-tablet-768.png), [mobile](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/tmp/perf-after/home-mobile-390.png)
- Navigation menu captures: `tmp/nav-after/` (`mega-eyewear.png`, `mega-contact-lenses.png`, `mega-discover.png`, `mega-services.png`, `mega-find-store.png`, `mega-account.png`, `tablet-768-header.png`, `tablet-1024-header.png`, `mobile-menu-eyewear.png`, `mobile-menu-stores.png`)

## 12. Complete Button & Journey Testing Results

| Suite | Scope | Result | Status |
| :--- | :--- | :--- | :--- |
| `tmp/verify-nav-redesign.cjs` | All 11 widths (`320`–`1920`), 5 center mega-menus, Account dropdown, mobile accordions, `ArrowDown`/`Escape`, hash links | `0` console/page errors, `ALL_PASS` (both static `4211` & live memory `3000`) | **PASS** |
| `tmp/verify-cinematic-hero.cjs` | Hero across 13 viewports (`320`–`1920`), keyboard, rapid clicks, scroll, reduced motion on live memory server `3000` | All 5 interaction scenarios `true`, `0` console errors | **PASS** |
| `tmp/qa-journeys.cjs` | All 14 customer journeys (Eyeglasses, Sunglasses, Contact Lenses validation, Search, Stores, Booking, Quiz, Lens Lab, Find Frame/#find-your-shape, Guest routes, Optical Guides, Filters/Back, Empty Wishlist & 404, Footer links) | **14 / 14 PASS**, `consoleIssues: []` against isolated live API `3000`/`3001` | **PASS** |
| `tmp/qa-a11y.cjs` | WCAG landmarks, `<html lang="en-IN">`, Skip link, input labels, alt text, computed contrast, 200% zoom reflow across 9 routes | `0` violations, `zoom200Overflow: false` | **PASS** |

## 13. API Compatibility Results

- `npm.cmd run test:api` (`vitest run tests/backend`): **23 test files passed, 90 / 90 tests PASS** (`registration`, `session`, `staffAuth`, `vouchers`, `auth`, `customerManagement`, `api`, `appointments`, `contactLenses`, `staffRbacAndStores`, `spectacleAdmin`, `catalogAndInventory`, `deliveryAddressValidation`, `frameRequests`, `productionAppointmentAdapter`, `careIntegrity`, `loyaltyIntegrity`, `cart`, `authSecurity`, `appointmentEmails`, `auth_and_prod`, `authLifecycle`, `checkoutStores`).
- End-to-end tests wired cleanly to live API endpoints on isolated `http://127.0.0.1:3001` (`DATA_PROVIDER=memory`, `AUTH_PROVIDER=development`), verifying real `/api/v1/products`, search, booking state, frame requests, and session checks with zero contract changes.

## 14. Existing Backend Dependencies & Audit Register Check

| Historical Audit ID / Feature | Verification Result on Current Codebase | Final Label |
| :--- | :--- | :--- |
| `SPX-P1-001` Live catalogue availability | Verified `SpexsyContext.tsx` uses live `/api/v1/products` with zero fake inventory. Upgraded `HomePage` Section 03 & `ShopPage` offline/empty states with store enquiry & branch links | **FIXED AND VERIFIED** / **BACKEND DEPENDENCY** |
| `SPX-P2-003` Sample product fallback removal | Confirmed zero demonstration/sample product injection in `SpexsyContext.tsx` | **PASS** |
| `SPX-P1-002` / `SPX-P1-003` / `SPX-P1-004` / `SPX-P2-001` | Auth, OTP, Google OAuth, voucher 30-day & verified-email policies, and Vercel security headers live strictly in `server/`, `api/`, `db/`, and `vercel.json` | **BACKEND DEPENDENCY** *(left untouched)* |
| Staff Dashboard (`/dashboard`, `/admin`) | Protected by server basic-auth gate `api/access.js` (returns intentional `503` without `SPEX_AUTH_STAFF` in static preview) | **BACKEND DEPENDENCY** |
| Playwright default `npm run test:e2e` command | Playwright standalone `chromium_headless_shell-1260` binary missing locally; equivalent flows verified via `channel: 'chrome'` in `tmp/qa-journeys.cjs` (`14/14 PASS`) on isolated memory API | **BLOCKED (browser binary)** / **PASS via Chrome E2E** |

## 15. Production Build Results

- `npm.cmd run lint` (`tsc --noEmit`): **PASS** (exit code 0)
- `npm.cmd run typecheck` (`tsc --noEmit`): **PASS** (exit code 0)
- `npm.cmd run build`: **PASS** (Vite client `1.27s`, SSR `436ms`, `57 pages, 35 indexable`)

## 16. SEO Verification

- `npm.cmd run test:seo` (`node scripts/check.mjs`): **PASS** (`{ pages: 57, links: 44, assets: 67, protected: 2 }`)
- Confirmed `SPEXSY Lens Lab` (`/lens-lab`) retains `>= 2` inbound internal links via [EditorialFooter.tsx](file:///d:/RACHU%20Projeccts'/Spexsy/Spexsy.com/src/components/EditorialFooter.tsx), canonicals, structured data (`Organization`, `WebPage`, `Optician`), `robots.txt`, and `sitemap.xml` are intact across all 57 generated pages.

## 17. Confirmation of Unchanged Backend Files

Verified via `git diff --name-only HEAD -- server/ api/ supabase/ db/ tests/backend/` returning **0 files**.
Only customer-facing frontend files (`src/App.tsx`, `src/pages/HomePage.tsx`, `src/pages/ShopPage.tsx`, `src/components/EditorialFooter.tsx`, `src/components/EditorialOffer.tsx`, `src/components/FindYourShape.tsx`, `src/components/ProductCard.tsx`, `src/styles/globals.css`) were modified on `perf/final-simplification`. No production deployment or database migration was executed.

## 18. Remaining Limitations

- Static hosting preview (`scripts/preview.mjs`) without Express API proxy intentionally receives HTTP 404 on `/api/v1/*` and HTTP 503 on `/dashboard` without staff secret; full-stack live testing requires `server/` + Supabase / test memory provider.
- Campaign background `<video>` assets (`desktop.mp4`/`webm`) are optional and intentionally omitted from `HERO_CAMPAIGNS`, so optimized AVIF/WebP posters (`14.5–46.3 KB`) render without unused network requests until video clips are supplied.
