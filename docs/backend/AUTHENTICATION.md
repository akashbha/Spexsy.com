# SPEXSY — Customer Authentication Architecture (Phase 3.2)

## Overview
Phase 3.2 replaces the client-only mock OTP (`482910`) and simulated login in `SpexsyContext` / `AccountPage` with an API-backed, provider-abstracted OTP authentication system.

## Architecture
- **Shared Contracts (`shared/contracts/auth.ts`)**: `OtpPurpose`, `PublicCustomerProfile`, `AuthSessionData`, `RegisterStartInput`, `LoginStartInput`, `RecoverStartInput`, `OtpChallengeStartData`, `OtpVerifyInput`, `OtpResendInput`, `AuthSuccessData`.
- **Auth Provider Interface (`server/providers/auth/AuthProvider.ts`)**: Decouples OTP challenge generation/verification from business logic so future Supabase Auth integration swaps only the provider without changing routes or UI.
- **Development Auth Provider (`server/providers/auth/DevelopmentAuthProvider.ts`)**:
  - Uses `node:crypto` `randomInt` (never `Math.random()`).
  - Stores only salted SHA-256 hashes (`timingSafeEqual` comparison).
  - Enforces expiry (`OTP_EXPIRY_SECONDS=300`), resend cooldown (`OTP_RESEND_COOLDOWN_SECONDS=30`), max verification attempts (`OTP_MAX_ATTEMPTS=5`), purpose binding (`register` | `login` | `recover`), single-use consumption, and automatic superseding of older challenges.
  - Strictly disabled when `APP_ENV=production` (`ConfigurationError` 503).
- **Repositories**: `CustomerRepository` / `MemoryCustomerRepository` and `SessionRepository` / `MemorySessionRepository`.

## Endpoints
| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/v1/auth/register/start` | Validate registration input, normalize Indian `+91` mobile & email, issue OTP challenge |
| POST | `/api/v1/auth/register/verify` | Verify OTP, create customer record, set `HttpOnly` session cookie (`201 Created`) |
| POST | `/api/v1/auth/login/start` | Issue login OTP challenge (non-enumerating for unknown numbers) |
| POST | `/api/v1/auth/login/verify` | Verify login OTP and establish session cookie |
| POST | `/api/v1/auth/recover/start` | Issue account recovery OTP challenge |
| POST | `/api/v1/auth/recover/verify` | Verify recovery OTP and establish session cookie |
| POST | `/api/v1/auth/otp/resend` | Enforce cooldown, supersede old challenge, issue fresh OTP |
| GET | `/api/v1/auth/session` | Return current `{ authenticated, customer, authProvider, environment }` |
| POST | `/api/v1/auth/logout` | Revoke server session and clear `spexsy_session` cookie |
| GET | `/api/v1/customers/me` | Protected endpoint returning authenticated customer's profile (`401` if unauthenticated) |
| GET | `/api/v1/auth/dev/last-otp` | **Localhost-only** (`development`/`test`, loopback IP, non-Vercel) test OTP retrieval by `?challengeId=` |
