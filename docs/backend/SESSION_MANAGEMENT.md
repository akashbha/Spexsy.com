# SPEXSY — Session Management & Security Controls (Phase 3.2)

## Cookie & Session Design
- **Cookie Name**: `spexsy_session` (configurable via `SESSION_COOKIE_NAME`).
- **Attributes**: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=<SESSION_TTL_SECONDS>` (default `86400`), plus `Secure` when `APP_ENV=production` or `x-forwarded-proto=https`.
- **Storage**: Server-side `SessionRepository` stores opaque cryptographically random session tokens (`randomBytes(32).toString('hex')`) mapped to `customerId`, creation timestamp, and expiry timestamp.
- **No Sensitive Browser Storage**: Customer tokens, OTPs, and PII are never stored in `localStorage` or `sessionStorage`.

## Middleware & Request Trust
- `resolveAuthContext` in `server/middleware/auth.ts` parses `req.headers.cookie`, validates the session token against `SessionRepository` and `CustomerRepository`, and attaches `customerId` to `RequestAuthContext`.
- Arbitrary client headers such as `x-customer-id` are ignored and cannot spoof authentication.
- `assertSameOriginCsrf` in `server/core/http.ts` protects state-changing requests (`POST`, `PATCH`, `DELETE`) by verifying `Origin` against `Host` / `x-forwarded-host` / `ALLOWED_ORIGINS` (with local Vite dev-proxy origins allowed only when `APP_ENV !== 'production'`).

## Frontend Hydration & Logout
- `SpexsyContext` hydrates session state on mount via `GET /api/v1/auth/session` (`credentials: 'include'`) and keeps SSR prerendering safe (`typeof window === 'undefined'` defaults to `'signed_out'`).
- `signOutCustomer()` calls `POST /api/v1/auth/logout`, clears client customer state, and resets `authStatus` to `'signed_out'`.
- Protected customer pages (`/prescriptions`, `/rewards/wallet`, `/referrals`, `/reminders`) gate on `!customer.signedIn` and preserve `?redirect=...` through `/account`.
