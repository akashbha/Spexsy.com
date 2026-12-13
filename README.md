# SPEXSY — Beyond Vision

**SPEXSY** is an eyewear discovery, optical-care, customer loyalty, and offline store engagement web platform built for SPEXSY's flagship Bengaluru optical studios (**SPEXSY Studio — Kengeri** and **SPEXSY Studio — Mallathalli**). Frame purchases take place exclusively at physical SPEXSY stores—the platform attracts online visitors, encourages account registration, rewards repeat visits, and converts digital discovery into in-store visits and local contact-lens fulfilment.

---

## Key Features

### 1. Editorial Discovery & Frame Requests (Offline-First)
- **Geometric Vision X Brand Identity**: Scalable vector logo system (`SpexsyLogo` + 8 standalone SVG variants in `public/brand/`) pairing angular chamfered eyewear lenses with a central interlocking **X** and custom geometric wordmark.
- **Find Your Shape (Eyeglasses & Sunglasses)**: Editorial silhouette discovery across 10 Eyeglasses shapes and 10 Sunglasses shapes with smooth tab switching, photorealistic studio photography, and direct **Request This Frame** / **Try In-Store** triggers.
- **SPEXSY Perspective Rail (`DepthCarousel`)**: Physics-driven 3D spatial carousel with Y-axis perspective rotation, mouse drag & touch swipe inertia, spring snapping, keyboard navigation, and auto-advance pause/resume controls.
- **Frame Request Flow (`RequestFrameModal`)**: Customers can request any discovered silhouette or submit custom shape/colour/material preferences (with optional reference photo) routed to Kengeri or Mallathalli—without online pricing, carts, checkout, or fake stock reservation claims.
- **Smart Store Locator & Studio Fly-Throughs**: Dedicated Bengaluru studio profiles featuring viewport-aware studio fly-through video tours (`StudioVideoPlayer`), directions, service menus, and direct booking links.

### 2. Customer Loyalty & Engagement Platform
- **Registration & ₹500 Welcome Voucher**: Guided account registration with mobile/email verification preview issuing a single-use **₹500 Welcome Voucher** (`WelcomeVoucherCard` + `WelcomeVoucherRevealModal`) featuring an opaque QR token redeemable exclusively in-store by verified SPEXSY staff.
- **SPEXSY Coins & Daily Check-In (`/rewards/wallet`)**: Daily login reward (`1 Coin = ₹1` in-store value) anchored to `Asia/Kolkata` (IST) calendar dates with double-claim prevention, 7-day visual calendar, streak tracking, IST midnight countdown, custom animated Geometric Vision X coin visual (`SpexsyCoinVisual`), staff-verified coin redemption requests, and an auditable transaction ledger.
- **Referral Programme (`/referrals`)**: Personal referral code, real WhatsApp share link, anti-self-referral and duplicate-contact safeguards, and configurable reward status tracking.

### 3. Contact Lenses & 3 km Local Delivery (`/contact-lenses`)
- **8 Contact Lens Categories**: Daily Disposable, Monthly, Bi-Weekly, Toric (Astigmatism), Multifocal, Coloured, Silicone Hydrogel, and Lens Solutions & Care Accessories with safe non-clinical hygiene notes and **Book Contact Lens Consultation** CTAs.
- **3 km Delivery Radius Checker**: Interactive Bengaluru distance check (Haversine distance from Kengeri and Mallathalli studio coordinates, locality presets, and optional browser geolocation) routing eligible requests to **Local Home Delivery** and addresses beyond 3 km to **Collect From Store**.
- **Request & Fulfilment Tracking**: Supports optional prescription attachment, live status lifecycle (`Submitted` -> `Confirmed` -> `Preparing` -> `Out for Delivery` / `Ready for Store Pickup` -> `Delivered` / `Collected`), and customer tracking inside `/account`.

