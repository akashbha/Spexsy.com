# SPEXSY — Beyond Vision

**SPEXSY** is a modern optical care, eyewear discovery, and studio operations web platform built for SPEXSY's flagship Bengaluru optical studios (**Kengeri** and **Mallathalli**). It unites an editorial fashion-forward storefront with a 6-stage clinical & customer optical care journey, interactive 3D and optical simulation tools, and a 10-module store operations dashboard.

---

## Key Features

### 1. Editorial Brand & Interactive Discovery
- **Geometric Vision X Brand Identity**: Scalable vector logo system (`SpexsyLogo` + 8 standalone SVG variants in `public/brand/`) pairing angular chamfered eyewear lenses with a central interlocking **X** and custom geometric wordmark.
- **SPEXSY Perspective Rail (`DepthCarousel`)**: Physics-driven 3D spatial carousel with Y-axis perspective rotation, mouse drag & touch swipe inertia, spring snapping, keyboard navigation, infinite looping, and auto-advance pause/resume controls.
- **Smart Store Locator & Studio Fly-Throughs**: Dedicated Bengaluru studio profiles for **SPEXSY Studio — Kengeri** and **SPEXSY Studio — Mallathalli**, featuring viewport-aware studio fly-through video tours (`StudioVideoPlayer`), live directions, service menus, and direct booking links.
- **Curated Eyewear Catalog**: Filterable collections, quick preview modal, side-by-side frame comparison bar, persistent wishlist, and fullscreen instant search.

### 2. Interactive Optical & Selection Tools
- **Face Shape Frame Finder**: Guided silhouette recommendation experience tailored to facial geometry and fit preferences.
- **Vision Profile Quiz**: Lifestyle, screen-time, and lighting assessment generating tailored frame and lens readiness profiles.
- **Lens Comparison & Finder Lab**: Interactive side-by-side optical simulation (`VisionLabSimulator`, `LensLabWidget`) comparing anti-glare, blue-cut, photochromic, polarized, and high-index lenses.

### 3. Clinical Care, Loyalty & Post-Purchase Return Journey
- **Appointment Booking**: Multi-service studio slot selector (Eye Checkup, In-Store Frame Trial, Contact Lens Consultation, Frame Adjustment) with real-time slot states and reference codes.
- **Prescription Vault**: Validated upload pipeline (JPG, PNG, WebP, PDF up to 10 MB) with status tracking (`Submitted` -> `Reviewed`).
- **Care Hub & 20-20-20 Eye Break Timer**: Optical hygiene guides, cleaning protocols, and an interactive strain-relief timer (`EyeBreakTimer`).
- **Customer Account & Digital Membership Card**: Unified member view with checkup reminders, digital membership pass, referral code generator, vision wellness challenges, and post-visit feedback.
- **Authorised Repair Tracker**: Five-stage workshop tracker (`Received` -> `Inspecting` -> `In Repair` -> `Ready for Pickup` -> `Collected`) protected by account or mobile verification.

### 4. Store Operations Dashboard (`/dashboard`)
- Unified staff operations workspace managing appointments, slot availability, prescription reviews, repair job stages, customer enquiries, referral credits, and post-visit feedback callbacks.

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
| **Media** | Responsive WebP + JPEG pairs (`ResilientImage`) & lazy viewport-aware MP4 video (`StudioVideoPlayer`) |

---

## Architecture Overview

SPEXSY maintains a clean separation between presentation, state contexts, domain data, configuration, utilities, and backend service adapters:

- **UI & Pages (`src/components/`, `src/pages/`)**: Pure presentation and interactive experiences across 22 routes, with secondary routes and overlays lazy-loaded for fast initial paint.
- **State Contexts (`src/context/`)**:
  - `SpexsyContext`: Non-sensitive storefront preferences (wishlist, compare, search, appointments, enquiries).
  - `PlatformContext`: Clinical and loyalty workflows (prescriptions, authorised repairs, challenges, referrals, feedback, staff dashboard actions).
- **Service & Backend Adapter Layer (`src/services/`)**:
  - `spexsyServices.ts`: Privacy-first `localStorage` preference persistence (strictly non-sensitive IDs and UI state only).
  - `spexsyPlatformAdapter.ts`: Typed adapter contracts ready to connect to a production backend API (e.g., PostgreSQL + JWT + private object storage) without refactoring UI components.
- **Privacy Guarantee**: Sensitive customer records, prescriptions, and credentials are **never** written to `localStorage`.

For full architectural details, route maps, and backend integration contracts, see [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Folder Structure

```text
.
├── public/
│   ├── assets/
│   │   └── aistudio/              # Studio fly-through video clips (Kengeri & Mallathalli)
│   ├── brand/                     # 8 Geometric Vision X SVG logo variants
│   ├── apple-touch-icon.png
│   ├── favicon.ico
│   ├── favicon.svg
│   ├── favicon-16x16.png
│   ├── favicon-32x32.png
│   ├── icon-192x192.png
│   ├── icon-512x512.png
│   ├── manifest.webmanifest
│   └── og-spexsy-brand.png        # Social OpenGraph share card
├── src/
│   ├── assets/
│   │   └── images/                # 24 optimized WebP + JPEG editorial & product image pairs
│   ├── components/                # 18 reusable UI, 3D motion, media, and optical lab components
│   ├── config/
│   │   └── siteConfig.ts          # Brand palette, branches, and public VITE_ env configuration
│   ├── context/
│   │   ├── PlatformContext.tsx    # Care journey, loyalty, prescriptions, repairs & operations state
│   │   └── SpexsyContext.tsx      # Catalog preferences, search, modals, and booking state
│   ├── data/
│   │   ├── catalogData.ts         # Eyewear collections, frames, lenses, and editorial specs
│   │   ├── perspectiveRailData.ts # 3D Perspective Rail showcase cards
│   │   ├── platformData.ts        # Care guides, quizzes, challenges, and preview records
│   │   └── storesData.ts          # Kengeri & Mallathalli studio profiles, hours, and media
│   ├── hooks/
│   │   ├── useMotionQuality.ts    # Hardware/reduced-motion adaptive animation settings
│   │   └── usePageMeta.ts         # Per-route document title and meta description sync
│   ├── pages/                     # 22 route-level pages across all 6 journey stages + dashboard
│   ├── services/
│   │   ├── spexsyPlatformAdapter.ts # Typed validation & backend-ready domain adapters
│   │   └── spexsyServices.ts      # Non-sensitive preference persistence & preview seeds
│   ├── styles/
│   │   └── globals.css            # Tailwind v4 setup, editorial typography, and GPU keyframes
│   ├── types/
│   │   ├── platform.ts            # Optical care, prescription, repair, and dashboard interfaces
│   │   └── spexsy.ts              # Catalog, store, appointment, and preference interfaces
│   ├── utils/
│   │   └── formatters.ts          # INR currency formatting and appointment date helpers
│   ├── App.tsx                    # Router shell, lazy route chunks, and global overlays
│   └── main.tsx                   # React root bootstrap
├── .env.example                   # Environment variable template (safe placeholders only)
├── .gitignore                     # Git ignore rules for secrets, builds, and local artifacts
├── ARCHITECTURE.md                # System design, privacy model, and backend contract guide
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
