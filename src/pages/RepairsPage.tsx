import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Search,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { TrackedRepair } from '../types/platform';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { REPAIR_STAGE_ORDER, repairAdapter } from '../services/spexsyPlatformAdapter';
import { SpexsyLogo } from '../components/SpexsyLogo';

export function RepairsPage() {

  const { customer } = useSpexsy();
  const { trackedRepairs } = usePlatform();

  const [refInput, setRefInput] = useState('');
  const [mobileVerify, setMobileVerify] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [activeRepair, setActiveRepair] = useState<TrackedRepair | null>(
    customer.signedIn ? trackedRepairs[0] || null : null
  );

  useEffect(() => {
    if (!customer.signedIn) {
      setActiveRepair(null);
      return;
    }
    if (!activeRepair && trackedRepairs.length > 0) {
      setActiveRepair(trackedRepairs[0]);
      setRefInput((prev) => prev || trackedRepairs[0].referenceCode);
    }
  }, [customer.signedIn, activeRepair, trackedRepairs]);

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    const result = repairAdapter.lookupAuthorisedRepair(
      trackedRepairs,
      refInput,
      customer.signedIn && customer.customerId ? customer.customerId : null,
      mobileVerify
    );
    if (!result.repair) {
      setLookupError(result.reason || 'Repair record could not be verified.');
      setActiveRepair(null);
      return;
    }
    setActiveRepair(result.repair);
  };

  // Sync live updates from Staff Dashboard if activeRepair is selected
  const syncedRepair = activeRepair
    ? trackedRepairs.find((r) => r.id === activeRepair.id) || activeRepair
    : null;

  const activeStageIndex = syncedRepair
    ? REPAIR_STAGE_ORDER.indexOf(syncedRepair.status)
    : -1;

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                RETURN · REPAIR STATUS CHECKER
              </p>
            </div>
            <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.5rem)] font-bold tracking-tight text-[#151515]">
              Track Your Eyewear Repair
            </h1>
            <p className="mt-2 text-sm text-[#52524E] leading-relaxed">
              Follow real-time workshop milestones from our Bengaluru studios. Access is limited to authorised customers with their repair reference code.
            </p>
          </div>
          <Link
            to="/book?service=eyewear-repair"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold self-start"
          >
            <Wrench className="w-4 h-4" />
            Book an Eyewear Repair
          </Link>
        </div>

        {/* Authorised Reference Lookup Bar */}
        <form
          onSubmit={handleLookup}
          className="bg-white border border-[#E4E0D5] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-5">
            <label htmlFor="rep-ref" className="block text-xs font-bold mb-1.5">
              Repair Reference Code *
            </label>
            <input
              id="rep-ref"
              name="reference"
              type="text"
              autoCapitalize="characters"
              autoComplete="off"
              value={refInput}
              onChange={(e) => setRefInput(e.target.value)}
              placeholder="Enter slip reference code"
              className="spexsy-input w-full px-3.5 py-2.5 text-sm font-mono"
            />
          </div>

          {!customer.signedIn && (
            <div className="md:col-span-4">
              <label htmlFor="rep-mob" className="block text-xs font-bold mb-1.5">
                Registered Mobile (Verification) *
              </label>
              <input
                id="rep-mob"
                name="tel"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={mobileVerify}
                onChange={(e) => setMobileVerify(e.target.value)}
                placeholder="Last 4+ digits of registered phone"
                className="spexsy-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div className={customer.signedIn ? 'md:col-span-7 flex flex-wrap items-center gap-3' : 'md:col-span-3'}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold cursor-pointer transition-colors active:scale-[0.98]"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              Check Status
            </button>

            {customer.signedIn && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[#52524E]">Your tickets:</span>
                {trackedRepairs.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setRefInput(r.referenceCode);
                      setActiveRepair(r);
                      setLookupError(null);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                      syncedRepair?.id === r.id
                        ? 'bg-[#D7F542] text-[#151515] border-[#151515]'
                        : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {r.referenceCode}
                  </button>
                ))}
              </div>
            )}
          </div>

          {lookupError && (
            <p
              role="alert"
              className="md:col-span-12 text-xs font-semibold text-[#DC2626] flex items-center gap-1.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              {lookupError}
            </p>
          )}
        </form>

        {/* Active Repair Progress Card */}
        {syncedRepair ? (
          <motion.div
            key={syncedRepair.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-9 space-y-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E4E0D5]">
              <div>
                <p className="font-mono text-xs font-bold text-[#3448F5]">
                  {syncedRepair.referenceCode} · WORKSHOP STATUS
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                  {syncedRepair.frameModel}
                </h2>
                <p className="text-sm text-[#52524E] mt-1">
                  {syncedRepair.issueDescription}
                </p>
              </div>
              <div className="text-left sm:text-right space-y-1">
                <span className="inline-block px-3.5 py-1.5 rounded-xl bg-[#D7F542] text-[#151515] font-mono text-xs font-bold">
                  {syncedRepair.status}
                </span>
                <p className="text-[11px] text-[#52524E] flex items-center sm:justify-end gap-1">
                  <Clock className="w-4 h-4" />
                  Last updated: {syncedRepair.lastUpdated}
                </p>
              </div>
            </div>

            {/* Canonical 5-Stage Animated Progress Bar */}
            <div>
              <p className="text-xs font-bold text-[#151515] mb-4">
                Repair Progress Timeline
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {REPAIR_STAGE_ORDER.map((stage, idx) => {
                  const done = idx <= activeStageIndex;
                  const current = idx === activeStageIndex;
                  return (
                    <div
                      key={stage}
                      className={`p-4 rounded-xl border transition-all ${
                        current
                          ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                          : done
                            ? 'bg-[#D7F542]/30 text-[#151515] border-[#151515]/20'
                            : 'bg-[#F8F6EF] text-[#52524E]/60 border-[#E4E0D5]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono text-[10px] font-bold">
                          0{idx + 1}
                        </span>
                        {done && (
                          <CheckCircle2
                            className={`w-4 h-4 ${
                              current ? 'text-[#D7F542]' : 'text-[#151515]'
                            }`}
                          />
                        )}
                      </div>
                      <p className="font-display text-sm font-bold">{stage}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Staff Update & Collection Instructions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2">
                <p className="text-xs font-bold text-[#151515]">
                  Latest Workshop Update
                </p>
                <p className="text-sm text-[#151515] leading-relaxed">
                  {syncedRepair.staffNote}
                </p>
                <p className="text-xs text-[#52524E] flex items-center gap-1.5 pt-2">
                  <MapPin className="w-4 h-4 text-[#FF794A]" />
                  {syncedRepair.storeName}
                </p>
              </div>

              {syncedRepair.collectionInstructions ? (
                <div className="p-5 rounded-xl bg-[#D7F542]/35 border border-[#151515]/20 space-y-2">
                  <p className="font-mono text-xs font-bold text-[#151515]">
                    COLLECTION INSTRUCTIONS
                  </p>
                  <p className="text-sm text-[#151515] leading-relaxed">
                    {syncedRepair.collectionInstructions}
                  </p>
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-[#DCD2FF]/35 border border-[#3448F5]/20 space-y-2">
                  <p className="font-mono text-xs font-bold text-[#3448F5]">
                    IN PROGRESS
                  </p>
                  <p className="text-xs text-[#151515] leading-relaxed">
                    Collection instructions will appear here once studio staff mark your frame <strong>Ready for Pickup</strong>. For urgent questions, contact Kengeri or Mallathalli directly.
                  </p>
                </div>
              )}
            </div>

            {/* Detailed Audit Timeline */}
            <div className="space-y-3 pt-4 border-t border-[#E4E0D5]">
              <p className="text-xs font-bold text-[#151515]">Workshop Activity Log</p>
              <ol className="space-y-2.5">
                {syncedRepair.timeline.map((entry, idx) => (
                  <li
                    key={`${entry.stage}-${idx}`}
                    className="p-3.5 rounded-xl bg-[#F8F6EF] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#151515]">{entry.stage}</span>
                      <span className="text-[#52524E]"> — {entry.note}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#52524E] shrink-0">
                      {entry.timestamp} · {entry.updatedBy}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </motion.div>
        ) : (
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-10 text-center space-y-3">
            <SpexsyLogo variant="icon" theme="light" size="md" className="opacity-25 mx-auto items-center" />
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#52524E]">
              <Lock className="w-4 h-4" />
              AUTHORISED LOOKUP
            </div>
            <p className="font-display text-lg font-bold text-[#151515]">
              {customer.signedIn ? 'No repair selected' : 'Authorised Repair Access'}
            </p>
            <p className="text-xs text-[#52524E] max-w-md mx-auto leading-relaxed">
              {customer.signedIn
                ? 'Enter your repair reference above or contact your studio if a ticket is missing.'
                : 'Enter your repair reference and the last four digits of your registered mobile number, or sign in to see your tickets.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {!customer.signedIn && <Link
                to="/account?redirect=/repairs"
                className="inline-flex min-h-[44px] items-center px-5 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
              >
                Sign In to Account
              </Link>}
              <Link
                to="/stores"
                className="inline-flex min-h-[44px] items-center px-5 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-[#151515] text-xs font-bold"
              >
                Contact Kengeri / Mallathalli
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
