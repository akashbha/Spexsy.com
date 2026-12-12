import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  CareActivityLog,
  CareTaskItem,
  ChallengeTask,
  CustomerMembership,
  EyeCareReminder,
  PrescriptionSubmission,
  ReferralEntry,
  ReferralStatus,
  RepairStage,
  StaffAuditEntry,
  StaffSession,
  TrackedRepair,
  VisitFeedback,
} from '../types/platform';
import {
  createInitialAuditLog,
  createInitialCareLogs,
  createInitialCareTasks,
  createInitialChallengeTasks,
  createInitialFeedback,
  createInitialMembership,
  createInitialPrescriptions,
  createInitialReferrals,
  createInitialReminders,
  createInitialTrackedRepairs,
} from '../data/platformData';
import { useSpexsy } from './SpexsyContext';

interface PlatformContextValue {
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

  // Feature 09 — Refer a Friend (Unlocked strictly after verified purchase)
  referrals: ReferralEntry[];
  addReferralInvite: (friendName: string, friendContactMasked: string) => void;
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
  });
}

export function PlatformProvider({ children }: { children: ReactNode }) {
  const { showToast, customer } = useSpexsy();

  const [prescriptions, setPrescriptions] = useState<PrescriptionSubmission[]>(() =>
    createInitialPrescriptions()
  );
  const [membership, setMembership] = useState<CustomerMembership>(() =>
    createInitialMembership()
  );
  const [referrals, setReferrals] = useState<ReferralEntry[]>(() =>
    createInitialReferrals()
  );
  const [careTasks, setCareTasks] = useState<CareTaskItem[]>(() =>
    createInitialCareTasks()
  );
  const [careLogs, setCareLogs] = useState<CareActivityLog[]>(() =>
    createInitialCareLogs()
  );
  const [reminders, setReminders] = useState<EyeCareReminder[]>(() =>
    createInitialReminders()
  );
  const [trackedRepairs, setTrackedRepairs] = useState<TrackedRepair[]>(() =>
    createInitialTrackedRepairs()
  );
  const [challengeTasks, setChallengeTasks] = useState<ChallengeTask[]>(() =>
    createInitialChallengeTasks()
  );
  const [challengeStreakWeeks, setChallengeStreakWeeks] = useState(2);
  const [feedbackList, setFeedbackList] = useState<VisitFeedback[]>(() =>
    createInitialFeedback()
  );

  // Staff Operations session starts signed out to enforce explicit staff auth gating
  const [staffSession, setStaffSession] = useState<StaffSession>({
    signedIn: false,
    staffName: '',
    role: 'Store Manager',
    assignedStoreId: 'all',
  });
  const [auditLog, setAuditLog] = useState<StaffAuditEntry[]>(() =>
    createInitialAuditLog()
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

  // Prescriptions
  const addPrescriptionSubmission = useCallback<
    PlatformContextValue['addPrescriptionSubmission']
  >(
    (payload) => {
      const record: PrescriptionSubmission = {
        ...payload,
        id: `rx-${Date.now()}`,
        status: 'Submitted',
        submittedAt: nowLabel(),
        isDemoRecord: true,
      };
      setPrescriptions((prev) => [record, ...prev]);
      showToast(`Prescription ${record.referenceCode} submitted (Demo preview)`);
      return record;
    },
    [showToast]
  );

  const staffReviewPrescription = useCallback(
    (id: string, staffReviewNote: string) => {
      if (!staffSession.signedIn) {
        showToast('Staff authentication required to review prescriptions.');
        return;
      }
      setPrescriptions((prev) =>
        prev.map((rx) => {
          if (rx.id !== id) return rx;
          appendAudit('Marked prescription Reviewed', rx.referenceCode, rx.storeName);
          return {
            ...rx,
            status: 'Reviewed',
            reviewedAt: nowLabel(),
            reviewedBy: `${staffSession.staffName} (${staffSession.role})`,
            staffReviewNote:
              staffReviewNote.trim() ||
              'Reviewed by SPEXSY studio optometry team (Demo).',
          };
        })
      );
      showToast('Prescription status updated to Reviewed');
    },
    [appendAudit, showToast, staffSession.role, staffSession.signedIn, staffSession.staffName]
  );

  // Membership, Visits, Purchases & Rewards (Strictly Staff-Verified)
  const staffVerifyVisit = useCallback(
    (appointmentRef: string, storeName: string) => {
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

  // Referrals
  const addReferralInvite = useCallback(
    (friendName: string, friendContactMasked: string) => {
      if (!membership.hasVerifiedPurchase) {
        showToast('Refer a Friend unlocks after a staff-verified studio purchase.');
        return;
      }
      const entry: ReferralEntry = {
        id: `ref-${Date.now()}`,
        friendName: friendName.trim(),
        friendContactMasked: friendContactMasked.trim(),
        invitedAt: nowLabel(),
        status: 'Invited',
        rewardNote: 'Eligible upon friend’s verified studio visit per SPEXSY terms',
      };
      setReferrals((prev) => [entry, ...prev]);
      showToast(`Referral invite logged for ${entry.friendName} (Demo)`);
    },
    [membership.hasVerifiedPurchase, showToast]
  );

  const staffUpdateReferralStatus = useCallback(
    (id: string, status: ReferralStatus, storeName?: string) => {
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
                ? 'Verified by studio staff — referral privilege eligible per store policy'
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
      setReminders((prev) => [
        {
          ...payload,
          id: `rem-${Date.now()}`,
          status: payload.enabled ? 'Upcoming' : 'Paused',
        },
        ...prev,
      ]);
      showToast('Eye-care reminder preference saved (Demo)');
    },
    [showToast]
  );

  const toggleReminderEnabled = useCallback((id: string) => {
    setReminders((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              enabled: !r.enabled,
              status: !r.enabled ? 'Upcoming' : 'Paused',
            }
          : r
      )
    );
  }, []);

  const updateReminderChannel = useCallback(
    (id: string, channel: EyeCareReminder['channel']) => {
      setReminders((prev) =>
        prev.map((r) => (r.id === id ? { ...r, channel } : r))
      );
      showToast(`Reminder channel updated to ${channel}`);
    },
    [showToast]
  );

  const staffMarkReminderSent = useCallback(
    (id: string) => {
      if (!staffSession.signedIn) return;
      setReminders((prev) =>
        prev.map((r) => {
          if (r.id !== id) return r;
          appendAudit('Triggered demo reminder dispatch', r.title, r.storeName);
          return { ...r, status: 'Sent (Demo)' };
        })
      );
      showToast('Demo reminder logged as sent');
    },
    [appendAudit, showToast, staffSession.signedIn]
  );

  // Tracked Repairs
  const createTrackedRepair = useCallback<PlatformContextValue['createTrackedRepair']>(
    (payload) => {
      const referenceCode = `DEMO-REP-${Math.floor(300 + Math.random() * 699)}`;
      const timestamp = nowLabel();
      const record: TrackedRepair = {
        id: `rep-track-${Date.now()}`,
        referenceCode,
        customerId: 'demo-cust-01',
        customerName: payload.customerName,
        mobileNumber: payload.mobileNumber,
        storeId: payload.storeId,
        storeName: payload.storeName,
        frameModel: payload.frameModel,
        issueDescription: payload.issueDescription,
        photoName: payload.photoName,
        status: 'Received',
        lastUpdated: timestamp,
        staffNote: 'Repair request received in preview mode; awaiting bench inspection.',
        timeline: [
          {
            stage: 'Received',
            timestamp,
            note: payload.photoName
              ? `Logged with attached photo (${payload.photoName}).`
              : 'Repair request logged via SPEXSY portal.',
            updatedBy: 'Online Intake (Demo)',
          },
        ],
        isDemoRecord: true,
      };
      setTrackedRepairs((prev) => [record, ...prev]);
      return record;
    },
    []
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
      showToast('Thank you — post-visit feedback submitted (Demo)');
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
