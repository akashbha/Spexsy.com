# Appointment Permissions & Store Isolation

## Customer Endpoints
- `GET /api/v1/customers/me/appointments`
- `POST /api/v1/customers/me/appointments`
- `POST /api/v1/customers/me/appointments/:id/reschedule`
- `POST /api/v1/customers/me/appointments/:id/accept-reschedule`
- `POST /api/v1/customers/me/appointments/:id/cancel`

Customers can only view and modify their own appointments. Staff sessions are rejected on customer routes.

## Staff Endpoints
- `GET /api/v1/staff/appointments` (`appointments:read`)
- `POST /api/v1/staff/appointments/:id/{approve,decline,propose-reschedule,check-in,complete,no-show,cancel}` (`appointments:manage`)
- `GET /api/v1/staff/appointments/slots` (`appointments:read`)
- `PATCH /api/v1/staff/appointments/slots` (`appointments:manage`)

All staff endpoints enforce `assertStaffStoreAccess` / `resolvePermittedStores` so Kengeri staff cannot access Mallathalli appointments or slot configs.
