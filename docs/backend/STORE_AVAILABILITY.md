# SPEXSY — Store-Wise Spectacle Availability (Phase 3.7)

- Spectacles use simple per-store, per-variant availability (`available` | `unavailable` | `unknown`), never exact stock quantities.
- Endpoints: `GET / PUT / PATCH /api/v1/staff/products/:id/availability`.
- Administrators can update both `spexsy-kengeri` and `spexsy-mallathalli`; Store Managers can update only their assigned store(s).
