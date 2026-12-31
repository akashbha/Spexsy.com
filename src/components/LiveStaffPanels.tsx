import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AvailabilitySlotItem } from '../../shared/contracts/api';
import type { CustomerPrescription, RepairRequest } from '../../shared/contracts/care';
import type { FrameRequestStatus } from '../../shared/contracts/frameRequests';
import { appointmentApi } from '../services/appointmentApi';
import { careApi } from '../services/careApi';
import { frameRequestApi } from '../services/frameRequestApi';
import { spexsyApi } from '../services/spexsyApi';

const panel = 'bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4';
const control = 'border border-[#E4E0D5] rounded-xl px-3 py-2 text-xs bg-white text-[#151515]';

export function AvailabilityCalendar({ stores }: { stores: string[] }) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [date, setDate] = useState(today);
  const [store, setStore] = useState(stores[0]);
  const [slots, setSlots] = useState<AvailabilitySlotItem[]>();
  const [error, setError] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    setSlots(undefined);
    setError(false);
    if (!store || !date || date < today) return;
    void spexsyApi.fetchStores().then(async list => {
      const branch = list.find(item => item.id === store);
      if (!branch) throw new Error('Unknown studio');
      const result = await appointmentApi.getStoreAvailability(branch.slug, date);
      if (!Array.isArray(result.slots)) throw new Error('Missing slots');
      if (active) setSlots(result.slots);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [date, store, revision, today]);

  return <div className={panel}>
    <h2 className="font-display text-xl font-bold text-[#151515]">Studio availability</h2>
    <p className="text-xs text-[#52524E]">Booking times in IST (Asia/Kolkata). Calendar settings are read-only.</p>
    <div className="flex flex-wrap gap-3">
      <select className={control} aria-label="Studio" value={store} onChange={e => setStore(e.target.value)}>
        {stores.map(id => <option key={id}>{id}</option>)}
      </select>
      <input className={control} aria-label="Booking date" type="date" min={today} value={date} onChange={e => setDate(e.target.value)} />
      <button type="button" className={control} onClick={() => refresh(n => n + 1)}>Refresh</button>
    </div>
    <div aria-live="polite" className="grid sm:grid-cols-2 gap-2">
      {!store ? <p className="text-xs text-[#52524E]">No studio assigned.</p> : !date || date < today ? <p className="text-xs text-[#52524E]">Select today or a future date.</p> :
        error ? <p className="text-xs text-[#991B1B]">Availability could not be loaded.</p> : !slots ? <p className="text-xs text-[#52524E]">Loading availability…</p> :
        !slots.length ? <p className="text-xs text-[#52524E]">No times listed.</p> : slots.map(slot =>
          <p className={control} key={slot.timeSlot}>{slot.timeSlot} · {slot.available ? slot.remainingCapacity + ' available' : 'Unavailable'}</p>)}
    </div>
  </div>;
}

const frameTransitions: Partial<Record<FrameRequestStatus, FrameRequestStatus[]>> = {
  RECEIVED: ['UNDER_REVIEW', 'AVAILABLE_AT_STORE', 'UNAVAILABLE', 'CANCELLED'],
  UNDER_REVIEW: ['AVAILABLE_AT_STORE', 'CUSTOMER_CONTACTED', 'UNAVAILABLE', 'CANCELLED'],
  AVAILABLE_AT_STORE: ['CUSTOMER_CONTACTED', 'COMPLETED', 'UNAVAILABLE', 'CANCELLED'],
  CUSTOMER_CONTACTED: ['COMPLETED', 'AVAILABLE_AT_STORE', 'UNAVAILABLE', 'CANCELLED'],
};

const rxTransitions: Partial<Record<CustomerPrescription['status'], CustomerPrescription['status'][]>> = {
  SUBMITTED: ['UNDER_REVIEW', 'VERIFIED', 'NEEDS_CLARIFICATION', 'REJECTED'],
  UNDER_REVIEW: ['VERIFIED', 'NEEDS_CLARIFICATION', 'REJECTED'],
  NEEDS_CLARIFICATION: ['UNDER_REVIEW', 'VERIFIED', 'REJECTED'],
};

const repairTransitions: Partial<Record<RepairRequest['status'], RepairRequest['status'][]>> = {
  SUBMITTED: ['RECEIVED', 'UNDER_INSPECTION', 'CANCELLED'],
  RECEIVED: ['UNDER_INSPECTION', 'ESTIMATE_PREPARED', 'CANCELLED'],
  UNDER_INSPECTION: ['ESTIMATE_PREPARED', 'AWAITING_CUSTOMER_APPROVAL', 'IN_REPAIR', 'CANCELLED'],
  ESTIMATE_PREPARED: ['AWAITING_CUSTOMER_APPROVAL', 'APPROVED', 'IN_REPAIR', 'DECLINED', 'CANCELLED'],
  AWAITING_CUSTOMER_APPROVAL: ['APPROVED', 'IN_REPAIR', 'DECLINED', 'CANCELLED'],
  APPROVED: ['IN_REPAIR', 'READY_FOR_COLLECTION', 'CANCELLED'],
  IN_REPAIR: ['READY_FOR_COLLECTION', 'COMPLETED'],
  READY_FOR_COLLECTION: ['COMPLETED'],
};

