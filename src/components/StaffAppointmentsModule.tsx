import { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, Check, Clock, Loader2, RefreshCw, X } from 'lucide-react';
import type {
  AppointmentStatus,
  AppointmentSummary,
  SlotConfig,
  StaffAppointment,
} from '../../shared/contracts/appointments';
import { appointmentApi } from '../services/appointmentApi';

import { StaffAppointmentAction, type AppointmentAction } from './StaffAppointmentAction';

interface StaffAppointmentsModuleProps {
  canManage?: boolean;
  mode: 'appointments' | 'slots';
  allowedStoreIds: string[];
}

export function StaffAppointmentsModule({ mode, allowedStoreIds, canManage = false }: StaffAppointmentsModuleProps) {
  const [action, setAction] = useState<AppointmentAction | null>(null);
  const [appointments, setAppointments] = useState<StaffAppointment[]>([]);
  const [summary, setSummary] = useState<AppointmentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [storeFilter, setStoreFilter] = useState<string>(
    allowedStoreIds.length === 1 ? allowedStoreIds[0] : 'ALL'
  );
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [busyId, setBusyId] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const [slotStoreId, setSlotStoreId] = useState<string>(allowedStoreIds[0] || 'spexsy-kengeri');
  const [slotConfig, setSlotConfig] = useState<SlotConfig | null>(null);
  const [capacityInput, setCapacityInput] = useState<number>(2);
  const [blockDate, setBlockDate] = useState('');
  const [blockTime, setBlockTime] = useState('11:00 AM');
  const [blockReason, setBlockReason] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [holidayReason, setHolidayReason] = useState('');

  useEffect(() => {
    setPage(1);
  }, [storeFilter, statusFilter, search]);

  const loadAppointments = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await appointmentApi.listStaffAppointments({
        storeId: storeFilter === 'ALL' ? undefined : storeFilter,
        status: statusFilter === 'ALL' ? undefined : (statusFilter as AppointmentStatus),
        search: search.trim() || undefined,
        page,
        limit: 25,
      });
      if (seq !== requestSeqRef.current) return;
      setAppointments(res.items);
      setSummary(res.summary);
      setPagination(res.pagination ?? { page, limit: 25, total: res.items.length, totalPages: 1 });
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load appointments.');
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [storeFilter, statusFilter, search, page]);

  const loadSlotConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await appointmentApi.getSlotConfig(slotStoreId);
      setSlotConfig(res.slotConfig);
      setCapacityInput(res.slotConfig.defaultCapacity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load slot configuration.');
    } finally {
      setLoading(false);
    }
  }, [slotStoreId]);

  useEffect(() => {
    if (mode === 'appointments') {
      void loadAppointments();
    } else {
      void loadSlotConfig();
    }
  }, [mode, loadAppointments, loadSlotConfig]);

  const handleAction = async (
    id: string,
    fn: () => Promise<{ appointment: StaffAppointment }>
  ) => {
    setBusyId(id);
    setError(null);
    try {
      const { appointment } = await fn();
      setAppointments((prev) => prev.map((a) => (a.id === id ? appointment : a)));
      void loadAppointments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  if (mode === 'slots') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#151515]">
              Store Slot & Calendar Management
            </h2>
            <p className="text-xs text-[#52524E]">
              Configure simultaneous capacity, blocked slots, and store holidays.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Select store for slot configuration"
              value={slotStoreId}
              onChange={(e) => setSlotStoreId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold"
            >
              {allowedStoreIds.map((id) => (
                <option key={id} value={id}>
                  {id === 'spexsy-kengeri' ? 'SPEXSY Kengeri' : 'SPEXSY Mallathalli'}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadSlotConfig()}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FF794A]/15 border border-[#FF794A]/40 text-xs text-[#151515]">
            {error}
          </div>
        )}

        {loading || !slotConfig ? (
          <div className="p-8 bg-white rounded-2xl border border-[#E4E0D5] flex items-center gap-2 text-xs text-[#52524E]">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading slot configuration...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
              <h3 className="font-display font-bold text-base">Hours & Capacity</h3>
              <p className="text-xs text-[#52524E]">
                Studio Hours: {slotConfig.openTime} – {slotConfig.closeTime} ({slotConfig.slotIntervalMins} min intervals)
              </p>
              <div className="flex items-end gap-3">
                <label className="text-xs font-semibold text-[#151515] flex-1">
                  Default Simultaneous Capacity
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={capacityInput}
                    onChange={(e) => setCapacityInput(Number(e.target.value))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-sm"
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await appointmentApi.updateSlotConfig({
                        storeId: slotStoreId,
                        defaultCapacity: capacityInput,
                      });
                      setSlotConfig(res.slotConfig);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Failed to update capacity.');
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold"
                >
                  Save Capacity
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
              <h3 className="font-display font-bold text-base">Block Specific Slot</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="date"
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                />
                <input
                  type="text"
                  value={blockTime}
                  onChange={(e) => setBlockTime(e.target.value)}
                  placeholder="11:00 AM"
                  className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                />
                <input
                  type="text"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                />
              </div>
              <button
                type="button"
                disabled={!blockDate || !blockTime}
                onClick={async () => {
                  try {
                    const res = await appointmentApi.updateSlotConfig({
                      storeId: slotStoreId,
                      blockSlot: { dateIst: blockDate, timeSlot: blockTime, reason: blockReason || undefined },
                    });
                    setSlotConfig(res.slotConfig);
                    setBlockReason('');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to block slot.');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#3448F5] text-white text-xs font-bold disabled:opacity-50"
              >
                Block Slot
              </button>
              {slotConfig.blockedSlots.length > 0 && (
                <div className="space-y-2 pt-2">
                  {slotConfig.blockedSlots.map((b) => (
                    <div key={b.id} className="flex items-center justify-between text-xs bg-[#F8F6EF] px-3 py-2 rounded-lg">
                      <span>
                        {b.dateIst} · {b.timeSlot} {b.reason ? `(${b.reason})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await appointmentApi.updateSlotConfig({
                            storeId: slotStoreId,
                            unblockSlotId: b.id,
                          });
                          setSlotConfig(res.slotConfig);
                        }}
                        className="text-[#3448F5] font-semibold"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4 lg:col-span-2">
              <h3 className="font-display font-bold text-base">Store Holidays</h3>
              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                />
                <input
                  type="text"
                  value={holidayReason}
                  onChange={(e) => setHolidayReason(e.target.value)}
                  placeholder="Holiday reason"
                  className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs flex-1 min-w-[200px]"
                />
                <button
                  type="button"
                  disabled={!holidayDate || !holidayReason.trim()}
                  onClick={async () => {
                    const res = await appointmentApi.updateSlotConfig({
                      storeId: slotStoreId,
                      addHoliday: { dateIst: holidayDate, reason: holidayReason.trim() },
                    });
                    setSlotConfig(res.slotConfig);
                    setHolidayReason('');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold disabled:opacity-50"
                >
                  Add Holiday
                </button>
              </div>
              {slotConfig.holidays.length > 0 && (
                <div className="space-y-2">
                  {slotConfig.holidays.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-xs bg-[#F8F6EF] px-3 py-2 rounded-lg">
                      <span>
                        {h.dateIst} — {h.reason}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await appointmentApi.updateSlotConfig({
                            storeId: slotStoreId,
                            removeHolidayId: h.id,
                          });
                          setSlotConfig(res.slotConfig);
                        }}
                        className="text-[#3448F5] font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#151515]">
            Appointment Requests & Studio Queue
          </h2>
          {summary && (
            <p className="text-xs text-[#52524E]">
              Total: {summary.total} · Pending: {summary.pending} · Confirmed: {summary.confirmed} · Checked In: {summary.checkedIn} · Completed: {summary.completed}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void loadAppointments()}
          className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Filter appointments by store"
          value={storeFilter}
          onChange={(e) => setStoreFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold"
        >
          {allowedStoreIds.length > 1 && <option value="ALL">All Stores</option>}
          {allowedStoreIds.map((id) => (
            <option key={id} value={id}>
              {id === 'spexsy-kengeri' ? 'SPEXSY Kengeri' : 'SPEXSY Mallathalli'}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter appointments by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">PENDING</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="RESCHEDULE_PROPOSED">RESCHEDULE_PROPOSED</option>
          <option value="CHECKED_IN">CHECKED_IN</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="DECLINED">DECLINED</option>
          <option value="CANCELLED">CANCELLED</option>
          <option value="NO_SHOW">NO_SHOW</option>
        </select>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reference, customer, phone..."
          className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs flex-1 min-w-[200px]"
        />
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#FF794A]/15 border border-[#FF794A]/40 text-xs text-[#151515]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 bg-white rounded-2xl border border-[#E4E0D5] flex items-center gap-2 text-xs text-[#52524E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading appointments...
        </div>
      ) : appointments.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-[#E4E0D5] text-xs text-[#52524E]">
          No appointments found for the selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {appointments.map((apt) => {
            const busy = busyId !== null;
            return (
              <div
                key={apt.id}
                data-testid={`staff-appointment-${apt.reference}`}
                className="bg-white rounded-2xl border border-[#E4E0D5] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#3448F5]">{apt.reference}</span>
                    <span className="px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold bg-[#F8F6EF] border border-[#E4E0D5]">
                      {apt.status}
                    </span>
                    <span className="text-[#52524E]">{apt.storeName}</span>
                  </div>
                  <p className="font-display font-bold text-base text-[#151515]">
                    {apt.serviceName} — {apt.customerName} ({apt.customerPhone})
                  </p>
                  <p className="font-mono text-xs text-[#52524E] inline-flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    {apt.dateIst}
                    <Clock className="w-4 h-4 ml-1" />
                    {apt.timeSlot}
                  </p>
                  {apt.status === 'RESCHEDULE_PROPOSED' && (
                    <p className="text-xs text-[#3448F5]">
                      Awaiting customer confirmation · {apt.proposedDateIst} · {apt.proposedTimeSlot} IST
                    </p>
                  )}
                </div>

                {canManage && <div className="flex flex-wrap gap-2">
                  {apt.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(apt.id, () => appointmentApi.approveAppointment(apt.id))}
                        className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" />
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(apt.id, () =>
                            appointmentApi.declineAppointment(apt.id, 'Requested slot unavailable.')
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <X className="w-4 h-4" />
                        Decline
                      </button>
                    </>
                  )}
                  {apt.status === 'CONFIRMED' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(apt.id, () => import.meta.env.DEV ? appointmentApi.checkInAppointment(apt.id) : appointmentApi.completeAppointment(apt.id))}
                        className="px-3 py-1.5 rounded-lg bg-[#3448F5] text-white text-xs font-bold"
                      >
                        {import.meta.env.DEV ? 'Check In' : 'Complete visit'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(apt.id, () => appointmentApi.noShowAppointment(apt.id))}
                        className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
                      >
                        Mark No-Show
                      </button>
                    </>
                  )}
                  {apt.status === 'CHECKED_IN' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction(apt.id, () => appointmentApi.completeAppointment(apt.id))}
                      className="px-3 py-1.5 rounded-lg bg-[#151515] text-white text-xs font-bold"
                    >
                      Complete
                    </button>
                  )}
                  {(apt.status === 'PENDING' || apt.status === 'CONFIRMED') && (
                    <button type="button" disabled={busy}
                      onClick={() => setAction({ appointment: apt, kind: 'proposal' })}
                      className="rounded-lg border border-[#3448F5] px-3 py-2 text-xs font-semibold text-[#3448F5]">
                      Propose reschedule
                    </button>
                  )}
                  {['PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(apt.status) && (
                    <button type="button" disabled={busy}
                      onClick={() => setAction({ appointment: apt, kind: 'cancel' })}
                      className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
                      Cancel appointment
                    </button>
                  )}
                </div>}
              </div>
            );
          })}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-[#52524E]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {canManage && action && (
        <StaffAppointmentAction action={action} onClose={() => setAction(null)}
          onSaved={updated => {
            setAction(null);
            setAppointments(prev => prev.map(item => item.id === updated.id ? updated : item));
            if (page > 1 && statusFilter !== 'ALL' && appointments.length === 1) setPage(page - 1);
            else void loadAppointments();
          }} />
      )}
    </div>
  );
}
