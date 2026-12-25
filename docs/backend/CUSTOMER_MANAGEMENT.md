# SPEXSY — Customer Profile & Account Management (Phase 3.4)

## Overview
Phase 3.4 connects the customer account dashboard (`AccountPage.tsx`, `CustomerProfilePanel.tsx`, `SpexsyContext.tsx`) to server-verified customer management APIs backed by `CustomerRepository` and `CustomerAccountRepository`.

## Endpoints
| Method | Path | Purpose |
| --- | --- | --- |
| GET / PATCH | `/api/v1/customers/me` | Read & update permitted profile fields (`fullName`, `birthMonth`, `preferredStoreId`) |
| GET / PUT | `/api/v1/customers/me/preferred-store` | Read & update preferred Bengaluru studio (`spexsy-kengeri` / `spexsy-mallathalli`) |
| GET / POST | `/api/v1/customers/me/addresses` | List & create delivery addresses with Indian PIN & mobile validation |
| PATCH / DELETE | `/api/v1/customers/me/addresses/:id` | Update or delete an owned address (reassigns default if deleted) |
| PATCH | `/api/v1/customers/me/addresses/:id/default` | Set single default address |
| GET / POST | `/api/v1/customers/me/wishlist` | List & add catalog frames to authenticated wishlist |
| DELETE | `/api/v1/customers/me/wishlist/:productId` | Remove frame from authenticated wishlist |
| GET / PATCH | `/api/v1/customers/me/preferences` | Read & update essential vs marketing communication preferences |
| GET | `/api/v1/customers/me/dashboard` | Consolidated dashboard summary with accurate empty/unavailable states |
| GET / POST | `/api/v1/customers/me/deletion-requests` | Submit & check pending account deletion requests |
