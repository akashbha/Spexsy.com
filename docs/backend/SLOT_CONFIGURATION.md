# Store Slot Configuration

## Default Studio Hours
- **SPEXSY Kengeri (`spexsy-kengeri`)**: `11:00` – `21:30` IST, 30-minute intervals, default capacity `2`.
- **SPEXSY Mallathalli (`spexsy-mallathalli`)**: `10:30` – `21:00` IST, 30-minute intervals, default capacity `2`.

## Controls (`GET/PATCH /api/v1/staff/appointments/slots`)
- `defaultCapacity`: Simultaneous bookings allowed per slot.
- `slotCapacityOverrides`: Per-slot or per-date+slot capacity overrides.
- `blockSlot` / `unblockSlotId`: Block or unblock specific date + time slots.
- `addHoliday` / `removeHolidayId`: Mark full-day studio holidays.
- `addClosure` / `removeClosureId`: Mark multi-day temporary closures.
