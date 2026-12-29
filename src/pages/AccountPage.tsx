import {SwipeTabs} from '../components/PageNavigation'
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Eye,
  FileText,
  Gift,
  KeyRound,
  Lock,
  LogOut,
  MessageSquareHeart,
  Package,
  ShieldCheck,
  Sparkles,
  Store,
  Trophy,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { DEFAULT_TIME_SLOTS } from '../data/storesData';
import { CustomerProfilePanel } from '../components/CustomerProfilePanel';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { appointmentApi } from '../services/appointmentApi';
import { orderApi } from '../services/orderApi';
import type { ContactLensOrder } from '../../shared/contracts/orders';
import type { PublicAppointment } from '../../shared/contracts/appointments';
import { authApi } from '../services/authApi';
import { customerApi } from '../services/customerApi';
import { ApiClientError } from '../services/apiClient';
import { useMotionQuality } from '../hooks/useMotionQuality';
import { ProductCard } from '../components/ProductCard';
import { SpexsyLogo } from '../components/SpexsyLogo';
import { WelcomeVoucherCard } from '../components/WelcomeVoucherCard';
import { DailyCheckInWidget } from '../components/SpexsyCoinVisual';
import { EmptyState, EmptyWishlist } from '../components/EmptyState';
import { ContinueJourney } from '../components/ContinueJourney';

type AccountTab = 'rewards' | 'requests' | 'appointments' | 'saved' | 'profile';
type AuthMode = 'register' | 'login' | 'reset';

