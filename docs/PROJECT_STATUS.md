# SPEXSY — Project Status

**Branch:** `feature/phase-3-backend`  
**Support Contact:** `spexsy.support@gmail.com`  
**Physical Studios:** SPEXSY Kengeri (`11:00 AM – 9:30 PM`), SPEXSY Mallathalli (`10:30 AM – 9:00 PM`)

## Confirmed Business Model
- **Spectacles**: Online discovery without public pricing, no spectacle cart, no online checkout/delivery; authenticated frame requests (`SPX-FRM-...`) and in-store purchases only.
- **Contact Lenses**: Planned e-commerce with configurable 4 km local delivery radius and out-of-radius special delivery enquiries.
- **Welcome Vouchers**: ₹500 discount on ₹2,000+ in-store spectacle purchases, 30-day validity, one lifetime claim per verified customer, opaque QR token (`spxv1_...`) + manual display code.
- **Appointments**: Public browsing, authenticated submission (`PENDING`, `SPX-APT-...`), manual staff approval, rescheduling, cancellation, check-in, completion, no-show, and store slot/holiday management.

## Verification Baseline
- **Backend API Tests**: 46/46 passing (`npm run test:api`)
- **Playwright E2E**: 12/12 passing twice consecutively (`--workers=1 --retries=0`), including `jsQR` pixel decoding of rendered voucher QR codes
- **Database**: 10 migrations, 53 tables, 53 RLS-enabled tables (static checks passing; live Supabase/Docker execution deferred)
- **Persistence**: Development in-memory repositories (`Memory*Repository`)
