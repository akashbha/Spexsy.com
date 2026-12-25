# SPEXSY — Frame Request Management (Phase 3.8)

- **Customer Endpoints (`spexsy_session`):** `POST / GET /api/v1/customers/me/frame-requests`, `GET /api/v1/customers/me/frame-requests/:id`, `PATCH /api/v1/customers/me/frame-requests/:id/cancel`, `GET /api/v1/customers/me/frame-requests/:id/history`.
- **Staff Endpoints (`spexsy_staff_session`, `frame_requests:manage`):** `GET /api/v1/staff/frame-requests/summary`, `GET /api/v1/staff/frame-requests`, `GET /api/v1/staff/frame-requests/:id`, `PATCH /status`, `PATCH /assign`, `POST /notes`, `GET /history`.
- **Privacy:** Internal staff notes are stripped from all customer responses (`toPublic`).
