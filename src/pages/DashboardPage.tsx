import { AvailabilityCalendar, StaffQueue } from '../components/LiveStaffPanels';
import { FormEvent, useEffect, useState } from 'react';
import { StaffAppointmentsModule } from '../components/StaffAppointmentsModule';
import { StaffContactLensModule } from '../components/StaffContactLensModule';
import {
  StaffLiveAnalyticsModule,
  StaffOperationsModule,
  StaffOverviewModule,
} from '../components/StaffOverviewAndOpsModules';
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
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { staffAuthApi } from '../services/staffAuthApi';
import { ApiClientError } from '../services/apiClient';
import type { PublicStaffProfile, StaffPermission } from '../../shared/contracts/staffAuth';
import { SpexsyLogo } from '../components/SpexsyLogo';
import { StaffVouchersAndCoinsModule } from '../components/StaffLoyaltyAndRequestsPanels';
import { StaffCatalogModule } from '../components/StaffCatalogModule';
import {
  StaffBirthdaysModule,
  StaffCustomersModule,
  StaffFeedbackModule,
  StaffReferralsModule,
} from '../components/StaffEngagementModules';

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
  | 'operations'
  | 'catalog';

const STAFF_MODULES: {
  id: StaffModuleId;
  label: string;
  icon: typeof LayoutDashboard;
  requiredPermission: StaffPermission;
}[] = [
  { id: 'overview', label: '01 Overview', icon: LayoutDashboard, requiredPermission: 'dashboard:access' },
  { id: 'vouchers_coins', label: '02 Vouchers & Coins', icon: Coins, requiredPermission: 'vouchers:redeem' },
  { id: 'frame_requests', label: '03 Frame Requests', icon: Glasses, requiredPermission: 'frame_requests:manage' },
  { id: 'contact_lenses', label: '04 Contact Lenses', icon: Eye, requiredPermission: 'contact_lenses:manage' },
  { id: 'analytics', label: '05 Loyalty Analytics', icon: BarChart3, requiredPermission: 'reports:read' },
  { id: 'appointments', label: '06 Appointments', icon: Calendar, requiredPermission: 'appointments:read' },
  { id: 'slots', label: '07 Slot Calendar', icon: Clock, requiredPermission: 'slots:manage' },
  { id: 'prescriptions', label: '08 Prescriptions', icon: FileText, requiredPermission: 'prescriptions:read' },
  { id: 'repairs', label: '09 Repairs Workshop', icon: Wrench, requiredPermission: 'repairs:manage' },
  { id: 'customers', label: '10 Customers & Purchases', icon: UserCheck, requiredPermission: 'customers:read' },
  { id: 'rewards', label: '11 Birthday Privileges', icon: Gift, requiredPermission: 'customers:read' },
  { id: 'referrals', label: '12 Referrals', icon: Users, requiredPermission: 'referrals:manage' },
  { id: 'feedback', label: '13 Feedback & Callbacks', icon: MessageSquareHeart, requiredPermission: 'feedback:manage' },
  { id: 'operations', label: '14 Reminders, Stores & Audit', icon: Store, requiredPermission: 'audit:read' },
  { id: 'catalog', label: '15 Catalog & Availability', icon: Glasses, requiredPermission: 'products:read' },
];

