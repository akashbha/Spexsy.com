# SPEXSY — Staff Authentication & Session Separation (Phase 3.3)

## Overview
Phase 3.3 replaces the client-selected role/store dropdowns in `DashboardPage.tsx` with server-verified staff authentication, role-based access control (RBAC), and multi-store isolation.

## Session Separation
- **Customer Cookie:** `spexsy_session` (resolved by `resolveAuthContext` in `server/middleware/auth.ts`).
- **Staff Cookie:** `spexsy_staff_session` (resolved by `resolveStaffAuthContext` in `server/middleware/auth.ts`).
- Customer sessions are rejected (`401`) by all `/api/v1/staff/*` endpoints, and staff sessions do not grant customer account ownership.
- Preview Basic Auth (`api/access.js`) remains an independent deployment-level gate.

## Development Synthetic Staff Accounts
Seeded in `MemoryStaffRepository` (`development`/`test` only; disabled in `production`):
- `admin.dev@spexsy.local` (`admin`, Kengeri & Mallathalli, `allStoresAccess: true`)
- `kengeri.manager@spexsy.local` (`store_manager`, `spexsy-kengeri`)
- `mallathalli.staff@spexsy.local` (`store_associate`, `spexsy-mallathalli`)
- `optom.dev@spexsy.local` (`optometrist`, `spexsy-kengeri` & `spexsy-mallathalli`)
- `inactive.dev@spexsy.local` (`store_associate`, `isActive: false`)

## Endpoints
- `POST /api/v1/staff/auth/login/start`
- `POST /api/v1/staff/auth/login/verify`
- `GET /api/v1/staff/auth/session`
- `POST /api/v1/staff/auth/logout`
- `GET /api/v1/staff/me`, `/api/v1/staff/me/permissions`, `/api/v1/staff/me/stores`
- `GET/POST /api/v1/staff/users`, `GET/PATCH /api/v1/staff/users/:id`, `PATCH /api/v1/staff/users/:id/status`, `PATCH /api/v1/staff/users/:id/stores` (admin only)
- `GET /api/v1/staff/audit` (`audit:read`)
- `GET /api/v1/staff/auth/dev/last-otp` (localhost-only in `development`/`test`)
