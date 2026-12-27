import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useMemo,
  useState,
} from 'react';
import { voucherApi } from '../services/voucherApi';
import { loyaltyApi } from '../services/loyaltyApi';
import { careApi } from '../services/careApi';
import type { RepairRequest as BackendRepairRequest } from '../../shared/contracts/care';
import type { IssuedVoucher } from '../../shared/contracts/vouchers';
import {
  CareActivityLog,
  CareTaskItem,
  ChallengeTask,
  CoinRedemptionRequest,
  CoinWalletState,
  ContactLensFulfilmentStatus,
  ContactLensRequest,
  CustomerMembership,
  EyeCareReminder,
  FrameRequest,
  FrameRequestStatus,
  PrescriptionSubmission,
  ReferralEntry,
  ReferralStatus,
  RepairStage,
  RewardConfig,
  StaffAuditEntry,
  StaffSession,
  TrackedRepair,
  VisitFeedback,
  WelcomeVoucher,
} from '../types/platform';
import {
  createInitialAuditLog,
  createInitialCareLogs,
  createInitialCareTasks,
  createInitialChallengeTasks,
  createInitialCoinWallet,
  createInitialContactLensRequests,
  createInitialFeedback,
  createInitialFrameRequests,
  createInitialMembership,
  createInitialPrescriptions,
  createInitialReferrals,
  createInitialReminders,
  createInitialRewardConfig,
  createInitialTrackedRepairs,
  createInitialWelcomeVoucher,
} from '../data/platformData';
import {
  coinWalletAdapter,
  getIstDateKey,
  getOffsetIstDateKey,
  voucherAdapter,
} from '../services/spexsyPlatformAdapter';
import { useSpexsy } from './SpexsyContext';

interface PlatformContextValue {
  // Configurable Reward Policy (Staff-editable in Preview)
  rewardConfig: RewardConfig;
  staffUpdateRewardConfig: (patch: Partial<RewardConfig>) => void;

  // ₹500 Welcome Voucher (Issued once on first eligible registration; Staff-redeemed only)
  welcomeVoucher: WelcomeVoucher | null;
  voucherStatus: string;
  allIssuedVouchers: WelcomeVoucher[];
  newlyIssuedVoucherModal: WelcomeVoucher | null;
  dismissWelcomeVoucherModal: () => void;
  issueOneTimeWelcomeVoucher: (customerId: string) => Promise<WelcomeVoucher | null>;
  staffRedeemWelcomeVoucher: (
    voucherIdOrCode: string,
    storeId: string,
    storeName: string
  ) => { ok: boolean; message: string };

  // SPEXSY Coins Wallet, Daily Check-In & In-Store Coin Redemption
  coinWallet: CoinWalletState;
  hasCheckedInTodayIst: boolean;
  pendingHeldCoins: number;
  availableRedeemableCoins: number;
  claimDailyCoin: () => { ok: boolean; message: string; coinsAwarded: number };
  requestCoinRedemption: (
    coinsRequested: number,
    storeId: string,
    storeName: string
  ) => { ok: boolean; message: string; request?: CoinRedemptionRequest };
  cancelCoinRedemption: (requestId: string) => void;
  staffApproveCoinRedemption: (requestId: string, staffNote?: string) => void;
  staffRejectCoinRedemption: (requestId: string, staffNote?: string) => void;
  staffAdjustCoins: (delta: number, reason: string, storeName: string, targetCustomerId?: string, idempotencyKey?: string) => Promise<boolean>;

  // Eyewear Frame Requests
  frameRequests: FrameRequest[];
  submitFrameRequest: (
    payload: Omit<
      FrameRequest,
      'id' | 'referenceCode' | 'customerId' | 'status' | 'createdAt' | 'timeline' | 'isDemoRecord'
    >
  ) => FrameRequest;
  cancelFrameRequest: (id: string) => void;
  staffUpdateFrameRequest: (
    id: string,
    status: FrameRequestStatus,
    staffNote: string
  ) => void;

  // Contact Lens Requests & 3 km Local Delivery / Store Pickup
  contactLensRequests: ContactLensRequest[];
  submitContactLensRequest: (
    payload: Omit<
      ContactLensRequest,
      | 'id'
      | 'referenceCode'
      | 'customerId'
      | 'prescriptionVerified'
      | 'status'
      | 'createdAt'
      | 'timeline'
      | 'isDemoRecord'
    >
  ) => ContactLensRequest;
  cancelContactLensRequest: (id: string) => void;
  staffUpdateContactLensRequest: (
    id: string,
    status: ContactLensFulfilmentStatus,
    staffNote: string,
    prescriptionVerified?: boolean
  ) => void;

  // Feature 06 — Prescriptions (In-Memory Only)
  prescriptions: PrescriptionSubmission[];
  addPrescriptionSubmission: (
    payload: Omit<PrescriptionSubmission, 'id' | 'status' | 'submittedAt' | 'isDemoRecord'>
  ) => PrescriptionSubmission;
  staffReviewPrescription: (id: string, staffReviewNote: string) => void;

  // Feature 07 & 08 — Membership, Visits & Rewards (Staff-Verified Only)
  membership: CustomerMembership;
  staffVerifyVisit: (appointmentRef: string, storeName: string) => void;
  staffVerifyPurchase: (storeId: string, storeName: string, summary: string) => void;
  staffRedeemReward: (rewardId: string, storeName: string) => void;

  // Feature 09 — Refer a Friend (Unlocked strictly after verified purchase; anti-abuse checks)
  referrals: ReferralEntry[];
  addReferralInvite: (
    friendName: string,
    friendContactMasked: string
  ) => { ok: boolean; message: string };
  staffUpdateReferralStatus: (id: string, status: ReferralStatus, storeName?: string) => void;

  // Feature 11 — Frame Care Tracker
  careTasks: CareTaskItem[];
  careLogs: CareActivityLog[];
  toggleCareTask: (taskId: string) => void;
  logCareActivity: (
    type: CareActivityLog['type'],
    title: string,
    notes?: string
  ) => void;

  // Feature 14 — Eye-Care Check Reminders
  reminders: EyeCareReminder[];
  addReminder: (payload: Omit<EyeCareReminder, 'id' | 'status'>) => void;
  toggleReminderEnabled: (id: string) => void;
  updateReminderChannel: (id: string, channel: EyeCareReminder['channel']) => void;
  staffMarkReminderSent: (id: string) => void;

  // Feature 15 — Tracked Repairs (Canonical Repair Stages)
  trackedRepairs: TrackedRepair[];
  createTrackedRepair: (payload: {
    customerName: string;
    mobileNumber: string;
    storeId: string;
    storeName: string;
    frameModel: string;
    issueDescription: string;
    photoName?: string;
  }) => TrackedRepair;
  staffUpdateTrackedRepair: (
    id: string,
    stage: RepairStage,
    staffNote: string,
    collectionInstructions?: string
  ) => void;

  // Feature 16 — Weekly Eye-Care Challenge
  challengeTasks: ChallengeTask[];
  challengeStreakWeeks: number;
  toggleChallengeTask: (taskId: string) => void;
  resetWeeklyChallenge: () => void;

  // Feature 17 — Post-Visit Feedback
  feedbackList: VisitFeedback[];
  recordFeedback: (entry: VisitFeedback) => void;
  staffResolveCallback: (id: string) => void;

