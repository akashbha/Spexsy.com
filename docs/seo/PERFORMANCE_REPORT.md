# SPEXSY — Performance & Core Web Vitals Report

- **Prerendering & Bundle:** `npm run build` produces `55` prerendered HTML pages (`35` indexable) with code-split route chunks and self-hosted fonts.
- **Targets:** `LCP <= 2.5s`, `CLS <= 0.1`, `INP <= 200ms` (field CrUX data will be available only after production traffic accumulates on `https://www.spexsy.in`).
- **Non-Blocking Offer:** `WelcomeOfferPopup.tsx` is lazy-loaded (`WelcomeOfferPopup-*.js`, `2.01 kB` gzip) and delays `2.5s` so it does not impact initial LCP or CLS.
