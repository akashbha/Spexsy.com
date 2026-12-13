import { FormEvent, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  FileText,
  Gift,
  Glasses,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquareHeart,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { AppointmentStatus } from '../types/spexsy';
import { ReferralStatus, RepairStage, StaffSession } from '../types/platform';
import { DEFAULT_TIME_SLOTS, getUpcomingDates } from '../data/storesData';
import { REPAIR_STAGE_ORDER } from '../services/spexsyPlatformAdapter';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { SpexsyLogo } from '../components/SpexsyLogo';
import {
  StaffAnalyticsModule,
  StaffContactLensRequestsModule,
  StaffFrameRequestsModule,
  StaffVouchersAndCoinsModule,
} from '../components/StaffLoyaltyAndRequestsPanels';

type StaffModuleId =
  | 'overview'
  | 'vouchers_coins'
  | 'frame_requests'
  | 'contact_lenses'
  | 'analytics'
  | 'appointments'
  | 'slots'
  | 'prescriptions'
  | 'repairs'
  | 'customers'
  | 'rewards'
  | 'referrals'
  | 'feedback'
  | 'operations';

const STAFF_MODULES: {
  id: StaffModuleId;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: '01 Overview & Visits', icon: LayoutDashboard },
  { id: 'vouchers_coins', label: '02 Vouchers & Coins', icon: Coins },
  { id: 'frame_requests', label: '03 Frame Requests', icon: Glasses },
  { id: 'contact_lenses', label: '04 Contact Lenses', icon: Eye },
  { id: 'analytics', label: '05 Loyalty Analytics', icon: BarChart3 },
  { id: 'appointments', label: '06 Appointments', icon: Calendar },
  { id: 'slots', label: '07 Slot Calendar', icon: Clock },
  { id: 'prescriptions', label: '08 Prescriptions', icon: FileText },
  { id: 'repairs', label: '09 Repairs Workshop', icon: Wrench },
  { id: 'customers', label: '10 Customers & Purchases', icon: UserCheck },
  { id: 'rewards', label: '11 Birthday Privileges', icon: Gift },
  { id: 'referrals', label: '12 Referrals', icon: Users },
  { id: 'feedback', label: '13 Feedback & Callbacks', icon: MessageSquareHeart },
  { id: 'operations', label: '14 Reminders, Stores & Audit', icon: Store },
];

