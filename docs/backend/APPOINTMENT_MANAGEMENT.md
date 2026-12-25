# Appointment Management Architecture (Phase 3.9)

## Overview
SPEXSY appointments are store-scoped, manually approved studio bookings. No payment processing is performed for appointments.

## Key Rules
- Public visitors can explore `/book` and `/api/v1/appointment-services` + `/api/v1/stores/:slug/availability` without signing in.
- Customer authentication is required to submit (`POST /api/v1/customers/me/appointments`), reschedule, or cancel.
- All newly submitted appointments start in `PENDING` status and receive a server-generated reference (`SPX-APT-XXXXXXXX`).
- Submission does not mean confirmation; staff must manually approve.
