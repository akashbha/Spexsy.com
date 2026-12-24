# SPEXSY — Role-Based Access Control (Phase 3.3)

Centralized in `server/authorization/rolePermissions.ts` (default-deny).

## Roles
1. `admin` (Administrator)
2. `store_manager` (Store Manager)
3. `store_associate` (Store Employee)
4. `optometrist` (Optometrist)
5. `workshop_specialist` (Workshop Specialist)

## Permission Matrix Summary
- `staff:manage`, `stores:manage`, `system:configure`: `admin` only.
- `prescriptions:manage`: `optometrist` only (explicit clinical authorization).
- `prescriptions:read`: `admin`, `store_manager`, `optometrist`.
- `repairs:manage`: `admin`, `store_manager`, `workshop_specialist`.
- `vouchers:redeem`, `frame_requests:manage`, `appointments:manage`: `admin`, `store_manager`, `store_associate`.
- `coins:approve`, `referrals:manage`, `reports:read`, `audit:read`, `slots:manage`: `admin`, `store_manager`.
