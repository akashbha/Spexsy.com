# SPEXSY — System Architecture

This document outlines the technical architecture, module boundaries, state management strategy, loyalty integrity rules, database schema, and backend integration contract for **SPEXSY — Beyond Vision**.

---

## 1. Architectural Principles

1. **Offline-First Discovery & Loyalty Model**: Frame discovery, styling tools, and frame requests drive visits to SPEXSY's physical Bengaluru studios (**Kengeri** and **Mallathalli**). The web client intentionally omits frame pricing, shopping carts, online checkout, payment gateways, and fake live SKU counts.
2. **Strict Separation of Concerns**: Presentation components (`src/components/`, `src/pages/`), domain state (`src/context/`), typed service adapters (`src/services/`), static domain datasets (`src/data/`), SQL migration blueprints (`db/migrations/`), configuration (`src/config/`), and pure utilities (`src/utils/`) are cleanly decoupled.
3. **Privacy-First & Tamper-Resistant Design**: Browser `localStorage` is restricted exclusively to non-sensitive storefront UI preferences (wishlist product IDs, comparison IDs, recently viewed IDs, and recent search queries). Sensitive customer records, ₹500 welcome voucher states, SPEXSY Coin ledgers, prescriptions, phone numbers, and repair tickets are never stored in `localStorage`. In `DEMO_PREVIEW` mode they reside in isolated memory; in production they must be enforced server-side via atomic PostgreSQL transactions.
4. **Performance & Smooth Motion First**: Route-level code splitting, viewport-aware media playback, GPU-composited transforms (`transform` / `opacity`), and adaptive motion quality ensure responsive performance across mobile, tablet, and desktop devices.
5. **Backend-Ready Adapter Boundary**: All loyalty, contact-lens delivery, frame request, clinical, and store operational workflows route through `src/services/spexsyPlatformAdapter.ts` so connecting a production REST/RPC backend requires updating only the adapter layer without rewriting UI pages.

---

