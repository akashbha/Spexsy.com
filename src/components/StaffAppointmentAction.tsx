import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { StaffAppointment } from '../../shared/contracts/appointments';
import { appointmentApi } from '../services/appointmentApi';
import { spexsyApi } from '../services/spexsyApi';

export type AppointmentAction = { appointment: StaffAppointment; kind: 'proposal' | 'cancel' };

const inputStyle = 'mt-2 block w-full rounded-xl border border-[#C8C5BD] bg-white p-3 text-sm';

export function StaffAppointmentAction({
  action, onClose, onSaved,
}: {
  action: AppointmentAction;
  onClose: () => void;
  onSaved: (updated: StaffAppointment) => void;
}) {
  const { appointment: apt, kind } = action;
  const proposing = kind === 'proposal';
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const [date, setDate] = useState(apt.dateIst >= today ? apt.dateIst : today);
  const [slots, setSlots] = useState<string[]>();
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (!proposing || !date || date < today) return;
    let active = true;
    async function load() {
      const slug = apt.storeSlug || (await spexsyApi.fetchStores()).find(s => s.id === apt.storeId)?.slug;
      if (!slug) throw new Error('Studio unavailable.');
      const result = await appointmentApi.getStoreAvailability(slug, date, apt.serviceId);
      if (result.storeId !== apt.storeId || result.dateIst !== date) throw new Error('Availability mismatch.');
      if (active) {
        setSlots(result.slots
          .filter(s => s.available && s.remainingCapacity > 0 &&
            (date !== apt.dateIst || s.timeSlot !== apt.timeSlot))
          .map(s => s.timeSlot));
      }
    }
    void load().catch(() => {
      if (active) setError('Could not load availability. Try refreshing the times.');
    });
    return () => { active = false; };
  }, [apt, date, proposing, revision, today]);

  const valid = proposing ? date >= today && slots?.includes(time) : !!reason.trim();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError('');
    try {
      const result = proposing
        ? await appointmentApi.proposeReschedule(apt.id, { proposedDateIst: date, proposedTimeSlot: time })
        : await appointmentApi.cancelStaffAppointment(apt.id, reason.trim());
      onSaved(result.appointment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this appointment.');
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="staff-action-title"
      onCancel={event => { event.preventDefault(); if (!submitting.current) onClose(); }}
      className="fixed inset-0 m-auto w-[min(92vw,28rem)] rounded-2xl bg-white p-0 text-[#151515] backdrop:bg-black/50">
      <form onSubmit={submit} className="space-y-4 p-6 text-sm">
        <h3 id="staff-action-title" className="font-display text-xl font-bold">
          {proposing ? 'Propose reschedule' : 'Cancel appointment'}
        </h3>
        <p>{apt.reference} · {apt.storeName}<br />{apt.dateIst} · {apt.timeSlot} IST</p>
        {proposing ? (
          <>
            <p>The customer must accept the proposed time before it is confirmed.</p>
            <label className="block">Proposed date (IST)
              <input type="date" required min={today} value={date} disabled={saving} className={inputStyle}
                onChange={e => { setDate(e.target.value); setSlots(undefined); setTime(''); setError(''); }} />
            </label>
            <label className="block">Available time (IST)
              <select required disabled={saving || !slots?.length} className={inputStyle}
                value={time} onChange={e => setTime(e.target.value)}>
                <option value="">{!date || date < today ? 'Select a valid date' :
                  !slots ? (error ? 'Times unavailable' : 'Loading times…') :
                  slots.length ? 'Choose a time' : 'No other times available'}</option>
                {slots?.map(slot => <option key={slot} value={slot}>{slot}</option>)}
              </select>
            </label>
            <button type="button" className="text-[#3448F5] underline" disabled={saving || !date || date < today}
              onClick={() => { setSlots(undefined); setTime(''); setError(''); setRevision(n => n + 1); }}>
              Refresh times
            </button>
          </>
        ) : (
          <>
            <p>This cancels the booking and releases the time slot. This action cannot be undone.</p>
            <label className="block">Cancellation reason
              <textarea required maxLength={500} className={inputStyle} value={reason}
                disabled={saving} onChange={e => setReason(e.target.value)} />
            </label>
          </>
        )}
        {error && <p role="alert" className="text-red-800">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border px-4 py-3">Back</button>
          <button type="submit" disabled={saving || !valid}
            className={`rounded-xl px-4 py-3 font-semibold text-white disabled:opacity-50 ${proposing ? 'bg-[#3448F5]' : 'bg-red-800'}`}>
            {saving ? 'Saving…' : proposing ? 'Send proposal' : 'Confirm cancellation'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
