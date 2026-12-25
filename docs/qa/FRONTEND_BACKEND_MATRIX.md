# SPEXSY — Frontend-Backend Module Integration Matrix

| Feature | Frontend Component | Backend Route / Service | Status |
| --- | --- | --- | --- |
| Customer Auth & OTP | `AccountPage.tsx`, `SpexsyContext.tsx`, `authApi.ts` | `/api/v1/auth/*` | IMPLEMENTED AND BROWSER VERIFIED |
| Staff Auth & RBAC | `DashboardPage.tsx`, `staffAuthApi.ts` | `/api/v1/staff/auth/*`, `/api/v1/staff/users*` | IMPLEMENTED AND BROWSER VERIFIED |
| Customer Profile, Addresses, Wishlist, Prefs, Deletion | `CustomerProfilePanel.tsx`, `SpexsyContext.tsx`, `customerApi.ts` | `/api/v1/customers/me*` | IMPLEMENTED AND API VERIFIED ONLY |
| ₹500 Welcome Voucher & Redemption | `WelcomeOfferPopup.tsx`, `WelcomeVoucherCard.tsx`, `voucherApi.ts` | `/api/v1/vouchers/*`, `/api/v1/customers/me/vouchers*`, `/api/v1/staff/vouchers*` | IMPLEMENTED AND API VERIFIED ONLY |
| Spectacle Catalog & Store Availability | `catalogApi.ts`, `ShopPage.tsx`, `ProductDetailPage.tsx` | `/api/v1/products*`, `/api/v1/staff/products*` | IMPLEMENTED AND API VERIFIED ONLY |
| Frame Requests & WhatsApp | `RequestFrameModal.tsx`, `frameRequestApi.ts`, `whatsapp.ts` | `/api/v1/customers/me/frame-requests*`, `/api/v1/staff/frame-requests*` | IMPLEMENTED AND API VERIFIED ONLY |
| Contact Lens Cart, Checkout, Razorpay, 4 km Delivery | `ContactLensesPage.tsx` (discovery only) | Future phase | DEFERRED |
| Supabase PostgreSQL Persistence | All repositories (`Memory*Repository`) | `db/migrations/001..010` | DEFERRED |
