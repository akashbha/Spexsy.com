# SPEXSY — Eyewear & Optical Studio Management Platform

**SPEXSY** is a full-stack optical studio and eyewear commerce platform built for customer-facing discovery, studio appointment booking, contact lens ordering, and multi-store staff operations.

- **Production Website:** [https://www.spexsy.in](https://www.spexsy.in)
- **Repository:** [https://github.com/akashbha/Spexsy.com](https://github.com/akashbha/Spexsy.com)

[![React](https://img.shields.io/badge/React-19-151515?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Auth-3ECF8E?style=flat-square&logo=supabase)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Serverless-000000?style=flat-square&logo=vercel)](https://vercel.com/)

---

## Table of Contents

- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [How the Project Works](#how-the-project-works)
- [Project Structure](#project-structure)
- [Authentication and Security Architecture](#authentication-and-security-architecture)
- [Database Architecture](#database-architecture)
- [Important Business Workflows](#important-business-workflows)
- [Local Development Setup](#local-development-setup)
- [Environment Variables](#environment-variables)
- [API Design](#api-design)
- [Testing and Quality Assurance](#testing-and-quality-assurance)
- [Build and Deployment](#build-and-deployment)
- [SEO, Accessibility and Responsive Design](#seo-accessibility-and-responsive-design)
- [Development and Release Status](#development-and-release-status)
- [Maintenance, Contribution and License](#maintenance-contribution-and-license)

---

## Key Features

### Customer Platform
- Spectacle and eyewear catalog with product search, filtering, and variant availability
- Contact lens product discovery with pack sizes and prescription attributes
- Saved products / wishlist and customer account management
- Passwordless customer authentication via Google OAuth and Email OTP
- Customer appointment history, order history, and studio discovery
- Responsive interface across mobile, tablet, and desktop viewports

### Appointment Management
- Seven studio service types: Eye Checkup, Eyewear Consultation, In-Store Frame Trial, Lens Consultation, Frame Fitting & Adjustment, Eyewear Repair, and Contact Lens Consultation
- Studio selection and real-time slot availability
- Staff confirmation, rescheduling, cancellation, completion, and no-show handling (in-browser staff check-in is gated to development mode, and staff-proposed rescheduling remains subject to full live verification)
- Persisted appointment status history and transactional email notifications (initial booking acknowledgment and staff alerts are live-verified; lifecycle confirmation, reschedule, and cancellation handlers are implemented and subject to ongoing live acceptance)

### Contact Lens Commerce
- Product and variant management with server-side stock and pricing validation
- Shopping cart with quantity updates and availability checks
- Structured delivery address collection and 4 km local delivery radius eligibility
- Staff-assisted Special Delivery request and approval workflow when outside radius or when browser geolocation is unavailable
- **Payment methods:** Cash on Delivery (COD) for home delivery and Pay at Store for studio pickup (**online payment gateway integration is intentionally not enabled**)
- Idempotent checkout protection, atomic inventory reservation, staff fulfillment, physical stock deduction on completion, and reservation release on cancellation

### Loyalty and Customer Benefits
- Welcome voucher issuance with unique voucher codes and QR display (end-to-end camera QR scanning/verification remains subject to live operational acceptance)
- Staff voucher lookup and redemption
- Loyalty coin wallet, daily check-in, and reward transaction history
- Membership and referral tracking where configured (unapproved commercial reward rules remain disabled pending client sign-off)

### Staff Operations
The staff dashboard provides nine role- and store-scoped operational modules:

| Module | Operational Purpose |
| --- | --- |
| **Overview** | Studio summary metrics and quick operational status |
| **Vouchers & Coins** | Customer voucher verification, redemption queue, and audited coin adjustments |
| **Frame Requests** | Customer frame trial/availability requests, status updates, and internal notes |
| **Contact Lenses** | Contact lens order queue, fulfillment transitions, and COD collection |
| **Appointments** | Studio appointment queue with database-level pagination, search, and status actions |
| **Slot Calendar** | Read-only slot visibility in production (capacity/closure edits are restricted unless management operations are enabled) |
| **Prescriptions** | Customer-uploaded prescription review and verification |
| **Repairs Workshop** | Eyewear repair intake, estimates, status history, and collection notes |
| **Catalog & Availability** | Product publishing, variant management, and store-level stock availability |

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Motion, Lucide React, QRCode |
| **Backend** | Node.js, TypeScript, REST API architecture, Zod validation |
| **Database & Auth** | PostgreSQL (Supabase), Supabase Auth (Google OAuth, Email OTP), Row-Level Security (RLS), PostgreSQL RPC functions, SQL migrations |
| **Infrastructure** | Vercel (Serverless Functions & static hosting), Resend (transactional email), GitHub |
| **Testing & QA** | Vitest, Playwright, TypeScript type checking (`tsc`), static DB/RLS audit script, `npm audit` |

---

## System Architecture

```mermaid
flowchart TD
  Browser["Customer Browser / Staff Browser"] --> Frontend["React + TypeScript Frontend (Vite)"]
  Frontend -->|"HTTPS /api/*"| API["REST API / Vercel Serverless Backend"]
  API --> Auth["Authentication & Store/RBAC Authorization"]
  Auth --> Logic["Business Logic & Repository Layer"]
  Logic --> Supabase["Supabase PostgreSQL / Auth (RLS + Atomic RPCs)"]
  Logic --> Resend["Resend Transactional Email"]
```

- **Frontend:** Handles routing, responsive UI, form validation, and authenticated API calls.
- **Backend:** Validates payloads with Zod, enforces customer/staff session cookies, CSRF origin checks, and store-level RBAC, and delegates persistence to repository interfaces.
- **Shared Contracts:** `shared/contracts/` defines request/response types shared between frontend and backend.
- **Database & RPCs:** Atomic PostgreSQL functions handle inventory reservation, order creation, and loyalty ledger updates.

---

## How the Project Works

1. **Client & Routing (`src/`):** The React + TypeScript SPA renders public catalog, studio, and care pages alongside authenticated customer (`/account`, `/cart`, `/checkout`) and staff (`/dashboard`) routes. Static SEO pages are pre-generated during build via `src/seo/` and `scripts/generate.mjs`.
2. **API Proxy & Serverless Entry (`vite.config.ts` / `api/`):** In local development, Vite proxies `/api/*` requests to the Node backend (`http://127.0.0.1:3001`). In production, Vercel routes `/api/*` to the serverless handler, which dispatches into `server/router.ts`.
3. **Authentication & Sessions (`server/auth/`):** Customers sign in passwordlessly via Google OAuth (PKCE) or Email OTP; staff authenticate separately. The server issues distinct `HttpOnly`, `SameSite=Lax` cookies so customer and staff sessions never mix.
4. **Validation, CSRF & Rate Limiting (`server/core/`, `server/modules/`):** Every request is parsed against Zod schemas (`shared/contracts/`), state-changing endpoints enforce same-origin CSRF checks, and auth/OTP routes apply rate limiting.
5. **Authorization & Store Isolation (`server/authorization/`):** Staff endpoints verify RBAC permissions and restrict queries/mutations to the staff member's assigned studios (`kengeri`, `mallathalli`).
6. **Repositories & Atomic Persistence (`server/repositories/`, `db/migrations/`):** Business modules call repository interfaces (`memory` for isolated tests, `supabase` for PostgreSQL persistence). Critical operations—such as contact lens stock reservation, order placement, cancellation stock release, and loyalty ledger adjustments—execute through atomic PostgreSQL RPCs protected by Row-Level Security (RLS).
7. **Transactional Notifications (`server/services/`):** Appointment lifecycle actions trigger Resend transactional emails with HTML and plain-text templates without blocking or rolling back committed database transactions on provider errors.

---

## Project Structure

```text
spexsy/
├── api/                 # Serverless API entrypoints for Vercel
├── db/
│   ├── migrations/      # Version-controlled forward-only SQL migrations
│   └── tests/           # Database-level SQL verification scripts
├── docs/                # Project documentation
├── public/              # Static public assets
├── scripts/             # Build, SSR/SEO generation, dev runner, and DB static checks
├── server/
│   ├── auth/            # Session resolution, OAuth PKCE, and OTP helpers
│   ├── authorization/   # RBAC and store-access guards
│   ├── config/          # Environment and server configuration loader
│   ├── core/            # HTTP helpers, response envelopes, CSRF, rate limiting
│   ├── errors/          # Typed application and validation error classes
│   ├── middleware/      # Request middleware helpers
│   ├── modules/         # Domain route handlers and Zod schemas
│   ├── providers/       # Repository registry and provider wiring
│   ├── repositories/    # Memory and Supabase repository implementations
│   ├── services/        # Email dispatch and domain services
│   ├── storage/         # Protected prescription/file storage adapters
│   └── validation/      # Shared server-side input validation helpers
├── shared/
│   └── contracts/       # Shared TypeScript API contracts
├── src/
│   ├── assets/          # Frontend visual assets
│   ├── components/      # Reusable UI and staff dashboard modules
│   ├── config/          # Frontend route and environment configuration
│   ├── context/         # React state providers
│   ├── data/            # Static catalog/studio metadata
│   ├── hooks/           # Custom React hooks
│   ├── pages/           # Route-level page components
│   ├── seo/             # SSR and metadata generation
│   ├── services/        # Typed frontend API clients
│   ├── styles/          # Global Tailwind and theme styles
│   ├── types/           # Frontend TypeScript types
│   └── utils/           # Formatting and client utility helpers
├── supabase/            # Supabase CLI configuration and synced migrations
├── tests/
│   ├── backend/         # Vitest API and repository regression suites
│   └── e2e/             # Playwright browser acceptance suites
├── package.json
├── vite.config.ts
└── README.md
```

---

## Authentication and Security Architecture

- **Passwordless Authentication:** Google OAuth (PKCE) and Email OTP via Supabase Auth.
- **Session Separation:** Separate `HttpOnly`, `SameSite=Lax` session cookies for customers and staff.
- **Authorization:** Server-side role-based access control (RBAC) and store-level access checks (`kengeri`, `mallathalli`) on all staff endpoints.
- **Database Protection:** PostgreSQL Row-Level Security (RLS) enabled across tables, with restricted execution privileges on atomic RPC functions.
- **Request Hardening:** Zod schema validation, same-origin CSRF checks on state-changing routes, rate limiting, server-controlled pricing/stock validation, and idempotency keys for checkout and loyalty adjustments.

> Security controls are actively tested in development; unrestricted commercial launch remains subject to final acceptance gates.

---

## Database Architecture

The PostgreSQL schema models:
- **Identity & Access:** Customers, staff users, and store assignments
- **Catalog & Inventory:** Spectacles, contact lens products, variants, and store availability
- **Commerce:** Shopping carts, orders, order items, order status history, and special delivery requests
- **Studio Care:** Appointments, slot configuration, prescriptions, repairs, and frame requests
- **Loyalty & Audit:** Vouchers, coin wallets, immutable coin transactions, memberships, and staff activity logs

```mermaid
erDiagram
  CUSTOMERS ||--o{ APPOINTMENTS : books
  CUSTOMERS ||--o{ CONTACT_LENS_ORDERS : places
  CUSTOMERS ||--o{ VOUCHERS : owns
  STORES ||--o{ APPOINTMENTS : hosts
  STORES ||--o{ CONTACT_LENS_ORDERS : fulfills
  CONTACT_LENS_PRODUCTS ||--o{ CONTACT_LENS_VARIANTS : has
  CONTACT_LENS_ORDERS ||--|{ CONTACT_LENS_ORDER_ITEMS : contains
```

- All schema changes are managed via additive, version-controlled SQL migrations in `db/migrations/`.
- Atomic RPCs coordinate stock reservation, order creation, cancellation stock release, and wallet ledger entries.

---

## Important Business Workflows

### 1. Contact Lens Order, Delivery & Inventory Flow

```mermaid
flowchart LR
  Cart["Cart & Stock Check"] --> Mode{"Fulfilment Method"}
  Mode -->|"Studio Pickup"| Pickup["Pay at Store"]
  Mode -->|"Local Delivery"| Addr["Structured Address"]
  Addr --> Geo{"4 km Eligibility"}
  Geo -->|"Eligible"| COD["Cash on Delivery (COD)"]
  Geo -->|"Denied / Outside 4 km"| SDR["Staff Special Delivery Request"]
  SDR -->|"Staff Approved"| COD
  Pickup --> Reserve["Atomic Stock Reservation"]
  COD --> Reserve
  Reserve -->|"Delivered / Collected"| Deduct["Physical Stock Deduction"]
  Reserve -->|"Cancelled"| Release["Reservation Release"]
```

### 2. Appointment Booking & Studio Lifecycle Flow

```mermaid
flowchart LR
  Select["Service + Studio + Slot"] --> Auth["Customer Auth (Google / Email OTP)"]
  Auth --> Pending["Pending Request + Booking Email"]
  Pending --> Staff{"Staff Review"}
  Staff -->|"Approve"| Confirmed["Confirmed + Customer Email"]
  Staff -->|"Propose Reschedule"| Proposed["Reschedule Proposed"]
  Proposed -->|"Customer Accepts"| Confirmed
  Confirmed --> Done["Completed / No-Show / Cancelled"]
```

- **Customer Authentication:** `Customer -> Google OAuth / Email OTP -> Verified Session -> Customer Account`
- **Payment Rules:** Home Delivery uses **Cash on Delivery (COD)**; Studio Pickup uses **Pay at Store**. Online payment gateways are not enabled.
- **Voucher Redemption:** `Verified Customer -> Eligible Voucher Claim -> Unique Voucher -> Staff Lookup -> Authorized Redemption`

---

## Local Development Setup

### Prerequisites
- Node.js (LTS) and npm
- Git
- Authorized non-production Supabase development project credentials

### Setup Commands

```bash
git clone https://github.com/akashbha/Spexsy.com.git
cd Spexsy.com
npm ci
```

Create a local `.env.local` file (gitignored) pointing **only** to your authorized development Supabase project. Never connect local test scripts to production.

### Running Locally

- **Frontend (Vite):** `npm run dev` → `http://localhost:3000` (proxies `/api` to `http://127.0.0.1:3001`)
- **Backend API:** `npm run dev:api` → `http://127.0.0.1:3001`
- **Combined:** `npm run dev:full`

---

## Environment Variables

| Category | Variable Name | Purpose |
| --- | --- | --- |
| **Application** | `APP_ENV` | Application environment mode (`development`, `staging`, `production`) |
| **Application** | `NODE_ENV` | Node runtime environment (`development` / `production`) |
| **Application** | `DATA_PROVIDER` | Repository provider selection (`memory` / `supabase`) |
| **Application** | `AUTH_PROVIDER` | Authentication provider selection (`memory` / `supabase`) |
| **Database** | `SUPABASE_URL` | URL of the authorized Supabase project |
| **Database** | `SUPABASE_PUBLISHABLE_KEY` | Client-compatible Supabase key |
| **Database (Server-Only)** | `SUPABASE_SECRET_KEY` | Server-only privileged key (never expose to client) |
| **Database (Server-Only)** | `SUPABASE_SERVICE_ROLE_KEY` | Fallback server-only key if `SUPABASE_SECRET_KEY` is unset |
| **Session Security** | `JWT_SECRET` | Server-only application signing secret |
| **Transactional Email** | `RESEND_API_KEY` | Server-only Resend API credential |
| **Transactional Email** | `RESEND_FROM_EMAIL` | Verified sender address |
| **Transactional Email** | `STAFF_NOTIFICATION_EMAIL` | Staff alert recipient address |

Example `.env.local` placeholders:

```env
APP_ENV=development
DATA_PROVIDER=supabase
AUTH_PROVIDER=supabase
SUPABASE_URL=https://your-dev-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=<your-development-publishable-key>
SUPABASE_SECRET_KEY=<server-only-development-secret>
JWT_SECRET=<your-development-jwt-secret>
RESEND_API_KEY=<your-email-provider-key>
```

> Server-only secrets must never use `VITE_` prefixes, enter frontend bundles, or be committed to Git.

---

## API Design

- **Domains:** `/api/v1/auth/*`, `/api/v1/products/*`, `/api/v1/contact-lenses/*`, `/api/v1/customers/me/*`, `/api/v1/appointments/*`, `/api/v1/vouchers/*`, `/api/v1/loyalty/*`, `/api/v1/staff/*`.
- **Conventions:** JSON REST endpoints with Zod request validation, standard `{ success, data, meta: { requestId } }` / `{ success, error, meta: { requestId } }` envelopes, `HttpOnly` cookie authentication, and server-side pagination/filtering on staff queues.

---

## Testing and Quality Assurance

```bash
npm run typecheck                  # Frontend TypeScript check
npm run typecheck:api              # Backend TypeScript check
npm run test:api                   # Vitest backend & integration suite
npm run test:e2e                   # Playwright browser E2E suite
npm run build                      # Production client + SSR + SEO build
npm audit --omit=dev               # Production dependency vulnerability check
node scripts/db-static-check.mjs   # Migration & RLS static verification
```

---

## Build and Deployment

```bash
npm run build
```

1. `npm run build` generates the Vite client bundle (`dist/`), SSR bundle (`dist-ssr/`), and static SEO pages (`scripts/generate.mjs`).
2. Vercel performs deployment of the frontend assets and `api/` serverless functions separately.
3. Production database migrations require explicit review and authorization before deployment.

---

## SEO, Accessibility and Responsive Design

- Pre-rendered static SEO pages, `sitemap.xml`, `robots.txt`, and structured metadata via `src/seo/`.
- Responsive layouts, mobile bottom navigation, and semantic form/button controls tested across mobile, tablet, and desktop viewports.

---

## Development and Release Status

- **Implemented & Development-Verified:** Passwordless Google OAuth and Email OTP, structured COD & Pay-at-Store contact lens checkout, denied-geolocation Special Delivery requests, loyalty wallet & welcome voucher claim, and database-level staff appointment pagination.
- **Subject to Client Configuration & Final Acceptance:** Production catalog publishing (client product data/pricing/images), referral & birthday reward policy rules, live Resend appointment lifecycle delivery proof, and isolated backup restoration drill.

---

## Maintenance, Contribution and License

- Follow existing TypeScript, Zod, and repository patterns; preserve shared contracts in `shared/contracts/`.
- Keep SQL migrations additive in `db/migrations/` and run `npm run db:sync` when adding migrations.
- Run `npm run typecheck`, `npm run typecheck:api`, `npm run test:api`, and `git diff --check` before committing.
- **License:** No open-source license is specified or granted; all rights remain reserved by the repository owner unless explicitly licensed.
