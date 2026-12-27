import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Coins,
  Heart,
  MapPin,
  RotateCcw,
  Scale,
  Sparkles,
  X,
} from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { journeyService, JourneyProgressStore } from '../services/journeyService';

function useJourneyStore() {
  const [store, setStore] = useState<JourneyProgressStore>({ dismissals: {} });

  useEffect(() => {
    setStore(journeyService.load());
    const sync = () => setStore(journeyService.load());
    window.addEventListener('spexsy:journey-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('spexsy:journey-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return store;
}

export function BookingResumeCard({
  onContinue,
  onStartAgain,
  onDismiss,
  step,
  totalSteps = 5,
  serviceLabel,
  studioLabel,
  slotInvalid,
}: {
  onContinue: () => void;
  onStartAgain: () => void;
  onDismiss?: () => void;
  step: number;
  totalSteps?: number;
  serviceLabel?: string;
  studioLabel?: string;
  slotInvalid?: boolean;
}) {
  const completedSteps = Math.max(1, Math.min(totalSteps - 1, step));
  const pct = Math.round((completedSteps / totalSteps) * 100);

  return (
    <div
      role="region"
      aria-label="Continue your appointment booking"
      className="bg-white border border-[#151515]/15 rounded-2xl p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2.5 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF1FF] text-[#3448F5] font-mono text-[11px] font-bold">
              <Calendar className="w-3.5 h-3.5" />
              CONTINUE BOOKING · PREVIEW MODE
            </span>
            {studioLabel && (
              <span className="text-xs font-medium text-[#52524E]">{studioLabel}</span>
            )}
          </div>

          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#151515]">
              {serviceLabel
                ? `Continue your ${serviceLabel.toLowerCase()} booking`
                : 'Continue your eye checkup booking'}
            </h3>
            <p className="text-sm text-[#52524E] mt-0.5">
              You completed <strong className="text-[#151515]">{completedSteps} of {totalSteps}</strong> steps.
              {slotInvalid && (
                <span className="text-[#AB3C15] font-medium">
                  {' '}Previously selected slot changed — we&apos;ll help you pick an available time.
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 max-w-sm pt-0.5">
            <div
              className="h-1.5 flex-1 rounded-full bg-[#ECE9DF] overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-label="Booking completion progress"
            >
              <div
                className="h-full rounded-full bg-[#3448F5] transition-[width] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-[#3448F5] tabular-nums">
              {pct}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer group"
          >
            <span>Continue Booking</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
          <button
            type="button"
            onClick={onStartAgain}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start Again</span>
          </button>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss booking reminder"
              className="w-11 h-11 rounded-xl border border-transparent hover:border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#52524E] hover:text-[#151515] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function QuizResumeCard({
  completedCount,
  totalCount,
  title = 'Find your perfect frame',
  onContinue,
  onRestart,
  onDismiss,
}: {
  completedCount: number;
  totalCount: number;
  title?: string;
  onContinue: () => void;
  onRestart?: () => void;
  onDismiss?: () => void;
}) {
  const safeCompleted = Math.max(1, Math.min(totalCount - 1, completedCount));
  const pct = Math.round((safeCompleted / totalCount) * 100);

  return (
    <div
      role="region"
      aria-label="Continue your frame quiz"
      className="bg-white border border-[#151515]/15 rounded-2xl p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 flex-1 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#DCD2FF]/70 text-[#2837C4] font-mono text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            UNFINISHED QUIZ
          </span>
          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#151515]">
              {title}
            </h3>
            <p className="text-sm text-[#52524E] mt-0.5">
              <strong className="text-[#151515]">{safeCompleted} of {totalCount}</strong> questions completed.
            </p>
          </div>
          <div className="flex items-center gap-3 max-w-sm pt-0.5">
            <div
              className="h-1.5 flex-1 rounded-full bg-[#ECE9DF] overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-label="Quiz progress"
            >
              <div
                className="h-full rounded-full bg-[#3448F5] transition-[width] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-[#3448F5] tabular-nums">
              {pct}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer group"
          >
            <span>Continue Quiz</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
          {onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start Again</span>
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss quiz reminder"
              className="w-11 h-11 rounded-xl border border-transparent hover:border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#52524E] hover:text-[#151515] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Single contextual Zeigarnik reminder container.
 * Enforces: at most ONE reminder shown per placement area, zero hero overlap,
 * accurate counts/steps, and dismissible state.
 */
export function ContinueJourney({
  exclude = [],
  className = '',
}: {
  exclude?: Array<'booking' | 'quiz' | 'compare' | 'saved' | 'profile'>;
  className?: string;
}) {
  const navigate = useNavigate();
  const store = useJourneyStore();
  const {
    services,
    studios,
    wishlistIds,
    compareIds,
    customer,
    setBookingPrefill,
  } = useSpexsy();
  const { welcomeVoucher, hasCheckedInTodayIst } = usePlatform();

  const canShowBooking =
    !exclude.includes('booking') && journeyService.isBookingActive(store) && store.booking;
  const canShowFrameQuiz =
    !exclude.includes('quiz') && journeyService.isFrameQuizActive(store) && store.frameQuiz;
  const canShowVisionQuiz =
    !exclude.includes('quiz') && journeyService.isVisionQuizActive(store) && store.visionQuiz;
  const canShowCompare =
    !exclude.includes('compare') &&
    compareIds.length > 0 &&
    !journeyService.isAreaDismissed(store, 'compare');
  const canShowSaved =
    !exclude.includes('saved') &&
    wishlistIds.length > 0 &&
    !journeyService.isAreaDismissed(store, 'savedFrames');

  // Genuine profile & rewards eligibility when signed in
  const missingEmail = customer.signedIn && !(customer.email ?? '').trim();
  const hasActiveVoucher = Boolean(customer.signedIn && welcomeVoucher?.status === 'Available');
  const canClaimDailyCoin = Boolean(customer.signedIn && !hasCheckedInTodayIst);
  const canShowProfile =
    !exclude.includes('profile') &&
    customer.signedIn &&
    (missingEmail || hasActiveVoucher || canClaimDailyCoin) &&
    !journeyService.isAreaDismissed(store, 'profile');

  // Render strictly at most ONE contextual reminder (highest intent first)
  if (canShowBooking && store.booking) {
    const bk = store.booking;
    const srv = services.find((s) => s.id === bk.serviceId);
    const stu = studios.find((s) => s.id === bk.storeId);
    return (
      <div className={className}>
        <BookingResumeCard
          step={bk.step}
          serviceLabel={srv?.name}
          studioLabel={stu?.locality ? `${stu.locality} Studio` : undefined}
          onContinue={() => {
            setBookingPrefill({
              serviceId: bk.serviceId,
              storeId: bk.storeId,
              trialFrameIds: bk.trialFrameIds,
              preferredShape: bk.preferredShape,
            });
            navigate('/book?resume=1');
          }}
          onStartAgain={() => {
            journeyService.clearBooking();
            navigate('/book');
          }}
          onDismiss={() => journeyService.dismissBooking()}
        />
      </div>
    );
  }

  if (canShowFrameQuiz && store.frameQuiz) {
    const fq = store.frameQuiz;
    return (
      <div className={className}>
        <QuizResumeCard
          title="Find your perfect frame"
          completedCount={fq.step}
          totalCount={5}
          onContinue={() => navigate('/frame-finder')}
          onRestart={() => {
            journeyService.clearFrameQuiz();
            navigate('/frame-finder');
          }}
          onDismiss={() => journeyService.dismissFrameQuiz()}
        />
      </div>
    );
  }

  if (canShowVisionQuiz && store.visionQuiz) {
    const vq = store.visionQuiz;
    return (
      <div className={className}>
        <QuizResumeCard
          title="Complete your vision lifestyle profile"
          completedCount={Object.keys(vq.answers).length}
          totalCount={6}
          onContinue={() => navigate('/quiz')}
          onRestart={() => {
            journeyService.clearVisionQuiz();
            navigate('/quiz');
          }}
          onDismiss={() => journeyService.dismissVisionQuiz()}
        />
      </div>
    );
  }

  if (canShowCompare) {
    const ready = compareIds.length >= 2;
    return (
      <div className={className}>
        <div
          role="region"
          aria-label="Frame comparison progress"
          className="bg-white border border-[#151515]/15 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF1FF] text-[#3448F5] font-mono text-[11px] font-bold">
              <Scale className="w-3.5 h-3.5" />
              FRAME COMPARISON · {compareIds.length} OF 3 SELECTED
            </span>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#151515]">
              {ready ? 'Your comparison is ready.' : 'Choose one more frame to compare.'}
            </h3>
            <p className="text-sm text-[#52524E]">
              {ready
                ? 'Inspect frame width, bridge fit, weight, and lens compatibility side by side.'
                : 'Add a second frame from the lookbook to see specs side by side.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={ready ? '/wishlist#compare' : '/shop'}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors group"
            >
              <span>{ready ? 'Compare Now' : 'Choose Another Frame'}</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <button
              type="button"
              onClick={() => journeyService.dismissArea('compare')}
              aria-label="Dismiss comparison reminder"
              className="w-11 h-11 rounded-xl border border-transparent hover:border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#52524E] hover:text-[#151515] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (canShowSaved) {
    const count = wishlistIds.length;
    return (
      <div className={className}>
        <div
          role="region"
          aria-label="Your saved frames"
          className="bg-white border border-[#151515]/15 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFF0E8] text-[#AB3C15] font-mono text-[11px] font-bold">
              <Heart className="w-3.5 h-3.5 fill-current" />
              SAVED SHORTLIST
            </span>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#151515]">
              Your favourite frames are waiting.
            </h3>
            <p className="text-sm text-[#52524E]">
              You have <strong className="text-[#151515]">{count}</strong> saved frame
              {count === 1 ? '' : 's'}. Try {count === 1 ? 'it' : 'them'} at a nearby store.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/wishlist"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors group"
            >
              <span>View Saved Frames</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setBookingPrefill({
                  serviceId: 'frame-trial',
                  trialFrameIds: wishlistIds.slice(0, 5),
                });
                navigate('/book');
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#3448F5]" />
              <span>Request a Frame Trial</span>
            </button>
            <Link
              to="/stores"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-bold text-[#151515] hover:text-[#3448F5] underline-offset-4 hover:underline"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Find a Store</span>
            </Link>
            <button
              type="button"
              onClick={() => journeyService.dismissArea('savedFrames')}
              aria-label="Dismiss saved frames reminder"
              className="w-11 h-11 rounded-xl border border-transparent hover:border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#52524E] hover:text-[#151515] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (canShowProfile) {
    const completedItems = [
      Boolean((customer.name ?? '').trim()),
      Boolean((customer.mobileNumber ?? '').trim() || customer.emailVerified),
      Boolean((customer.email ?? '').trim()),
      Boolean(customer.preferredStoreId),
    ].filter(Boolean).length;
    const profilePct = Math.round((completedItems / 4) * 100);

    return (
      <div className={className}>
        <div
          role="region"
          aria-label="Member rewards and profile status"
          className="bg-white border border-[#151515]/15 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#D7F542] text-[#151515] font-mono text-[11px] font-bold">
              <Coins className="w-3.5 h-3.5" />
              MEMBER BENEFITS · PROFILE {profilePct}%
            </span>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#151515]">
              {canClaimDailyCoin
                ? 'Your daily SPEXSY Coin check-in is ready.'
                : hasActiveVoucher
                  ? 'Your ₹500 welcome voucher is ready for store verification.'
                  : 'Complete your SPEXSY member profile.'}
            </h3>
            <p className="text-sm text-[#52524E]">
              {canClaimDailyCoin
                ? 'Check in once per day to add 1 SPEXSY Coin (₹1 in-store value).'
                : hasActiveVoucher
                  ? `Show code ${welcomeVoucher?.voucherCode} at our Kengeri or Mallathalli studio.`
                  : 'Add an email address and preferred studio so appointment updates reach you cleanly.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to={canClaimDailyCoin ? '/rewards/wallet' : missingEmail ? '/account?tab=profile' : '/account?tab=rewards'}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors group"
            >
              <span>
                {canClaimDailyCoin
                  ? 'Open Coins Wallet'
                  : missingEmail
                    ? 'Complete Profile'
                    : 'View Welcome Voucher'}
              </span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <button
              type="button"
              onClick={() => journeyService.dismissArea('profile')}
              aria-label="Dismiss member reminder"
              className="w-11 h-11 rounded-xl border border-transparent hover:border-[#E4E0D5] hover:bg-[#F8F6EF] text-[#52524E] hover:text-[#151515] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
