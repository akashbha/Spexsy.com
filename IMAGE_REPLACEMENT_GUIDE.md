# SPEXSY — Temporary Image Replacement Guide

All temporary studio and optical photographs on **SPEXSY — Beyond Vision** are managed centrally so the business owner can swap in final authentic product & studio photographs without hunting across React components or modifying backend code.

---

## 1. Directory Structure

All optimized temporary WebP photography lives inside `public/images/temporary/`:

```text
public/images/temporary/
├── hero/               # Homepage campaign banners (target < 250 KB, 1440×810 WebP/AVIF)
├── contact-lenses/     # Contact lens packs & macro renders (target < 100 KB, 840px WebP)
├── accessories/        # Solutions bottles & storage cases (target < 100 KB, 840px WebP)
├── eyeglasses/         # Prescription, computer & kids' optical frames (target < 100 KB, 840px WebP)
├── sunglasses/         # Sun silhouettes & tinted eyewear (target < 100 KB, 840px WebP)
├── services/           # Consultation, optometry table & lens craft visuals
└── lifestyle/          # Editorial Indian model photography (never presented as actual store/staff)
```

---

## 2. How Image Priority Works (Zero Backend Conflicts)

Image lookup in `src/data/imageRegistry.ts` follows a 4-tier priority chain:

1. **Owner / Backend Uploaded Image (Highest Priority)**  
   If a product image is uploaded via the Staff Admin Dashboard (`/dashboard` → Contact Lenses → Edit / Upload Image), its `/api/v1/contact-lenses/uploads/*` or Supabase Storage URL automatically takes priority.
2. **Matching Temporary Product Photo**  
   Mapped by product slug / SKU inside `TEMP_IMAGE_REGISTRY` (`src/data/imageRegistry.ts`). Seeded backend SVG placeholders (`daily-clear.svg`, etc.) automatically map here without modifying backend seed records.
3. **Representative Category Fallback**  
   Matches by category / lens type / replacement schedule (`daily`, `two-week`, `monthly`, `toric`, `multifocal`, `coloured`, `solution`, `accessory`).
4. **Neutral Optical Fallback**  
   `/images/temporary/contact-lenses/neutral-lens-fallback.webp`

---

## 3. Replacing Temporary Images With Original Photos

### Option A — Upload Directly via SPEXSY Admin Dashboard (Contact Lenses)
1. Sign in to `/dashboard` as Admin.
2. Open **04 Contact Lenses**, click **Edit** on any SKU/product, and upload your verified JPG/PNG/WebP photograph (`<= 5 MB`).
3. Because uploaded backend URLs are Priority 1, the live website switches immediately with zero code changes.

### Option B — Replace Local Assets Cleanly in One Place
To replace a local temporary photograph:
1. Export your original photo as `.webp` (or `.avif`):
   - **Product cuts**: clean light/neutral background, `aspect-ratio: 4:3` or `1:1`, `840px` max width, target `< 100 KB`. Use `object-fit: contain`.
   - **Hero / Lifestyle photos**: `1440×810` desktop (`< 250 KB`) and `720×1120` mobile where needed. Use `object-fit: cover`.
2. Overwrite the corresponding file inside `public/images/temporary/...`, OR update its path in `src/data/imageRegistry.ts` / `src/data/catalogData.ts` / `src/data/heroCampaigns.ts`.
3. Update `alt` text and mark `awaitingOwnerOriginal: false` in `src/data/imageRegistry.ts`.

---

## 4. Inventory of Temporary Images Awaiting Owner Originals

| Target Slug / Section | Current Temporary File | Purpose / Dimensions |
|---|---|---|
| `daily-clear-30-pack` | `public/images/temporary/contact-lenses/daily-clear-30-pack.webp` | Daily Disposable 30-pack (`840×627`) |
| `two-week-clear-6-pack` | `public/images/temporary/contact-lenses/two-week-clear-6-pack.webp` | Two-Week Clear 6-pack (`840×630`) |
| `monthly-clear-3-pack` | `public/images/temporary/contact-lenses/monthly-clear-pack.webp` | Monthly Clear 3-pack (`840×630`) |
| `monthly-clear-6-pack` | `public/images/temporary/contact-lenses/two-week-clear-6-pack.webp` | Monthly Clear 6-pack (`840×630`) |
| `natural-brown-colour-2-pack` | `public/images/temporary/contact-lenses/colour-natural-brown.webp` | Coloured lens — Natural Brown (`840×840`) |
| `ocean-blue-colour-2-pack` | `public/images/temporary/contact-lenses/colour-ocean-blue.webp` | Coloured lens — Ocean Blue (`840×840`) |
| `mist-grey-colour-2-pack` | `public/images/temporary/contact-lenses/colour-mist-grey.webp` | Coloured lens — Mist Grey (`840×840`) |
| `monthly-toric-3-pack` | `public/images/temporary/contact-lenses/toric-monthly-3-pack.webp` | Monthly Toric astigmatism (`840×840`) |
| `monthly-multifocal-3-pack` | `public/images/temporary/contact-lenses/multifocal-monthly-3-pack.webp` | Monthly Multifocal (`840×840`) |
| `multipurpose-solution-120ml` | `public/images/temporary/accessories/solution-120ml.webp` | Solution 120 ml (`840×840`) |
| `multipurpose-solution-360ml` | `public/images/temporary/accessories/solution-360ml-kit.webp` | Solution 360 ml (`840×627`) |
| `contact-lens-storage-case` | `public/images/temporary/accessories/contact-lens-storage-case.webp` | Lens storage case (`840×630`) |
| `pulse-cobalt-lime-flex` | `public/images/temporary/eyeglasses/computer-cobalt-lime.webp` | Computer eyewear frame (`840×630`) |
| `atelier-duo-acetate` | `public/images/temporary/eyeglasses/square-duo-bicolour.webp` | Bicolour square optical (`840×840`) |
| `orbit-junior-round` | `public/images/temporary/eyeglasses/kids-round-lightweight.webp` | Kids' round optical frame (`840×627`) |
| `spark-junior-flex` | `public/images/temporary/eyeglasses/kids-rectangle-flex.webp` | Kids' rectangle flex frame (`840×627`) |
| `dune-tangerine-shield` | `public/images/temporary/sunglasses/dune-cateye-obsidian.webp` | Oversized sunglasses (`840×627`) |
| Store Galleries (`/stores`) | Empty until verified real shop interior photos added in `src/data/storesData.ts` | Never use stock images as fake store interiors |

---

## 5. Pre-Flight Checklist After Replacing Images

Run:
```bash
npm run lint
npm run typecheck
npm run build
npm run test:seo
```
