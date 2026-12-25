# SPEXSY — Customer Data Isolation (Phase 3.4)

- Every `/api/v1/customers/me*` endpoint derives `customerId` exclusively from the verified `spexsy_session` `HttpOnly` cookie (`requireCustomerId` in `server/modules/customer/customer.routes.ts`).
- Client-supplied `customerId` values in request bodies, query parameters, or headers are ignored.
- Staff-only sessions (`spexsy_staff_session`) are rejected (`401`/`403`) on private customer endpoints.
- On logout (`signOutCustomer`), `SpexsyContext` clears customer profile state and `wishlistIds` so no customer data leaks across sessions.
- Development data is stored in-memory (`MemoryCustomerAccountRepository`) and resets on server restart; production persistence will connect to Supabase PostgreSQL in a later phase.
