import { useCallback, useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, Loader2, RefreshCw } from 'lucide-react';
import type { AvailabilitySlotItem } from '../../shared/contracts/api';
import type { OperatingHourRule, SlotConfig } from '../../shared/contracts/appointments';
import { getTodayIst, getWeekdayFromDateIst, shiftDateIst } from '../../shared/utils/dateIst';
import { ApiClientError } from '../services/apiClient';
import { appointmentApi } from '../services/appointmentApi';
import { spexsyApi } from '../services/spexsyApi';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface PendingConfirm {
  title: string;
  message: string;
  patch: Parameters<typeof appointmentApi.updateSlotConfig>[0];
  onApplied?: () => void;
}

interface StaffSlotCalendarPanelProps {
  allowedStoreIds: string[];
  canManage: boolean;
}

export function StaffSlotCalendarPanel({
  allowedStoreIds,
  canManage,
}: StaffSlotCalendarPanelProps) {
  const todayIst = getTodayIst();
  const [slotStoreId, setSlotStoreId] = useState<string>(allowedStoreIds[0] || 'spexsy-kengeri');
  const [selectedDate, setSelectedDate] = useState<string>(todayIst);
  const [slotConfig, setSlotConfig] = useState<SlotConfig | null>(null);
  const [availability, setAvailability] = useState<AvailabilitySlotItem[] | null>(null);
  const [hoursDraft, setHoursDraft] = useState<OperatingHourRule[]>([]);
  const [capacityInput, setCapacityInput] = useState<number>(1);
  const [blockDate, setBlockDate] = useState<string>(todayIst);
  const [blockTime, setBlockTime] = useState<string>('11:00 AM');
  const [blockReason, setBlockReason] = useState<string>('');
  const [holidayDate, setHolidayDate] = useState<string>(todayIst);
  const [holidayReason, setHolidayReason] = useState<string>('');
  const [closureStart, setClosureStart] = useState<string>(todayIst);
  const [closureEnd, setClosureEnd] = useState<string>(todayIst);
  const [closureReason, setClosureReason] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const loadSeqRef = useRef(0);
  const activeStoreRef = useRef(slotStoreId);
  activeStoreRef.current = slotStoreId;

  useEffect(() => {
    if (!allowedStoreIds.includes(slotStoreId) && allowedStoreIds[0]) {
      setSlotStoreId(allowedStoreIds[0]);
    }
  }, [allowedStoreIds, slotStoreId]);

  const loadData = useCallback(async () => {
    if (!slotStoreId) return;
    const seq = ++loadSeqRef.current;
    const targetStore = slotStoreId;
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, stores] = await Promise.all([
        appointmentApi.getSlotConfig(targetStore),
        spexsyApi.fetchStores(),
      ]);
      if (seq !== loadSeqRef.current || activeStoreRef.current !== targetStore) return;
      setSlotConfig(cfgRes.slotConfig);
      setCapacityInput(cfgRes.slotConfig.defaultCapacity);
      setHoursDraft(
        cfgRes.slotConfig.operatingHours ??
          WEEKDAYS.map((_, idx) => ({
            dayOfWeek: idx,
            opensAt: cfgRes.slotConfig.openTime,
            closesAt: cfgRes.slotConfig.closeTime,
            isClosed: false,
          }))
      );
      const branch = stores.find((s) => s.id === targetStore);
      if (branch && selectedDate >= todayIst) {
        const availRes = await appointmentApi.getStoreAvailability(branch.slug, selectedDate);
        if (seq !== loadSeqRef.current || activeStoreRef.current !== targetStore) return;
        setAvailability(availRes.slots);
      } else {
        setAvailability([]);
      }
    } catch (err) {
      if (seq !== loadSeqRef.current || activeStoreRef.current !== targetStore) return;
      setError(err instanceof Error ? err.message : 'Failed to load slot calendar.');
    } finally {
      if (seq === loadSeqRef.current && activeStoreRef.current === targetStore) {
        setLoading(false);
      }
    }
  }, [slotStoreId, selectedDate, todayIst]);

  useEffect(() => {
    setPendingConfirm(null);
    setError(null);
    setNotice(null);
    void loadData();
  }, [loadData]);

  const isCurrentStoreReady = Boolean(slotConfig && slotConfig.storeId === slotStoreId && !loading);

  const applyConfigPatch = async (
    patch: Parameters<typeof appointmentApi.updateSlotConfig>[0],
    successMsg: string,
    onApplied?: () => void,
    confirmTitle?: string
  ) => {
    if (!canManage || saving || !isCurrentStoreReady || patch.storeId !== activeStoreRef.current) return;
    const targetStore = patch.storeId;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await appointmentApi.updateSlotConfig(patch);
      if (activeStoreRef.current !== targetStore) return;
      setSlotConfig(res.slotConfig);
      setCapacityInput(res.slotConfig.defaultCapacity);
      if (res.slotConfig.operatingHours) {
        setHoursDraft(res.slotConfig.operatingHours);
      }
      setNotice(successMsg);
      setPendingConfirm(null);
      onApplied?.();
      await loadData();
    } catch (err) {
      if (activeStoreRef.current !== targetStore) return;
      if (err instanceof ApiClientError && err.statusCode === 409 && !patch.confirmActiveConflicts) {
        setPendingConfirm({
          title: confirmTitle || 'Active Appointment Conflict',
          message: err.message,
          patch: { ...patch, confirmActiveConflicts: true },
          onApplied,
        });
      } else {
        setError(err instanceof Error ? err.message : 'Could not update slot configuration.');
      }
    } finally {
      setSaving(false);
    }
  };

  const dateClosedReason = (() => {
    if (!slotConfig) return null;
    const dow = getWeekdayFromDateIst(selectedDate);
    const dayRule = slotConfig.operatingHours?.find((h) => h.dayOfWeek === dow);
    if (dayRule?.isClosed) return `Studio closed on ${WEEKDAYS[dow]}`;
    const holiday = slotConfig.holidays.find((h) => h.dateIst === selectedDate);
    if (holiday) return `Holiday: ${holiday.reason}`;
    const closure = slotConfig.temporaryClosures.find(
      (c) => selectedDate >= c.startDateIst && selectedDate <= c.endDateIst
    );
    if (closure) return `Temporary closure: ${closure.reason}`;
    return null;
  })();

  const blockedForDate = new Map(
    (slotConfig?.blockedSlots ?? [])
      .filter((b) => b.dateIst === selectedDate)
      .map((b) => [b.timeSlot, b])
  );

  return (
    <div className="space-y-6" data-testid="staff-slot-calendar-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#151515]">
            Store Slot &amp; Calendar Management
          </h2>
          <p className="text-xs text-[#52524E]">
            Asia/Kolkata (IST) schedule, capacity, weekday hours, blocked slots, holidays, and closures.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select store for slot configuration"
            value={slotStoreId}
            onChange={(e) => {
              setSlotConfig(null);
              setAvailability(null);
              setPendingConfirm(null);
              setError(null);
              setNotice(null);
              setSlotStoreId(e.target.value);
            }}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold"
          >
            {allowedStoreIds.map((id) => (
              <option key={id} value={id}>
                {id === 'spexsy-kengeri' ? 'SPEXSY Kengeri' : 'SPEXSY Mallathalli'}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {!canManage && (
        <div className="p-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs text-[#52524E]">
          Read-only view: <span className="font-mono font-semibold">appointments:manage</span> permission is required to modify calendar settings.
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-[#FF794A]/15 border border-[#FF794A]/40 text-xs text-[#991B1B] font-medium">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="p-3 rounded-xl bg-[#D7F542]/35 border border-[#D7F542] text-xs text-[#151515] font-semibold">
          {notice}
        </div>
      )}

      {loading && !slotConfig ? (
        <div className="p-8 bg-white rounded-2xl border border-[#E4E0D5] flex items-center gap-2 text-xs text-[#52524E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading slot configuration...
        </div>
      ) : slotConfig ? (
        <div className="space-y-6">
          {/* Date Navigation & Live Slot Grid */}
          <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#3448F5]" aria-hidden="true" />
                <h3 className="font-display font-bold text-base">Daily Slot Availability ({selectedDate})</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous day"
                  disabled={selectedDate <= todayIst}
                  onClick={() => setSelectedDate((d) => shiftDateIst(d, -1))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <input
                  type="date"
                  aria-label="Calendar date (IST)"
                  min={todayIst}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                />
                <button
                  type="button"
                  aria-label="Next day"
                  onClick={() => setSelectedDate((d) => shiftDateIst(d, 1))}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {dateClosedReason && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#991B1B]">
                {dateClosedReason}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(availability ?? []).map((slot) => {
                const blockedEntry = blockedForDate.get(slot.timeSlot);
                const statusLabel = dateClosedReason
                  ? 'Closed'
                  : blockedEntry
                    ? 'Blocked'
                    : slot.available
                      ? 'Available'
                      : 'Fully Booked';
                const badgeClass =
                  statusLabel === 'Available'
                    ? 'bg-[#D7F542] text-[#151515]'
                    : statusLabel === 'Fully Booked'
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-[#FEE2E2] text-[#991B1B]';

                return (
                  <div
                    key={slot.timeSlot}
                    className="rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-[#151515] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#3448F5]" aria-hidden="true" />
                        {slot.timeSlot}
                      </p>
                      <p className="text-[11px] text-[#52524E] mt-0.5">
                        {slot.remainingCapacity}/{slot.capacity} remaining
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badgeClass}`}>
                        {statusLabel}
                      </span>
                      {canManage && !dateClosedReason && (
                        blockedEntry ? (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void applyConfigPatch(
                                { storeId: slotStoreId, unblockSlotId: blockedEntry.id },
                                `Unblocked ${slot.timeSlot} on ${selectedDate}.`
                              )
                            }
                            className="text-[11px] font-semibold text-[#3448F5] underline cursor-pointer"
                          >
                            Unblock
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              void applyConfigPatch(
                                {
                                  storeId: slotStoreId,
                                  blockSlot: {
                                    dateIst: selectedDate,
                                    timeSlot: slot.timeSlot,
                                    reason: 'Studio block',
                                  },
                                },
                                `Blocked ${slot.timeSlot} on ${selectedDate}.`,
                                undefined,
                                'Confirm Slot Block'
                              )
                            }
                            className="text-[11px] font-semibold text-[#991B1B] underline cursor-pointer"
                          >
                            Block
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Capacity Controls */}
            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
              <h3 className="font-display font-bold text-base">Appointment Capacity</h3>
              <p className="text-xs text-[#52524E]">
                Today&apos;s Hours: {slotConfig.openTime} – {slotConfig.closeTime} IST ({slotConfig.slotIntervalMins} min intervals)
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs font-semibold text-[#151515] flex-1 min-w-[180px]">
                  Default Simultaneous Capacity
                  <input
                    type="number"
                    min={1}
                    max={20}
                    disabled={!canManage || saving}
                    value={capacityInput}
                    onChange={(e) => setCapacityInput(Number(e.target.value))}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-sm"
                  />
                </label>
                {canManage && (
                  <button
                    type="button"
                    disabled={saving || capacityInput < 1 || capacityInput > 20}
                    onClick={() => {
                      const patch = { storeId: slotStoreId, defaultCapacity: capacityInput };
                      if (capacityInput < slotConfig.defaultCapacity) {
                        setPendingConfirm({
                          title: 'Confirm Capacity Reduction',
                          message: `Reduce default capacity from ${slotConfig.defaultCapacity} to ${capacityInput} for ${slotConfig.storeName}? Existing active bookings are protected.`,
                          patch,
                        });
                      } else {
                        void applyConfigPatch(patch, `Updated default capacity to ${capacityInput}.`);
                      }
                    }}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Save Capacity
                  </button>
                )}
              </div>
            </div>

            {/* Block Specific Slot */}
            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
              <h3 className="font-display font-bold text-base">Block Specific Slot</h3>
              {canManage && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="date"
                      aria-label="Block slot date"
                      min={todayIst}
                      value={blockDate}
                      onChange={(e) => setBlockDate(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <input
                      type="text"
                      aria-label="Block slot time"
                      value={blockTime}
                      onChange={(e) => setBlockTime(e.target.value)}
                      placeholder="11:00 AM"
                      className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <input
                      type="text"
                      aria-label="Block slot reason"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="Reason (optional)"
                      className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving || !blockDate || !blockTime.trim()}
                    onClick={() =>
                      void applyConfigPatch(
                        {
                          storeId: slotStoreId,
                          blockSlot: {
                            dateIst: blockDate,
                            timeSlot: blockTime.trim(),
                            reason: blockReason.trim() || undefined,
                          },
                        },
                        `Blocked ${blockTime.trim()} on ${blockDate}.`,
                        () => setBlockReason(''),
                        'Confirm Slot Block'
                      )
                    }
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#3448F5] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Block Slot
                  </button>
                </>
              )}
              {slotConfig.blockedSlots.length === 0 ? (
                <p className="text-xs text-[#52524E]">No blocked slots configured.</p>
              ) : (
                <div className="space-y-2 pt-1 max-h-48 overflow-y-auto">
                  {slotConfig.blockedSlots.map((b) => (
                    <div key={b.id} className="flex items-center justify-between text-xs bg-[#F8F6EF] px-3 py-2 rounded-lg">
                      <span>
                        {b.dateIst} · {b.timeSlot} {b.reason ? `(${b.reason})` : ''}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void applyConfigPatch(
                              { storeId: slotStoreId, unblockSlotId: b.id },
                              `Unblocked ${b.timeSlot} on ${b.dateIst}.`
                            )
                          }
                          className="text-[#3448F5] font-semibold cursor-pointer"
                        >
                          Unblock
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Operating Hours by Weekday */}
            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-base">Operating Hours by Weekday (IST)</h3>
                {canManage && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void applyConfigPatch(
                        { storeId: slotStoreId, operatingHours: hoursDraft },
                        `Saved operating hours for ${slotConfig.storeName}.`,
                        undefined,
                        'Confirm Weekday Closure'
                      )
                    }
                    className="min-h-[38px] px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Save Operating Hours
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {hoursDraft.map((rule) => (
                  <div
                    key={rule.dayOfWeek}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] px-3 py-2 text-xs"
                  >
                    <span className="font-bold w-24">{WEEKDAYS[rule.dayOfWeek]}</span>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        disabled={!canManage || saving}
                        checked={rule.isClosed}
                        onChange={(e) =>
                          setHoursDraft((prev) =>
                            prev.map((item) =>
                              item.dayOfWeek === rule.dayOfWeek
                                ? { ...item, isClosed: e.target.checked }
                                : item
                            )
                          )
                        }
                      />
                      Closed
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        aria-label={`${WEEKDAYS[rule.dayOfWeek]} opening time`}
                        disabled={!canManage || saving || rule.isClosed}
                        value={rule.opensAt}
                        onChange={(e) =>
                          setHoursDraft((prev) =>
                            prev.map((item) =>
                              item.dayOfWeek === rule.dayOfWeek
                                ? { ...item, opensAt: e.target.value }
                                : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded border border-[#E4E0D5] bg-white disabled:opacity-50"
                      />
                      <span>–</span>
                      <input
                        type="time"
                        aria-label={`${WEEKDAYS[rule.dayOfWeek]} closing time`}
                        disabled={!canManage || saving || rule.isClosed}
                        value={rule.closesAt}
                        onChange={(e) =>
                          setHoursDraft((prev) =>
                            prev.map((item) =>
                              item.dayOfWeek === rule.dayOfWeek
                                ? { ...item, closesAt: e.target.value }
                                : item
                            )
                          )
                        }
                        className="px-2 py-1 rounded border border-[#E4E0D5] bg-white disabled:opacity-50"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Store Holidays */}
            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
              <h3 className="font-display font-bold text-base">Store Holidays</h3>
              {canManage && (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    aria-label="Holiday date"
                    min={todayIst}
                    value={holidayDate}
                    onChange={(e) => setHolidayDate(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                  />
                  <input
                    type="text"
                    aria-label="Holiday reason"
                    value={holidayReason}
                    onChange={(e) => setHolidayReason(e.target.value)}
                    placeholder="Holiday reason"
                    className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs flex-1 min-w-[160px]"
                  />
                  <button
                    type="button"
                    disabled={saving || !holidayDate || holidayReason.trim().length < 2}
                    onClick={() =>
                      void applyConfigPatch(
                        {
                          storeId: slotStoreId,
                          addHoliday: { dateIst: holidayDate, reason: holidayReason.trim() },
                        },
                        `Added holiday on ${holidayDate}.`,
                        () => setHolidayReason(''),
                        'Confirm Studio Holiday'
                      )
                    }
                    className="min-h-[38px] px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Add Holiday
                  </button>
                </div>
              )}
              {slotConfig.holidays.length === 0 ? (
                <p className="text-xs text-[#52524E]">No studio holidays scheduled.</p>
              ) : (
                <div className="space-y-2">
                  {slotConfig.holidays.map((h) => (
                    <div key={h.id} className="flex items-center justify-between text-xs bg-[#F8F6EF] px-3 py-2 rounded-lg">
                      <span>
                        {h.dateIst} — {h.reason}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void applyConfigPatch(
                              { storeId: slotStoreId, removeHolidayId: h.id },
                              `Removed holiday on ${h.dateIst}.`
                            )
                          }
                          className="text-[#3448F5] font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Temporary Closures */}
            <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4">
              <h3 className="font-display font-bold text-base">Temporary Closures</h3>
              {canManage && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="date"
                      aria-label="Closure start date"
                      min={todayIst}
                      value={closureStart}
                      onChange={(e) => setClosureStart(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <input
                      type="date"
                      aria-label="Closure end date"
                      min={closureStart || todayIst}
                      value={closureEnd}
                      onChange={(e) => setClosureEnd(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      aria-label="Closure reason"
                      value={closureReason}
                      onChange={(e) => setClosureReason(e.target.value)}
                      placeholder="Temporary closure reason"
                      className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs flex-1 min-w-[160px]"
                    />
                    <button
                      type="button"
                      disabled={saving || !closureStart || !closureEnd || closureReason.trim().length < 2}
                      onClick={() =>
                        void applyConfigPatch(
                          {
                            storeId: slotStoreId,
                            addClosure: {
                              startDateIst: closureStart,
                              endDateIst: closureEnd,
                              reason: closureReason.trim(),
                            },
                          },
                          `Added temporary closure (${closureStart} to ${closureEnd}).`,
                          () => setClosureReason(''),
                          'Confirm Temporary Closure'
                        )
                      }
                      className="min-h-[38px] px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                    >
                      Add Closure
                    </button>
                  </div>
                </div>
              )}
              {slotConfig.temporaryClosures.length === 0 ? (
                <p className="text-xs text-[#52524E]">No temporary closures scheduled.</p>
              ) : (
                <div className="space-y-2">
                  {slotConfig.temporaryClosures.map((c) => (
                    <div key={c.id} className="flex items-center justify-between text-xs bg-[#F8F6EF] px-3 py-2 rounded-lg">
                      <span>
                        {c.startDateIst} to {c.endDateIst} — {c.reason}
                      </span>
                      {canManage && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void applyConfigPatch(
                              { storeId: slotStoreId, removeClosureId: c.id },
                              `Removed closure (${c.startDateIst} to ${c.endDateIst}).`
                            )
                          }
                          className="text-[#3448F5] font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="slot-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-[min(92vw,28rem)] rounded-2xl bg-white p-6 space-y-4 text-[#151515] shadow-xl">
            <h3 id="slot-confirm-title" className="font-display text-lg font-bold">
              {pendingConfirm.title}
            </h3>
            <p className="text-sm text-[#52524E]">{pendingConfirm.message}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[40px] rounded-xl border border-[#E4E0D5] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  void applyConfigPatch(
                    pendingConfirm.patch,
                    'Calendar configuration updated.',
                    pendingConfirm.onApplied
                  )
                }
                className="min-h-[40px] rounded-xl bg-[#3448F5] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {saving ? 'Saving…' : 'Confirm Change'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
