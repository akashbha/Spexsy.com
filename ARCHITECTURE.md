# SPEXSY — System Architecture

This document outlines the technical architecture, module boundaries, state management strategy, performance engineering, and backend integration contract for **SPEXSY — Beyond Vision**.

---

## 1. Architectural Principles

1. **Strict Separation of Concerns**: Presentation components (`src/components/`, `src/pages/`), domain state (`src/context/`), typed service adapters (`src/services/`), static domain datasets (`src/data/`), configuration (`src/config/`), and pure utilities (`src/utils/`) are cleanly decoupled.
2. **Privacy-First Persistence**: Browser `localStorage` is restricted exclusively to non-sensitive storefront UI preferences (wishlist product IDs, comparison IDs, recently viewed IDs, and recent search queries). Sensitive customer records—prescriptions, phone numbers, credentials, and repair tickets—are strictly isolated in memory during preview mode and designed to persist only via authenticated backend APIs in production.
3. **Performance & Smooth Motion First**: Route-level code splitting, viewport-aware media playback, GPU-composited transforms (`transform` / `opacity`), and adaptive motion quality ensure responsive performance across mobile, tablet, and desktop devices.
4. **Backend-Ready Adapter Boundary**: All clinical and operational workflows route through `src/services/spexsyPlatformAdapter.ts` so connecting a production REST/RPC backend requires updating only the adapter layer without rewriting UI pages.

---

## 2. Layered Frontend Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Presentation Layer                           │
│  src/pages/* (22 lazy-loaded routes) + src/components/* (18 modules) │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ consumes hooks & actions
┌───────────────────────────────▼──────────────────────────────────────┐
│                      Application State Layer                         │
│   SpexsyContext (Storefront/Catalog)  |  PlatformContext (Care/Ops)  │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │                               │
┌───────────────▼───────────────┐ ┌─────────────▼──────────────────────┐
│   Preferences & Seed Service  │ │    Typed Platform Adapter Layer    │
│ src/services/spexsyServices.ts│ │ src/services/spexsyPlatformAdapter │
└───────────────┬───────────────┘ └─────────────┬──────────────────────┘
                │                               │
┌───────────────▼───────────────┐ ┌─────────────▼──────────────────────┐
│  Browser localStorage         │ │  Preview In-Memory Store / Future  │
│  (Non-sensitive IDs only)     │ │  Production API (VITE_API_BASE_URL)│
└───────────────────────────────┘ └────────────────────────────────────┘
```

### Module Responsibilities

- **`src/config/siteConfig.ts`**: Single source of truth for brand identity metadata, palette tokens, Bengaluru studio branch constants, and public `VITE_*` environment overrides.
- **`src/types/`**:
  - `spexsy.ts`: Eyewear product catalog, store metadata, appointment slots, enquiries, and preference schemas.
  - `platform.ts`: Prescription submissions, five-stage repair records, loyalty referrals, wellness challenges, reminders, feedback, and member account types.
- **`src/utils/formatters.ts`**: Pure, side-effect-free formatting helpers (`formatInr`, `getUpcomingDates`).
- **`src/hooks/`**:
  - `useMotionQuality.ts`: Evaluates `prefers-reduced-motion` and coarse-pointer/device heuristics to gracefully scale animation complexity.
  - `usePageMeta.ts`: Synchronizes `<title>` and `<meta name="description">` on route transitions.
- **`src/styles/globals.css`**: Global Tailwind CSS v4 entry point, brand design tokens, responsive typography helpers, and hardware-accelerated utility animations.

---

## 3. Route Map & Code Splitting

`src/App.tsx` eagerly loads only the core shell (`NavigationBar`, `EditorialFooter`, `CompareBar`, `HomePage`) while lazily loading all secondary pages and global overlays (`FullscreenSearch`, `QuickPreviewModal`, `AssistanceWidget`).

| Journey Stage | Route(s) | Page Module |
| --- | --- | --- |
| **Flagship & Catalog** | `/`, `/shop`, `/product/:slug`, `/wishlist` | `HomePage`, `ShopPage`, `ProductDetailPage`, `WishlistPage` |
| **Discover** | `/stores`, `/stores/:slug`, `/learn`, `/quiz`, `/frame-finder`, `/lens-finder`, `/lens-lab` | `StoresPage`, `StudioDetailPage`, `LearnPage`, `VisionQuizPage`, `FrameFinderPage`, `LensFinderPage`, `LensLabPage` |
| **Book & Clinical** | `/book`, `/prescriptions`, `/eye-care` | `BookAppointmentPage`, `PrescriptionsPage`, `EyeCarePage` |
| **Care & Return** | `/care`, `/reminders`, `/repairs`, `/challenges`, `/feedback` | `CareHubPage`, `RemindersPage`, `RepairsPage`, `ChallengesPage`, `FeedbackPage` |
| **Account & Loyalty** | `/account`, `/referrals` | `AccountPage`, `ReferralsPage` |
| **Store Operations** | `/dashboard`, `/admin` | `DashboardPage` |

---

## 4. Visual Identity & Media Engineering

### Geometric Vision X Brand System
- `src/components/SpexsyLogo.tsx` renders the vector brand symbol and custom geometric wordmark using inline SVG paths with zero external font dependencies.
- Eight standalone export-ready SVG files live in `public/brand/` (`horizontal`, `stacked`, `icon`, `wordmark`, `black`, `white`, `lime`, `cobalt`).
- Brand favicons, PWA web manifest (`public/manifest.webmanifest`), and OpenGraph share card (`public/og-spexsy-brand.png`) are statically served from `public/`.

### Performance & Motion Engineering
- **3D Perspective Rail (`DepthCarousel.tsx`)**: Computes depth, Y-axis rotation, opacity, and elevation along a virtual 3D rail with GPU-composited transforms, inertial drag physics, keyboard focus support, and automatic timer pausing when hovered, dragged, focused, or out of view.
- **Responsive Imagery (`ResilientImage.tsx`)**: Uses local optimized WebP + JPEG pairs stored in `src/assets/images/` with native lazy loading and graceful fallback handling.
- **Studio Fly-Through Video (`StudioVideoPlayer.tsx`)**: Uses `IntersectionObserver` to automatically pause playback when scrolled off-screen, supports click-to-mute/unmute and tap-to-play/pause controls, and respects reduced-motion preferences.

---

## 5. Production Backend Integration Contract

Currently, `PLATFORM_BACKEND_STATUS.mode` runs in `DEMO_PREVIEW`. To connect a live production backend (such as Express/Node.js, Next.js API routes, or Supabase/PostgreSQL + S3/GCS private storage):

1. Set `VITE_API_BASE_URL` in your deployment environment.
2. Replace the preview handlers inside `src/services/spexsyPlatformAdapter.ts` with authenticated `fetch` calls targeting:
   - `POST /api/prescriptions` — MIME/size validated upload to private object storage with signed URLs.
   - `GET /api/repairs/:referenceCode` — Authorised lookup requiring either a verified session token or registered mobile verification.
   - `POST /api/appointments` & `PATCH /api/slots` — Atomic slot reservation per Bengaluru branch (`spexsy-kengeri`, `spexsy-mallathalli`).
   - `POST /api/feedback` & `GET /api/dashboard/*` — Role-protected staff operations endpoints backed by server-side JWT verification.
3. Keep all database connection strings, JWT secrets, and object storage credentials strictly on the server—never expose them via `VITE_*` variables.
