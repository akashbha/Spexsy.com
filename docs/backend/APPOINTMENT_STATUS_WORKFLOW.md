# Appointment Status Workflow

## States
- `PENDING`: Initial state on customer submission or customer reschedule. Holds slot capacity.
- `CONFIRMED`: Staff approved (`approve`), or customer accepted a staff-proposed reschedule (`accept-reschedule`). Holds slot capacity.
- `RESCHEDULE_PROPOSED`: Staff proposed a new date/time (`propose-reschedule`). Holds slot capacity.
- `CHECKED_IN`: Customer arrived at the studio (`check-in` from `CONFIRMED`).
- `COMPLETED`: Studio visit completed (`complete` from `CHECKED_IN` or `CONFIRMED`).
- `DECLINED`: Staff declined a `PENDING` or `RESCHEDULE_PROPOSED` request. Releases slot capacity.
- `CANCELLED`: Cancelled by customer or staff. Releases slot capacity.
- `NO_SHOW`: Customer did not arrive for a `CONFIRMED` appointment. Releases slot capacity.