  // Store Operations Dashboard — Staff Session & Audit Trail (In-Memory Only)
  staffSession: StaffSession;
  signInDemoStaff: (
    staffName: string,
    role: StaffSession['role'],
    assignedStoreId: StaffSession['assignedStoreId']
  ) => void;
  signOutDemoStaff: () => void;
  auditLog: StaffAuditEntry[];
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

function nowLabel(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export function PlatformProvider({ children }: { children: ReactNode }) {
  const { showToast, customer } = useSpexsy();

  // Configurable reward rules
  const [rewardConfig, setRewardConfig] = useState<RewardConfig>(() =>
    createInitialRewardConfig()
  );

  // Welcome vouchers (1 per unique customerId — strictly enforced)
  const [allIssuedVouchers, setAllIssuedVouchers] = useState<WelcomeVoucher[]>(() => import.meta.env.DEV ? [createInitialWelcomeVoucher()] : []);
  const [serverWelcomeVoucher, setServerWelcomeVoucher] =
    useState<WelcomeVoucher | null>(null);
  const [newlyIssuedVoucherModal, setNewlyIssuedVoucherModal] =
    useState<WelcomeVoucher | null>(null);

  // SPEXSY Coins Wallet
  const [coinWallet, setCoinWallet] = useState<CoinWalletState>(() =>
    createInitialCoinWallet()
  );

  // Frame Requests & Contact Lens Requests
  const [frameRequests, setFrameRequests] = useState<FrameRequest[]>(() =>
    import.meta.env.DEV ? createInitialFrameRequests() : []
  );
  const [contactLensRequests, setContactLensRequests] = useState<ContactLensRequest[]>(() =>
    import.meta.env.DEV ? createInitialContactLensRequests() : []
  );

  // Preserved Existing Platform State
  const [prescriptions, setPrescriptions] = useState<PrescriptionSubmission[]>(() =>
    import.meta.env.DEV ? createInitialPrescriptions() : []
  );
  const emptyMembership: CustomerMembership = {
    customerId: '', memberCode: 'Unavailable', tierLabel: 'SPEXSY account', joinedLabel: '',
    homeStoreId: '', verifiedVisitsCount: 0, hasVerifiedPurchase: false, verifiedPurchases: [], rewards: [],
  };
  const [membership, setMembership] = useState<CustomerMembership>(() =>
    import.meta.env.DEV && !customer.signedIn ? createInitialMembership() : emptyMembership
  );
  const [referrals, setReferrals] = useState<ReferralEntry[]>(() =>
    import.meta.env.DEV ? createInitialReferrals() : []
  );
  const [careTasks, setCareTasks] = useState<CareTaskItem[]>(() =>
    createInitialCareTasks()
  );
  const [careLogs, setCareLogs] = useState<CareActivityLog[]>(() =>
    import.meta.env.DEV ? createInitialCareLogs() : []
  );
  const [reminders, setReminders] = useState<EyeCareReminder[]>(() =>
    import.meta.env.DEV ? createInitialReminders() : []
  );
  const [trackedRepairs, setTrackedRepairs] = useState<TrackedRepair[]>(() =>
    import.meta.env.DEV ? createInitialTrackedRepairs() : []
  );
  const [challengeTasks, setChallengeTasks] = useState<ChallengeTask[]>(() =>
    import.meta.env.DEV ? createInitialChallengeTasks() : []
  );

  // Clear synthetic demo records whenever a real customer is signed in
  useEffect(() => {
    if (!customer.signedIn || !customer.customerId) {
      setMembership(emptyMembership);
      setReferrals([]);
      return;
    }
    setPrescriptions([]);
    setReferrals([]);
    setReminders([]);
    setTrackedRepairs([]);
    setChallengeTasks([]);
    let active = true;
    setMembership(emptyMembership);
    void loyaltyApi.getReferrals().then(({referral}) => {
      if (!active || referral.customerId !== customer.customerId || !referral.membership) return;
      const info = referral.membership;
      setMembership({...emptyMembership,customerId: referral.customerId,memberCode: info.memberCode,
        tierLabel: 'SPEXSY member',joinedLabel: 'Joined ' + new Date(info.joinedAt).toLocaleDateString('en-IN'),
        hasVerifiedPurchase: info.hasVerifiedPurchase});
      setReferrals(referral.referrals.map(r => ({
        id:r.id,friendName:r.referredName,friendContactMasked:'',invitedAt:r.createdAt,
        status:r.status === 'QUALIFIED' || r.status === 'REWARDED' ? 'Verified' : r.status === 'REGISTERED' ? 'Visited Studio' : 'Invited',
        rewardNote:r.status,
      })));
    }).catch(() => { if (active) setMembership(emptyMembership); });
    return () => { active = false; };
  }, [customer.signedIn, customer.customerId]);
  const [challengeStreakWeeks, setChallengeStreakWeeks] = useState(2);
  const [feedbackList, setFeedbackList] = useState<VisitFeedback[]>(() =>
    import.meta.env.DEV ? createInitialFeedback() : []
  );

  // Staff Operations session starts signed out to enforce explicit staff auth gating
  const [staffSession, setStaffSession] = useState<StaffSession>({
    signedIn: false,
    staffName: '',
    role: 'Store Manager',
    assignedStoreId: 'all',
  });
  const [auditLog, setAuditLog] = useState<StaffAuditEntry[]>(() =>
    import.meta.env.DEV ? createInitialAuditLog() : []
  );

  const appendAudit = useCallback(
    (action: string, targetRef: string, storeName: string) => {
      const actor = staffSession.signedIn
        ? `${staffSession.staffName} (${staffSession.role})`
        : 'Staff Operator (Demo)';
      setAuditLog((prev) => [
        {
          id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowLabel(),
          actor,
          action,
          targetRef,
          storeName,
        },
        ...prev,
      ]);
    },
    [staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  const mapIssuedToWelcomeVoucher = useCallback((v: IssuedVoucher): WelcomeVoucher => {
    const statusMap: Record<string, WelcomeVoucher['status']> = {
      ACTIVE: 'Available',
      REDEEMED: 'Redeemed',
      EXPIRED: 'Expired',
      CANCELLED: 'Cancelled',
    };
    const amountInr = Math.round(v.discountAmountPaise / 100);
    const minInr = Math.round(v.minPurchasePaise / 100);
    return {
      id: v.id,
      customerId: v.customerId,
      voucherCode: v.displayCode,
      qrOpaqueToken: v.qrToken,
      amountInr,
      issuedAt: v.issuedAt,
      expiresAt: v.expiresAt,
      status: statusMap[v.status] ?? 'Expired',
      termsSummary: `₹${amountInr} off on ₹${minInr.toLocaleString('en-IN')}+ in-store spectacle purchases.`,
      redeemedAt: v.redeemedAt,
      redeemedStoreId: v.redeemedStoreId,
      redeemedStoreName: v.redeemedStoreId,
      isDemoRecord: false,
    };
  }, []);

  const [voucherStatus, setVoucherStatus] = useState('');
  useEffect(() => {
    let active = true;
    setServerWelcomeVoucher(null);
    setVoucherStatus('');
    if (!customer.signedIn || !customer.customerId) return;
    void voucherApi.getWelcomeEligibility().then(result => {
      if (!active) return;
      if (result.existingVoucher) {
        setServerWelcomeVoucher(mapIssuedToWelcomeVoucher(result.existingVoucher));
      } else {
        setVoucherStatus(result.eligible ? 'Eligible · No voucher issued yet' : 'No active voucher');
      }
    }).catch(() => { if (active) setVoucherStatus('Status unavailable'); });
    return () => { active = false; };
  }, [customer.signedIn, customer.customerId, mapIssuedToWelcomeVoucher]);

  // Active customer's welcome voucher (never fall back to another customer's record when signed out)
  const welcomeVoucher = useMemo(
    () =>
      customer.signedIn && customer.customerId
        ? (serverWelcomeVoucher?.customerId === customer.customerId ? serverWelcomeVoucher : null) ??
          allIssuedVouchers.find((v) => v.customerId === customer.customerId) ??
          null
        : null,
    [allIssuedVouchers, customer.customerId, customer.signedIn, serverWelcomeVoucher]
  );

  const dismissWelcomeVoucherModal = useCallback(() => {
    setNewlyIssuedVoucherModal(null);
  }, []);

  const issueOneTimeWelcomeVoucher = useCallback(
    async (customerId: string): Promise<WelcomeVoucher | null> => {
      try {
        const { voucher } = await voucherApi.claimWelcomeVoucher();
        const raw = voucher as unknown as Record<string, unknown>;
        const mapped = {
          id: String(raw.id),
          voucherCode: String(raw.voucherCode ?? raw.code ?? ''),
          qrOpaqueToken: String(raw.qrOpaqueToken ?? raw.qrToken ?? ''),
          customerId: String(raw.customerId ?? customerId),
          amountInr: Number(raw.amountInr ?? 500),
          minPurchaseInr: Math.round(Number(raw.minBillPaise ?? raw.minPurchasePaise ?? 200000) / 100),
          status:
            raw.status === 'REDEEMED'
              ? 'Redeemed'
              : raw.status === 'EXPIRED'
              ? 'Expired'
              : 'Available',
          issuedAt: String(raw.issuedAt ?? new Date().toISOString()),
          expiresAt: String(raw.expiresAt ?? ''),
          termsSummary: String(
            raw.termsSummary ??
              'Valid on eligible in-store spectacle purchases of ₹2,000 or more (30-day validity, one per customer).'
          ),
          isDemoRecord: false,
        } as unknown as WelcomeVoucher;
        setAllIssuedVouchers((prev) => [
          mapped,
          ...prev.filter((v) => v.customerId !== mapped.customerId && v.id !== mapped.id),
        ]);
        setNewlyIssuedVoucherModal(mapped);
        showToast('₹500 Welcome Voucher claimed and saved to your account!');
        return mapped;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to claim welcome voucher right now.');
        return null;
      }
    },
    [showToast]
  );

  const staffRedeemWelcomeVoucher = useCallback(
    (
      voucherIdOrCode: string,
      storeId: string,
      storeName: string
    ): { ok: boolean; message: string } => {
      if (!staffSession.signedIn) {
        const message = 'Authorised staff login required to redeem welcome vouchers.';
        showToast(message);
        return { ok: false, message };
      }
      const needle = voucherIdOrCode.trim().toUpperCase();
      const target = allIssuedVouchers.find(
        (v) =>
          v.id === voucherIdOrCode ||
          v.voucherCode.toUpperCase() === needle ||
          v.qrOpaqueToken.toUpperCase() === needle
      );
      if (!target) {
        return { ok: false, message: `No welcome voucher matched "${voucherIdOrCode}".` };
      }
      if (target.status === 'Redeemed') {
        return {
          ok: false,
          message: `Voucher ${target.voucherCode} was already redeemed (${target.redeemedAt || 'previously'}). Duplicate redemption blocked.`,
        };
      }
      if (target.status === 'Expired') {
        return {
          ok: false,
          message: `Voucher ${target.voucherCode} has expired and cannot be redeemed.`,
        };
      }

      const actor = `${staffSession.staffName} (${staffSession.role})`;
      const ts = nowLabel();
      setAllIssuedVouchers((prev) =>
        prev.map((v) =>
          v.id === target.id
            ? {
                ...v,
                status: 'Redeemed',
                redeemedAt: ts,
                redeemedStoreId: storeId,
                redeemedStoreName: storeName,
                verifiedByStaff: actor,
              }
            : v
        )
      );
      appendAudit(
        `Verified & redeemed ₹${target.amountInr} Welcome Voucher`,
        target.voucherCode,
        storeName
      );
      const okMsg = `₹${target.amountInr} Welcome Voucher ${target.voucherCode} redeemed at ${storeName}.`;
      showToast(okMsg);
      return { ok: true, message: okMsg };
    },
    [
      allIssuedVouchers,
      appendAudit,
      showToast,
      staffSession.role,
      staffSession.signedIn,
      staffSession.staffName,
    ]
  );

  const staffUpdateRewardConfig = useCallback(
    async (patch: Partial<RewardConfig>) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to edit reward configuration.');
        return;
      }
      try {
        const { rewardConfig: updated } = await loyaltyApi.staffUpdateRewardConfig(
          patch as Record<string, unknown>
        );
        setRewardConfig((prev) => ({ ...prev, ...(updated as Partial<RewardConfig>) }));
        appendAudit(
          'Updated loyalty & reward configuration rules',
          'REWARD-CONFIG',
          'Kengeri & Mallathalli'
        );
        showToast('Loyalty configuration updated');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update loyalty configuration.');
      }
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  // SPEXSY Coins & Daily Check-In (Asia/Kolkata atomic uniqueness)
  const todayIst = getIstDateKey();
  const hasCheckedInTodayIst = useMemo(
    () =>
      coinWallet.lastCheckInDateIst === todayIst ||
      coinWallet.checkInHistory.some((c) => c.dateIst === todayIst),
    [coinWallet.checkInHistory, coinWallet.lastCheckInDateIst, todayIst]
  );

  const pendingHeldCoins = useMemo(
    () =>
      coinWallet.redemptionRequests
        .filter((r) => r.status === 'Pending Store Verification')
        .reduce((sum, r) => sum + r.coinsRequested, 0),
    [coinWallet.redemptionRequests]
  );

  const availableRedeemableCoins = Math.max(0, coinWallet.balance - pendingHeldCoins);

  const walletHydrationSeqRef = useRef(0);

  useEffect(() => {
    const seq = ++walletHydrationSeqRef.current;
    setCoinWallet(createInitialCoinWallet());
    if (!customer.signedIn || !customer.customerId) {
      setCoinWallet((prev) => ({
        ...prev,
        balance: 0,
        totalEarned: 0,
        totalRedeemed: 0,
        currentStreak: 0,
        lastCheckInDateIst: null,
        checkInHistory: [],
        transactions: [],
        redemptionRequests: [],
      }));
      return;
    }
    let active = true;
    void Promise.all([loyaltyApi.getWallet(), loyaltyApi.listRedemptions().catch(() => ({ redemptions: [] }))])
      .then(([{ wallet }, { redemptions }]) => {
        if (!active || seq !== walletHydrationSeqRef.current) return;
        setCoinWallet((prev) => ({
          ...prev,
          balance: wallet.balance,
          totalEarned: wallet.totalEarned,
          totalRedeemed: wallet.totalRedeemed,
          currentStreak: wallet.currentStreak,
          longestStreak: Math.max(prev.longestStreak, wallet.longestStreak ?? wallet.currentStreak),
          lastCheckInDateIst: wallet.lastCheckInIstDate ?? null,
          transactions: (wallet.transactions ?? []).map((tx) => ({
            id: tx.id,
            type:
              tx.type === 'DAILY_CHECK_IN'
                ? 'Daily Check-In'
                : tx.type === 'REDEMPTION_APPROVED'
                ? 'In-Store Redemption'
                : tx.type === 'ADMIN_ADJUSTMENT'
                ? tx.delta >= 0
                  ? 'Staff Credit Adjustment'
                  : 'Staff Debit Adjustment'
                : 'Daily Check-In',
            coinsDelta: tx.delta,
            balanceAfter: tx.balanceAfter ?? wallet.balance,
            referenceCode: tx.referenceCode ?? tx.id,
            description: tx.note,
            timestamp: tx.createdAt,
            isDemoRecord: false,
          })),
          redemptionRequests: redemptions.map((r) => ({
            id: r.id,
            referenceCode: r.reference || r.id,
            qrOpaqueToken: '',
            customerId: r.customerId,
            customerName: customer.name || 'Customer',
            coinsRequested: r.coins,
            equivalentInr: r.coins,
            rewardLabel: r.reference || 'SPEXSY Coins Redemption',
            storeId: r.storeId === 'mallathalli' ? 'spexsy-mallathalli' : 'spexsy-kengeri',
            storeName: r.storeId === 'mallathalli' ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri',
            status:
              r.status === 'APPROVED'
                ? 'Approved & Redeemed'
                : r.status === 'REJECTED'
                  ? 'Rejected'
                  : r.status === 'CANCELLED'
                    ? 'Cancelled'
                    : 'Pending Store Verification',
            createdAt: r.createdAt,
            isDemoRecord: false,
          })),
        }));
      })
      .catch(() => {
        // Keep existing state on transient fetch error
      });
    return () => {
      active = false;
    };
  }, [customer.customerId, customer.signedIn]);

  const claimDailyCoin = useCallback((): {
    ok: boolean;
    message: string;
    coinsAwarded: number;
  } => {
    if (!customer.signedIn) {
      const msg = 'Please sign in to your SPEXSY account to claim your daily coin.';
      showToast(msg);
      return { ok: false, message: msg, coinsAwarded: 0 };
    }
    const todayKey = getIstDateKey();
    if (
      coinWallet.lastCheckInDateIst === todayKey ||
      coinWallet.checkInHistory.some((entry) => entry.dateIst === todayKey)
    ) {
      const msg = 'Already checked in today (IST). Come back tomorrow to keep your streak going.';
      showToast(msg);
      return { ok: false, message: msg, coinsAwarded: 0 };
    }

    const coinsAwarded = Math.max(1, rewardConfig.dailyCheckInCoins);
    const yesterdayKey = getOffsetIstDateKey(1);
    const continuesStreak = coinWallet.lastCheckInDateIst === yesterdayKey;
    const nextStreak = continuesStreak ? coinWallet.currentStreak + 1 : 1;
    const nextBalance = coinWallet.balance + coinsAwarded;
    const timestamp = nowLabel();

    void loyaltyApi
      .checkIn()
      .then(({ wallet }) => {
        setCoinWallet((prev) => ({
          ...prev,
          balance: wallet.balance,
          totalEarned: wallet.totalEarned,
          currentStreak: wallet.currentStreak,
          lastCheckInDateIst: wallet.lastCheckInIstDate ?? prev.lastCheckInDateIst,
        }));
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Unable to complete daily check-in.');
      });

    setCoinWallet((prev) => {
      // Double-check inside atomic updater to prevent rapid double-clicks
      if (
        prev.lastCheckInDateIst === todayKey ||
        prev.checkInHistory.some((entry) => entry.dateIst === todayKey)
      ) {
        return prev;
      }
      const updatedBalance = prev.balance + coinsAwarded;
      const updatedStreak =
        prev.lastCheckInDateIst === yesterdayKey ? prev.currentStreak + 1 : 1;
      return {
        ...prev,
        balance: updatedBalance,
        totalEarned: prev.totalEarned + coinsAwarded,
        currentStreak: updatedStreak,
        longestStreak: Math.max(prev.longestStreak, updatedStreak),
        lastCheckInDateIst: todayKey,
        checkInHistory: [
          {
            dateIst: todayKey,
            coinsAwarded,
            claimedAtLabel: timestamp,
          },
          ...prev.checkInHistory,
        ],
        transactions: [
          {
            id: `ctx-${Date.now()}`,
            type: 'Daily Check-In',
            coinsDelta: coinsAwarded,
            balanceAfter: updatedBalance,
            referenceCode: `CHK-${todayKey}`,
            description: `Daily check-in reward (${todayKey} IST · Day ${updatedStreak} streak)`,
            timestamp,
            isDemoRecord: false,
          },
          ...prev.transactions,
        ],
      };
    });

    const msg =
      coinsAwarded === 1
        ? `You earned 1 SPEXSY Coin today! (Balance: ${nextBalance} · ${nextStreak}-day streak)`
        : `You earned ${coinsAwarded} SPEXSY Coins today! (Balance: ${nextBalance})`;
    showToast(msg);
    return { ok: true, message: msg, coinsAwarded };
  }, [
    coinWallet.balance,
    coinWallet.checkInHistory,
    coinWallet.currentStreak,
    coinWallet.lastCheckInDateIst,
    customer.signedIn,
    rewardConfig.dailyCheckInCoins,
    showToast,
  ]);

  const requestCoinRedemption = useCallback(
    (
      coinsRequested: number,
      storeId: string,
      storeName: string
    ): { ok: boolean; message: string; request?: CoinRedemptionRequest } => {
      if (!customer.signedIn) {
        return { ok: false, message: 'Sign in required to create a coin redemption request.' };
      }
      const qty = Math.floor(coinsRequested);
      if (!Number.isFinite(qty) || qty < rewardConfig.minCoinsToRedeem) {
        return {
          ok: false,
          message: `Minimum ${rewardConfig.minCoinsToRedeem} SPEXSY Coin required for redemption.`,
        };
      }
      if (qty > availableRedeemableCoins) {
        return {
          ok: false,
          message: `Insufficient available balance. You have ${availableRedeemableCoins} coin(s) available (${pendingHeldCoins} held in pending requests).`,
        };
      }

      const { referenceCode, qrOpaqueToken } = coinWalletAdapter.createRedemptionTokens();
      const pendingId = `cred-pending-${Date.now()}`;
      void loyaltyApi
        .requestRedemption(qty, storeId.includes('mallathalli') ? 'mallathalli' : 'kengeri')
        .then(({ redemption, wallet }) => {
          setCoinWallet((prev) => ({
            ...prev,
            balance: wallet.balance,
            totalEarned: wallet.totalEarned,
            totalRedeemed: wallet.totalRedeemed,
            redemptionRequests: prev.redemptionRequests.map((r) =>
              r.id === pendingId
                ? {
                    ...r,
                    id: redemption.id,
                    referenceCode: redemption.reference || redemption.id,
                    createdAt: redemption.createdAt,
                  }
                : r
            ),
          }));
        })
        .catch((err) => {
          setCoinWallet((prev) => ({
            ...prev,
            redemptionRequests: prev.redemptionRequests.filter((r) => r.id !== pendingId),
          }));
          showToast(err instanceof Error ? err.message : 'Unable to submit coin redemption.');
        });
      const request: CoinRedemptionRequest = {
        id: pendingId,
        customerId: customer.customerId,
        customerName: customer.name,
        referenceCode,
        qrOpaqueToken,
        coinsRequested: qty,
        equivalentInr: qty * rewardConfig.coinInrValue,
        storeId,
        storeName,
        status: 'Pending Store Verification',
        createdAt: nowLabel(),
        isDemoRecord: false,
      };

      setCoinWallet((prev) => ({
        ...prev,
        redemptionRequests: [request, ...prev.redemptionRequests],
      }));
      showToast(
        `Redemption code ${referenceCode} generated — present at ${storeName} for staff approval`
      );
      return {
        ok: true,
        message: `Present ${referenceCode} at ${storeName}. Coins are deducted only when staff approves in store.`,
        request,
      };
    },
    [
      availableRedeemableCoins,
      customer.customerId,
      customer.name,
      customer.signedIn,
      pendingHeldCoins,
      rewardConfig.coinInrValue,
      rewardConfig.minCoinsToRedeem,
      showToast,
    ]
  );

  const cancelCoinRedemption = useCallback(
    (requestId: string) => {
      void loyaltyApi
        .cancelRedemption(requestId)
        .then(() => {
          setCoinWallet((prev) => ({
            ...prev,
            redemptionRequests: prev.redemptionRequests.map((r) =>
              r.id === requestId && r.status === 'Pending Store Verification'
                ? { ...r, status: 'Cancelled', resolvedAt: nowLabel() }
                : r
            ),
          }));
          showToast('Pending coin redemption request cancelled');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to cancel redemption.');
        });
    },
    [showToast]
  );

  const staffApproveCoinRedemption = useCallback(
    (requestId: string, staffNote?: string) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to approve coin redemptions.');
        return;
      }
      void loyaltyApi
        .staffProcessRedemption(requestId, 'APPROVE')
        .then(({ redemption }) => {
          setCoinWallet((prev) => ({
            ...prev,
            redemptionRequests: prev.redemptionRequests.map((r) =>
              r.id === requestId
                ? {
                    ...r,
                    status: 'Approved & Redeemed',
                    resolvedAt: redemption.updatedAt || nowLabel(),
                    verifiedByStaff: `${staffSession.staffName} (${staffSession.role})`,
                    staffNote: staffNote?.trim() || r.staffNote,
                  }
                : r
            ),
          }));
          showToast('Coin redemption approved');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to approve coin redemption.');
        });
    },
    [showToast, staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  const staffRejectCoinRedemption = useCallback(
    (requestId: string, staffNote?: string) => {
      if (!staffSession.signedIn) return;
      void loyaltyApi
        .staffProcessRedemption(requestId, 'REJECT', staffNote)
        .then(() => {
          setCoinWallet((prev) => ({
            ...prev,
            redemptionRequests: prev.redemptionRequests.map((r) =>
              r.id === requestId && r.status === 'Pending Store Verification'
                ? {
                    ...r,
                    status: 'Rejected',
                    resolvedAt: nowLabel(),
                    verifiedByStaff: `${staffSession.staffName} (${staffSession.role})`,
                    staffNote: staffNote?.trim() || 'Redemption not applied in store.',
                  }
                : r
            ),
          }));
          showToast('Coin redemption request rejected');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to reject coin redemption.');
        });
    },
    [showToast, staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  const staffAdjustCoins = useCallback(
    async (delta: number, reason: string, storeName: string, targetCustomerId?: string, idempotencyKey?: string): Promise<boolean> => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required for audited coin adjustments.');
        return false;
      }
      const cleanDelta = Math.trunc(delta);
      if (!cleanDelta || !reason.trim()) {
        showToast('Provide a non-zero coin amount and mandatory audit reason.');
        return false;
      }
      const resolvedCustomerId = targetCustomerId?.trim();
      if (!resolvedCustomerId) {
        showToast('Select a target customer ID for audited coin adjustment.');
        return false;
      }
      const storeId = storeName.toLowerCase().includes('mallathalli') ? 'mallathalli' : 'kengeri';
      try {
        const idemKey = idempotencyKey?.trim() || `ADJ-${crypto.randomUUID()}`;
        const { wallet, transaction } = await loyaltyApi.staffAdjustCoins({
          customerId: resolvedCustomerId,
          delta: cleanDelta,
          reason: reason.trim(),
          storeId,
          idempotencyKey: idemKey,
        });
        setCoinWallet((prev) => ({
          ...prev,
          balance: wallet.balance,
          totalEarned: wallet.totalEarned,
          totalRedeemed: wallet.totalRedeemed,
          transactions: (wallet.transactions ?? []).map((tx) => ({
            id: tx.id,
            type:
              tx.type === 'DAILY_CHECK_IN'
                ? 'Daily Check-In'
                : tx.type === 'REDEMPTION_APPROVED'
                ? 'In-Store Redemption'
                : tx.type === 'ADMIN_ADJUSTMENT'
                ? tx.delta >= 0
                  ? 'Staff Credit Adjustment'
                  : 'Staff Debit Adjustment'
                : 'Daily Check-In',
            coinsDelta: tx.delta,
            balanceAfter: tx.balanceAfter ?? wallet.balance,
            referenceCode: tx.referenceCode ?? tx.id,
            description: tx.note,
            timestamp: tx.createdAt,
            storeName,
            isDemoRecord: false,
          })),
        }));
        appendAudit(
          `Audited coin adjustment (${cleanDelta > 0 ? '+' : ''}${cleanDelta} coins): ${reason.trim()}`,
          transaction.id,
          storeName
        );
        showToast(`Coin adjustment (${transaction.id}) logged to ledger`);
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to adjust coins.');
        return false;
      }
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  // Frame Requests
  const submitFrameRequest = useCallback<PlatformContextValue['submitFrameRequest']>(
    (payload) => {
      const ts = nowLabel();
      const refCode =
        (payload as { referenceCode?: string }).referenceCode ||
        `DEMO-FRM-${Math.floor(1000 + Math.random() * 9000)}`;
      const record: FrameRequest = {
        ...payload,
        id: `fr-${Date.now()}`,
        referenceCode: refCode,
        customerId: customer.customerId,
        status: 'Submitted',
        createdAt: ts,
        timeline: [
          {
            status: 'Submitted',
            timestamp: ts,
            note: `Frame enquiry submitted for ${payload.preferredStoreName}. Availability will be verified by store staff.`,
            updatedBy: 'Customer Portal (Demo)',
          },
        ],
        isDemoRecord: false,
      };
      setFrameRequests((prev) => [record, ...prev]);
      showToast(`Frame request ${refCode} sent to ${payload.preferredStoreName}`);
      return record;
    },
    [customer.customerId, showToast]
  );

  const cancelFrameRequest = useCallback(
    (id: string) => {
      const ts = nowLabel();
      setFrameRequests((prev) =>
        prev.map((fr) =>
          fr.id === id && fr.status !== 'Completed'
            ? {
                ...fr,
                status: 'Cancelled',
                timeline: [
                  ...fr.timeline,
                  {
                    status: 'Cancelled',
                    timestamp: ts,
                    note: 'Cancelled by customer.',
                    updatedBy: customer.name,
                  },
                ],
              }
            : fr
        )
      );
      showToast('Frame request cancelled');
    },
    [customer.name, showToast]
  );

  const staffUpdateFrameRequest = useCallback(
    (id: string, status: FrameRequestStatus, staffNote: string) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to update frame requests.');
        return;
      }
      const actor = `${staffSession.staffName} (${staffSession.role})`;
      const ts = nowLabel();
      setFrameRequests((prev) =>
        prev.map((fr) => {
          if (fr.id !== id) return fr;
          appendAudit(
            `Updated frame request to ${status}`,
            fr.referenceCode,
            fr.preferredStoreName
          );
          return {
            ...fr,
            status,
            staffNote: staffNote.trim() || fr.staffNote,
            timeline: [
              ...fr.timeline,
              {
                status,
                timestamp: ts,
                note: staffNote.trim() || `Status updated to ${status}.`,
                updatedBy: actor,
              },
            ],
          };
        })
      );
      showToast(`Frame request updated to ${status}`);
    },
    [
      appendAudit,
      showToast,
      staffSession.role,
      staffSession.signedIn,
      staffSession.staffName,
    ]
  );

  // Contact Lens Requests
  const submitContactLensRequest = useCallback<
    PlatformContextValue['submitContactLensRequest']
  >(
    (payload) => {
      const ts = nowLabel();
      const refCode = `DEMO-CL-${Math.floor(1000 + Math.random() * 9000)}`;
      const record: ContactLensRequest = {
        ...payload,
        id: `cl-${Date.now()}`,
        referenceCode: refCode,
        customerId: customer.customerId,
        prescriptionVerified: false,
        status: 'Submitted',
        createdAt: ts,
        timeline: [
          {
            status: 'Submitted',
            timestamp: ts,
            note:
              payload.fulfilmentMode === 'local_delivery'
                ? `Local delivery request received (${payload.deliveryAddress?.distanceKm ?? '<3'} km from ${payload.storeName}). Pending optical verification.`
                : `Store pickup request received for ${payload.storeName}. Pending studio confirmation.`,
            updatedBy: 'Customer Portal (Demo)',
          },
        ],
        isDemoRecord: false,
      };
      setContactLensRequests((prev) => [record, ...prev]);
      showToast(`Contact lens request ${refCode} submitted`);
      return record;
    },
    [customer.customerId, showToast]
  );

  const cancelContactLensRequest = useCallback(
    (id: string) => {
      const ts = nowLabel();
      setContactLensRequests((prev) =>
        prev.map((req) =>
          req.id === id && req.status !== 'Completed'
            ? {
                ...req,
                status: 'Cancelled',
                timeline: [
                  ...req.timeline,
                  {
                    status: 'Cancelled',
                    timestamp: ts,
                    note: 'Cancelled by customer.',
                    updatedBy: customer.name,
                  },
                ],
              }
            : req
        )
      );
      showToast('Contact lens request cancelled');
    },
    [customer.name, showToast]
  );

  const staffUpdateContactLensRequest = useCallback(
    (
      id: string,
      status: ContactLensFulfilmentStatus,
      staffNote: string,
      prescriptionVerified?: boolean
    ) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to update contact lens requests.');
        return;
      }
      const actor = `${staffSession.staffName} (${staffSession.role})`;
      const ts = nowLabel();
      setContactLensRequests((prev) =>
        prev.map((req) => {
          if (req.id !== id) return req;
          appendAudit(
            `Updated contact lens request to ${status}`,
            req.referenceCode,
            req.storeName
          );
          return {
            ...req,
            status,
            prescriptionVerified:
              prescriptionVerified !== undefined
                ? prescriptionVerified
                : req.prescriptionVerified,
            staffNote: staffNote.trim() || req.staffNote,
            timeline: [
              ...req.timeline,
              {
                status,
                timestamp: ts,
                note: staffNote.trim() || `Fulfilment stage moved to ${status}.`,
                updatedBy: actor,
              },
            ],
          };
        })
      );
      showToast(`Contact lens request updated to ${status}`);
    },
    [
      appendAudit,
      showToast,
      staffSession.role,
      staffSession.signedIn,
      staffSession.staffName,
    ]
  );

  // Prescriptions
  const addPrescriptionSubmission = useCallback<
    PlatformContextValue['addPrescriptionSubmission']
  >(
    (payload) => {
      const optimistic: PrescriptionSubmission = {
        ...payload,
        id: `rx-pending-${Date.now()}`,
        status: 'Submitted',
        submittedAt: nowLabel(),
        isDemoRecord: false,
      };
      void careApi
        .createPrescription({
          practitionerName: payload.storeName,
        })
        .then(({ prescription }) => {
          setPrescriptions((prev) => [
            {
              ...optimistic,
              id: prescription.id,
              submittedAt: prescription.createdAt,
            },
            ...prev,
          ]);
          showToast(`Prescription ${prescription.id} submitted`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to submit prescription.');
        });
      return optimistic;
    },
    [showToast]
  );

  const staffReviewPrescription = useCallback(
    async (id: string, staffReviewNote: string) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to review prescriptions.');
        return;
      }
      try {
        const { prescription } = await careApi.staffReviewPrescription(id, {
          status: 'VERIFIED',
          reviewNote: staffReviewNote.trim() || 'Reviewed by SPEXSY studio optometry team.',
        });
        setPrescriptions((prev) =>
          prev.map((rx) =>
            rx.id === id
              ? {
                  ...rx,
                  status: prescription.status === 'VERIFIED' ? 'Reviewed' : rx.status,
                  reviewedAt: prescription.updatedAt,
                  reviewedBy: `${staffSession.staffName} (${staffSession.role})`,
                  staffReviewNote: prescription.reviewNote ?? staffReviewNote.trim(),
                }
              : rx
          )
        );
        appendAudit('Marked prescription Reviewed', id, 'SPEXSY Studio');
        showToast('Prescription status updated to Reviewed');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to review prescription.');
      }
    },
    [appendAudit, showToast, staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  // Membership, Visits, Purchases & Rewards (Strictly Staff-Verified)
  const staffVerifyVisit = useCallback(
    (appointmentRef: string, storeName: string) => {
      if (import.meta.env.PROD) return;
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to verify visits.');
        return;
      }
      setMembership((prev) => ({
        ...prev,
        verifiedVisitsCount: prev.verifiedVisitsCount + 1,
      }));
      appendAudit('Verified in-store customer visit', appointmentRef, storeName);
      showToast(`Visit verified for ${appointmentRef}`);
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  const staffVerifyPurchase = useCallback(
    (storeId: string, storeName: string, summary: string) => {
      if (import.meta.env.PROD) return;
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to verify purchases.');
        return;
      }
      const refCode = `DEMO-PUR-${Math.floor(1000 + Math.random() * 9000)}`;
      setMembership((prev) => ({
        ...prev,
        hasVerifiedPurchase: true,
        verifiedVisitsCount: prev.verifiedVisitsCount + 1,
        verifiedPurchases: [
          {
            id: `pur-${Date.now()}`,
            referenceCode: refCode,
            customerId: prev.customerId,
            customerName: customer.name,
            storeId,
            storeName,
            verifiedAt: nowLabel(),
            verifiedBy: `${staffSession.staffName} (${staffSession.role})`,
            summary: summary.trim() || 'In-store eyewear order verified by staff (Demo)',
          },
          ...prev.verifiedPurchases,
        ],
      }));
      appendAudit(
        'Verified eligible purchase (Refer a Friend unlocked)',
        refCode,
        storeName
      );
      showToast(`Purchase verified (${refCode}) — Refer a Friend unlocked for member`);
    },
    [
      appendAudit,
      customer.name,
      showToast,
      staffSession.role,
      staffSession.signedIn,
      staffSession.staffName,
    ]
  );

  const staffRedeemReward = useCallback(
    (rewardId: string, storeName: string) => {
      if (import.meta.env.PROD) return;
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to redeem rewards.');
        return;
      }
      setMembership((prev) => ({
        ...prev,
        rewards: prev.rewards.map((rew) => {
          if (rew.id !== rewardId || rew.status === 'Redeemed') return rew;
          appendAudit(
            `Verified & redeemed reward (${rew.title})`,
            rew.couponCode,
            storeName
          );
          return {
            ...rew,
            status: 'Redeemed',
            redeemedAt: nowLabel(),
            redeemedStoreName: storeName,
            verifiedByStaff: `${staffSession.staffName} (${staffSession.role})`,
          };
        }),
      }));
      showToast('Reward redemption verified in store');
    },
    [appendAudit, showToast, staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  // Referrals with anti-self-referral & duplicate contact protection
  const addReferralInvite = useCallback(
    (
      friendName: string,
      friendContactMasked: string
    ): { ok: boolean; message: string } => {
      if (import.meta.env.PROD) return {ok:false,message:'Invitations are unavailable.'};
      if (!membership.hasVerifiedPurchase) {
        const msg = 'Refer a Friend unlocks after a staff-verified studio purchase.';
        showToast(msg);
        return { ok: false, message: msg };
      }
      const cleanName = friendName.trim();
      const cleanContact = friendContactMasked.trim();
      const digits = cleanContact.replace(/\D/g, '');
      const ownDigits = customer.mobileNumber.replace(/\D/g, '');

      // Anti-self-referral guard
      if (
        cleanName.toLowerCase() === customer.name.trim().toLowerCase() ||
        (digits.length >= 6 && ownDigits.length >= 6 && digits.slice(-6) === ownDigits.slice(-6)) ||
        (customer.email && cleanContact.toLowerCase() === customer.email.toLowerCase())
      ) {
        const msg = 'Self-referrals are not permitted. Please invite a different friend.';
        showToast(msg);
        return { ok: false, message: msg };
      }

      // Duplicate referral guard
      const duplicate = referrals.some(
        (r) =>
          r.friendContactMasked.trim().toLowerCase() === cleanContact.toLowerCase() ||
          (digits.length >= 6 &&
            r.friendContactMasked.replace(/\D/g, '').slice(-6) === digits.slice(-6))
      );
      if (duplicate) {
        const msg = 'This contact has already been referred from your account.';
        showToast(msg);
        return { ok: false, message: msg };
      }

      const entry: ReferralEntry = {
        id: `ref-${Date.now()}`,
        friendName: cleanName,
        friendContactMasked: cleanContact,
        invitedAt: nowLabel(),
        status: 'Invited',
        rewardNote: rewardConfig.referralPolicyNote,
      };
      setReferrals((prev) => [entry, ...prev]);
      const okMsg = `Referral invite logged for ${entry.friendName} (Demo)`;
      showToast(okMsg);
      return { ok: true, message: okMsg };
    },
    [
      customer.email,
      customer.mobileNumber,
      customer.name,
      membership.hasVerifiedPurchase,
      referrals,
      rewardConfig.referralPolicyNote,
      showToast,
    ]
  );

  const staffUpdateReferralStatus = useCallback(
    (id: string, status: ReferralStatus, storeName?: string) => {
      if (import.meta.env.PROD) return;
      if (!staffSession.signedIn) return;
      setReferrals((prev) =>
        prev.map((ref) => {
          if (ref.id !== id) return ref;
          appendAudit(
            `Updated referral status to ${status}`,
            ref.friendName,
            storeName || ref.storeName || 'Bengaluru Studio'
          );
          return {
            ...ref,
            status,
            storeName: storeName || ref.storeName,
            rewardNote:
              status === 'Verified'
                ? 'Verified by studio staff — referral reward eligible per SPEXSY policy'
                : ref.rewardNote,
          };
        })
      );
      showToast(`Referral updated to ${status}`);
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  // Care Tracker
  const toggleCareTask = useCallback((taskId: string) => {
    setCareTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        const nextDone = !task.completed;
        if (nextDone) {
          setCareLogs((logs) => [
            {
              id: `cl-${Date.now()}`,
              type: task.category,
              title: task.title,
              completedAt: nowLabel(),
            },
            ...logs,
          ]);
        }
        return { ...task, completed: nextDone };
      })
    );
  }, []);

  const logCareActivity = useCallback<PlatformContextValue['logCareActivity']>(
    (type, title, notes) => {
      setCareLogs((prev) => [
        {
          id: `cl-${Date.now()}`,
          type,
          title: title.trim(),
          completedAt: nowLabel(),
          notes: notes?.trim() || undefined,
        },
        ...prev,
      ]);
      showToast('Care activity logged');
    },
    [showToast]
  );

  // Eye-Care Reminders
  const addReminder = useCallback<PlatformContextValue['addReminder']>(
    (payload) => {
      void careApi
        .createReminder({
          title: payload.title,
        })
        .then(({ reminder }) => {
          setReminders((prev) => [
            {
              ...payload,
              id: reminder.id,
              status: payload.enabled ? 'Upcoming' : 'Paused',
            },
            ...prev,
          ]);
          showToast('Eye-care reminder preference saved');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to save reminder.');
        });
    },
    [showToast]
  );

  const toggleReminderEnabled = useCallback(
    (id: string) => {
      const current = reminders.find((r) => r.id === id);
      const nextEnabled = current ? !current.enabled : true;
      void careApi
        .updateReminder(id, { enabled: nextEnabled })
        .then(({ reminder }) => {
          setReminders((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    enabled: reminder.enabled,
                    status: reminder.enabled ? 'Upcoming' : 'Paused',
                  }
                : r
            )
          );
          showToast(reminder.enabled ? 'Reminder enabled' : 'Reminder paused');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to update reminder.');
        });
    },
    [reminders, showToast]
  );

  const updateReminderChannel = useCallback(
    async (id: string, channel: EyeCareReminder['channel']) => {
      try {
        await careApi.updateReminder(id, { enabled: true });
        setReminders((prev) => prev.map((r) => (r.id === id ? { ...r, channel } : r)));
        showToast(`Reminder channel updated to ${channel}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update reminder.');
      }
    },
    [showToast]
  );

  const staffMarkReminderSent = useCallback(
    async (id: string) => {
      if (!staffSession.signedIn) return;
      try {
        await careApi.staffUpdateReminder(id, { enabled: true });
        setReminders((prev) =>
          prev.map((r) => {
            if (r.id !== id) return r;
            appendAudit('Logged reminder schedule', r.title, r.storeName);
            return { ...r, status: 'Upcoming' };
          })
        );
        showToast('Reminder status updated');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update reminder.');
      }
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  const repairHydrationSeqRef = useRef(0);

  useEffect(() => {
    const seq = ++repairHydrationSeqRef.current;
    if (!customer.signedIn || !customer.customerId) {
      setTrackedRepairs([]);
      return;
    }
    let active = true;
    const statusToStage: Record<BackendRepairRequest['status'], RepairStage> = {
      SUBMITTED: 'Received',
      RECEIVED: 'Received',
      UNDER_INSPECTION: 'Inspecting',
      ESTIMATE_PREPARED: 'Inspecting',
      AWAITING_CUSTOMER_APPROVAL: 'Inspecting',
      APPROVED: 'In Repair',
      IN_REPAIR: 'In Repair',
      READY_FOR_COLLECTION: 'Ready for Pickup',
      COMPLETED: 'Collected',
      DECLINED: 'Declined',
      CANCELLED: 'Cancelled',
    };
    void careApi
      .listRepairs()
      .then(({ repairs }) => {
        if (!active || seq !== repairHydrationSeqRef.current) return;
        setTrackedRepairs(
          repairs.map((r) => ({
            id: r.id,
            referenceCode: r.reference || r.id,
            customerId: r.customerId,
            customerName: customer.name || 'Customer',
            mobileNumber: customer.mobileNumber || '',
            storeId: r.storeId === 'mallathalli' ? 'spexsy-mallathalli' : 'spexsy-kengeri',
            storeName: r.storeId === 'mallathalli' ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri',
            frameModel: 'Eyewear Frame',
            issueDescription: r.issueDescription,
            status: statusToStage[r.status],
            lastUpdated: r.updatedAt,
            staffNote: '',
            timeline: [],
            isDemoRecord: false,
          }))
        );
      })
      .catch(() => {
        // Keep existing state on transient fetch error
      });
    return () => {
      active = false;
    };
  }, [customer.customerId, customer.mobileNumber, customer.name, customer.signedIn]);

  // Tracked Repairs
  const createTrackedRepair = useCallback<PlatformContextValue['createTrackedRepair']>(
    (payload) => {
      const tempId = `rep-pending-${Date.now()}`;
      const timestamp = nowLabel();
      const record: TrackedRepair = {
        id: tempId,
        referenceCode: 'PENDING',
        customerId: customer.customerId,
        customerName: payload.customerName,
        mobileNumber: payload.mobileNumber,
        storeId: payload.storeId,
        storeName: payload.storeName,
        frameModel: payload.frameModel,
        issueDescription: payload.issueDescription,
        photoName: payload.photoName,
        status: 'Received',
        lastUpdated: timestamp,
        staffNote: 'Submitting repair request to studio...',
        timeline: [
          {
            stage: 'Received',
            timestamp,
            note: payload.photoName
              ? `Logged with attached photo (${payload.photoName}).`
              : 'Repair request submitted via SPEXSY portal.',
            updatedBy: 'Online Intake',
          },
        ],
        isDemoRecord: false,
      };
      setTrackedRepairs((prev) => [record, ...prev]);

      void careApi
        .createRepair({
          storeId: payload.storeId.includes('mallathalli') ? 'mallathalli' : 'kengeri',
          issueDescription: payload.issueDescription,
        })
        .then(({ repair }) => {
          setTrackedRepairs((prev) =>
            prev.map((r) =>
              r.id === tempId
                ? {
                    ...r,
                    id: repair.id,
                    referenceCode: repair.reference || repair.id,
                    staffNote: 'Repair request received; awaiting bench inspection.',
                  }
                : r
            )
          );
          showToast('Repair request submitted');
        })
        .catch((err) => {
          setTrackedRepairs((prev) => prev.filter((r) => r.id !== tempId));
          showToast(err instanceof Error ? err.message : 'Unable to submit repair request.');
        });

      return record;
    },
    [customer.customerId, showToast]
  );

  const staffUpdateTrackedRepair = useCallback(
    (
      id: string,
      stage: RepairStage,
      staffNote: string,
      collectionInstructions?: string
    ) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to update repair stages.');
        return;
      }
      const timestamp = nowLabel();
      const actor = `${staffSession.staffName} (${staffSession.role})`;
      const REPAIR_STAGE_TO_STATUS: Record<RepairStage, 'RECEIVED' | 'UNDER_INSPECTION' | 'IN_REPAIR' | 'READY_FOR_COLLECTION' | 'COMPLETED' | 'DECLINED' | 'CANCELLED'> = {
        Received: 'RECEIVED',
        Inspecting: 'UNDER_INSPECTION',
        'In Repair': 'IN_REPAIR',
        'Ready for Pickup': 'READY_FOR_COLLECTION',
        Collected: 'COMPLETED',
        Declined: 'DECLINED',
        Cancelled: 'CANCELLED',
      };
      void careApi
        .staffUpdateRepair(id, { status: REPAIR_STAGE_TO_STATUS[stage] })
        .then(() => {
          setTrackedRepairs((prev) =>
        prev.map((r) => {
          if (r.id !== id) return r;
          appendAudit(`Updated repair stage to ${stage}`, r.referenceCode, r.storeName);
          return {
            ...r,
            status: stage,
            lastUpdated: timestamp,
            staffNote: staffNote.trim() || r.staffNote,
            collectionInstructions:
              collectionInstructions !== undefined
                ? collectionInstructions
                : stage === 'Ready for Pickup'
                  ? `Present reference ${r.referenceCode} at ${r.storeName} front desk for pickup and final comfort check.`
                  : r.collectionInstructions,
            timeline: [
              ...r.timeline,
              {
                stage,
                timestamp,
                note: staffNote.trim() || `Stage moved to ${stage}.`,
                updatedBy: actor,
              },
            ],
          };
        })
      );
      showToast(`Repair stage updated to ${stage}`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Unable to update repair status.');
        });
    },
    [appendAudit, showToast, staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  // Weekly Challenge
  const toggleChallengeTask = useCallback(
    (taskId: string) => {
      setChallengeTasks((prev) => {
        const next = prev.map((t) =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        );
        const wasAll = prev.every((t) => t.completed);
        const nowAll = next.every((t) => t.completed);
        if (!wasAll && nowAll) {
          setChallengeStreakWeeks((w) => w + 1);
          showToast('Weekly eye-care challenge completed!');
        }
        return next;
      });
    },
    [showToast]
  );

  const resetWeeklyChallenge = useCallback(() => {
    setChallengeTasks((prev) => prev.map((t) => ({ ...t, completed: false })));
    showToast('Weekly checklist reset');
  }, [showToast]);

  // Feedback
  const recordFeedback = useCallback(
    (entry: VisitFeedback) => {
      setFeedbackList((prev) => [entry, ...prev]);
      showToast('Thank you — post-visit feedback submitted');
    },
    [showToast]
  );

  const staffResolveCallback = useCallback(
    (id: string) => {
      if (!staffSession.signedIn) return;
      setFeedbackList((prev) =>
        prev.map((f) => {
          if (f.id !== id) return f;
          appendAudit(
            'Marked feedback callback resolved',
            f.visitRef || f.customerName,
            f.storeName
          );
          return { ...f, callbackResolved: true };
        })
      );
      showToast('Callback request marked resolved');
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  // Staff Session
  const signInDemoStaff = useCallback<PlatformContextValue['signInDemoStaff']>(
    (staffName, role, assignedStoreId) => {
      const cleanName = staffName.trim() || 'Priya (Demo Staff)';
      setStaffSession({
        signedIn: true,
        staffName: cleanName,
        role,
        assignedStoreId,
      });
      setAuditLog((prev) => [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowLabel(),
          actor: `${cleanName} (${role})`,
          action: 'Signed into Staff Operations Dashboard (Demo session)',
          targetRef: 'STAFF-AUTH',
          storeName:
            assignedStoreId === 'all'
              ? 'Kengeri & Mallathalli'
              : assignedStoreId === 'spexsy-kengeri'
                ? 'SPEXSY Studio — Kengeri'
                : 'SPEXSY Studio — Mallathalli',
        },
        ...prev,
      ]);
      showToast(`Signed in to Staff Dashboard as ${cleanName}`);
    },
    [showToast]
  );

  const signOutDemoStaff = useCallback(() => {
    setStaffSession({
      signedIn: false,
      staffName: '',
      role: 'Store Manager',
      assignedStoreId: 'all',
    });
    showToast('Signed out of Staff Dashboard');
  }, [showToast]);

  const value = useMemo<PlatformContextValue>(
    () => ({
      rewardConfig,
      staffUpdateRewardConfig,
      welcomeVoucher,
      voucherStatus,
      allIssuedVouchers,
      newlyIssuedVoucherModal,
      dismissWelcomeVoucherModal,
      issueOneTimeWelcomeVoucher,
      staffRedeemWelcomeVoucher,
      coinWallet,
      hasCheckedInTodayIst,
      pendingHeldCoins,
      availableRedeemableCoins,
      claimDailyCoin,
      requestCoinRedemption,
      cancelCoinRedemption,
      staffApproveCoinRedemption,
      staffRejectCoinRedemption,
      staffAdjustCoins,
      frameRequests,
      submitFrameRequest,
      cancelFrameRequest,
      staffUpdateFrameRequest,
      contactLensRequests,
      submitContactLensRequest,
      cancelContactLensRequest,
      staffUpdateContactLensRequest,
      prescriptions,
      addPrescriptionSubmission,
      staffReviewPrescription,
      membership,
      staffVerifyVisit,
      staffVerifyPurchase,
      staffRedeemReward,
      referrals,
      addReferralInvite,
      staffUpdateReferralStatus,
      careTasks,
      careLogs,
      toggleCareTask,
      logCareActivity,
      reminders,
      addReminder,
      toggleReminderEnabled,
      updateReminderChannel,
      staffMarkReminderSent,
      trackedRepairs,
      createTrackedRepair,
      staffUpdateTrackedRepair,
      challengeTasks,
      challengeStreakWeeks,
      toggleChallengeTask,
      resetWeeklyChallenge,
      feedbackList,
      recordFeedback,
      staffResolveCallback,
      staffSession,
      signInDemoStaff,
      signOutDemoStaff,
      auditLog,
    }),
    [
      rewardConfig,
      staffUpdateRewardConfig,
      welcomeVoucher,
      voucherStatus,
      allIssuedVouchers,
      newlyIssuedVoucherModal,
      dismissWelcomeVoucherModal,
      issueOneTimeWelcomeVoucher,
      staffRedeemWelcomeVoucher,
      coinWallet,
      hasCheckedInTodayIst,
      pendingHeldCoins,
      availableRedeemableCoins,
      claimDailyCoin,
      requestCoinRedemption,
      cancelCoinRedemption,
      staffApproveCoinRedemption,
      staffRejectCoinRedemption,
      staffAdjustCoins,
      frameRequests,
      submitFrameRequest,
      cancelFrameRequest,
      staffUpdateFrameRequest,
      contactLensRequests,
      submitContactLensRequest,
      cancelContactLensRequest,
      staffUpdateContactLensRequest,
      prescriptions,
      addPrescriptionSubmission,
      staffReviewPrescription,
      membership,
      staffVerifyVisit,
      staffVerifyPurchase,
      staffRedeemReward,
      referrals,
      addReferralInvite,
      staffUpdateReferralStatus,
      careTasks,
      careLogs,
      toggleCareTask,
      logCareActivity,
      reminders,
      addReminder,
      toggleReminderEnabled,
      updateReminderChannel,
      staffMarkReminderSent,
      trackedRepairs,
      createTrackedRepair,
      staffUpdateTrackedRepair,
      challengeTasks,
      challengeStreakWeeks,
      toggleChallengeTask,
      resetWeeklyChallenge,
      feedbackList,
      recordFeedback,
      staffResolveCallback,
      staffSession,
      signInDemoStaff,
      signOutDemoStaff,
      auditLog,
    ]
  );

  return (
    <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