### 4. Interactive Optical Care, Clinical Tools & Store Operations (`/dashboard`)
- **Interactive Tools**: Face Shape Frame Finder, Vision Profile Quiz, Lens Comparison & Finder Lab (`VisionLabSimulator`, `LensLabWidget`), Care Hub, and 20-20-20 Eye Break Timer.
- **Clinical Workflows**: Multi-service studio appointment booking (Eye Checkup, In-Store Frame Trial, Contact Lens Consultation, Frame Adjustment), Prescription Vault, and Authorised 5-stage Repair Tracker.
- **14-Module Store Operations Dashboard (`/dashboard`)**: Staff workspace managing appointments, slot availability, prescription reviews, repair jobs, customer enquiries, **Welcome Vouchers & SPEXSY Coins** (code lookup, atomic staff redemption, pending coin approvals, audited adjustments, configurable reward rules), **Frame Requests**, **Contact Lens Requests**, referrals, feedback, and **Loyalty & Store Analytics** (15 operational KPIs).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Framework** | React 19 + TypeScript 7 (strict mode) |
| **Build Tool** | Vite 8 (`@vitejs/plugin-react`) |
| **Routing** | React Router v7 with route-level `React.lazy` code splitting |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) |
| **Motion** | Motion for React (`motion/react`) with viewport & reduced-motion quality scaling |
| **Icons** | Lucide React |
| **Database Blueprint** | Production PostgreSQL / Supabase SQL migration (`db/migrations/001_spexsy_loyalty_and_requests.sql`) |
| **Media** | Responsive WebP + JPEG pairs (`ResilientImage`) & lazy viewport-aware MP4 video (`StudioVideoPlayer`) |

---

## Architecture Overview

SPEXSY maintains a clean separation between presentation, state contexts, domain data, configuration, utilities, SQL schema blueprints, and backend service adapters:

- **UI & Pages (`src/components/`, `src/pages/`)**: Pure presentation and interactive experiences across 24 routes, with secondary routes and global modals lazy-loaded for fast initial paint.
- **State Contexts (`src/context/`)**:
  - `SpexsyContext`: Non-sensitive storefront preferences (wishlist, compare, search), auth session preview, appointments, enquiries, and global `RequestFrameModal` state.
  - `PlatformContext`: Clinical, loyalty, and store workflows (welcome vouchers, SPEXSY Coins & IST check-ins, configurable reward rules, frame requests, contact lens requests, prescriptions, authorised repairs, referrals, challenges, feedback, and staff actions).
- **Service & Backend Adapter Layer (`src/services/`)**:
  - `spexsyServices.ts`: Privacy-first `localStorage` preference persistence (strictly non-sensitive IDs and UI state only).
  - `spexsyPlatformAdapter.ts`: Typed adapter contracts (`voucherAdapter`, `coinWalletAdapter`, `frameRequestAdapter`, `deliveryAdapter`, `referralAdapter`, `prescriptionAdapter`, `repairAdapter`) ready to connect to a production REST/RPC backend without refactoring UI components.
- **Privacy & Integrity Guarantee**: Sensitive customer records, prescriptions, voucher states, coin balances, and credentials are **never** written to `localStorage`.

