import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gift,
  Lock,
  LogOut,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { DEFAULT_TIME_SLOTS } from '../data/storesData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { useMotionQuality } from '../hooks/useMotionQuality';
import { ProductCard } from '../components/ProductCard';
import { SpexsyLogo } from '../components/SpexsyLogo';

type AccountTab = 'membership' | 'appointments' | 'saved' | 'profile';

export function AccountPage() {
  usePageMeta(
    'My Account, Membership & Rewards — SPEXSY',
    'Access your unified SPEXSY digital membership card, Welcome & Birthday rewards, studio appointments, prescriptions, repairs, referrals, and care preferences.'
  );

  const {
    customer,
    signInDemoCustomer,
    signOutDemoCustomer,
    updateCustomerProfile,
    appointments,
    updateAppointmentStatus,
    rescheduleAppointment,
    getSlotState,
    products,
    wishlistIds,
    studios,
  } = useSpexsy();

  const {
    membership,
    prescriptions,
    trackedRepairs,
    reminders,
    challengeTasks,
    feedbackList,
  } = usePlatform();

  const { isFull } = useMotionQuality();
  const [tab, setTab] = useState<AccountTab>('membership');
  const [revealedRewardIds, setRevealedRewardIds] = useState<string[]>([]);
  const [cardTilt, setCardTilt] = useState({ x: 0, y: 0 });
  const [loginName, setLoginName] = useState('Aarav Demo Guest');
  const [loginPhone, setLoginPhone] = useState('98765 43210');
  const [loginEmail, setLoginEmail] = useState('guest@example.com');
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const upcoming = appointments.filter(
    (a) => a.status === 'Pending' || a.status === 'Confirmed'
  );
  const pastOrCancelled = appointments.filter(
    (a) => a.status === 'Completed' || a.status === 'Cancelled'
  );
  const challengeDone = challengeTasks.filter((t) => t.completed).length;

  const toggleReveal = (id: string) => {
    setRevealedRewardIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDemoSignIn = (e: FormEvent) => {
    e.preventDefault();
    signInDemoCustomer(loginName, loginPhone, loginEmail);
  };

  if (!customer.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen py-16">
        <div className="max-w-md mx-auto px-5">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-7 sm:p-8 space-y-6">
            <div className="space-y-3">
              <SpexsyLogo variant="horizontal" theme="light" size="sm" />
              <div>
                <p className="font-mono text-xs text-[#3448F5] font-semibold">
                  PROTECTED CUSTOMER PORTAL · DEMO PREVIEW
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                  Sign in to SPEXSY Account
                </h1>
                <p className="mt-2 text-xs text-[#52524E] leading-relaxed">
                  Access your unified Kengeri &amp; Mallathalli membership, rewards, prescriptions, repairs, and reminders. Session stays strictly in memory—never written to localStorage.
                </p>
              </div>
            </div>

            <form onSubmit={handleDemoSignIn} className="space-y-4">
              <div>
                <label htmlFor="acc-name" className="block text-xs font-bold mb-1">
                  Full Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="acc-phone" className="block text-xs font-bold mb-1">
                  Mobile Number
                </label>
                <input
                  id="acc-phone"
                  type="tel"
                  required
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="acc-email" className="block text-xs font-bold mb-1">
                  Email
                </label>
                <input
                  id="acc-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer"
              >
                Enter Demo Customer Account
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
        {/* Top Profile Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-7 border-b border-[#E4E0D5]">
          <div>
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              UNIFIED CUSTOMER ACCOUNT · KENGERI &amp; MALLATHALLI · PREVIEW
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#151515]">
              Hello, {customer.name}
            </h1>
            <p className="text-xs text-[#52524E] mt-1">
              Member ID <span className="font-mono font-bold text-[#151515]">{membership.memberCode}</span> · {customer.mobileNumber} · {customer.email || 'No email set'}
            </p>
          </div>

          <button
            type="button"
            onClick={signOutDemoCustomer}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-white border border-[#E4E0D5] hover:border-[#151515] rounded-xl self-start cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out Demo
          </button>
        </div>

        {/* Unified Customer Journey Quick-Access Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              to: '/prescriptions',
              icon: FileText,
              label: 'Prescriptions',
              meta: `${prescriptions.length} record${prescriptions.length === 1 ? '' : 's'}`,
            },
            {
              to: '/repairs',
              icon: Wrench,
              label: 'Repair Tracker',
              meta: `${trackedRepairs.length} ticket${trackedRepairs.length === 1 ? '' : 's'}`,
            },
            {
              to: '/referrals',
              icon: Users,
              label: 'Refer a Friend',
              meta: membership.hasVerifiedPurchase ? 'Unlocked' : 'Locked',
            },
            {
              to: '/care?tab=tracker',
              icon: ClipboardCheck,
              label: 'Care Tracker',
              meta: 'Logs & Guides',
            },
            {
              to: '/reminders',
              icon: Bell,
              label: 'Reminders',
              meta: `${reminders.filter((r) => r.enabled).length} active`,
            },
            {
              to: '/challenges',
              icon: Trophy,
              label: 'Challenges',
              meta: `${challengeDone}/${challengeTasks.length} habits`,
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.to}
                to={tile.to}
                className="group p-4 rounded-2xl bg-white border border-[#E4E0D5] hover:border-[#151515] transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 text-[#3448F5]" />
                  <ArrowRight className="w-3.5 h-3.5 text-[#52524E] group-hover:translate-x-0.5 transition-transform" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-[#151515]">
                    {tile.label}
                  </p>
                  <p className="font-mono text-[11px] text-[#52524E] mt-0.5">
                    {tile.meta}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Account Section Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'membership', label: 'Membership & Rewards' },
              { id: 'appointments', label: `Appointments (${appointments.length})` },
              { id: 'saved', label: `Saved Frames (${savedProducts.length})` },
              { id: 'profile', label: 'Profile & Preferences' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-[#151515] text-[#D7F542]'
                  : 'bg-white text-[#151515] border border-[#E4E0D5]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB 1: MEMBERSHIP CARD + WELCOME & BIRTHDAY REWARDS */}
        {tab === 'membership' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Premium SPEXSY Digital Membership Card — Ink Black + Electric Lime Geometric Vision X */}
              <div className="lg:col-span-6">
                <motion.div
                  onMouseMove={
                    isFull
                      ? (e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
                          const y = ((e.clientY - rect.top) / rect.height - 0.5) * -8;
                          setCardTilt({ x, y });
                        }
                      : undefined
                  }
                  onMouseLeave={
                    isFull ? () => setCardTilt({ x: 0, y: 0 }) : undefined
                  }
                  animate={
                    isFull
                      ? { rotateX: cardTilt.y, rotateY: cardTilt.x }
                      : { rotateX: 0, rotateY: 0 }
                  }
                  transition={{ type: 'spring', stiffness: 220, damping: 22 }}
                  style={{ transformPerspective: 960 }}
                  className="spexsy-membership-card relative overflow-hidden rounded-3xl bg-[#151515] text-[#F8F6EF] p-7 sm:p-9 min-h-[272px] flex flex-col justify-between shadow-2xl border border-white/15"
                >
                  {/* Minimal Architectural Geometric Vision X Line Pattern */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 420 260"
                    fill="none"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.08]"
                    preserveAspectRatio="xMidYMid slice"
                  >
                    <g
                      transform="translate(96 42) scale(2.15)"
                      stroke="#D7F542"
                      strokeWidth="0.7"
                      fill="none"
                    >
                      <path d="M 47 4.5 L 9.5 4.5 L 3.5 10.5 L 22 43.5 L 57 43.5 L 96 4.5 L 87 4.5 L 53 38.5 L 25.5 38.5 L 11.5 13.3 L 13.8 11 L 53.5 11 Z" />
                      <path d="M 101 4.5 L 138.5 4.5 L 144.5 10.5 L 126 43.5 L 91 43.5 L 52 4.5 L 61 4.5 L 95 38.5 L 122.5 38.5 L 136.5 13.3 L 134.2 11 L 94.5 11 Z" />
                    </g>
                    <g stroke="#FFFFFF" strokeWidth="0.6" opacity="0.45">
                      <line x1="0" y1="205" x2="420" y2="205" />
                      <line x1="340" y1="0" x2="340" y2="260" />
                    </g>
                  </svg>

                  {/* Top Row: Electric Lime Geometric Vision X Logo + Tier Badge */}
                  <div className="relative z-10 flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      <SpexsyLogo
                        variant="horizontal"
                        theme="lime"
                        size="sm"
                        interactive
                      />
                      <p className="font-mono text-[10px] text-[#D7F542]/90 tracking-[0.2em]">
                        {membership.tierLabel.toUpperCase()} · BENGALURU PASS
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-xl border border-[#D7F542]/25 bg-white/[0.04] flex items-center justify-center shrink-0">
                      <Award className="w-5 h-5 text-[#D7F542]" />
                    </span>
                  </div>

                  {/* Center Row: Crisp Monospace Member Code */}
                  <div className="relative z-10 my-5">
                    <p className="font-mono text-[10px] tracking-[0.2em] text-white/45 mb-1">
                      UNIFIED MEMBER ID
                    </p>
                    <p className="font-mono text-2xl sm:text-[1.75rem] font-bold tracking-[0.14em] text-[#FFFFFF] tabular-nums">
                      {membership.memberCode}
                    </p>
                    <p className="text-xs text-white/65 mt-1">
                      {membership.joinedLabel}
                    </p>
                  </div>

                  {/* Footer Row: Member Name + Verified Visits */}
                  <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 pt-4 border-t border-white/12 text-xs">
                    <div>
                      <p className="text-[10px] font-mono tracking-[0.16em] text-white/50">
                        MEMBER NAME
                      </p>
                      <p className="font-display font-bold text-sm tracking-tight mt-0.5">
                        {customer.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-mono tracking-[0.16em] text-white/50">
                        VERIFIED VISITS
                      </p>
                      <p className="font-mono font-bold text-[#D7F542] mt-0.5 tabular-nums">
                        {membership.verifiedVisitsCount} Studio Visit{membership.verifiedVisitsCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Membership Benefits & Verification Status */}
              <div className="lg:col-span-6 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-[#151515]">
                      Unified Bengaluru Member Status
                    </h2>
                    <span
                      className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold ${
                        membership.hasVerifiedPurchase
                          ? 'bg-[#D7F542] text-[#151515]'
                          : 'bg-[#ECE9DF] text-[#52524E]'
                      }`}
                    >
                      {membership.hasVerifiedPurchase
                        ? 'Purchase Verified'
                        : 'Awaiting Verified Purchase'}
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-xs text-[#52524E]">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                      <span>
                        Recognised seamlessly across both <strong>SPEXSY Kengeri</strong> and <strong>SPEXSY Mallathalli</strong> studios.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                      <span>
                        All reward redemptions, visit check-ins, and purchase verifications are completed strictly by store staff—never self-verified.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                      <span>
                        Verified studio purchases automatically unlock your personal <strong>Refer a Friend</strong> code.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#F2EFE7]">
                  <Link
                    to="/feedback"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515]"
                  >
                    <MessageSquareHeart className="w-3.5 h-3.5 text-[#FF794A]" />
                    Share Post-Visit Feedback ({feedbackList.length})
                  </Link>
                  <Link
                    to="/dashboard"
                    className="ml-auto text-xs font-bold text-[#3448F5] hover:underline"
                  >
                    Test Staff Verification in Dashboard →
                  </Link>
                </div>
              </div>
            </div>

            {/* Feature 08: Welcome & Birthday Reward Cards */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#3448F5] font-bold">
                    MEMBER PRIVILEGES · STORE-VERIFIED REDEMPTION
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#151515] mt-1">
                    Welcome &amp; Birthday Rewards
                  </h2>
                </div>
                <p className="text-xs text-[#52524E]">
                  Present revealed coupon codes at Kengeri or Mallathalli for staff verification.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {membership.rewards.map((rew) => {
                  const revealed =
                    revealedRewardIds.includes(rew.id) || rew.status === 'Redeemed';
                  const isBirthday = rew.type === 'birthday';
                  return (
                    <motion.div
                      key={rew.id}
                      whileHover={{ y: -2 }}
                      className={`rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-5 ${
                        isBirthday
                          ? 'bg-[#DCD2FF]/45 border-[#3448F5]/25'
                          : 'bg-[#D7F542]/28 border-[#151515]/20'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-[#151515]">
                            <SpexsyLogo
                              variant="icon"
                              theme={isBirthday ? 'cobalt' : 'light'}
                              size="xs"
                            />
                            {isBirthday ? (
                              <Sparkles className="w-3.5 h-3.5 text-[#3448F5]" />
                            ) : (
                              <Gift className="w-3.5 h-3.5 text-[#151515]" />
                            )}
                            {isBirthday ? 'BIRTHDAY PRIVILEGE' : 'WELCOME PRIVILEGE'}
                          </span>
                          <span
                            className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold ${
                              rew.status === 'Redeemed'
                                ? 'bg-[#151515] text-[#D7F542]'
                                : 'bg-white text-[#151515] border border-[#151515]/15'
                            }`}
                          >
                            {rew.status}
                          </span>
                        </div>

                        <h3 className="font-display text-2xl font-bold text-[#151515]">
                          {rew.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#151515]/85 leading-relaxed">
                          {rew.benefitSummary}
                        </p>

                        <div className="text-[11px] text-[#52524E] space-y-1">
                          <p>
                            <strong className="text-[#151515]">Eligibility:</strong>{' '}
                            {rew.eligibilityNote}
                          </p>
                          <p>
                            <strong className="text-[#151515]">Expiry / Terms:</strong>{' '}
                            {rew.expiryLabel}
                          </p>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-[#151515]/10 space-y-3">
                        {revealed ? (
                          <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="p-4 rounded-xl bg-white border border-dashed border-[#151515]/35 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <p className="text-[10px] font-mono text-[#52524E]">
                                IN-STORE COUPON CODE
                              </p>
                              <p className="font-mono text-lg font-bold text-[#151515]">
                                {rew.couponCode}
                              </p>
                            </div>
                            {rew.status === 'Redeemed' ? (
                              <span className="text-[11px] font-semibold text-[#3448F5]">
                                Verified {rew.redeemedAt} at {rew.redeemedStoreName}
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#52524E]">
                                Staff verifies at billing desk
                              </span>
                            )}
                          </motion.div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleReveal(rew.id)}
                            className="w-full py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors cursor-pointer"
                          >
                            Reveal Coupon Code
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: APPOINTMENTS */}
        {tab === 'appointments' && (
          <div className="space-y-8">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-xl font-bold">
                  Upcoming Demo Requests ({upcoming.length})
                </h2>
                <Link
                  to="/book"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#D7F542] text-[#151515] rounded-lg"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  New Request
                </Link>
              </div>

              {upcoming.length === 0 ? (
                <p className="text-sm text-[#52524E] bg-white border border-[#E4E0D5] rounded-2xl p-6">
                  No upcoming appointment requests.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {upcoming.map((apt) => {
                    const openResched = rescheduleId === apt.id;
                    return (
                      <div
                        key={apt.id}
                        className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-[#3448F5]">
                            {apt.referenceCode}
                          </span>
                          <span className="font-semibold text-[#151515]">
                            {apt.status} (Demo)
                          </span>
                        </div>
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#151515]">
                            {apt.serviceName}
                          </h3>
                          <p className="text-xs text-[#52524E] mt-0.5">{apt.storeName}</p>
                          <p className="font-mono text-xs font-semibold text-[#151515] mt-1 tabular-nums">
                            {apt.dateLabel} · {apt.timeSlot}
                          </p>
                        </div>

                        {openResched && (
                          <div className="p-3 rounded-xl bg-[#F8F6EF] flex flex-wrap gap-1.5">
                            {DEFAULT_TIME_SLOTS.map((slot) => {
                              const avail =
                                getSlotState(apt.storeId, apt.dateIso, slot) ===
                                'available';
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  disabled={!avail}
                                  onClick={() => {
                                    rescheduleAppointment(
                                      apt.id,
                                      apt.dateIso,
                                      apt.dateLabel,
                                      slot
                                    );
                                    setRescheduleId(null);
                                  }}
                                  className="px-2.5 py-1 text-[11px] font-mono rounded-md border bg-white disabled:opacity-35 cursor-pointer"
                                >
                                  {slot}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="pt-3 border-t border-[#F2EFE7] flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setRescheduleId(openResched ? null : apt.id)
                            }
                            className="text-xs font-bold text-[#3448F5] hover:underline cursor-pointer"
                          >
                            {openResched ? 'Close Slots' : 'Reschedule'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateAppointmentStatus(apt.id, 'Cancelled')
                            }
                            className="text-xs font-semibold text-[#52524E] hover:text-[#DC2626] cursor-pointer"
                          >
                            Cancel Request
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {pastOrCancelled.length > 0 && (
              <div>
                <h2 className="font-display text-lg font-bold text-[#52524E] mb-3">
                  Previous &amp; Cancelled Visits ({pastOrCancelled.length})
                </h2>
                <div className="space-y-2.5">
                  {pastOrCancelled.map((apt) => (
                    <div
                      key={apt.id}
                      className="bg-white border border-[#E4E0D5] rounded-xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono font-semibold">
                        {apt.referenceCode}
                      </span>
                      <span className="font-bold text-[#151515]">
                        {apt.serviceName}
                      </span>
                      <span className="text-[#52524E]">
                        {apt.storeName} · {apt.dateLabel}
                      </span>
                      <span className="font-semibold text-[#52524E]">
                        {apt.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SAVED FRAMES */}
        {tab === 'saved' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {/* TAB 4: PROFILE & PREFERENCES */}
        {tab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-bold">
                Profile &amp; Communication Preferences
              </h2>
              <div>
                <label htmlFor="prof-store" className="block text-xs font-bold mb-1">
                  Home Bengaluru Studio
                </label>
                <select
                  id="prof-store"
                  value={customer.preferredStoreId}
                  onChange={(e) =>
                    updateCustomerProfile({ preferredStoreId: e.target.value })
                  }
                  className="w-full px-3 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                >
                  {studios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between py-2 text-sm cursor-pointer">
                <span>Appointment SMS Reminders (Demo)</span>
                <input
                  type="checkbox"
                  checked={customer.smsUpdates}
                  onChange={(e) =>
                    updateCustomerProfile({ smsUpdates: e.target.checked })
                  }
                  className="accent-[#3448F5] w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between py-2 text-sm cursor-pointer">
                <span>Studio Care &amp; Lookbook Emails (Demo)</span>
                <input
                  type="checkbox"
                  checked={customer.emailUpdates}
                  onChange={(e) =>
                    updateCustomerProfile({ emailUpdates: e.target.checked })
                  }
                  className="accent-[#3448F5] w-4 h-4"
                />
              </label>
            </div>

            <div className="lg:col-span-6 bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#D7F542]">
                <Lock className="w-5 h-5" />
                <p className="font-mono text-xs font-semibold">
                  PRIVACY &amp; PRESCRIPTION DATA BOUNDARY
                </p>
              </div>
              <h2 className="font-display text-xl font-bold">
                Zero Sensitive Data Stored in Browser Local Storage
              </h2>
              <p className="text-xs text-white/75 leading-relaxed">
                Prescriptions, customer details, rewards, and staff verifications stay strictly in memory during preview mode and map directly to authenticated server APIs in production.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/prescriptions"
                  className="px-4 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
                >
                  Open Prescription Portal
                </Link>
                <span className="inline-flex items-center gap-1.5 text-xs text-white/75">
                  <ShieldCheck className="w-4 h-4 text-[#D7F542]" />
                  Verified boundary active
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
