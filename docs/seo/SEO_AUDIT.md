# SPEXSY — Technical SEO Audit (Phase 3.6)

- **Primary Production Domain:** `https://www.spexsy.in`
- **Prerendering:** `vite build --ssr src/seo/render.tsx` + `scripts/generate.mjs` generates `55` static HTML pages (`35` indexable, `20` `noindex` / private / utility routes).
- **Automated Verification (`npm run test:seo`):** Verifies `{ pages: 55, links: 55, assets: 94, protected: 2 }`.
- **Private Routes Excluded from Indexing:** `/account`, `/dashboard`, `/admin`, `/prescriptions`, `/rewards/wallet`.
- **Spectacles Business Rule:** No public spectacle prices or zero-price `Offer` schema are emitted in JSON-LD.