export function DashboardPage() {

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

  // Server-verified staff authentication state (separate from customer session)
  const [serverStaff, setServerStaff] = useState<PublicStaffProfile | null>(null);
  const [staffPermissions, setStaffPermissions] = useState<StaffPermission[]>([]);
  const [permittedStores, setPermittedStores] = useState<string[]>([]);
  const [staffAuthStatus, setStaffAuthStatus] = useState<'checking' | 'signed_out' | 'authenticated'>(
    typeof window === 'undefined' ? 'signed_out' : 'checking'
  );
  const [loginEmail, setLoginEmail] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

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

  const syncPlatformStaffContext = (
    staff: PublicStaffProfile,
    stores: string[]
  ) => {
    const mappedRole: StaffSession['role'] =
      staff.roleId === 'optometrist'
        ? 'Optometrist'
        : staff.roleId === 'workshop_specialist'
          ? 'Workshop Specialist'
          : 'Store Manager';
    const mappedStore: StaffSession['assignedStoreId'] =
      stores.length === 1 && (stores[0] === 'spexsy-kengeri' || stores[0] === 'spexsy-mallathalli')
        ? stores[0]
        : 'all';
    signInDemoStaff(staff.fullName, mappedRole, mappedStore);
    setStoreFilter(stores.length === 1 ? stores[0] : 'all');
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    staffAuthApi
      .getSession()
      .then((res) => {
        if (cancelled) return;
        if (res.authenticated && res.staff) {
          setServerStaff(res.staff);
          setStaffPermissions(res.permissions);
          setPermittedStores(res.permittedStores);
          setStaffAuthStatus('authenticated');
          syncPlatformStaffContext(res.staff, res.permittedStores);
        } else {
          setStaffAuthStatus('signed_out');
        }
      })
      .catch(() => {
        if (!cancelled) setStaffAuthStatus('signed_out');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStaffLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (!loginEmail.trim() || !loginEmail.includes('@')) {
      setAuthError('Please enter your assigned SPEXSY staff email address.');
      return;
    }

    setAuthLoading(true);
    try {
      if (!challengeId) {
        const res = await staffAuthApi.startLogin({ email: loginEmail.trim() });
        setChallengeId(res.challengeId);
        setOtpCode('');
        setAuthNotice(`Enter the 6-digit verification code for ${res.maskedEmail}.`);
        return;
      }

      if (otpCode.trim().length !== 6) {
        setAuthError('Please enter the 6-digit verification code.');
        return;
      }

      const verified = await staffAuthApi.verifyLogin({
        challengeId,
        otp: otpCode.trim(),
      });
      setServerStaff(verified.staff);
      setStaffPermissions(verified.permissions);
      setPermittedStores(verified.permittedStores);
      setStaffAuthStatus('authenticated');
      setChallengeId(null);
      setOtpCode('');
      syncPlatformStaffContext(verified.staff, verified.permittedStores);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setAuthError(err.message);
      } else {
        setAuthError('Unable to verify staff sign-in right now.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStaffLogout = async () => {
    try {
      await staffAuthApi.logout();
    } catch {
      // Clear local state even if network fails
    }
    setActiveModule('overview');
    setServerStaff(null);
    setStaffPermissions([]);
    setPermittedStores([]);
    setStaffAuthStatus('signed_out');
    setChallengeId(null);
    setOtpCode('');
    signOutDemoStaff();
  };

  if (staffAuthStatus !== 'authenticated' || !serverStaff) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen spx-section">
        <div className="max-w-lg mx-auto px-4 sm:px-8">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-7 sm:p-9 space-y-6 shadow-sm">
            <div className="space-y-3">
              <SpexsyLogo variant="full" theme="light" size="sm" />
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#151515] text-[#D7F542] font-mono text-[11px] font-bold">
                <Lock className="w-4 h-4" />
                STAFF AUTHENTICATION GATE
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                SPEXSY Store Operations Dashboard
              </h1>
              <p className="text-xs text-[#52524E] leading-relaxed">
                Protected staff workspace for Bengaluru Kengeri &amp; Mallathalli operations. Roles and store access are enforced by the backend RBAC policy.
              </p>
            </div>

            {staffAuthStatus === 'checking' && (
              <p className="font-mono text-[11px] text-[#52524E]">
                Checking active staff session...
              </p>
            )}

            <form onSubmit={handleStaffLogin} className="space-y-4">
              <div>
                <label htmlFor="st-email" className="block text-xs font-bold mb-1">
                  Staff Email *
                </label>
                <input
                  id="st-email"
                  type="email"
                  required
                  disabled={Boolean(challengeId)}
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter your staff email"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl disabled:opacity-70"
                />
              </div>

              {challengeId && (
                <div className="p-4 rounded-2xl bg-[#D7F542]/20 border border-[#151515]/20 space-y-2.5">
                  <p className="text-xs font-bold text-[#151515]">
                    Staff Verification Code
                  </p>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#151515] rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setChallengeId(null);
                      setOtpCode('');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className="text-[11px] text-[#52524E] underline cursor-pointer"
                  >
                    Use a different staff email
                  </button>
                </div>
              )}

              {authNotice && (
                <p className="text-xs font-medium text-[#151515] bg-[#F8F6EF] border border-[#E4E0D5] px-3 py-2 rounded-xl">
                  {authNotice}
                </p>
              )}

              {authError && (
                <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] disabled:opacity-60 text-[#D7F542] text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {authLoading
                  ? 'Please wait...'
                  : challengeId
                    ? 'Verify & Enter Staff Dashboard'
                    : 'Send Staff Verification OTP'}
              </button>
            </form>

            <div className="p-3.5 rounded-xl bg-[#FFF0E8] border border-[#FF794A]/30 text-[11px] text-[#151515] flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
              <span>
                Customer accounts cannot access this dashboard. Staff roles and assigned stores are verified server-side.
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const q = debouncedSearchTerm.trim().toLowerCase();
  const effectiveStoreFilter = permittedStores.length === 1 ? permittedStores[0] : storeFilter;
  const visibleStores = permittedStores.filter(
    (id) => effectiveStoreFilter === 'all' || id === effectiveStoreFilter
  );
  const matchStore = (id: string) =>
    effectiveStoreFilter === 'all' || id === effectiveStoreFilter;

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
      <div className="spx-shell space-y-6">
        {/* Top Operational Header Bar */}
        <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <SpexsyLogo variant="full" theme="dark" size="xs" />
            <div>
              <p className="font-mono text-[11px] text-[#D7F542] font-bold">
                STORE OPERATIONS DASHBOARD
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold mt-0.5">
                Bengaluru Optical Operations
              </h1>
              <p className="text-xs text-white/65 mt-0.5">
                Operator: <strong className="text-white">{serverStaff.fullName}</strong> ({serverStaff.roleDisplayName})
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <select
              aria-label="Filter dashboard by Bengaluru branch"
              value={effectiveStoreFilter}
              disabled={permittedStores.length <= 1}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 text-xs font-bold bg-white/10 border border-white/20 rounded-xl text-[#F8F6EF] disabled:opacity-80"
            >
              {permittedStores.length > 1 && (
                <option value="all" className="text-[#151515]">
                  All Assigned Studios
                </option>
              )}
              {studios
                .filter((s) => permittedStores.includes(s.id))
                .map((s) => (
                  <option key={s.id} value={s.id} className="text-[#151515]">
                    {s.name}
                  </option>
                ))}
            </select>

            {import.meta.env.DEV && (
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ref, guest, frame..."
                aria-label="Search operations records"
                className="w-full sm:w-56 pl-8 pr-3 py-2.5 sm:py-2 text-xs bg-white/10 border border-white/20 rounded-xl text-[#F8F6EF] placeholder:text-white/45"
              />
            </div>
            )}

            <button
              type="button"
              onClick={() => void handleStaffLogout()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Main 15-Module Sidebar + Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Module Sidebar */}
          <aside className="lg:col-span-3 bg-white border border-[#E4E0D5] rounded-2xl p-3 space-y-1">
            {STAFF_MODULES.filter((mod) =>
              (mod.id !== 'prescriptions' || serverStaff.allStoresAccess || permittedStores.length > 1) &&
              staffPermissions.includes(mod.requiredPermission)
            ).map((mod) => {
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
            {/* MODULE 01: OVERVIEW */}
            {activeModule === 'overview' && (
              <StaffOverviewModule
                storeFilter={effectiveStoreFilter}
                stores={visibleStores}
                allStoresAccess={serverStaff.allStoresAccess}
                permissions={staffPermissions}
                onSelectModule={(mod) => setActiveModule(mod)}
              />
            )}

            {/* MODULE 02: APPOINTMENTS MANAGEMENT */}
            {activeModule === 'appointments' && (
              <div className="space-y-6">
                <StaffAppointmentsModule
                  mode="appointments"
                  canManage={staffPermissions.includes('appointments:manage')}
                  key={effectiveStoreFilter}
                  allowedStoreIds={visibleStores}
                />
              </div>
            )}

            {/* MODULE 03: TIME SLOT CALENDAR */}
            {activeModule === 'slots' && (
              import.meta.env.DEV ? (
                <div className="space-y-6">
                  <StaffAppointmentsModule
                    mode="slots"
                    key={effectiveStoreFilter}
                    allowedStoreIds={visibleStores}
                  />
                </div>
              ) : (
                <AvailabilityCalendar key={effectiveStoreFilter} stores={visibleStores} />
              )
            )}

            {/* MODULE 04: PRESCRIPTION REVIEW (Submitted -> Reviewed) */}
            {activeModule === 'prescriptions' && (
              <StaffQueue key={'prescriptions-' + effectiveStoreFilter} kind="prescriptions" storeFilter={effectiveStoreFilter} />
            )}

            {/* MODULE 05: REPAIRS WORKSHOP */}
            {activeModule === 'repairs' && (
              <StaffQueue key={'repairs-' + effectiveStoreFilter} kind="repairs" storeFilter={effectiveStoreFilter} />
            )}

            {/* MODULE 10: CUSTOMERS & PURCHASE VERIFICATION (Unlocks Refer a Friend) */}
            {activeModule === 'customers' && (
              <StaffCustomersModule
                key={`cust-${effectiveStoreFilter}`}
                storeFilter={effectiveStoreFilter}
                stores={visibleStores}
                canUpdate={staffPermissions.includes('customers:update')}
              />
            )}

            {/* MODULE 11: BIRTHDAY PRIVILEGES VERIFICATION */}
            {activeModule === 'rewards' && (
              <StaffBirthdaysModule
                key={`bday-${effectiveStoreFilter}`}
                storeFilter={effectiveStoreFilter}
                stores={visibleStores}
              />
            )}

            {/* MODULE 12: REFERRALS OVERSIGHT */}
            {activeModule === 'referrals' && (
              <StaffReferralsModule
                key={`ref-${effectiveStoreFilter}`}
                storeFilter={effectiveStoreFilter}
                stores={visibleStores}
              />
            )}

            {/* MODULE 13: FEEDBACK & CALLBACK REQUESTS */}
            {activeModule === 'feedback' && (
              <StaffFeedbackModule
                key={`fb-${effectiveStoreFilter}`}
                storeFilter={effectiveStoreFilter}
              />
            )}

            {/* MODULE 10: REMINDERS, STORES, STAFF ACCESS & AUDIT LOG */}
            {activeModule === 'operations' && (
              <StaffOperationsModule
                permissions={staffPermissions}
                allStoresAccess={serverStaff.allStoresAccess}
                stores={visibleStores}
                onOpenDeliverySettings={() => setActiveModule('contact_lenses')}
              />
            )}

            {/* NEW MODULE: ₹500 WELCOME VOUCHERS & SPEXSY COINS */}
            {activeModule === 'vouchers_coins' && (
              <StaffVouchersAndCoinsModule key={effectiveStoreFilter} stores={visibleStores}
                canConfigure={staffPermissions.includes('system:configure')}
                canApproveCoins={staffPermissions.includes('coins:approve')} />
            )}

            {/* NEW MODULE: EYEWEAR FRAME REQUESTS */}
            {activeModule === 'frame_requests' && (
              <StaffQueue key={'frames-' + effectiveStoreFilter} kind="frames" storeFilter={effectiveStoreFilter} />
            )}

            {/* NEW MODULE: CONTACT LENS REQUESTS & DELIVERY */}
            {activeModule === 'contact_lenses' && (
              <div className="space-y-6">
                <StaffContactLensModule
                  permissions={staffPermissions}
                  stores={visibleStores}
                  storeFilter={effectiveStoreFilter}
                />
              </div>
            )}

            {/* NEW MODULE: LOYALTY & STORE ANALYTICS */}
            {activeModule === 'analytics' && (
              <StaffLiveAnalyticsModule
                storeFilter={effectiveStoreFilter}
                stores={visibleStores}
                allStoresAccess={serverStaff.allStoresAccess}
                permissions={staffPermissions}
              />
            )}

            {/* NEW MODULE: SPECTACLE CATALOG & AVAILABILITY */}
            {activeModule === 'catalog' && (
              <StaffCatalogModule stores={visibleStores} canManage={staffPermissions.includes('products:manage')} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
