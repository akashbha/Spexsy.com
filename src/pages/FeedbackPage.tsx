import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  MessageSquareHeart,
  PhoneCall,
  Star,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { feedbackAdapter } from '../services/spexsyPlatformAdapter';

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Exceptional Studio Experience',
};

import { engagementApi } from '../services/engagementApi';
import type { VisitFeedbackRecord } from '../../shared/contracts/adminEngagement';

export function FeedbackPage() {

  const { customer, studios, appointments } = useSpexsy();
  const { recordFeedback } = usePlatform();

  const [storeId, setStoreId] = useState(studios[0]?.id || 'spexsy-kengeri');
  const [visitRef, setVisitRef] = useState(appointments[0]?.referenceCode || '');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [comment, setComment] = useState('');
  const [callbackRequested, setCallbackRequested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [myFeedback, setMyFeedback] = useState<VisitFeedbackRecord[]>([]);

  if (!customer.signedIn) {
    return (
      <main className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8">
        <section className="max-w-lg mx-auto bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-4">
          <p className="font-mono text-xs text-[#3448F5] font-semibold">RETURN · POST-VISIT FEEDBACK</p>
          <h1 className="font-display text-2xl font-bold text-[#151515]">Sign in to share studio feedback</h1>
          <p className="text-xs text-[#52524E] leading-relaxed">
            Post-visit feedback and manager callback requests are linked directly to your verified SPEXSY member profile so our Kengeri or Mallathalli studio team can follow up accurately.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/account?redirect=/feedback"
              className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold"
            >
              Sign In or Register
            </Link>
            <Link
              to="/stores"
              className="inline-flex items-center px-4 py-2.5 rounded-xl border border-[#E4E0D5] text-xs font-bold text-[#151515]"
            >
              Studio Contacts
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const check = feedbackAdapter.validate(rating, comment);
    if (!check.valid) {
      setErrorMsg(check.error || 'Please review your feedback input.');
      return;
    }

    setSubmitting(true);
    try {
      const store = studios.find((s) => s.id === storeId) || studios[0];
      const res = await engagementApi.submitFeedback({
        storeId: store.id,
        rating,
        comment: comment.trim(),
        callbackRequested,
        visitRef: visitRef || undefined,
      });
      setMyFeedback((prev) => [res.feedback, ...prev]);
      const localEntry = await feedbackAdapter.submitFeedback({
        customerId: customer.customerId || 'member-session-01',
        customerName: customer.name,
        mobileNumber: customer.mobileNumber || 'Member',
        visitRef: visitRef || undefined,
        storeId: store.id,
        storeName: store.name,
        rating,
        comment: comment.trim(),
        callbackRequested,
      });
      recordFeedback(localEntry);
      setSubmitted(true);
      setComment('');
      setCallbackRequested(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save your feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="max-w-[1040px] mx-auto px-4 sm:px-8 space-y-10">
        <div className="space-y-2">
          <p className="font-mono text-xs text-[#3448F5] font-semibold">
            RETURN · POST-VISIT FEEDBACK
          </p>
          <h1 className="font-display text-[clamp(2.1rem,4vw,3.4rem)] font-bold tracking-tight text-[#151515]">
            How was your SPEXSY studio visit?
          </h1>
          <p className="text-sm text-[#52524E] max-w-xl leading-relaxed">
            Your feedback goes directly to our Kengeri and Mallathalli studio leads—and you can optionally request a follow-up callback if anything needs adjusting.
          </p>
        </div>

        {submitted ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#E4E0D5] rounded-2xl p-8 sm:p-10 text-center space-y-5"
          >
            <div className="w-14 h-14 rounded-2xl bg-[#D7F542] text-[#151515] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
              Thank you for sharing your feedback
            </h2>
            <p className="text-sm text-[#52524E] max-w-md mx-auto">
              Your feedback has been saved to your SPEXSY studio record for follow-up. Call or message our Kengeri or Mallathalli team directly if your eyewear needs an urgent adjustment.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-5 py-2.5 rounded-xl bg-[#151515] text-[#F8F6EF] text-xs font-bold cursor-pointer"
              >
                Submit Another Response
              </button>
              <Link
                to="/stores"
                className="px-5 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
              >
                Contact Kengeri or Mallathalli Studio
              </Link>
            </div>
          </motion.div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-9 space-y-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="fb-store" className="block text-xs font-bold mb-1.5">
                  Visited SPEXSY Studio
                </label>
                <select
                  id="fb-store"
                  name="storeId"
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value)}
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
                <label htmlFor="fb-visit" className="block text-xs font-bold mb-1.5">
                  Link to Visit Reference (Optional)
                </label>
                <select
                  id="fb-visit"
                  name="visitRef"
                  value={visitRef}
                  onChange={(e) => setVisitRef(e.target.value)}
                  className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                >
                  <option value="">General Studio Visit</option>
                  {customer.signedIn &&
                    appointments.map((apt) => (
                      <option key={apt.id} value={apt.referenceCode}>
                        {apt.referenceCode} — {apt.serviceName} ({apt.dateLabel})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Interactive Animated 1–5 Rating Selector */}
            <div className="space-y-3 pt-2">
              <p className="text-xs font-bold text-[#151515]">
                Overall Experience Rating (1–5) *
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {([1, 2, 3, 4, 5] as const).map((starVal) => {
                  const active = starVal <= rating;
                  return (
                    <motion.button
                      key={starVal}
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.94 }}
                      onClick={() => setRating(starVal)}
                      aria-label={`Rate ${starVal} out of 5`}
                      aria-pressed={rating === starVal}
                      className={`w-12 h-12 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#151515] border-[#151515] text-[#D7F542]'
                          : 'bg-[#F8F6EF] border-[#E4E0D5] text-[#52524E]/40'
                      }`}
                    >
                      <Star
                        className={`w-6 h-6 ${active ? 'fill-current' : ''}`}
                      />
                    </motion.button>
                  );
                })}
                <span className="font-display text-sm font-bold text-[#3448F5] ml-1">
                  {rating}/5 · {RATING_LABELS[rating]}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="fb-comment" className="block text-xs font-bold mb-1.5">
                Optional Written Feedback
              </label>
              <textarea
                id="fb-comment"
                name="comment"
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Tell us what stood out during your eye checkup, frame styling, or repair pickup..."
                className="spexsy-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <label className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="callbackRequested"
                checked={callbackRequested}
                onChange={(e) => setCallbackRequested(e.target.checked)}
                className="mt-0.5 accent-[#3448F5] w-4 h-4"
              />
              <span className="text-xs text-[#151515] leading-relaxed">
                <strong className="inline-flex items-center gap-1">
                  <PhoneCall className="w-4 h-4 text-[#FF794A]" />
                  Request a follow-up callback from our studio manager
                </strong>
                <span className="block text-[#52524E] mt-0.5">
                  Includes a callback note with your submission for studio follow-up.
                </span>
              </span>
            </label>

            {errorMsg && (
              <p role="alert" className="text-xs font-semibold text-[#DC2626]">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold cursor-pointer disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting Feedback...
                </>
              ) : (
                <>
                  <MessageSquareHeart className="w-4 h-4" />
                  Submit Post-Visit Feedback
                </>
              )}
            </button>
          </form>
        )}

        {/* Saved Submission Count */}
        {myFeedback.length > 0 && customer.signedIn && (
          <p className="text-xs text-[#52524E]">
            {myFeedback.length} persisted feedback response{myFeedback.length === 1 ? '' : 's'} submitted.
          </p>
        )}
      </div>
    </div>
  );
}