export function AccountPage() {

  const [searchParams,setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const rawRedirect = searchParams.get('redirect') || '';
  const safeRedirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : null;
  const {
    customer,
    authStatus,
    applyAuthenticatedCustomer,
    signOutCustomer,
    updateCustomerProfile,
    appointments,
    updateAppointmentStatus,
    rescheduleAppointment,
    getSlotState,
    products,
    wishlistIds,
    studios,
    openFrameRequestModal,
    showToast,
  } = useSpexsy();

  const {
    welcomeVoucher,
    voucherStatus,
    issueOneTimeWelcomeVoucher,
    coinWallet,
    rewardConfig,
    frameRequests,
    cancelFrameRequest,
    contactLensRequests,
    cancelContactLensRequest,
    membership,
    prescriptions,
    trackedRepairs,
    reminders,
    challengeTasks,
    feedbackList,
  } = usePlatform();

  const { isFull } = useMotionQuality();

  const initialTabParam = searchParams.get('tab') as AccountTab | null;
  const tab: AccountTab =
    initialTabParam &&
    ['rewards', 'requests', 'appointments', 'saved', 'profile'].includes(initialTabParam)
      ? initialTabParam
      : 'rewards';

  const [authMode, setAuthMode] = useState<AuthMode>(
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );

  const [revealedRewardIds, setRevealedRewardIds] = useState<string[]>([]);
  const [cardTilt, setCardTilt] = useState({ x: 0, y: 0 });
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);

  // Registration, Login & Recovery Form State
  const [emailOtpOpen, setEmailOtpOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailOtpCooldown, setEmailOtpCooldown] = useState(0);
  const [emailOtpBusy, setEmailOtpBusy] = useState(false);

  useEffect(() => {
    if (emailOtpCooldown <= 0) return;
    const timer = window.setTimeout(() => setEmailOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [emailOtpCooldown]);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regStoreId, setRegStoreId] = useState(
    studios[0]?.id || 'spexsy-kengeri'
  );
  const [regBirthMonth, setRegBirthMonth] = useState('October');
  const [regChallengeId, setRegChallengeId] = useState<string | null>(null);
  const [regOtpCode, setRegOtpCode] = useState('');

  const [loginPhone, setLoginPhone] = useState('');
  const [loginChallengeId, setLoginChallengeId] = useState<string | null>(null);
  const [loginOtpCode, setLoginOtpCode] = useState('');

  const [resetContact, setResetContact] = useState('');
  const [resetChallengeId, setResetChallengeId] = useState<string | null>(null);
  const [resetOtpCode, setResetOtpCode] = useState('');

  const [maskedTarget, setMaskedTarget] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [authLoading, setAuthLoading] = useState(false);
  const [claimingVoucher, setClaimingVoucher] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    const modeParam = searchParams.get('mode');
    if (modeParam === 'register') {
      setAuthMode('register');
    }
  }, [searchParams]);

  const [backendAppointments, setBackendAppointments] = useState<PublicAppointment[]>([]);
  const [orderError, setOrderError] = useState('');
  const [backendOrders, setBackendOrders] = useState<ContactLensOrder[]>([]);
  const [aptActionBusyId, setAptActionBusyId] = useState<string | null>(null);
  const [aptError, setAptError] = useState<string | null>(null);

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const sections = [
    { id: 'rewards', label: 'Voucher, Coins & Membership' },
    {
      id: 'requests',
      label: `My Requests (${frameRequests.length + contactLensRequests.length})`,
    },
    {
      id: 'appointments',
      label: `Appointments & Orders (${backendAppointments.length + backendOrders.length})`,
    },
    { id: 'saved', label: `Saved Styles (${savedProducts.length})` },
    { id: 'profile', label: 'Profile & Settings' },
  ] as const;

  useEffect(() => {
    setOrderError('');
    setBackendOrders([]);
    setBackendAppointments([]);
    if (authStatus !== 'authenticated') return;
    let active = true;
    appointmentApi
      .listMyAppointments()
      .then((res) => {
        if (active) setBackendAppointments(res.items);
      })
      .catch(() => {
        // Keep existing state on transient error
      });
    orderApi
      .listCustomerOrders()
      .then((res) => {
        if (active) setBackendOrders(res.orders);
      })
      .catch(() => {
        if (active) setOrderError('Order history unavailable. Please reload to retry.');
      });
    return () => {
      active = false;
    };
  }, [authStatus, customer.customerId]);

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

  const formatAuthError = (err: unknown, fallback: string) => {
    if (err instanceof ApiClientError) {
      return err.message;
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return fallback;
  };

  const resetChallengeState = () => {
    setRegChallengeId(null);
    setRegOtpCode('');
    setLoginChallengeId(null);
    setLoginOtpCode('');
    setResetChallengeId(null);
    setResetOtpCode('');
    setMaskedTarget(null);
    setResendCooldown(0);
    setAuthError(null);
    setAuthNotice(null);
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (regName.trim().length < 2 || !regEmail.includes('@')) {
      setAuthError('Please enter your full name and a valid email address.');
      return;
    }

    setAuthLoading(true);
    try {
      if (!regChallengeId) {
        const res = await authApi.startEmailOtp(regEmail.trim());
        setRegChallengeId('email-otp');
        setMaskedTarget(regEmail.trim());
        setResendCooldown(res.cooldownSeconds || 30);
        setRegOtpCode('');
        setAuthNotice(`Enter the 6-digit verification code sent to ${regEmail.trim()}.`);
        return;
      }

      if (regOtpCode.trim().length !== 6) {
        setAuthError('Please enter the 6-digit verification code.');
        return;
      }

      const verified = await authApi.verifyEmailOtp(regEmail.trim(), regOtpCode.trim());
      let finalCustomer = verified.customer;
      if (regName.trim()) {
        try {
          const updated = await customerApi.updateProfile({
            fullName: regName.trim(),
            preferredStoreId: regStoreId,
            birthMonth: regBirthMonth,
          });
          finalCustomer = updated.customer;
        } catch {
          // keep verified customer if profile update fails
        }
      }
      applyAuthenticatedCustomer(finalCustomer);
      showToast('Account verified via Email OTP!');
      resetChallengeState();
      if (safeRedirect) navigate(safeRedirect);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Unable to verify registration right now. Please try again.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (loginPhone.replace(/\D/g, '').length < 10) {
      setAuthError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setAuthLoading(true);
    try {
      if (!loginChallengeId) {
        const res = await authApi.startLogin({ mobileNumber: loginPhone.trim() });
        setLoginChallengeId(res.challengeId);
        setMaskedTarget(res.maskedDestination);
        setResendCooldown(res.resendCooldownSeconds);
        setLoginOtpCode('');
        setAuthNotice(`If an account exists for ${res.maskedDestination}, enter the 6-digit verification code.`);
        return;
      }

      if (loginOtpCode.trim().length !== 6) {
        setAuthError('Please enter the 6-digit verification code.');
        return;
      }

      const verified = await authApi.verifyLogin({
        challengeId: loginChallengeId,
        otp: loginOtpCode.trim(),
      });
      applyAuthenticatedCustomer(verified.customer);
      showToast('Signed in to your SPEXSY account.');
      resetChallengeState();
      if (safeRedirect) navigate(safeRedirect);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Unable to sign in right now. Please check your OTP and try again.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);

    if (resetContact.replace(/\D/g, '').length < 10) {
      setAuthError('Please enter your registered 10-digit Indian mobile number.');
      return;
    }

    setAuthLoading(true);
    try {
      if (!resetChallengeId) {
        const res = await authApi.startRecover({ mobileNumber: resetContact.trim() });
        setResetChallengeId(res.challengeId);
        setMaskedTarget(res.maskedDestination);
        setResendCooldown(res.resendCooldownSeconds);
        setResetOtpCode('');
        setAuthNotice(`If an account exists for ${res.maskedDestination}, enter the 6-digit recovery code.`);
        return;
      }

      if (resetOtpCode.trim().length !== 6) {
        setAuthError('Please enter the 6-digit recovery code.');
        return;
      }

      const verified = await authApi.verifyRecover({
        challengeId: resetChallengeId,
        otp: resetOtpCode.trim(),
      });
      applyAuthenticatedCustomer(verified.customer);
      showToast('Account recovered and signed in.');
      resetChallengeState();
      if (safeRedirect) navigate(safeRedirect);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Unable to complete account recovery right now.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendCode = async (mode: AuthMode) => {
    if (mode === 'register' && regChallengeId === 'email-otp') {
      setAuthLoading(true);
      try {
        const res = await authApi.startEmailOtp(regEmail.trim());
        setResendCooldown(res.cooldownSeconds || 30);
        setAuthNotice(`A fresh 6-digit code was sent to ${regEmail.trim()}.`);
      } catch (err) {
        setAuthError(formatAuthError(err, 'Unable to resend code right now.'));
      } finally {
        setAuthLoading(false);
      }
      return;
    }
    const activeId =
      mode === 'register'
        ? regChallengeId
        : mode === 'login'
          ? loginChallengeId
          : resetChallengeId;
    if (!activeId || resendCooldown > 0 || authLoading) return;

    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await authApi.resendOtp({ challengeId: activeId });
      if (mode === 'register') setRegChallengeId(res.challengeId);
      if (mode === 'login') setLoginChallengeId(res.challengeId);
      if (mode === 'reset') setResetChallengeId(res.challengeId);
      setMaskedTarget(res.maskedDestination);
      setResendCooldown(res.resendCooldownSeconds);
      setAuthNotice(`A fresh 6-digit verification code has been sent to ${res.maskedDestination}.`);
    } catch (err) {
      setAuthError(formatAuthError(err, 'Please wait before requesting another verification code.'));
    } finally {
      setAuthLoading(false);
    }
  };

  // Signed-Out Customer Auth Gate (Register + Login + Forgot Password)
  if (!customer.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen spx-section">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Editorial Welcome Incentive Panel */}
          <div className="lg:col-span-5 rounded-2xl bg-[#111111] text-[#F8F6EF] p-5 sm:p-8 space-y-6 border border-[#D7F542]/30">
            <SpexsyLogo variant="full" theme="dark" size="sm" />
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D7F542] font-semibold">
                SPEXSY MEMBER BENEFITS
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold leading-tight">
                Your first step towards better vision comes with a ₹500 welcome
                voucher.
              </h1>
              <p className="mt-3 text-xs text-[#F8F6EF]/75 leading-relaxed">
                Register your free SPEXSY account once to unlock your personal
                ₹500 Welcome Voucher (redeemable in store), earn daily SPEXSY
                Coins, request specific frames, and order contact lenses.
              </p>
            </div>

            <ul className="space-y-2.5 text-xs text-[#F8F6EF]/85">
              <li className="flex items-start gap-2">
                <Gift className="w-4 h-4 text-[#D7F542] shrink-0 mt-0.5" />
                <span>
                  <strong>₹500 Welcome Voucher:</strong> Issued once upon
                  verified first-time registration for eligible in-store
                  redemption.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Coins className="w-4 h-4 text-[#D7F542] shrink-0 mt-0.5" />
                <span>
                  <strong>SPEXSY Coins:</strong> Check in daily (1 Coin = ₹1 in
                  eligible store value) and track your streak.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#D7F542] shrink-0 mt-0.5" />
                <span>
                  <strong>Privacy Notice:</strong> Preview sign-in sessions stay
                  strictly in your browser session memory without storing
                  personal data across devices.
                </span>
              </li>
            </ul>
          </div>

          {/* Right Auth Form Card */}
          <div className="lg:col-span-7 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-8 space-y-6">
            {/* Auth Mode Switcher */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
              {(
                [
                  { id: 'register', label: 'Create Account' },
                  { id: 'login', label: 'Sign In' },
                  { id: 'reset', label: 'Forgot Password' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setAuthMode(m.id);
                    resetChallengeState();
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    authMode === m.id
                      ? 'bg-[#151515] text-[#D7F542]'
                      : 'text-[#52524E] hover:text-[#151515]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {authStatus === 'checking' && (
              <p className="font-mono text-[11px] text-[#52524E]">
                Checking active session...
              </p>
            )}

            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-semibold">
                    NEW MEMBER REGISTRATION · UNLOCKS ₹500 VOUCHER ONCE
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                    Create Your SPEXSY Account
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="acc-reg-name" className="block text-xs font-bold mb-1">
                      Full Name *
                    </label>
                    <input
                      id="acc-reg-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Meera Rao"
                      className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                    <div>
                    <label htmlFor="acc-reg-email" className="block text-xs font-bold mb-1">
                      Email Address *
                    </label>
                    <input
                      id="acc-reg-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="meera@example.com"
                      className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="acc-reg-store" className="block text-xs font-bold mb-1">
                      Preferred Bengaluru Studio
                    </label>
                    <select
                      id="acc-reg-store"
                      value={regStoreId}
                      onChange={(e) => setRegStoreId(e.target.value)}
                      className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                    >
                      {studios.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="acc-reg-birth" className="block text-xs font-bold mb-1">
                      Birth Month (Optional)
                    </label>
                    <select
                      id="acc-reg-birth"
                      value={regBirthMonth}
                      onChange={(e) => setRegBirthMonth(e.target.value)}
                      className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                    >
                      {[
                        'January',
                        'February',
                        'March',
                        'April',
                        'May',
                        'June',
                        'July',
                        'August',
                        'September',
                        'October',
                        'November',
                        'December',
                      ].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {regChallengeId && (
                  <div className="p-4 rounded-2xl bg-[#D7F542]/20 border border-[#151515]/20 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#151515]">
                        Mobile Verification · {maskedTarget || 'Your mobile'}
                      </p>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || authLoading}
                        onClick={() => handleResendCode('register')}
                        className="text-[11px] font-semibold text-[#3448F5] disabled:text-[#71717A] cursor-pointer disabled:cursor-not-allowed"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                    <label htmlFor="acc-reg-otp" className="block text-[11px] text-[#52524E]">
                      Enter the 6-digit verification code to activate your account and unlock your one-time ₹500 studio welcome voucher.
                    </label>
                    <input
                      id="acc-reg-otp"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={regOtpCode}
                      onChange={(e) => setRegOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#151515] rounded-xl"
                    />
                  </div>
                )}

                {authNotice && (
                  <p className="text-xs font-medium text-[#151515] bg-[#F8F6EF] border border-[#E4E0D5] px-3 py-2 rounded-xl">
                    {authNotice}
                  </p>
                )}

                {authError && (
                  <p role="alert" className="text-xs font-semibold text-red-600">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] disabled:opacity-60 text-[#151515] text-xs font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  {authLoading
                    ? 'Please wait...'
                    : regChallengeId
                      ? 'Verify & Unlock ₹500 Welcome Voucher'
                      : 'Continue to Verification'}
                </button>
              </form>
            )}

            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-semibold">
                    RETURNING MEMBER SIGN IN · OTP VERIFICATION
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                    Welcome Back to SPEXSY
                  </h2>
                  <p className="mt-1 text-xs text-[#52524E]">
                    Sign in with Google or email to access your vouchers, coin wallet and studio requests.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={async () => {
                    if (googleBusy) return;
                    setAuthError(null);
                    setGoogleBusy(true);
                    try {
                      const data = await authApi.getGoogleAuthUrl();
                      if (data?.url) {
                        window.location.href = data.url;
                        return;
                      }
                      setAuthError('Unable to start Google Sign-In right now. Please try again.');
                    } catch {
                      setAuthError('Unable to start Google Sign-In right now. Please try again.');
                    }
                    setGoogleBusy(false);
                  }}
                  className="w-full py-2.5 px-4 bg-white border border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#151515] font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {googleBusy ? 'Connecting to Google...' : 'Continue with Google'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEmailOtpError(null);
                    setEmailOtpOpen((prev) => !prev);
                  }}
                  className="w-full py-2.5 px-4 bg-white border border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#151515] font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  Continue with Email
                </button>

                {emailOtpOpen && (
                  <div className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
                    {emailOtpError && (
                      <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B]">
                        {emailOtpError}
                      </div>
                    )}
                    <div>
                      <label htmlFor="acc-email-otp" className="block text-xs font-bold mb-1">
                        Email Address *
                      </label>
                      <input
                        id="acc-email-otp"
                        type="email"
                        disabled={emailOtpSent || emailOtpBusy}
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-[#E4E0D5] rounded-xl disabled:opacity-70"
                      />
                    </div>

                    {!emailOtpSent ? (
                      <button
                        type="button"
                        disabled={emailOtpBusy}
                        onClick={async () => {
                          setEmailOtpError(null);
                          setEmailOtpBusy(true);
                          try {
                            const res = await authApi.startEmailOtp(emailInput);
                            setEmailOtpSent(true);
                            setEmailOtpCooldown(res.cooldownSeconds || 60);
                          } catch (err) {
                            setEmailOtpError(
                              err instanceof Error
                                ? err.message
                                : 'Unable to send email verification code.'
                            );
                          } finally {
                            setEmailOtpBusy(false);
                          }
                        }}
                        className="w-full py-2 px-4 bg-[#151515] text-white font-semibold rounded-xl text-xs disabled:opacity-60"
                      >
                        {emailOtpBusy ? 'Sending Code...' : 'Send 6-Digit Code'}
                      </button>
                    ) : (
                      <div className="space-y-2.5">
                        <div>
                          <label htmlFor="acc-email-code" className="block text-xs font-bold mb-1">
                            6-Digit Verification Code *
                          </label>
                          <input
                            id="acc-email-code"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={emailOtpCode}
                            onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="123456"
                            className="w-full px-3.5 py-2 text-sm bg-white border border-[#E4E0D5] rounded-xl tracking-widest font-mono"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={emailOtpBusy || emailOtpCode.length !== 6}
                          onClick={async () => {
                            setAuthError(null);
                            setEmailOtpBusy(true);
                            try {
                              const res = await authApi.verifyEmailOtp(emailInput, emailOtpCode);
                              applyAuthenticatedCustomer(res.customer);
                            } catch (err) {
                              setAuthError(
                                err instanceof Error
                                  ? err.message
                                  : 'Invalid or expired verification code.'
                              );
                            } finally {
                              setEmailOtpBusy(false);
                            }
                          }}
                          className="w-full py-2 px-4 bg-[#3448F5] text-white font-semibold rounded-xl text-xs disabled:opacity-60"
                        >
                          {emailOtpBusy ? 'Verifying...' : 'Verify and Continue'}
                        </button>
                        <div className="flex items-center justify-between text-[11px] text-[#52524E]">
                          <button
                            type="button"
                            disabled={emailOtpCooldown > 0 || emailOtpBusy}
                            onClick={async () => {
                              setAuthError(null);
                              setEmailOtpBusy(true);
                              try {
                                const res = await authApi.startEmailOtp(emailInput);
                                setEmailOtpCooldown(res.cooldownSeconds || 60);
                              } catch (err) {
                                setAuthError(
                                  err instanceof Error ? err.message : 'Unable to resend code.'
                                );
                              } finally {
                                setEmailOtpBusy(false);
                              }
                            }}
                            className="font-semibold text-[#3448F5] disabled:text-[#6E6C64]"
                          >
                            {emailOtpCooldown > 0
                              ? `Resend in ${emailOtpCooldown}s`
                              : 'Resend code'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEmailOtpSent(false);
                              setEmailOtpCode('');
                              setAuthError(null);
                            }}
                            className="hover:underline"
                          >
                            Change email
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E4E0D5]" />
                  <span className="flex-shrink mx-3 text-[11px] font-mono uppercase text-[#6E6C64]">or</span>
                  <div className="flex-grow border-t border-[#E4E0D5]" />
                </div>

                <div>
                  <label htmlFor="acc-phone" className="block text-xs font-bold mb-1">
                    Mobile Number *
                  </label>
                  <input
                    id="acc-phone"
                    name="tel"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    disabled={Boolean(loginChallengeId)}
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    placeholder="98450 12345"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl disabled:opacity-70"
                  />
                </div>

                {loginChallengeId && (
                  <div className="p-4 rounded-2xl bg-[#D7F542]/20 border border-[#151515]/20 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#151515]">
                        Enter 6-Digit OTP · {maskedTarget || 'Your mobile'}
                      </p>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || authLoading}
                        onClick={() => handleResendCode('login')}
                        className="text-[11px] font-semibold text-[#3448F5] disabled:text-[#71717A] cursor-pointer disabled:cursor-not-allowed"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                    <label htmlFor="acc-login-otp" className="sr-only">
                      6-digit sign-in verification code
                    </label>
                    <input
                      id="acc-login-otp"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={loginOtpCode}
                      onChange={(e) => setLoginOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#151515] rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={resetChallengeState}
                      className="text-[11px] text-[#52524E] underline cursor-pointer"
                    >
                      Use a different mobile number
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
                  className="w-full py-3.5 min-h-[44px] text-xs font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] disabled:opacity-60 rounded-xl cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  {authLoading
                    ? 'Please wait...'
                    : loginChallengeId
                      ? 'Verify OTP & Sign In'
                      : 'Send Verification OTP'}
                </button>
              </form>
            )}

            {authMode === 'reset' && (
              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-semibold">
                    ACCOUNT RECOVERY
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                    Recover Your Account
                  </h2>
                  <p className="mt-1 text-xs text-[#52524E]">
                    Enter your registered 10-digit mobile number to verify your identity with a one-time code.
                  </p>
                </div>
                <div>
                  <label htmlFor="acc-recover-phone" className="block text-xs font-bold mb-1">
                    Registered Mobile Number *
                  </label>
                  <input
                    id="acc-recover-phone"
                    name="tel"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    disabled={Boolean(resetChallengeId)}
                    value={resetContact}
                    onChange={(e) => setResetContact(e.target.value)}
                    placeholder="98450 12345"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl disabled:opacity-70"
                  />
                </div>

                {resetChallengeId && (
                  <div className="p-4 rounded-2xl bg-[#D7F542]/20 border border-[#151515]/20 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#151515]">
                        Recovery OTP · {maskedTarget || 'Your mobile'}
                      </p>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || authLoading}
                        onClick={() => handleResendCode('reset')}
                        className="text-[11px] font-semibold text-[#3448F5] disabled:text-[#71717A] cursor-pointer disabled:cursor-not-allowed"
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                      </button>
                    </div>
                    <label htmlFor="acc-reset-otp" className="sr-only">
                      6-digit account recovery verification code
                    </label>
                    <input
                      id="acc-reset-otp"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={resetOtpCode}
                      onChange={(e) => setResetOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit recovery OTP"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest bg-white border border-[#151515] rounded-xl"
                    />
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
                  className="w-full py-3.5 rounded-xl bg-[#151515] text-[#D7F542] disabled:opacity-60 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                >
                  <KeyRound className="w-4 h-4" />
                  {authLoading
                    ? 'Please wait...'
                    : resetChallengeId
                      ? 'Verify & Recover Account'
                      : 'Send Recovery OTP'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell space-y-8">
        {/* Top Profile Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-7 border-b border-[#E4E0D5]">
          <div>
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              UNIFIED CUSTOMER REWARDS &amp; REQUESTS · KENGERI &amp; MALLATHALLI
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#151515]">
              Hello, {customer.name}
            </h1>
            <p className="text-xs text-[#52524E] mt-1">
              Member ID{' '}
              <span className="font-mono font-bold text-[#151515]">
                {membership.memberCode}
              </span>{' '}
              · {customer.mobileNumber} · {customer.email || 'No email set'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start">
            <Link
              to="/rewards/wallet"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#151515] text-[#D7F542] hover:bg-[#3448F5] hover:text-white rounded-xl transition-colors"
            >
              <Coins className="w-4 h-4" />
              {coinWallet.balance} Coins (₹
              {coinWallet.balance * rewardConfig.coinInrValue})
            </Link>
            <button
              type="button"
              onClick={() => { void signOutCustomer().then(() => navigate('/', { replace: true })); }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs font-semibold bg-white border border-[#E4E0D5] hover:border-[#151515] rounded-xl cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Unified Customer Quick-Access Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {[
            {
              to: '/rewards/wallet',
              icon: Coins,
              label: 'Coins Wallet',
              meta: `${coinWallet.balance} Coins`,
            },
            {
              to: '/contact-lenses',
              icon: Eye,
              label: 'Contact Lenses',
              meta: `${contactLensRequests.length} req`,
            },
            {
              to: '/prescriptions',
              icon: FileText,
              label: 'Prescriptions',
              meta: 'View history',
            },
            {
              to: '/repairs',
              icon: Wrench,
              label: 'Repairs',
              meta: `${trackedRepairs.length} ticket${trackedRepairs.length === 1 ? '' : 's'}`,
            },
            {
              to: '/referrals',
              icon: Users,
              label: 'Referrals',
              meta: 'View history',
            },
            {
              to: '/care?tab=tracker',
              icon: ClipboardCheck,
              label: 'Care Hub',
              meta: 'Logs & Timer',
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
              meta: `${challengeDone}/${challengeTasks.length}`,
            },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.to}
                to={tile.to}
                className="group p-3.5 rounded-2xl bg-white border border-[#E4E0D5] hover:border-[#151515] transition-all flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 text-[#3448F5]" />
                  <ArrowRight className="w-4 h-4 text-[#52524E] group-hover:translate-x-0.5 transition-transform" />
                </div>
                <div>
                  <p className="font-display text-xs font-bold text-[#151515]">
                    {tile.label}
                  </p>
                  <p className="font-mono text-[10px] text-[#52524E] mt-0.5">
                    {tile.meta}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Single Contextual Journey Reminder (Max 1) */}
        <ContinueJourney exclude={['profile']} />

        <SwipeTabs
          label="account section"
          items={sections.map(item=>item.label)}
          index={sections.findIndex(item=>item.id===tab)}
          select={index=>{
            const next=new URLSearchParams(searchParams)
            next.set('tab',sections[index].id)
            setSearchParams(next,{replace:true,state:{preserveScroll:true}})
          }}
        />

        {/* TAB 1: PRIORITISED ₹500 WELCOME VOUCHER + DAILY CHECK-IN + DIGITAL MEMBERSHIP */}
        {tab === 'rewards' && (
          <div className="space-y-8">
            {/* Priority 1: ₹500 Welcome Voucher */}
            {!welcomeVoucher && (
              <div className="rounded-2xl bg-white border border-[#E4E0D5] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" role="status">
                <div>
                  <h2 className="font-display font-bold text-[#151515]">₹500 Welcome Voucher</h2>
                  <p className="text-xs text-[#52524E] mt-1">
                    {voucherStatus || 'Valid on eligible in-store spectacle purchases of ₹2,000 or more (30-day validity, one per customer).'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={claimingVoucher}
                  onClick={async () => {
                    if (claimingVoucher) return;
                    setClaimingVoucher(true);
                    try {
                      await issueOneTimeWelcomeVoucher(customer.customerId);
                    } finally {
                      setClaimingVoucher(false);
                    }
                  }}
                  className="shrink-0 px-5 py-2.5 rounded-xl bg-[#151515] text-white text-xs font-semibold hover:bg-[#2B2B2B] disabled:opacity-60 transition-colors"
                >
                  {claimingVoucher ? 'Claiming...' : 'Claim ₹500 Voucher'}
                </button>
              </div>
            )}
            {welcomeVoucher && <WelcomeVoucherCard voucher={welcomeVoucher} />}

            {/* Priority 2: SPEXSY Coins & Daily Check-In */}
            <DailyCheckInWidget />

            {/* Priority 3: Digital Membership Card + Member Status */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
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
                  className="spexsy-membership-card relative overflow-hidden rounded-2xl bg-[#151515] text-[#F8F6EF] p-7 sm:p-9 min-h-[268px] flex flex-col justify-between shadow-[0_18px_48px_-24px_rgba(21,21,21,0.32)] border border-white/15"
                >
                  <div className="relative z-10 flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      <SpexsyLogo
                        variant="full"
                        theme="dark"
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
                        MEMBERSHIP
                      </p>
                      <p className="font-mono font-bold text-[#D7F542] mt-0.5 tabular-nums">
                        {membership.memberCode}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>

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
                      {!membership.customerId ? 'Status unavailable' : membership.hasVerifiedPurchase
                        ? 'Purchase Verified'
                        : 'Awaiting Verified Purchase'}
                    </span>
                  </div>

                  <ul className="space-y-2.5 text-xs text-[#52524E]">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                      <span>
                        Recognised seamlessly across both{' '}
                        <strong>SPEXSY Kengeri</strong> and{' '}
                        <strong>SPEXSY Mallathalli</strong> studios.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                      <span>
                        Welcome vouchers, SPEXSY Coin redemptions, and referral
                        purchases are verified strictly by store staff.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                      <span>
                        See your referral history in your account.
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#F2EFE7]">
                  <Link
                    to="/feedback"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515]"
                  >
                    <MessageSquareHeart className="w-4 h-4 text-[#FF794A]" />
                    Share Visit Feedback ({feedbackList.length})
                  </Link>
                  <Link
                    to="/stores"
                    className="ml-auto text-xs font-bold text-[#3448F5] hover:underline"
                  >
                    Visit Studio for Verification
                  </Link>
                </div>
              </div>
            </div>

            {/* Birthday & Additional Store Privileges */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {membership.rewards
                .filter((rew) => rew.type === 'birthday')
                .map((rew) => {
                  const revealed =
                    revealedRewardIds.includes(rew.id) ||
                    rew.status === 'Redeemed';
                  return (
                    <div
                      key={rew.id}
                      className="rounded-2xl border bg-[#DCD2FF]/45 border-[#3448F5]/25 p-6 sm:p-7 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-[#151515]">
                            <Sparkles className="w-4 h-4 text-[#3448F5]" />
                            BIRTHDAY PRIVILEGE
                          </span>
                          <span className="px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold bg-white text-[#151515] border border-[#151515]/15">
                            {rew.status}
                          </span>
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[#151515]">
                          {rew.title}
                        </h3>
                        <p className="text-xs text-[#151515]/85">
                          {rew.benefitSummary}
                        </p>
                      </div>

                      {revealed ? (
                        <div className="p-4 rounded-xl bg-white border border-dashed border-[#151515]/35 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-mono text-[#52524E]">
                              IN-STORE COUPON CODE
                            </p>
                            <p className="font-mono text-lg font-bold text-[#151515]">
                              {rew.couponCode}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold text-[#52524E]">
                            {rew.status === 'Redeemed'
                              ? `Redeemed at ${rew.redeemedStoreName}`
                              : 'Staff verifies at studio desk'}
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleReveal(rew.id)}
                          className="w-full py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors cursor-pointer"
                        >
                          Reveal Birthday Privilege Code
                        </button>
                      )}
                    </div>
                  );
                })}

              <div className="rounded-2xl bg-white border border-[#E4E0D5] p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-semibold">
                    REFER A FRIEND
                  </p>
                  <h3 className="font-display text-2xl font-bold text-[#151515]">
                    Referral history
                  </h3>
                  <p className="text-xs text-[#52524E] leading-relaxed">
                    New invitations and rewards are currently unavailable.
                  </p>
                </div>
                <Link
                  to="/referrals"
                  className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold transition-colors"
                >
                  <Users className="w-4 h-4" />
                  Open Referral Dashboard
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MY FRAME REQUESTS & CONTACT LENS REQUESTS */}
        {tab === 'requests' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
            {/* Frame Requests */}
            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-semibold">
                    EYEWEAR ENQUIRIES
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#151515]">
                    My Frame Requests ({frameRequests.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => openFrameRequestModal()}
                  className="px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold cursor-pointer"
                >
                  + Request Frame
                </button>
              </div>

              {frameRequests.length === 0 ? (
                <EmptyState
                  variant="spectacles"
                  compact
                  tone="ivory"
                  title="No frame requests yet."
                  description="Explore our lookbook or request any style to check availability at Kengeri or Mallathalli."
                  primaryAction={{
                    label: 'Request a Frame',
                    onClick: () => openFrameRequestModal(),
                  }}
                  secondaryAction={{ label: 'Explore Frames', to: '/shop' }}
                />
              ) : (
                <div className="space-y-4">
                  {frameRequests.map((fr) => (
                    <div
                      key={fr.id}
                      className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#3448F5]">
                            {fr.referenceCode}
                          </p>
                          <h3 className="font-display text-base font-bold text-[#151515]">
                            {fr.frameName}
                          </h3>
                          <p className="text-[11px] text-[#52524E]">
                            {fr.category} · {fr.preferredShape} ·{' '}
                            {fr.preferredColour}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                          {fr.status}
                        </span>
                      </div>

                      <p className="text-[11px] font-mono text-[#52524E]">
                        Store: {fr.preferredStoreName} · Created: {fr.createdAt}
                      </p>

                      {fr.staffNote && (
                        <p className="text-xs bg-white p-3 rounded-xl border border-[#E4E0D5]">
                          <strong>Studio Update:</strong> {fr.staffNote}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E0D5]">
                        <Link
                          to="/book"
                          className="text-xs font-bold text-[#3448F5] hover:underline"
                        >
                          Book In-Store Visit
                        </Link>
                        {fr.status !== 'Completed' &&
                          fr.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => cancelFrameRequest(fr.id)}
                              className="text-xs font-semibold text-[#52524E] hover:text-red-600 cursor-pointer"
                            >
                              Cancel Request
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contact Lens Requests */}
            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-semibold">
                    LOCAL DELIVERY &amp; STORE PICKUP
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#151515]">
                    Contact Lens Requests ({contactLensRequests.length})
                  </h2>
                </div>
                <Link
                  to="/contact-lenses"
                  className="px-4 py-2 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold"
                >
                  + Request Lenses
                </Link>
              </div>

              {contactLensRequests.length === 0 ? (
                <EmptyState
                  variant="spectacles"
                  compact
                  tone="ivory"
                  title="No contact lens requests yet."
                  description="Browse daily, monthly, toric, and coloured contact lenses for store pickup or local delivery."
                  primaryAction={{ label: 'Explore Contact Lenses', to: '/contact-lenses' }}
                />
              ) : (
                <div className="space-y-4">
                  {contactLensRequests.map((req) => (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs font-bold text-[#3448F5]">
                            {req.referenceCode}
                          </p>
                          <h3 className="font-display text-base font-bold text-[#151515]">
                            {req.categoryName} · {req.quantityBoxes} Box(es)
                          </h3>
                          <p className="text-[11px] text-[#52524E]">
                            {req.optionLabel}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                          {req.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#52524E]">
                        <span className="inline-flex items-center gap-1">
                          {req.fulfilmentMode === 'local_delivery' ? (
                            <Truck className="w-4 h-4 text-[#3448F5]" />
                          ) : (
                            <Store className="w-4 h-4 text-[#3448F5]" />
                          )}
                          {req.fulfilmentMode === 'local_delivery'
                            ? `Local Delivery (${req.deliveryAddress?.distanceKm} km)`
                            : 'Collect From Store'}
                        </span>
                        <span>·</span>
                        <span>{req.storeName}</span>
                      </div>

                      {req.staffNote && (
                        <p className="text-xs bg-white p-3 rounded-xl border border-[#E4E0D5]">
                          <strong>Studio Update:</strong> {req.staffNote}
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-[#E4E0D5]">
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#52524E]">
                          <Package className="w-4 h-4" />
                          Rx:{' '}
                          {req.prescriptionVerified
                            ? 'Verified'
                            : 'Pending Check'}
                        </span>
                        {req.status !== 'Completed' &&
                          req.status !== 'Cancelled' && (
                            <button
                              type="button"
                              onClick={() => cancelContactLensRequest(req.id)}
                              className="text-xs font-semibold text-[#52524E] hover:text-red-600 cursor-pointer"
                            >
                              Cancel Request
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: APPOINTMENTS */}
        {tab === 'appointments' && (
          <div className="space-y-8">
            {aptError && (
              <div className="p-3 rounded-xl bg-[#FF794A]/15 border border-[#FF794A]/40 text-xs text-[#151515]">
                {aptError}
              </div>
            )}
            {orderError && <p role="alert">{orderError}</p>}
            {backendOrders.length > 0 && (
              <div className="space-y-3 mb-6" data-testid="customer-contact-lens-orders">
                <h4 className="font-display text-base font-bold text-[#151515]">
                  Contact Lens Orders ({backendOrders.length})
                </h4>
                {backendOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white rounded-2xl border border-[#E4E0D5] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-[#151515]">
                        {ord.reference}
                      </span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#D7F542] text-[#151515]">
                        {ord.orderStatus} · {ord.paymentStatus}
                      </span>
                    </div>
                    <div className="text-xs text-[#52524E]">
                      {ord.statusHistory.length > 0 && <p>{ord.statusHistory.map(h => h.status.replace(/_/g, ' ')).join(' ')}</p>}
                      {ord.items.map((item) => (
                        <p key={item.id}>
                          {item.productName} ({item.sku}) × {item.quantity}
                        </p>
                      ))}
                      <p className="mt-1 font-semibold text-[#151515]">
                        Total: ₹{Math.round(ord.totalPayablePaise / 100).toLocaleString('en-IN')} ·{' '}
                        {ord.fulfilmentMethod.replace(/_/g, ' ')} ({ord.assignedStoreId.toUpperCase()})
                      </p>
                    </div>
                    {ord.orderStatus !== 'DELIVERED' &&
                      ord.orderStatus !== 'COLLECTED' &&
                      ord.orderStatus !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            setOrderError('');
                            const res = await orderApi.cancelCustomerOrder(ord.id).catch(() => {
                              setOrderError('Could not confirm cancellation. Refresh your orders before retrying.');
                            });
                            if (!res) return;
                            setBackendOrders((prev) =>
                              prev.map((o) => (o.id === ord.id ? res.order : o))
                            );
                          }}
                          className="px-3 py-1 rounded-lg border border-[#E4E0D5] text-xs font-semibold text-[#991B1B]"
                        >
                          Cancel Order
                        </button>
                      )}
                  </div>
                ))}
              </div>
            )}

            {backendAppointments.length === 0 ? (
              <EmptyState
                variant="appointments"
                eyebrow="STUDIO APPOINTMENTS"
                title="Ready for clearer vision?"
                description="Arrange an eye checkup at your nearest SPEXSY store."
                primaryAction={{ label: 'Book Eye Checkup', to: '/book' }}
                secondaryAction={{ label: 'Find a Store', to: '/stores' }}
              />
            ) : (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-xl font-bold">
                    Studio Appointments ({backendAppointments.length})
                  </h2>
                  <Link
                    to="/book"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#D7F542] text-[#151515] rounded-lg"
                  >
                    <Calendar className="w-4 h-4" />
                    New Booking
                  </Link>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {backendAppointments.map((apt) => {
                    const canModify = ['PENDING', 'CONFIRMED', 'RESCHEDULE_PROPOSED'].includes(apt.status);
                    const busy = aptActionBusyId === apt.id;
                    return (
                      <div
                        key={apt.id}
                        data-testid={`customer-appointment-${apt.reference}`}
                        className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-[#3448F5]">{apt.reference}</span>
                          <span className="px-2.5 py-0.5 rounded-full font-mono text-[11px] font-bold bg-[#F8F6EF] text-[#151515] border border-[#E4E0D5]">
                            {apt.status}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-display text-lg font-bold text-[#151515]">{apt.serviceName}</h3>
                          <p className="text-xs text-[#52524E] mt-0.5">{apt.storeName}</p>
                          <p className="font-mono text-xs font-semibold text-[#151515] mt-1 tabular-nums">
                            {apt.dateIst} · {apt.timeSlot}
                          </p>
                        </div>
                        {apt.status === 'RESCHEDULE_PROPOSED' && apt.proposedDateIst && apt.proposedTimeSlot && (
                          <div className="p-3 rounded-xl bg-[#DCD2FF]/35 border border-[#3448F5]/25 text-xs space-y-2">
                            <p className="font-semibold text-[#151515]">
                              Studio proposed new slot: {apt.proposedDateIst} · {apt.proposedTimeSlot}
                            </p>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setAptActionBusyId(apt.id);
                                setAptError(null);
                                try {
                                  const res = await appointmentApi.acceptProposedReschedule(apt.id);
                                  setBackendAppointments((prev) =>
                                    prev.map((item) => (item.id === apt.id ? res.appointment : item))
                                  );
                                } catch (err) {
                                  setAptError(err instanceof Error ? err.message : 'Unable to accept reschedule.');
                                } finally {
                                  setAptActionBusyId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#3448F5] text-white font-semibold"
                            >
                              Accept Proposed Slot
                            </button>
                          </div>
                        )}
                        {canModify && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setAptActionBusyId(apt.id);
                                setAptError(null);
                                try {
                                  const res = await appointmentApi.cancelMyAppointment(apt.id, 'Cancelled by customer.');
                                  setBackendAppointments((prev) =>
                                    prev.map((item) => (item.id === apt.id ? res.appointment : item))
                                  );
                                } catch (err) {
                                  setAptError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
                                } finally {
                                  setAptActionBusyId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold text-[#151515] hover:bg-[#F8F6EF]"
                            >
                              Cancel Appointment
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {backendAppointments.length === 0 && (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-[#52524E]">No studio appointments yet.</p>
                <Link to="/book" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#D7F542] text-[#151515] rounded-lg">
                  <Calendar className="w-4 h-4" />
                  New Booking
                </Link>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: SAVED STYLES */}
        {tab === 'saved' && (
          savedProducts.length === 0 ? (
            <EmptyWishlist />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )
        )}

        {/* TAB 5: PROFILE & SETTINGS */}
        {tab === 'profile' && <CustomerProfilePanel />}
      </div>
    </div>
  );
}
