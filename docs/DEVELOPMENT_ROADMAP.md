# SPEXSY — Development Roadmap

## Completed Phases (Development In-Memory)
- **Phase 1.1**: PostgreSQL schema & RLS migrations (10 files, 53 tables)
- **Phase 2–2.4**: Frontend UI preservation, responsiveness, and integration baseline
- **Phase 3.1–3.4**: Backend API foundation, customer & staff OTP auth, RBAC, store isolation, customer profile/account
- **Phase 3.5–3.6**: ₹500 welcome voucher system, technical SEO & local discovery
- **Phase 3.7–3.8**: Spectacle catalog admin, frame requests, WhatsApp prefilled messaging
- **Phase 3.9–3.9.2B.3**: Appointment booking, manual staff approval, store slot management, and browser-rendered QR verification

## Pending Production Dependencies
1. Execute Supabase migrations (`001`–`010`) and switch from `Memory*Repository` to Supabase PostgreSQL repositories.
2. Configure production SMS/WhatsApp provider, Razorpay (for contact lenses), and physical store QR camera verification.
3. Contact lens e-commerce cart, checkout, and 4 km radius delivery workflow.
