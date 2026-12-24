import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Calendar, CheckCircle2, Info, Lock, Plus } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';

export function RemindersPage() {

  const { customer, studios } = useSpexsy();
  const {
    reminders,
    addReminder,
    toggleReminderEnabled,
    updateReminderChannel,
  } = usePlatform();

  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState('2027-06-15');
  const [storeId, setStoreId] = useState(studios[0]?.id || 'spexsy-kengeri');
  const [channel, setChannel] = useState<'SMS' | 'Email' | 'Both'>('Both');
  const [consent, setConsent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayIso = new Date().toISOString().split('T')[0];

  if (!customer.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen py-16">
        <div className="max-w-lg mx-auto px-5">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-8 text-center space-y-4">
            <Lock className="w-8 h-8 text-[#3448F5] mx-auto" />
            <h1 className="font-display text-2xl font-bold text-[#151515]">
              Sign in to Manage Eye-Care Reminders
            </h1>
            <p className="text-xs text-[#52524E] leading-relaxed">
              Personal checkup reminders and notification channels are saved to your member profile. Sign in to set up custom dates, or book a studio visit directly.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link
                to="/account?redirect=/reminders"
                className="inline-flex min-h-[44px] items-center px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
              >
                Sign In to Continue
              </Link>
              <Link
                to="/book"
                className="inline-flex min-h-[44px] items-center px-5 py-3 rounded-xl bg-[#151515] text-[#F8F6EF] text-xs font-bold"
              >
                Book Checkup Instead
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (title.trim().length < 3) {
      setErrorMsg('Please enter a short reminder label.');
      return;
    }
    if (dateIso <= todayIso) {
      setErrorMsg('Please choose a future reminder date.');
      return;
    }
    if (!consent) {
      setErrorMsg('Explicit opt-in consent is required to schedule reminders.');
      return;
    }
    const store = studios.find((s) => s.id === storeId) || studios[0];
    const formatted = new Date(`${dateIso}T00:00:00`).toLocaleDateString(
      'en-IN',
      { day: '2-digit', month: 'short', year: 'numeric' }
    );
    addReminder({
      title: title.trim(),
      scheduledDateIso: dateIso,
      scheduledDateLabel: `${formatted} (Customer-selected)`,
      storeId: store.id,
      storeName: store.name,
      channel,
      enabled: true,
      consentGiven: true,
    });
    setTitle('');
    setConsent(false);
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              RETURN · EYE-CARE CHECK REMINDERS
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.5rem)] font-bold tracking-tight text-[#151515]">
              Stay on top of studio visits on your own schedule.
            </h1>
            <p className="mt-2 text-sm text-[#52524E] leading-relaxed">
              Choose the personal dates and notification channels that suit you. All reminders are strictly opt-in and can be paused at any time.
            </p>
          </div>
          <Link
            to="/book"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold self-start"
          >
            <Calendar className="w-4 h-4" />
            Book an Appointment Now
          </Link>
        </div>

        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-4 flex items-start gap-3 text-xs text-[#52524E]">
          <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Reminder dates are chosen strictly by you (or as advised personally by your optometrist). SPEXSY does not auto-prescribe clinical checkup intervals.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Create Reminder Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#3448F5]" />
              Add Consent-Based Reminder
            </h2>

            <div>
              <label htmlFor="rem-title" className="block text-xs font-bold mb-1">
                Reminder Title *
              </label>
              <input
                id="rem-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Check frame alignment & lens comfort"
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
              />
            </div>

            <div>
              <label htmlFor="rem-date" className="block text-xs font-bold mb-1">
                Preferred Reminder Date *
              </label>
              <input
                id="rem-date"
                type="date"
                min={todayIso}
                required
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="rem-store" className="block text-xs font-bold mb-1">
                  Studio Branch
                </label>
                <select
                  id="rem-store"
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                >
                  {studios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.locality}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rem-channel" className="block text-xs font-bold mb-1">
                  Channel
                </label>
                <select
                  id="rem-channel"
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as 'SMS' | 'Email' | 'Both')
                  }
                  className="w-full px-3 py-2.5 text-xs bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                >
                  <option value="Both">SMS &amp; Email</option>
                  <option value="SMS">SMS Only</option>
                  <option value="Email">Email Only</option>
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#52524E] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#3448F5] w-4 h-4"
              />
              <span>
                I opt in to receive this reminder via my chosen channel and understand I can disable it anytime.
              </span>
            </label>

            {errorMsg && (
              <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors cursor-pointer"
            >
              Save Reminder Preference
            </button>
          </form>

          {/* Reminder List & Preferences */}
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#FF794A]" />
              Scheduled &amp; Past Reminders ({reminders.length})
            </h2>

            {reminders.map((rem) => (
              <div
                key={rem.id}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#3448F5]">
                      {rem.scheduledDateLabel}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#151515] mt-0.5">
                      {rem.title}
                    </h3>
                    <p className="text-xs text-[#52524E] mt-0.5">{rem.storeName}</p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold ${
                      rem.status === 'Upcoming'
                        ? 'bg-[#D7F542] text-[#151515]'
                        : rem.status === 'Sent (Demo)'
                          ? 'bg-[#DCD2FF] text-[#151515]'
                          : 'bg-[#ECE9DF] text-[#52524E]'
                    }`}
                  >
                    {rem.status}
                  </span>
                </div>

                <div className="pt-3 border-t border-[#F2EFE7] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[#52524E]">Channel:</span>
                    {(['SMS', 'Email', 'Both'] as const).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => updateReminderChannel(rem.id, ch)}
                        className={`px-2.5 py-1 rounded-md font-bold border cursor-pointer ${
                          rem.channel === ch
                            ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                            : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-[#52524E]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#3448F5]" />
                      Consent recorded
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleReminderEnabled(rem.id)}
                      className="font-bold text-[#3448F5] hover:underline cursor-pointer"
                    >
                      {rem.enabled ? 'Pause Reminder' : 'Enable Reminder'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