## 2. Layered Frontend Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         Presentation Layer                           │
│  src/pages/* (24 lazy-loaded routes) + src/components/* (24 modules) │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ consumes hooks & actions
┌───────────────────────────────▼──────────────────────────────────────┐
│                      Application State Layer                         │
│   SpexsyContext (Discovery/Auth)   |  PlatformContext (Loyalty/Ops)  │
└───────────────┬───────────────────────────────┬──────────────────────┘
                │                               │
┌───────────────▼───────────────┐ ┌─────────────▼──────────────────────┐
│   Preferences & Seed Service  │ │    Typed Platform Adapter Layer    │
│ src/services/spexsyServices.ts│ │ src/services/spexsyPlatformAdapter │
└───────────────┬───────────────┘ └─────────────┬──────────────────────┘
                │                               │
┌───────────────▼───────────────┐ ┌─────────────▼──────────────────────┐
│  Browser localStorage         │ │  Preview In-Memory Store / Future  │
│  (Non-sensitive IDs only)     │ │  PostgreSQL API (VITE_API_BASE_URL)│
└───────────────────────────────┘ └────────────────────────────────────┘
```

### Module Responsibilities

- **`src/config/siteConfig.ts`**: Single source of truth for brand identity metadata, palette tokens, Bengaluru studio branch constants, and public `VITE_*` environment overrides.
- **`src/types/`**:
  - `spexsy.ts`: Eyewear discovery catalog, store metadata (including provisional Bengaluru coordinates and 3 km delivery radius), appointment slots (including `contact-lens-consultation`), customer profiles, and preference schemas.
  - `platform.ts`: Welcome vouchers, configurable reward rules, SPEXSY Coin wallet, daily IST check-ins, coin redemption requests, frame requests, contact lens categories & requests, 3 km delivery eligibility, prescriptions, five-stage repairs, referrals, challenges, feedback, and staff operations types.
- **`src/services/spexsyPlatformAdapter.ts`**:
  - `voucherAdapter`: Opaque QR payload & code formatting, expiry/eligibility checks.
  - `coinWalletAdapter`: `Asia/Kolkata` (IST) calendar date resolution (`YYYY-MM-DD`), midnight countdown, and double-claim guards.
  - `frameRequestAdapter`: Frame request validation and reference code generation.
  - `deliveryAdapter`: Haversine distance calculation against Kengeri & Mallathalli coordinates enforcing the configurable 3 km local home delivery radius and fallback to store collection.
  - `referralAdapter`, `prescriptionAdapter`, `repairAdapter`: Validation, WhatsApp sharing, and anti-abuse helpers.
- **`src/hooks/`**:
  - `useMotionQuality.ts`: Evaluates `prefers-reduced-motion` and coarse-pointer/device heuristics to gracefully scale animation complexity.
  - `usePageMeta.ts`: Synchronizes `<title>` and `<meta name="description">` on route transitions.

---

## 3. Route Map & Code Splitting

`src/App.tsx` eagerly loads only the core shell (`NavigationBar`, `EditorialFooter`, `CompareBar`, `HomePage`) while lazily loading all secondary pages and global overlays (`FullscreenSearch`, `QuickPreviewModal`, `RequestFrameModal`, `WelcomeVoucherRevealModal`, `AssistanceWidget`).

| Journey Stage | Route(s) | Page Module |
| --- | --- | --- |
| **Flagship & Discovery** | `/`, `/shop`, `/product/:slug`, `/wishlist` | `HomePage`, `ShopPage`, `ProductDetailPage`, `WishlistPage` |
| **Contact Lenses** | `/contact-lenses` | `ContactLensesPage` |
| **Stores & Tools** | `/stores`, `/stores/:slug`, `/learn`, `/quiz`, `/frame-finder`, `/lens-finder`, `/lens-lab` | `StoresPage`, `StudioDetailPage`, `LearnPage`, `VisionQuizPage`, `FrameFinderPage`, `LensFinderPage`, `LensLabPage` |
| **Book & Clinical** | `/book`, `/prescriptions`, `/eye-care` | `BookAppointmentPage`, `PrescriptionsPage`, `EyeCarePage` |
| **Care & Return** | `/care`, `/reminders`, `/repairs`, `/challenges`, `/feedback` | `CareHubPage`, `RemindersPage`, `RepairsPage`, `ChallengesPage`, `FeedbackPage` |
| **Account & Loyalty** | `/account`, `/rewards/wallet`, `/referrals` | `AccountPage`, `CoinWalletPage`, `ReferralsPage` |
| **Store Operations** | `/dashboard`, `/admin` | `DashboardPage` (14 staff modules + Analytics) |

---

## 4. Database Schema Blueprint (`db/migrations/001_spexsy_loyalty_and_requests.sql`)

The repository includes a production-ready PostgreSQL / Supabase SQL migration defining normalized tables, integrity constraints, indexes, and Row-Level Security (RLS) policy templates:

- **Core & Configuration**: `store_configurations` (coordinates & `delivery_radius_km`), `customers`, `reward_configurations` (voucher amount, expiry days, coin value, daily cap, min bill, stackability rules), `audit_logs`.
- **Welcome Vouchers**: `welcome_vouchers` (unique `customer_id` enforcing one-time issuance, opaque `qr_token`), `voucher_redemptions` (immutable staff redemption log).
- **SPEXSY Coins & Daily Check-In**: `coin_wallets`, `daily_checkins` (`UNIQUE (customer_id, checkin_date_ist)` enforcing one claim per IST day), `coin_transactions` (immutable credit/debit/adjustment ledger), `coin_redemption_requests` (pending in-store staff verification holds).
- **Referrals**: `referrals` (includes `chk_no_self_referral` and `uq_referral_friend_unique` anti-abuse constraints).
- **Frame & Contact Lens Requests**: `frame_requests`, `contact_lens_categories`, `delivery_addresses`, `contact_lens_requests`, `fulfilment_records`, `appointments`.

---

## 5. Visual Identity & Media Engineering

- **Geometric Vision X Brand System**: `src/components/SpexsyLogo.tsx` renders the vector brand symbol and custom geometric wordmark via inline SVG paths; 8 standalone export-ready SVG files live in `public/brand/`.
- **Opaque QR Rendering (`SpexsyQrCode.tsx`)**: Renders deterministic inline SVG QR matrices for opaque voucher/redemption tokens with zero third-party QR APIs and zero embedded PII.
- **3D Perspective Rail (`DepthCarousel.tsx`)**: GPU-composited virtual 3D rail with inertial drag physics, keyboard focus support, and auto-pause when off-screen or reduced-motion is enabled.
- **Responsive Imagery & Video (`ResilientImage.tsx`, `StudioVideoPlayer.tsx`)**: Local optimized WebP + JPEG pairs (including Contact Lens studio assets) and `IntersectionObserver`-managed studio fly-through MP4 videos.

---

## 6. Production Backend Integration Contract

Currently, `PLATFORM_BACKEND_STATUS.mode` runs in `DEMO_PREVIEW`. To connect a live production backend (Express/Node.js, Next.js API routes, or Supabase/PostgreSQL + S3/GCS private storage):

1. Apply `db/migrations/001_spexsy_loyalty_and_requests.sql` to PostgreSQL/Supabase and configure SMS/email OTP auth.
2. Set `VITE_API_BASE_URL` in your deployment environment.
3. Replace the preview handlers inside `src/services/spexsyPlatformAdapter.ts` with authenticated `fetch` calls targeting:
   - `POST /api/auth/register` & `POST /api/auth/verify` — Verified onboarding triggering atomic one-time ₹500 Welcome Voucher issuance.
   - `POST /api/rewards/checkin` — Server-authoritative `Asia/Kolkata` daily coin claim backed by `UNIQUE (customer_id, checkin_date_ist)`.
   - `POST /api/rewards/vouchers/:code/redeem` & `POST /api/rewards/coins/redemptions` — Role-protected staff atomic redemption & audited wallet adjustments.
   - `POST /api/requests/frames` & `POST /api/requests/contact-lenses` — Frame and contact-lens request creation with server-side 3 km Haversine eligibility verification.
   - `POST /api/prescriptions`, `GET /api/repairs/:referenceCode`, `POST /api/appointments`, `GET /api/dashboard/*` — Authenticated clinical and store operations endpoints.
4. Keep all database connection strings, JWT secrets, SMS/OTP keys, and object storage credentials strictly on the server—never expose them via `VITE_*` variables.
