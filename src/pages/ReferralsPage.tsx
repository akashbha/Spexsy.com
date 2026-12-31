import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Gift,
  Lock,
  Mail,
  MessageCircle,
  Share2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import { WHATSAPP_CONFIG } from '../data/storesData';
import { useSpexsy } from '../context/SpexsyContext';
import { referralAdapter } from '../services/spexsyPlatformAdapter';
import { loyaltyApi } from '../services/loyaltyApi';
import { engagementApi } from '../services/engagementApi';
import type { ReferralSummary } from '../../shared/contracts/loyalty';
import type { VerifiedPurchaseRecord } from '../../shared/contracts/adminEngagement';

export function ReferralsPage() {

  const { customer, showToast } = useSpexsy();

  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [purchases, setPurchases] = useState<VerifiedPurchaseRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const loadReferrals = useCallback(async () => {
    if (!customer.signedIn) return;
    setLoading(true);
    try {
      const [refRes, purRes] = await Promise.all([
        loyaltyApi.getReferrals(),
        engagementApi.listMyPurchases(),
      ]);
      setSummary(refRes.referral);
      setPurchases(purRes.purchases);
    } catch {
      // Keep clean UI if transient error
    } finally {
      setLoading(false);
    }
  }, [customer.signedIn]);

  useEffect(() => {
    void loadReferrals();
  }, [loadReferrals]);

  const personalCode = summary?.referralCode || referralAdapter.generatePersonalCode(customer.customerId || 'MEMBER');
  const referralLink = referralAdapter.buildReferralLink(personalCode);
  const whatsappShareUrl = referralAdapter.buildWhatsAppShareUrl(
    personalCode,
    customer.name
  );
  const unlocked = Boolean(summary?.membership?.hasVerifiedPurchase || purchases.length > 0);
  const backendReferrals = summary?.referrals ?? [];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      showToast('Personal referral link copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`Copy link: ${referralLink}`);
    }
  };

  const handleLogInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!friendName.trim() || friendPhone.replace(/\D/g, '').length < 10) {
      setInviteMessage({ ok: false, message: 'Enter your friend name and valid 10-digit mobile number.' });
      return;
    }
    setSubmitting(true);
    setInviteMessage(null);
    try {
      await engagementApi.submitReferral({
        friendName: friendName.trim(),
        friendMobile: friendPhone.trim(),
        storeId: customer.preferredStoreId,
      });
      setInviteMessage({ ok: true, message: 'Referral invite saved for studio verification.' });
      setFriendName('');
      setFriendPhone('');
      await loadReferrals();
    } catch (err) {
      setInviteMessage({
        ok: false,
        message: err instanceof Error ? err.message : 'Could not submit referral invite.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!customer.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen spx-section">
        <div className="max-w-lg mx-auto px-4 sm:px-8">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-8 text-center space-y-4">
            <Lock className="w-8 h-8 text-[#3448F5] mx-auto" />
            <h1 className="font-display text-2xl font-bold">
              Sign in to View Referral Eligibility
            </h1>
            <p className="text-xs text-[#52524E] leading-relaxed">
              Referral privileges are linked to verified SPEXSY customer accounts. Sign in to view your status, or explore our Bengaluru optical studios.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link
                to="/account?redirect=/referrals"
                className="inline-flex min-h-[44px] items-center px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
              >
                Sign In to Continue
              </Link>
              <Link
                to="/stores"
                className="inline-flex min-h-[44px] items-center px-5 py-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-[#151515] text-xs font-bold"
              >
                Find a Studio
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell space-y-10">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs text-[#3448F5] font-semibold">
            REWARDS · REFER A FRIEND
          </p>
          <h1 className="font-display text-[clamp(2.1rem,4vw,3.5rem)] font-bold tracking-tight text-[#151515]">
            Share SPEXSY With Friends &amp; Family
          </h1>
          <p className="text-sm text-[#52524E] leading-relaxed">
            Referral privileges unlock automatically once a Bengaluru studio staff member verifies your eligible in-store purchase. Self-referrals and duplicate invites are blocked automatically.
          </p>
        </div>

        {/* Locked vs Unlocked State */}
        {loading ? (
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-7 text-xs text-[#52524E]">
            Checking referral eligibility...
          </div>
        ) : !unlocked ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-7 sm:p-10 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-[#D7F542]">
              <Lock className="w-5 h-5" />
              <span className="font-mono text-xs font-bold">
                LOCKED · REQUIRES STAFF-VERIFIED PURCHASE
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold max-w-xl">
              Your personal referral code unlocks after your first verified studio purchase.
            </h2>
            <p className="text-xs sm:text-sm text-white/75 max-w-2xl leading-relaxed">
              Per SPEXSY’s referral rules, customers cannot self-verify purchases. After you complete an eyewear purchase at Kengeri or Mallathalli, our studio team confirms eligibility at the desk and activates your referral code.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/book"
                className="px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
              >
                Book a Studio Visit
              </Link>
              <Link
                to="/stores"
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#F8F6EF] text-xs font-bold inline-flex items-center gap-1.5"
              >
                Find SPEXSY Studios
              </Link>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            {/* Left Share Card */}
            <div className="lg:col-span-7 bg-[#151515] text-[#F8F6EF] rounded-2xl p-7 sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[#D7F542] inline-flex items-center gap-1.5">
                  <Gift className="w-4 h-4" />
                  UNLOCKED · VERIFIED MEMBER REFERRAL
                </span>
                <span className="font-mono text-xs text-white/60">
                  {purchases.length} verified purchase{purchases.length === 1 ? '' : 's'}
                </span>
              </div>

              <div>
                <p className="text-xs text-white/60">Your Personal Referral Code</p>
                <p className="font-mono text-3xl sm:text-4xl font-bold text-[#D7F542] tracking-wider mt-1">
                  {personalCode}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white/8 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="font-mono text-xs text-white/90 truncate">
                  {referralLink}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold"
                >
                  <MessageCircle className="w-4 h-4 text-[#D7F542]" />
                  Share via WhatsApp
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent('Visit SPEXSY Bengaluru')}&body=${encodeURIComponent(`Use my SPEXSY referral link (${personalCode}): ${referralLink}`)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold"
                >
                  <Mail className="w-4 h-4 text-[#DCD2FF]" />
                  Share via Email
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Copy Invite Message
                </button>
              </div>

              <p className="text-[11px] text-white/60 leading-relaxed pt-2 border-t border-white/10">
                Eligible referral benefits follow verified SPEXSY store policy and are verified in-store by staff upon your friend’s purchase. {WHATSAPP_CONFIG.displayLabel}.
              </p>
            </div>

            {/* Right Log Friend Invite */}
            <form
              onSubmit={handleLogInvite}
              className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-xl font-bold text-[#151515]">
                Log a Friend Invite
              </h2>
              <p className="text-xs text-[#52524E]">
                Record a referral invite ahead of your friend’s visit to SPEXSY Kengeri or Mallathalli. Self-referrals and duplicate invites are blocked automatically.
              </p>
              <div>
                <label htmlFor="rf-name" className="block text-xs font-bold mb-1">
                  Friend’s First Name *
                </label>
                <input
                  id="rf-name"
                  type="text"
                  required
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="e.g. Siddharth"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                />
              </div>
              <div>
                <label htmlFor="rf-phone" className="block text-xs font-bold mb-1">
                  Friend’s Mobile (Masked in log) *
                </label>
                <input
                  id="rf-phone"
                  type="tel"
                  required
                  value={friendPhone}
                  onChange={(e) => setFriendPhone(e.target.value)}
                  placeholder="98765 11223"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                />
              </div>
              {inviteMessage && (
                <p
                  className={`text-xs font-semibold p-2.5 rounded-xl ${
                    inviteMessage.ok
                      ? 'bg-[#D7F542]/30 text-[#151515]'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {inviteMessage.message}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Saving Invite...' : 'Log Referral Invite'}
              </button>
            </form>
          </motion.div>
        )}

        {/* Referral History */}
        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2">
            <Users className="w-5 h-5 text-[#3448F5]" />
            Referral History ({backendReferrals.length})
          </h2>
          {backendReferrals.length === 0 ? (
            <p className="text-xs text-[#52524E]">No referral invites recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#F2EFE7]">
              {backendReferrals.map((ref) => (
                <div
                  key={ref.id}
                  className="py-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-bold text-[#151515] text-sm">
                      {ref.referredName}
                    </p>
                    <p className="text-[#52524E] mt-0.5">
                      Verified by SPEXSY studio billing desk
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-[#52524E]">
                      {new Date(ref.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </span>
                    <span
                      className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold ${
                        ref.status === 'QUALIFIED' || ref.status === 'REWARDED'
                          ? 'bg-[#D7F542] text-[#151515]'
                          : ref.status === 'REGISTERED'
                            ? 'bg-[#DCD2FF] text-[#151515]'
                            : 'bg-[#F8F6EF] text-[#52524E] border border-[#E4E0D5]'
                      }`}
                    >
                      {ref.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
