# SPEXSY — Backend Architecture (Phase 3.1)

## 1. Layered Design

SPEXSY's backend separates HTTP transport, runtime validation, business rules, repository interfaces, and data providers so Supabase PostgreSQL can replace the development memory provider in Phase 3.2 without rewriting handlers or changing public API contracts:

- **`api/` (Vercel Serverless Entrypoints):** Thin adapters (`api/health.ts`, `api/v1/[...route].ts`, plus existing `api/access.js` preview gate) delegating to `server/router.ts`.
- **`server/config/env.ts`:** Typed environment loader. Production (`APP_ENV=production`) never falls back to `memory`.
- **`server/errors/AppError.ts` & `server/core/http.ts`:** Normalized JSON envelope (`{ success, data, meta: { requestId } }`), request size/content-type enforcement, security headers, strict CORS, and dev rate-limiter.
- **`server/middleware/auth.ts`:** Auth/RBAC interfaces (`VisitorIdentity`, `CustomerIdentity`, `StaffIdentity`, `AdminIdentity`) rejecting untrusted client headers.
- **`server/validation/schemas.ts`:** Zod runtime schemas for query params and JSON payloads.
- **`server/services/*`:** Business logic (`storeService`, `productService`, `appointmentService`, `enquiryService`).
- **`server/repositories/interfaces/*` & `memory/*`:** Repository contracts + development providers backed by `src/data/storesData.ts`, `src/data/catalogData.ts` (with `priceInr` stripped), and isolated in-memory storage.
- **`shared/contracts/api.ts` & `src/services/apiClient.ts`, `src/services/spexsyApi.ts`:** Shared TypeScript contracts and reusable frontend HTTP client with `AbortController` and timeout handling.