type Kind = 'frames' | 'repairs' | 'prescriptions';

interface QueueRow {
  id: string;
  label: string;
  detail?: string;
  note?: string;
  status: string;
  createdAt: string;
  actions?: string[];
  estimatePaise?: number;
}

function formatRx(rx: CustomerPrescription): string {
  const od = [rx.odSphere, rx.odCylinder, rx.odAxis, rx.odAdd ? `ADD ${rx.odAdd}` : undefined]
    .filter(Boolean)
    .join(' / ');
  const os = [rx.osSphere, rx.osCylinder, rx.osAxis, rx.osAdd ? `ADD ${rx.osAdd}` : undefined]
    .filter(Boolean)
    .join(' / ');
  const parts = [
    od ? `OD: ${od}` : 'OD: —',
    os ? `OS: ${os}` : 'OS: —',
    rx.practitionerName ? `By: ${rx.practitionerName}` : null,
    rx.prescribedDate ? `Dated: ${rx.prescribedDate}` : null,
  ].filter(Boolean);
  return parts.join(' · ');
}

function matchesStoreFilter(rowStoreId: string, storeFilter: string): boolean {
  if (!storeFilter || storeFilter === 'all') return true;
  const normalizedFilter = storeFilter.replace(/^spexsy-/, '').toLowerCase();
  return rowStoreId.replace(/^spexsy-/, '').toLowerCase() === normalizedFilter;
}

async function loadQueue(kind: Kind, storeFilter: string): Promise<QueueRow[]> {
  if (kind === 'frames') {
    const { requests } = await frameRequestApi.staffListRequests({ storeId: storeFilter });
    return requests.map((r) => ({
      id: r.id,
      label: [r.referenceCode, r.productNameSnapshot, r.colorNameSnapshot, r.storeId].join(' · '),
      detail: r.customerNotes || undefined,
      note: r.customerVisibleMessage ?? undefined,
      status: r.status,
      createdAt: r.createdAt,
      actions: frameTransitions[r.status],
    }));
  }
  if (kind === 'repairs') {
    const { repairs } = await careApi.staffListRepairs();
    return repairs
      .filter((r) => matchesStoreFilter(r.storeId, storeFilter))
      .map((r) => ({
        id: r.id,
        label: `${r.reference} · SPEXSY ${r.storeId === 'mallathalli' ? 'Mallathalli' : 'Kengeri'}`,
        detail: r.issueDescription,
        note: r.staffNote,
        estimatePaise: r.estimatePaise,
        status: r.status,
        createdAt: r.createdAt,
        actions: repairTransitions[r.status],
      }));
  }
  const { prescriptions } = await careApi.staffListPrescriptions(storeFilter);
  return prescriptions.map((r) => ({
    id: r.id,
    label: `RX-${r.id.slice(0, 8).toUpperCase()} · ${r.createdAt.slice(0, 10)}`,
    detail: formatRx(r),
    note: r.reviewNote,
    status: r.status,
    createdAt: r.createdAt,
    actions: rxTransitions[r.status],
  }));
}

