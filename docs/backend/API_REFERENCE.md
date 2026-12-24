# SPEXSY — API Reference (Phase 3.1)

All responses use the standard envelope:
- Success: `{ "success": true, "data": { ... }, "meta": { "requestId": "...", "pagination"?: { ... } } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "fields"?: { ... } }, "meta": { "requestId": "..." } }`

## Endpoints

1. **`GET /api/health`** — Service liveness (`databaseConnected: false` in memory mode).
2. **`GET /api/v1/health/ready`** — Dependency readiness (`200` in dev memory mode; `503` if production DB/auth unconfigured).
3. **`GET /api/v1/stores`** — Lists verified Bengaluru studios (`bengaluru-kengeri`, `bengaluru-mallathalli`).
4. **`GET /api/v1/stores/:slug`** — Single store details (`404` if unknown).
5. **`GET /api/v1/stores/:slug/services`** — Supported appointment services for the store.
6. **`GET /api/v1/stores/:slug/availability?date=YYYY-MM-DD&serviceId=...`** — Synthetic `Asia/Kolkata` slot availability fixture (validates calendar dates, rejects past dates & invalid services).
7. **`GET /api/v1/products?q=&collection=&category=&shape=&material=&color=&sort=&page=&limit=`** — Filtered, sorted, paginated public lookbook (omits `priceInr`).
8. **`GET /api/v1/products/:slug`** — Product details (`404` if unknown).
9. **`GET /api/v1/products/:slug/related`** — Up to 3 related frames.
10. **`GET /api/v1/collections`** — Lists 6 eyewear collections.
11. **`GET /api/v1/appointment-services`** — Lists 7 active in-store services.
12. **`POST /api/v1/enquiries`** — Development-only synthetic enquiry submission (`201`, returns `DEV-ENQ-*` reference; disabled in `APP_ENV=production` until Phase 3.2 DB persistence).
