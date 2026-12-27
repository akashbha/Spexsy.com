import { useEffect, useState } from 'react';
import type { AvailabilitySlotItem } from '../../shared/contracts/api';
import type { FrameRequestStatus } from '../../shared/contracts/frameRequests';
import { appointmentApi } from '../services/appointmentApi';
import { careApi } from '../services/careApi';
import { frameRequestApi } from '../services/frameRequestApi';
import { spexsyApi } from '../services/spexsyApi';

const panel = 'bg-white rounded-2xl p-6 space-y-4';
const control = 'border rounded-xl px-3 py-2 text-sm';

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
    <h2 className="text-xl font-bold">Studio availability</h2>
    <p>Booking times in IST. Calendar settings are read-only.</p>
    <div className="flex flex-wrap gap-3">
      <select className={control} aria-label="Studio" value={store} onChange={e => setStore(e.target.value)}>
        {stores.map(id => <option key={id}>{id}</option>)}
      </select>
      <input className={control} aria-label="Booking date" type="date" min={today} value={date} onChange={e => setDate(e.target.value)} />
      <button className={control} onClick={() => refresh(n => n + 1)}>Refresh</button>
    </div>
    <div aria-live="polite" className="grid sm:grid-cols-2 gap-2">
      {!store ? 'No studio assigned.' : !date || date < today ? 'Select today or a future date.' :
        error ? 'Availability could not be loaded.' : !slots ? 'Loading availability…' :
        !slots.length ? 'No times listed.' : slots.map(slot =>
          <p className={control} key={slot.timeSlot}>{slot.timeSlot} · {slot.available ? slot.remainingCapacity + ' available' : 'Unavailable'}</p>)}
    </div>
  </div>;
}

const transitions: Partial<Record<FrameRequestStatus, FrameRequestStatus[]>> = {
  RECEIVED: ['UNDER_REVIEW', 'AVAILABLE_AT_STORE', 'UNAVAILABLE', 'CANCELLED'],
  UNDER_REVIEW: ['AVAILABLE_AT_STORE', 'CUSTOMER_CONTACTED', 'UNAVAILABLE', 'CANCELLED'],
  AVAILABLE_AT_STORE: ['CUSTOMER_CONTACTED', 'COMPLETED', 'UNAVAILABLE', 'CANCELLED'],
  CUSTOMER_CONTACTED: ['COMPLETED', 'AVAILABLE_AT_STORE', 'UNAVAILABLE', 'CANCELLED'],
};

type Row = { id: string; label: string; status: string; actions?: FrameRequestStatus[] };
type Kind = 'frames' | 'repairs' | 'prescriptions';

async function loadQueue(kind: Kind, storeFilter: string): Promise<Row[]> {
  if (kind === 'frames') {
    const { requests } = await frameRequestApi.staffListRequests({ storeId: storeFilter });
    return requests.map(r => ({
      id: r.id, label: [r.referenceCode, r.productNameSnapshot, r.colorNameSnapshot, r.storeId].join(' · '),
      status: r.status, actions: transitions[r.status],
    }));
  }
  if (kind === 'repairs') {
    const { repairs } = await careApi.staffListRepairs();
    return repairs.filter(r => storeFilter === 'all' || 'spexsy-' + r.storeId === storeFilter)
      .map(r => ({ id: r.id, label: r.reference + ' · ' + r.storeId, status: r.status }));
  }
  const { prescriptions } = await careApi.staffListPrescriptions();
  return prescriptions.map(r => ({ id: r.id, label: r.createdAt.slice(0, 10), status: r.status }));
}

export function StaffQueue({ kind, storeFilter }: { kind: Kind; storeFilter: string }) {
  const [rows, setRows] = useState<Row[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    setRows(undefined);
    setError('');
    void loadQueue(kind, storeFilter).then(data => { if (active) setRows(data); })
      .catch(() => { if (active) setError('Could not load records.'); });
    return () => { active = false; };
  }, [kind, storeFilter, revision]);

  async function update(id: string, status: FrameRequestStatus) {
    if (busy || !window.confirm('Change this frame request to ' + status + '?')) return;
    setBusy(true);
    try {
      await frameRequestApi.staffUpdateStatus(id, status);
      refresh(n => n + 1);
    } catch {
      setError('Update unconfirmed. Refresh before retrying.');
    } finally {
      setBusy(false);
    }
  }

  return <section className={panel}>
    <h2 className="text-xl font-bold">{{ frames: 'Frame requests', repairs: 'Repair status', prescriptions: 'Prescription status (all studios)' }[kind]}</h2>
    <button className={control} disabled={busy} onClick={() => refresh(n => n + 1)}>Refresh</button>
    {error ? <p role="alert">{error}</p> : !rows ? <p>Loading records…</p> : !rows.length ? <p>No records found.</p> :
      rows.map(row => <article key={row.id} className="space-y-2 border-t pt-3">
        <h3 className="font-bold break-words">{row.label}</h3>
        <p>{row.status}</p>
        <div className="flex flex-wrap gap-2">{row.actions?.map(status =>
          <button key={status} className={control} disabled={busy} onClick={() => void update(row.id, status)}>{status.replaceAll('_', ' ')}</button>)}</div>
      </article>)}
  </section>;
}