For full architectural details, route maps, database tables, and backend integration contracts, see [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Folder Structure

```text
.
├── db/
│   └── migrations/
│       └── 001_spexsy_loyalty_and_requests.sql  # PostgreSQL/Supabase loyalty & request schema
├── public/
│   ├── assets/
│   │   └── aistudio/              # Studio fly-through video clips (Kengeri & Mallathalli)
│   ├── brand/                     # 8 Geometric Vision X SVG logo variants
│   ├── manifest.webmanifest
│   └── og-spexsy-brand.png        # Social OpenGraph share card
├── src/
│   ├── assets/
│   │   └── images/                # Optimized WebP + JPEG editorial, frame & contact-lens pairs
│   ├── components/                # Reusable UI, 3D motion, QR, voucher, coin, modal & staff panels
│   ├── config/
│   │   └── siteConfig.ts          # Brand palette, branches, and public VITE_ env configuration
│   ├── context/
│   │   ├── PlatformContext.tsx    # Loyalty, vouchers, coins, requests, clinical & ops state
│   │   └── SpexsyContext.tsx      # Catalog preferences, auth preview, modals & booking state
│   ├── data/
│   │   ├── catalogData.ts         # Eyewear collections, frames, lenses, and editorial specs
│   │   ├── contactLensData.ts     # 8 contact lens categories & Bengaluru 3 km test localities
│   │   ├── findYourShapeData.ts   # Eyeglasses & Sunglasses Find Your Shape gallery datasets
│   │   ├── perspectiveRailData.ts # 3D Perspective Rail showcase cards
│   │   ├── platformData.ts        # Care guides, loyalty rules, challenges, and preview seeds
│   │   └── storesData.ts          # Kengeri & Mallathalli studio profiles, coordinates & media
│   ├── hooks/
│   │   ├── useMotionQuality.ts    # Hardware/reduced-motion adaptive animation settings
│   │   └── usePageMeta.ts         # Per-route document title and meta description sync
│   ├── pages/                     # 24 route-level pages across discovery, loyalty, care & ops
│   ├── services/
│   │   ├── spexsyPlatformAdapter.ts # Typed IST, Haversine 3 km & backend-ready domain adapters
│   │   └── spexsyServices.ts      # Non-sensitive preference persistence & preview seeds
│   ├── styles/
│   │   └── globals.css            # Tailwind v4 setup, editorial typography, and GPU keyframes
│   ├── types/
│   │   ├── platform.ts            # Vouchers, coins, requests, clinical & operations interfaces
│   │   └── spexsy.ts              # Catalog, store, appointment, customer & preference interfaces
│   ├── utils/
│   │   └── formatters.ts          # INR currency formatting and appointment date helpers
│   ├── App.tsx                    # Router shell, lazy route chunks, and global overlays
│   └── main.tsx                   # React root bootstrap
├── .env.example                   # Environment variable template (safe placeholders only)
├── .gitignore                     # Git ignore rules for secrets, builds, and local artifacts
├── ARCHITECTURE.md                # System design, SQL model, privacy & backend contract guide
├── README.md
├── index.html                     # HTML entry point with SEO, OG tags, and brand favicons
├── metadata.json                  # Application metadata manifest
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20.x`
- **npm** `>= 10.x` (or **Bun** / **pnpm**)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Tinexit/spexy.com.git
cd spexy.com

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
```

### Local Development

```bash
# Start Vite dev server on http://localhost:3000
npm run dev
```

### Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts the Vite development server on port `3000` |
| `npm run build` | Builds the optimized production bundle into `dist/` |
| `npm run preview` | Serves the production build locally for verification |
| `npm run typecheck` | Runs TypeScript static type checking (`tsc --noEmit`) |
| `npm run lint` | Runs TypeScript validation (`tsc --noEmit`) |
| `npm run clean` | Removes the `dist/` build output directory |

---

## Environment Setup

Copy `.env.example` to `.env.local` and configure optional public values:

```env
VITE_APP_URL="http://localhost:3000"
VITE_API_BASE_URL=""
VITE_WHATSAPP_NUMBER=""
```

- Leave `VITE_API_BASE_URL` blank to run in self-contained **Demo Preview** mode with in-memory clinical workflows and zero external dependencies.
- Never place private API keys, database URLs, or JWT secrets into `VITE_*` variables.

---

## Deployment

SPEXSY builds to a static Single-Page Application (`dist/`) compatible with any modern edge or static host.

### Build for Production

```bash
npm run typecheck && npm run build
```

### Hosting Configuration (SPA Fallback)
Because SPEXSY uses client-side routing via React Router (`BrowserRouter`), configure your hosting provider to rewrite unknown routes to `/index.html`:

- **Vercel**: Auto-detected as a Vite project. Add a rewrite from `/(.*)` to `/index.html` in `vercel.json` if custom routing is required.
- **Netlify**: Publish directory `dist`, build command `npm run build`, and add `/* /index.html 200` to `public/_redirects`.
- **Cloudflare Pages / Nginx / S3 + CloudFront**: Point the document root to `dist/` and configure 404 fallback to `/index.html`.

---

## License

All rights reserved. SPEXSY — Beyond Vision.