export function DashboardPage() {
  usePageMeta(
    'Store Operations Dashboard — SPEXSY Bengaluru Staff Portal',
    'Unified 10-module staff operations dashboard for SPEXSY Kengeri and Mallathalli covering appointments, visit verification, prescriptions, repairs, rewards, referrals, feedback, and audit trails.'
  );

  const {
    appointments,
    updateAppointmentStatus,
    studios,
    updateStudioMeta,
    services,
    toggleServiceActive,
    getSlotState,
    toggleSlotDisabled,
    enquiries,
    markEnquiryReplied,
    customer,
  } = useSpexsy();

  const {
    staffSession,
    signInDemoStaff,
    signOutDemoStaff,
    prescriptions,
    staffReviewPrescription,
    membership,
    staffVerifyVisit,
    staffVerifyPurchase,
    staffRedeemReward,
    referrals,
    staffUpdateReferralStatus,
    trackedRepairs,
    staffUpdateTrackedRepair,
    feedbackList,
    staffResolveCallback,
    reminders,
    staffMarkReminderSent,
    auditLog,
  } = usePlatform();

  // Demo staff sign-in gate form
  const [loginName, setLoginName] = useState('Priya Nair (Demo Staff)');
  const [loginRole, setLoginRole] =
    useState<StaffSession['role']>('Store Manager');
  const [loginStore, setLoginStore] =
    useState<StaffSession['assignedStoreId']>('all');

  // Dashboard filters & UI state
  const [activeModule, setActiveModule] = useState<StaffModuleId>('overview');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 150);
  const [aptStatusFilter, setAptStatusFilter] = useState<
    'All' | AppointmentStatus
  >('All');

  // Slot calendar state
  const dates = getUpcomingDates(7);
  const [slotStoreId, setSlotStoreId] = useState(
    studios[0]?.id || 'spexsy-kengeri'
  );
  const [slotDateIso, setSlotDateIso] = useState(dates[0]?.iso || '');

  // Action inputs
  const [rxReviewNotes, setRxReviewNotes] = useState<Record<string, string>>({});
  const [repairNotes, setRepairNotes] = useState<Record<string, string>>({});
  const [purchaseStoreId, setPurchaseStoreId] = useState(
    studios[0]?.id || 'spexsy-kengeri'
  );
  const [purchaseSummary, setPurchaseSummary] = useState(
    'Prescription eyeglasses + multi-coat lens order verified at billing desk'
  );

  const handleStaffLogin = (e: FormEvent) => {
    e.preventDefault();
    signInDemoStaff(loginName, loginRole, loginStore);
    setStoreFilter(loginStore);
  };

  if (!staffSession.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen py-14 lg:py-20">
        <div className="max-w-lg mx-auto px-5">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-7 sm:p-9 space-y-6 shadow-sm">
            <div className="space-y-3">
              <SpexsyLogo variant="horizontal" theme="light" size="sm" />
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#151515] text-[#D7F542] font-mono text-[11px] font-bold">
                <Lock className="w-3.5 h-3.5" />
                STAFF AUTHENTICATION GATE (DEMO)
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                SPEXSY Store Operations Dashboard
              </h1>
              <p className="text-xs text-[#52524E] leading-relaxed">
                Protected staff workspace for Bengaluru Kengeri &amp; Mallathalli operations. In production, this route authenticates against server-verified JWT (jose) + bcryptjs credentials with strict store RBAC.
              </p>
            </div>

            <form onSubmit={handleStaffLogin} className="space-y-4">
              <div>
                <label htmlFor="st-name" className="block text-xs font-bold mb-1">
                  Staff Operator Name (Preview)
                </label>
                <input
                  id="st-name"
                  type="text"
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="st-role" className="block text-xs font-bold mb-1">
                    Role
                  </label>
                  <select
                    id="st-role"
                    value={loginRole}
                    onChange={(e) =>
                      setLoginRole(e.target.value as StaffSession['role'])
                    }
                    className="w-full px-3 py-2.5 text-xs bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                  >
                    <option value="Store Manager">Store Manager</option>
                    <option value="Optometrist">Optometrist</option>
                    <option value="Workshop Specialist">Workshop Specialist</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="st-scope" className="block text-xs font-bold mb-1">
                    Branch Scope
                  </label>
                  <select
                    id="st-scope"
                    value={loginStore}
                    onChange={(e) =>
                      setLoginStore(
                        e.target.value as StaffSession['assignedStoreId']
                      )
                    }
                    className="w-full px-3 py-2.5 text-xs bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                  >
                    <option value="all">Both Bengaluru Studios</option>
                    <option value="spexsy-kengeri">SPEXSY Kengeri Only</option>
                    <option value="spexsy-mallathalli">SPEXSY Mallathalli Only</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] text-xs font-bold transition-colors cursor-pointer"
              >
                Enter Demo Staff Operations Session
              </button>
            </form>

            <div className="p-3.5 rounded-xl bg-[#FFF0E8] border border-[#FF794A]/30 text-[11px] text-[#151515] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
              <span>
                Preview session runs strictly in memory (never stored in localStorage) and does not represent production staff authentication.
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const q = debouncedSearchTerm.trim().toLowerCase();
  const matchStore = (id: string) => storeFilter === 'all' || id === storeFilter;

  const filteredAppointments = appointments.filter(
    (a) =>
      matchStore(a.storeId) &&
      (aptStatusFilter === 'All' || a.status === aptStatusFilter) &&
      (!q ||
        a.customerName.toLowerCase().includes(q) ||
        a.referenceCode.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q))
  );

  const filteredPrescriptions = prescriptions.filter(
    (rx) =>
      matchStore(rx.storeId) &&
      (!q ||
        rx.customerName.toLowerCase().includes(q) ||
        rx.referenceCode.toLowerCase().includes(q) ||
        rx.fileName.toLowerCase().includes(q))
  );

  const filteredRepairs = trackedRepairs.filter(
    (r) =>
      matchStore(r.storeId) &&
      (!q ||
        r.referenceCode.toLowerCase().includes(q) ||
        r.frameModel.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q))
  );

  const filteredFeedback = feedbackList.filter(
    (f) =>
      matchStore(f.storeId) &&
      (!q ||
        f.customerName.toLowerCase().includes(q) ||
        f.comment.toLowerCase().includes(q))
  );

  const pendingCallbacks = feedbackList.filter(
    (f) => f.callbackRequested && !f.callbackResolved
  ).length;

  return (
    <div className="bg-[#F4F2EB] min-h-screen py-8 lg:py-10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-6">
        {/* Top Operational Header Bar */}
        <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <SpexsyLogo variant="horizontal" theme="lime" size="xs" />
            <div>
              <p className="font-mono text-[11px] text-[#D7F542] font-bold">
                STORE OPERATIONS DASHBOARD · DEMO PREVIEW · 10 STAFF MODULES
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-0.5">
                Bengaluru Optical Operations
              </h1>
              <p className="text-xs text-white/65 mt-0.5">
                Operator: <strong className="text-white">{staffSession.staffName}</strong> ({staffSession.role})
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <select
              aria-label="Filter dashboard by Bengaluru branch"
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 text-xs font-bold bg-white/10 border border-white/20 rounded-xl text-[#F8F6EF]"
            >
              <option value="all" className="text-[#151515]">
                All Bengaluru Studios
              </option>
              {studios.map((s) => (
                <option key={s.id} value={s.id} className="text-[#151515]">
                  {s.name}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ref, guest, frame..."
                aria-label="Search operations records"
                className="w-full sm:w-56 pl-8 pr-3 py-2.5 sm:py-2 text-xs bg-white/10 border border-white/20 rounded-xl text-[#F8F6EF] placeholder:text-white/45"
              />
            </div>

            <button
              type="button"
              onClick={signOutDemoStaff}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Lock Session
            </button>
          </div>
        </div>

        {/* Operational KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Appointments', val: filteredAppointments.length },
            {
              label: 'Rx Awaiting Review',
              val: filteredPrescriptions.filter((p) => p.status === 'Submitted')
                .length,
            },
            {
              label: 'Active Repairs',
              val: filteredRepairs.filter((r) => r.status !== 'Collected').length,
            },
            { label: 'Verified Visits', val: membership.verifiedVisitsCount },
            { label: 'Open Callbacks', val: pendingCallbacks },
            { label: 'Audit Entries', val: auditLog.length },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white border border-[#E4E0D5] rounded-xl p-4"
            >
              <p className="text-[11px] font-semibold text-[#52524E]">
                {kpi.label}
              </p>
              <p className="font-mono text-2xl font-bold text-[#151515] mt-1 tabular-nums">
                {kpi.val}
              </p>
            </div>
          ))}
        </div>

        {/* Main 10-Module Sidebar + Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Module Sidebar */}
          <aside className="lg:col-span-3 bg-white border border-[#E4E0D5] rounded-2xl p-3 space-y-1">
            {STAFF_MODULES.map((mod) => {
              const Icon = mod.icon;
              const active = mod.id === activeModule;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-bold flex items-center gap-2.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#151515] text-[#D7F542]'
                      : 'text-[#151515] hover:bg-[#F8F6EF]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{mod.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Active Module Panel */}
          <section className="lg:col-span-9 space-y-6">
            {/* MODULE 01: OVERVIEW & IN-STORE VISIT VERIFICATION */}
            {activeModule === 'overview' && (
              <div className="space-y-5">
                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#151515]">
                        In-Store Visit Verification Queue
                      </h2>
                      <p className="text-xs text-[#52524E]">
                        Verify customer arrivals for eye checkups, styling, or repairs—connecting online bookings to studio visits.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#3448F5]">
                      <ShieldCheck className="w-4 h-4" />
                      Staff-Verified Only
                    </span>
                  </div>

                  <div className="divide-y divide-[#F2EFE7]">
                    {filteredAppointments.map((apt) => (
                      <div
                        key={apt.id}
                        className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#151515]">
                            {apt.customerName}{' '}
                            <span className="font-mono text-[#3448F5] ml-1">
                              {apt.referenceCode}
                            </span>
                          </p>
                          <p className="text-[#52524E]">
                            {apt.serviceName} · {apt.storeName} · {apt.dateLabel} at {apt.timeSlot}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-md bg-[#F8F6EF] border border-[#E4E0D5] font-mono font-bold">
                            {apt.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              updateAppointmentStatus(apt.id, 'Completed');
                              staffVerifyVisit(apt.referenceCode, apt.storeName);
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-bold cursor-pointer hover:bg-[#c8e733]"
                          >
                            Verify Visit Completed
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recent Audit Activity */}
                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#151515] flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#3448F5]" />
                    Recent Operations Audit Trail
                  </h3>
                  <div className="space-y-2">
                    {auditLog.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3 rounded-xl bg-[#F8F6EF] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <span>
                          <strong className="text-[#151515]">{entry.action}</strong>{' '}
                          <span className="font-mono text-[#3448F5]">
                            [{entry.targetRef}]
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[#52524E]">
                          {entry.actor} · {entry.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* MODULE 02: APPOINTMENTS MANAGEMENT */}
            {activeModule === 'appointments' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-bold">
                    Appointment Management ({filteredAppointments.length})
                  </h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setAptStatusFilter(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          aptStatusFilter === st
                            ? 'bg-[#3448F5] text-white border-[#3448F5]'
                            : 'bg-[#F8F6EF] border-[#E4E0D5] text-[#151515]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[720px] text-xs">
                    <thead>
                      <tr className="border-b border-[#E4E0D5] text-[#52524E]">
                        <th className="py-3 pr-3">Reference</th>
                        <th className="py-3 px-3">Customer</th>
                        <th className="py-3 px-3">Service &amp; Store</th>
                        <th className="py-3 px-3">Slot</th>
                        <th className="py-3 pl-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EFE7]">
                      {filteredAppointments.map((apt) => (
                        <tr key={apt.id}>
                          <td className="py-3.5 pr-3 font-mono font-bold text-[#3448F5]">
                            {apt.referenceCode}
                          </td>
                          <td className="py-3.5 px-3">
                            <p className="font-bold text-[#151515]">
                              {apt.customerName}
                            </p>
                            <p className="text-[#52524E]">{apt.mobileNumber}</p>
                          </td>
                          <td className="py-3.5 px-3">
                            <p className="font-semibold text-[#151515]">
                              {apt.serviceName}
                            </p>
                            <p className="text-[#52524E]">{apt.storeName}</p>
                          </td>
                          <td className="py-3.5 px-3 font-mono">
                            {apt.dateLabel} · {apt.timeSlot}
                          </td>
                          <td className="py-3.5 pl-3">
                            <select
                              aria-label={`Update status for ${apt.referenceCode}`}
                              value={apt.status}
                              onChange={(e) => {
                                const next = e.target.value as AppointmentStatus;
                                updateAppointmentStatus(apt.id, next);
                                if (next === 'Completed') {
                                  staffVerifyVisit(apt.referenceCode, apt.storeName);
                                }
                              }}
                              className="px-2.5 py-1.5 bg-[#F8F6EF] border border-[#E4E0D5] rounded-lg text-xs font-bold cursor-pointer"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* MODULE 03: TIME SLOT CALENDAR */}
            {activeModule === 'slots' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
                <h2 className="font-display text-xl font-bold">
                  Branch Time-Slot Availability
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={slotStoreId}
                    onChange={(e) => setSlotStoreId(e.target.value)}
                    className="px-3.5 py-2.5 text-xs font-bold bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                  >
                    {studios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex flex-wrap gap-1.5">
                    {dates.map((d) => (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => setSlotDateIso(d.iso)}
                        className={`px-3 py-2 rounded-lg text-xs font-mono border cursor-pointer ${
                          slotDateIso === d.iso
                            ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                            : 'bg-[#F8F6EF] border-[#E4E0D5]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {DEFAULT_TIME_SLOTS.map((slot) => {
                    const state = getSlotState(slotStoreId, slotDateIso, slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={state === 'booked'}
                        onClick={() =>
                          toggleSlotDisabled(slotStoreId, slotDateIso, slot)
                        }
                        className={`p-4 rounded-xl border text-left cursor-pointer disabled:cursor-not-allowed ${
                          state === 'available'
                            ? 'bg-[#F8F6EF] border-[#E4E0D5] hover:border-[#151515]'
                            : state === 'disabled'
                              ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                              : 'bg-[#DCD2FF]/50 border-[#3448F5]'
                        }`}
                      >
                        <p className="font-mono text-sm font-bold">{slot}</p>
                        <p className="text-[11px] opacity-80 mt-1">
                          {state === 'available' && 'Open (Click to close)'}
                          {state === 'disabled' && 'Closed (Click to reopen)'}
                          {state === 'booked' && 'Booked in preview'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MODULE 04: PRESCRIPTION REVIEW (Submitted -> Reviewed) */}
            {activeModule === 'prescriptions' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Prescription Review Queue ({filteredPrescriptions.length})
                  </h2>
                  <p className="text-xs text-[#52524E]">
                    Verify uploaded customer prescriptions and transition status from Submitted to Reviewed.
                  </p>
                </div>

                <div className="space-y-4">
                  {filteredPrescriptions.map((rx) => (
                    <div
                      key={rx.id}
                      className="p-5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#3448F5]">
                          {rx.referenceCode} · {rx.customerName}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-md font-mono font-bold ${
                            rx.status === 'Reviewed'
                              ? 'bg-[#D7F542] text-[#151515]'
                              : 'bg-[#DCD2FF] text-[#151515]'
                          }`}
                        >
                          {rx.status}
                        </span>
                      </div>

                      <p className="font-bold text-[#151515]">
                        File: {rx.fileName}{' '}
                        <span className="font-normal text-[#52524E]">
                          ({Math.round(rx.fileSizeBytes / 1024)} KB · {rx.storeName})
                        </span>
                      </p>
                      {rx.notes && (
                        <p className="text-[#52524E]">Customer note: {rx.notes}</p>
                      )}

                      {rx.status === 'Submitted' ? (
                        <div className="flex flex-col sm:flex-row gap-2 pt-2">
                          <input
                            type="text"
                            value={rxReviewNotes[rx.id] || ''}
                            onChange={(e) =>
                              setRxReviewNotes((prev) => ({
                                ...prev,
                                [rx.id]: e.target.value,
                              }))
                            }
                            placeholder="Add optometrist review note (e.g. Ready for lens consultation)"
                            className="flex-1 px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              staffReviewPrescription(
                                rx.id,
                                rxReviewNotes[rx.id] || ''
                              )
                            }
                            className="px-4 py-2 rounded-lg bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] font-bold cursor-pointer shrink-0"
                          >
                            Mark Reviewed
                          </button>
                        </div>
                      ) : (
                        <p className="text-[#3448F5] font-semibold">
                          Reviewed by {rx.reviewedBy} ({rx.reviewedAt}): {rx.staffReviewNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MODULE 05: REPAIRS WORKSHOP */}
            {activeModule === 'repairs' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
                <h2 className="font-display text-xl font-bold">
                  Eyewear Repairs Workshop ({filteredRepairs.length})
                </h2>
                <div className="space-y-4">
                  {filteredRepairs.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#3448F5]">
                          {rep.referenceCode} — {rep.frameModel}
                        </span>
                        <span className="font-semibold text-[#52524E]">
                          {rep.storeName} · {rep.customerName}
                        </span>
                      </div>
                      <p className="text-[#52524E]">{rep.issueDescription}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2">
                        <select
                          aria-label={`Stage for ${rep.referenceCode}`}
                          value={rep.status}
                          onChange={(e) =>
                            staffUpdateTrackedRepair(
                              rep.id,
                              e.target.value as RepairStage,
                              repairNotes[rep.id] ||
                                `Stage updated to ${e.target.value} by studio bench.`
                            )
                          }
                          className="sm:col-span-4 px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg font-bold"
                        >
                          {REPAIR_STAGE_ORDER.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={repairNotes[rep.id] || ''}
                          onChange={(e) =>
                            setRepairNotes((prev) => ({
                              ...prev,
                              [rep.id]: e.target.value,
                            }))
                          }
                          placeholder="Workshop note for customer timeline..."
                          className="sm:col-span-5 px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            staffUpdateTrackedRepair(
                              rep.id,
                              rep.status,
                              repairNotes[rep.id] || rep.staffNote
                            )
                          }
                          className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#D7F542] text-[#151515] font-bold cursor-pointer"
                        >
                          Post Update
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MODULE 06: CUSTOMERS & PURCHASE VERIFICATION (Unlocks Refer a Friend) */}
            {activeModule === 'customers' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Customer Accounts &amp; Eligible Purchase Verification
                  </h2>
                  <p className="text-xs text-[#52524E] mt-0.5">
                    Verifying an eligible studio purchase updates the unified member profile and automatically unlocks Refer a Friend (/referrals).
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-lg font-bold text-[#151515]">
                        {customer.name}
                      </p>
                      <p className="font-mono text-xs text-[#3448F5]">
                        {membership.memberCode} · {customer.mobileNumber}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-lg font-mono text-xs font-bold ${
                        membership.hasVerifiedPurchase
                          ? 'bg-[#D7F542] text-[#151515]'
                          : 'bg-[#FFF0E8] text-[#FF794A]'
                      }`}
                    >
                      {membership.hasVerifiedPurchase
                        ? 'Eligible Purchase Verified · Referrals Unlocked'
                        : 'No Verified Purchase Yet · Referrals Locked'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#E4E0D5]">
                    <select
                      value={purchaseStoreId}
                      onChange={(e) => setPurchaseStoreId(e.target.value)}
                      aria-label="Select store for purchase verification"
                      className="sm:col-span-4 px-3 py-2.5 text-xs bg-white border border-[#E4E0D5] rounded-xl font-semibold"
                    >
                      {studios.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={purchaseSummary}
                      onChange={(e) => setPurchaseSummary(e.target.value)}
                      className="sm:col-span-5 px-3 py-2.5 text-xs bg-white border border-[#E4E0D5] rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const st =
                          studios.find((s) => s.id === purchaseStoreId) ||
                          studios[0];
                        staffVerifyPurchase(st.id, st.name, purchaseSummary);
                      }}
                      className="sm:col-span-3 px-4 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] text-xs font-bold cursor-pointer transition-colors"
                    >
                      Verify Purchase
                    </button>
                  </div>

                  {membership.verifiedPurchases.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-xs font-bold text-[#151515]">
                        Verified In-Store Purchases:
                      </p>
                      {membership.verifiedPurchases.map((pur) => (
                        <div
                          key={pur.id}
                          className="p-3 rounded-xl bg-white border border-[#E4E0D5] flex flex-wrap justify-between gap-2 text-xs"
                        >
                          <span>
                            <strong className="font-mono text-[#3448F5]">
                              {pur.referenceCode}
                            </strong>{' '}
                            — {pur.summary}
                          </span>
                          <span className="text-[#52524E]">
                            {pur.storeName} · {pur.verifiedAt}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* MODULE 07: REWARDS & COUPON REDEMPTION VERIFICATION */}
            {activeModule === 'rewards' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Membership Rewards &amp; Store-Verified Redemption
                  </h2>
                  <p className="text-xs text-[#52524E]">
                    Customers cannot self-redeem Welcome or Birthday privileges. Staff verify coupon codes here at the billing desk.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {membership.rewards.map((rew) => (
                    <div
                      key={rew.id}
                      className="p-5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#3448F5]">
                          {rew.couponCode}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-md font-mono font-bold ${
                            rew.status === 'Redeemed'
                              ? 'bg-[#151515] text-[#D7F542]'
                              : 'bg-white border border-[#E4E0D5]'
                          }`}
                        >
                          {rew.status}
                        </span>
                      </div>
                      <p className="font-display text-base font-bold text-[#151515]">
                        {rew.title}
                      </p>
                      <p className="text-[#52524E]">{rew.benefitSummary}</p>

                      {rew.status !== 'Redeemed' ? (
                        <div className="flex flex-wrap gap-2 pt-2">
                          {studios.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => staffRedeemReward(rew.id, st.name)}
                              className="px-3 py-2 rounded-lg bg-[#D7F542] text-[#151515] font-bold cursor-pointer hover:bg-[#c8e733]"
                            >
                              Verify &amp; Redeem ({st.locality})
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[#3448F5] font-semibold">
                          Redeemed at {rew.redeemedStoreName} ({rew.redeemedAt}) by{' '}
                          {rew.verifiedByStaff}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MODULE 08: REFERRALS OVERSIGHT */}
            {activeModule === 'referrals' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold">
                  Referral Invites &amp; Verification ({referrals.length})
                </h2>
                <div className="space-y-3">
                  {referrals.map((ref) => (
                    <div
                      key={ref.id}
                      className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#151515]">
                          {ref.friendName} ({ref.friendContactMasked})
                        </p>
                        <p className="text-[#52524E]">{ref.rewardNote}</p>
                      </div>
                      <select
                        aria-label={`Referral status for ${ref.friendName}`}
                        value={ref.status}
                        onChange={(e) =>
                          staffUpdateReferralStatus(
                            ref.id,
                            e.target.value as ReferralStatus,
                            studios[0]?.name
                          )
                        }
                        className="px-3 py-1.5 bg-white border border-[#E4E0D5] rounded-lg font-bold"
                      >
                        <option value="Invited">Invited</option>
                        <option value="Visited Studio">Visited Studio</option>
                        <option value="Verified">Verified</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MODULE 09: FEEDBACK & CALLBACK REQUESTS */}
            {activeModule === 'feedback' && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-xl font-bold">
                  Post-Visit Feedback &amp; Callbacks ({filteredFeedback.length})
                </h2>
                <div className="space-y-3">
                  {filteredFeedback.map((fb) => (
                    <div
                      key={fb.id}
                      className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#151515]">
                          {fb.customerName} · {fb.storeName}
                        </span>
                        <span className="px-2.5 py-1 rounded-md bg-[#151515] text-[#D7F542] font-mono font-bold">
                          {fb.rating}/5 ★
                        </span>
                      </div>
                      {fb.comment && (
                        <p className="text-[#151515] leading-relaxed">
                          “{fb.comment}”
                        </p>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E0D5]">
                        <span className="font-mono text-[11px] text-[#52524E]">
                          {fb.visitRef ? `Visit ${fb.visitRef}` : 'General visit'} · {fb.submittedAt}
                        </span>
                        {fb.callbackRequested ? (
                          fb.callbackResolved ? (
                            <span className="text-[#3448F5] font-bold inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Callback Resolved
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => staffResolveCallback(fb.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#FF794A] text-white font-bold cursor-pointer"
                            >
                              Mark Callback Completed
                            </button>
                          )
                        ) : (
                          <span className="text-[#52524E]">No callback requested</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MODULE 10: REMINDERS, ENQUIRIES, STORES & AUDIT LOG */}
            {activeModule === 'operations' && (
              <div className="space-y-6">
                {/* Reminder Operations */}
                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                  <h2 className="font-display text-xl font-bold flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#3448F5]" />
                    Reminder Operations ({reminders.length})
                  </h2>
                  <div className="space-y-2.5">
                    {reminders.map((rem) => (
                      <div
                        key={rem.id}
                        className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#151515]">{rem.title}</p>
                          <p className="text-[#52524E]">
                            {rem.scheduledDateLabel} · {rem.storeName} · Channel: {rem.channel}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">{rem.status}</span>
                          {rem.status === 'Upcoming' && rem.enabled && (
                            <button
                              type="button"
                              onClick={() => staffMarkReminderSent(rem.id)}
                              className="px-3 py-1.5 rounded-lg bg-[#151515] text-[#D7F542] font-bold cursor-pointer"
                            >
                              Log Demo Dispatch
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* General Enquiries + Provisional Studio Config */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                    <h3 className="font-display text-lg font-bold">
                      Bengaluru Branch Settings
                    </h3>
                    {studios.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-[#151515]">{s.name}</p>
                          <button
                            type="button"
                            onClick={() =>
                              updateStudioMeta(s.id, {
                                verificationStatus:
                                  s.verificationStatus === 'provisional'
                                    ? 'verified'
                                    : 'provisional',
                              })
                            }
                            className="text-[#3448F5] font-bold hover:underline cursor-pointer"
                          >
                            {s.verificationStatus}
                          </button>
                        </div>
                        <input
                          type="text"
                          value={s.addressText}
                          onChange={(e) =>
                            updateStudioMeta(s.id, {
                              addressText: e.target.value,
                            })
                          }
                          aria-label={`${s.name} address`}
                          className="w-full px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg"
                        />
                        <input
                          type="text"
                          value={s.hoursText}
                          onChange={(e) =>
                            updateStudioMeta(s.id, { hoursText: e.target.value })
                          }
                          aria-label={`${s.name} opening hours`}
                          className="w-full px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
                    <h3 className="font-display text-lg font-bold">
                      Services &amp; Visitor Enquiries
                    </h3>
                    <div className="space-y-2">
                      {services.map((srv) => (
                        <div
                          key={srv.id}
                          className="p-3 rounded-xl bg-[#F8F6EF] flex items-center justify-between text-xs"
                        >
                          <span className="font-bold">{srv.name}</span>
                          <button
                            type="button"
                            onClick={() => toggleServiceActive(srv.id)}
                            className={`px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                              srv.active
                                ? 'bg-[#D7F542] text-[#151515]'
                                : 'bg-[#E4E0D5] text-[#52524E]'
                            }`}
                          >
                            {srv.active ? 'Active' : 'Hidden'}
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-[#E4E0D5] space-y-2">
                      <p className="text-xs font-bold">
                        Open Enquiries ({enquiries.length})
                      </p>
                      {enquiries.map((e) => (
                        <div
                          key={e.id}
                          className="p-3 rounded-xl bg-[#F8F6EF] text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="font-bold truncate">
                              {e.customerName} — {e.topic}
                            </p>
                            <p className="text-[#52524E] truncate">{e.message}</p>
                          </div>
                          {e.status === 'Open' ? (
                            <button
                              type="button"
                              onClick={() => markEnquiryReplied(e.id)}
                              className="text-[#3448F5] font-bold shrink-0 cursor-pointer"
                            >
                              Mark Replied
                            </button>
                          ) : (
                            <span className="text-[#52524E] shrink-0">Replied</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* NEW MODULE: ₹500 WELCOME VOUCHERS & SPEXSY COINS */}
            {activeModule === 'vouchers_coins' && (
              <StaffVouchersAndCoinsModule storeFilter={storeFilter} />
            )}

            {/* NEW MODULE: EYEWEAR FRAME REQUESTS */}
            {activeModule === 'frame_requests' && (
              <StaffFrameRequestsModule storeFilter={storeFilter} />
            )}

            {/* NEW MODULE: CONTACT LENS REQUESTS & 3 KM DELIVERY */}
            {activeModule === 'contact_lenses' && (
              <StaffContactLensRequestsModule storeFilter={storeFilter} />
            )}

            {/* NEW MODULE: LOYALTY & STORE ANALYTICS */}
            {activeModule === 'analytics' && (
              <StaffAnalyticsModule storeFilter={storeFilter} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