export function StaffQueue({ kind, storeFilter }: { kind: Kind; storeFilter: string }) {
  const [rows, setRows] = useState<QueueRow[]>();
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [estimateInrById, setEstimateInrById] = useState<Record<string, string>>({});
  const [revision, refresh] = useState(0);

  const reload = useCallback(() => refresh((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setRows(undefined);
    setError('');
    void loadQueue(kind, storeFilter)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load records.');
      });
    return () => {
      active = false;
    };
  }, [kind, storeFilter, revision]);

  const statuses = useMemo(() => {
    const set = new Set((rows ?? []).map((r) => r.status));
    return ['ALL', ...Array.from(set)];
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return (rows ?? []).filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.label.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        (row.detail ?? '').toLowerCase().includes(q) ||
        (row.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, searchTerm, statusFilter]);

  async function handleAction(row: QueueRow, nextStatus: string) {
    if (busyId) return;
    if (!window.confirm(`Update status of ${row.label} to ${nextStatus.replaceAll('_', ' ')}?`)) return;
    setBusyId(row.id);
    setError('');
    setSuccessMsg('');
    try {
      if (kind === 'frames') {
        await frameRequestApi.staffUpdateStatus(
          row.id,
          nextStatus as FrameRequestStatus,
          noteById[row.id]?.trim() || undefined
        );
      } else if (kind === 'prescriptions') {
        await careApi.staffReviewPrescription(row.id, {
          status: nextStatus as CustomerPrescription['status'],
          reviewNote: noteById[row.id]?.trim() || undefined,
        });
      } else {
        const rawEstimate = estimateInrById[row.id]?.trim();
        let estimatePaise: number | undefined;
        if (rawEstimate) {
          const parsed = Number(rawEstimate);
          if (!Number.isFinite(parsed) || parsed < 0) {
            setError('Estimate amount must be a valid non-negative INR number.');
            setBusyId(null);
            return;
          }
          estimatePaise = Math.round(parsed * 100);
        }
        await careApi.staffUpdateRepair(row.id, {
          status: nextStatus as RepairRequest['status'],
          estimatePaise,
        });
      }
      setSuccessMsg(`Updated status to ${nextStatus.replaceAll('_', ' ')}.`);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update unconfirmed. Refresh before retrying.');
    } finally {
      setBusyId(null);
    }
  }

  const headings: Record<Kind, string> = {
    frames: 'Frame Requests',
    repairs: 'Repairs Workshop',
    prescriptions: 'Prescription Reviews (' + (storeFilter === 'all' ? 'All Studios' : storeFilter === 'spexsy-kengeri' ? 'Kengeri' : 'Mallathalli') + ')',
  };

  return (
    <section className={panel}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#151515]">{headings[kind]}</h2>
          <p className="text-xs text-[#52524E]">
            Live server-persisted workflow ({filteredRows.length} of {rows?.length ?? 0} records).
          </p>
        </div>
        <button
          type="button"
          className={`${control} font-semibold hover:bg-[#F8F6EF] cursor-pointer`}
          disabled={Boolean(busyId)}
          onClick={reload}
        >
          Refresh
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="search"
          aria-label={`Search ${headings[kind]}`}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search reference, details, notes..."
          className={`${control} flex-1`}
        />
        <select
          aria-label={`Filter ${headings[kind]} by status`}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={control}
        >
          {statuses.map((st) => (
            <option key={st} value={st}>
              {st === 'ALL' ? 'All Statuses' : st.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {successMsg && (
        <p className="text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3 py-2">
          {successMsg}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {!rows && !error ? (
        <p className="text-xs text-[#52524E]">Loading records…</p>
      ) : filteredRows.length === 0 ? (
        <p className="text-xs text-[#52524E] py-4 border-t border-[#E4E0D5]">No records found.</p>
      ) : (
        <div className="space-y-3">
          {filteredRows.map((row) => (
            <article key={row.id} className="space-y-2.5 border border-[#E4E0D5] bg-[#F8F6EF] rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-sm text-[#151515] break-words">{row.label}</h3>
                  {row.detail && <p className="text-xs text-[#52524E] mt-0.5 break-words">{row.detail}</p>}
                  {typeof row.estimatePaise === 'number' && (
                    <p className="text-xs font-semibold text-[#3448F5] mt-0.5">
                      Estimate: ₹{Math.round(row.estimatePaise / 100)}
                    </p>
                  )}
                  {row.note && (
                    <p className="text-[11px] text-[#52524E] mt-1">
                      Note: <span className="text-[#151515]">{row.note}</span>
                    </p>
                  )}
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                  {row.status}
                </span>
              </div>

              {(kind === 'frames' || kind === 'prescriptions') && row.actions && row.actions.length > 0 && (
                <input
                  type="text"
                  aria-label={`Staff note for ${row.label}`}
                  value={noteById[row.id] ?? ''}
                  onChange={(e) => setNoteById((prev) => ({ ...prev, [row.id]: e.target.value }))}
                  placeholder={kind === 'prescriptions' ? 'Optional clinical review note' : 'Optional customer message'}
                  className={`${control} w-full`}
                />
              )}

              {kind === 'repairs' && row.actions && row.actions.length > 0 && (
                <input
                  type="number"
                  min={0}
                  aria-label={`Repair estimate INR for ${row.label}`}
                  value={estimateInrById[row.id] ?? ''}
                  onChange={(e) => setEstimateInrById((prev) => ({ ...prev, [row.id]: e.target.value }))}
                  placeholder="Optional repair estimate (₹)"
                  className={`${control} w-48`}
                />
              )}

              {row.actions && row.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {row.actions.map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={`${control} font-semibold hover:bg-[#D7F542] cursor-pointer disabled:opacity-50`}
                      disabled={busyId === row.id}
                      onClick={() => void handleAction(row, status)}
                    >
                      {status.replaceAll('_', ' ')}
                    </button>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
