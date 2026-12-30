import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { SITE_CONFIG } from '../config/siteConfig';
import { useSpexsy } from '../context/SpexsyContext';
import { track } from '../seo/analytics';
import { topics } from '../seo/content';
import { ApiClientError } from '../services/apiClient';
import { spexsyApi } from '../services/spexsyApi';

const ENQUIRY_CATEGORIES = [
  'Eyewear Styling',
  'Eye Checkup',
  'Contact Lenses',
  'Frame Repair',
  'Kids Eyewear',
  'General',
] as const;

export function ContactPage() {
  const { studios, customer } = useSpexsy();
  const topic = topics['/contact'];

  const [name, setName] = useState(customer.name || '');
  const [mobileNumber, setMobileNumber] = useState(customer.mobileNumber || '');
  const [email, setEmail] = useState(customer.email || '');
  const [category, setCategory] = useState<(typeof ENQUIRY_CATEGORIES)[number]>('General');
  const [preferredStoreSlug, setPreferredStoreSlug] = useState(
    studios[0]?.slug || 'bengaluru-kengeri'
  );
  const [message, setMessage] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submitUnavailableMsg, setSubmitUnavailableMsg] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSubmitUnavailableMsg(null);
    setSubmittedRef(null);

    if (!consentGiven) {
      setSubmitError('Please confirm consent so our studio team may follow up on your enquiry.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await spexsyApi.submitEnquiry({
        name: name.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim() || undefined,
        category,
        message: message.trim(),
        preferredStoreSlug,
        consentGiven: true,
      });
      setSubmittedRef(res.referenceCode);
      setMessage('');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CONFIGURATION_ERROR') {
        setSubmitUnavailableMsg(
          'Online general contact submission is currently disabled on the server. Please call, WhatsApp, or email either Bengaluru studio directly below so a staff member responds promptly.'
        );
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : 'Unable to send message online right now. Please contact our Bengaluru branches directly via phone or WhatsApp.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-20">
      <section className="bg-[#151515] text-[#F8F6EF] spx-section border-b border-white/10">
        <div className="spx-shell max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyXMark variant="on-dark" size={26} />
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
              BENGALURU STUDIO DESK · KENGERI &amp; MALLATHALLI
            </p>
          </div>
          <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.7rem)] font-bold tracking-tight leading-[1.03]">
            {topic.title}
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
            {topic.summary} Reach our opticians by phone or WhatsApp during studio hours, or email{' '}
            <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="underline text-[#D7F542]">
              {SITE_CONFIG.supportEmail}
            </a>
            .
          </p>
        </div>
      </section>

      <div className="spx-shell mt-10 sm:mt-14 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Verified Branch Direct Channels */}
          <div className="lg:col-span-6 space-y-5">
            {studios.map((studio) => {
              const waDigits =
                studio.id === 'spexsy-kengeri' ? '918553336722' : '917204258824';
              const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
                `Hello ${studio.name}, I would like to connect with the studio team.`
              )}`;

              return (
                <article
                  key={studio.id}
                  className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold text-[#151515]">
                      {studio.name}
                    </h2>
                    <Link
                      to={`/stores/${studio.slug}`}
                      className="text-xs font-bold text-[#3448F5] hover:underline"
                    >
                      Store Details →
                    </Link>
                  </div>

                  <div className="space-y-2 text-xs sm:text-sm text-[#52524E]">
                    <p className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
                      <span>{studio.addressText}</span>
                    </p>
                    <p className="flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-[#3448F5] shrink-0" />
                      <span>{studio.hoursText}</span>
                    </p>
                    <p className="flex items-center gap-2.5">
                      <Phone className="w-4 h-4 text-[#151515] shrink-0" />
                      <a
                        href={`tel:${studio.phoneText}`}
                        onClick={() => track('phone_call_click')}
                        className="underline font-semibold text-[#151515]"
                      >
                        {studio.phoneText}
                      </a>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-2">
                    <a
                      href={`tel:${studio.phoneText}`}
                      onClick={() => track('phone_call_click')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call {studio.locality}
                    </a>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('whatsapp_click')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#D7F542]" />
                      WhatsApp {studio.locality}
                    </a>
                    <a
                      href={studio.directionsNote || `https://www.google.com/maps/dir/?api=1&destination=${studio.coordinates.lat},${studio.coordinates.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('get_directions_click')}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515] inline-flex items-center gap-1.5"
                    >
                      Directions
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}

            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs sm:text-sm">
                <Mail className="w-5 h-5 text-[#3448F5] shrink-0" />
                <div>
                  <p className="font-bold text-[#151515]">Email Support</p>
                  <a
                    href={`mailto:${SITE_CONFIG.supportEmail}`}
                    className="text-[#52524E] underline"
                  >
                    {SITE_CONFIG.supportEmail}
                  </a>
                </div>
              </div>
              <Link
                to="/book?service=eye-checkup"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3448F5] text-white text-xs font-bold shrink-0 inline-flex items-center"
              >
                Book Checkup
              </Link>
            </div>
          </div>

          {/* Truthful Enquiry Form / Honest Availability Fallback */}
          <div className="lg:col-span-6 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
                SEND A STUDIO ENQUIRY
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                Message our optometry desk
              </h2>
              <p className="mt-1 text-xs text-[#52524E] leading-relaxed">
                Share the frame style, appointment question, or repair request. Never enter sensitive medical records or prescription scans in general messages.
              </p>
            </div>

            {submittedRef && (
              <div
                role="status"
                className="rounded-xl bg-[#D7F542]/25 border border-[#151515]/20 p-4 space-y-1 text-xs text-[#151515]"
              >
                <p className="font-bold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#065F46]" />
                  Enquiry recorded ({submittedRef})
                </p>
                <p className="text-[#52524E]">
                  For urgent slot confirmation or frame stock checks, feel free to call or WhatsApp your chosen Bengaluru store directly.
                </p>
              </div>
            )}

            {submitUnavailableMsg && (
              <div
                role="status"
                className="rounded-xl bg-[#FFF5F0] border border-[#FF794A] p-4 space-y-2.5 text-xs text-[#151515]"
              >
                <p className="font-bold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
                  <span>{submitUnavailableMsg}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/918553336722?text=${encodeURIComponent(
                      message.trim() || 'Hello SPEXSY Kengeri, I have a question.'
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#151515] text-[#D7F542] font-bold inline-flex items-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Send via Kengeri WhatsApp
                  </a>
                  <a
                    href={`https://wa.me/917204258824?text=${encodeURIComponent(
                      message.trim() || 'Hello SPEXSY Mallathalli, I have a question.'
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] font-bold text-[#151515] inline-flex items-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#3448F5]" />
                    Send via Mallathalli WhatsApp
                  </a>
                </div>
              </div>
            )}

            {submitError && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3"
              >
                {submitError}
              </p>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-bold mb-1">
                    Your Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-bold mb-1">
                    Mobile Number *
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    required
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    placeholder="+91 98..."
                    className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-bold mb-1">
                    Email (Optional)
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="contact-topic" className="block text-xs font-bold mb-1">
                    Topic *
                  </label>
                  <select
                    id="contact-topic"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as (typeof ENQUIRY_CATEGORIES)[number])}
                    className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                  >
                    {ENQUIRY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="contact-store" className="block text-xs font-bold mb-1">
                  Preferred Bengaluru Branch
                </label>
                <select
                  id="contact-store"
                  value={preferredStoreSlug}
                  onChange={(e) => setPreferredStoreSlug(e.target.value)}
                  className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                >
                  {studios.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name} ({s.locality})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-bold mb-1">
                  How can we help? *
                </label>
                <textarea
                  id="contact-message"
                  required
                  minLength={5}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share frame style name, appointment preference, or question..."
                  className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#52524E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5 accent-[#3448F5]"
                />
                <span>
                  I consent to SPEXSY using these details only to respond to my store enquiry.
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-[#151515] hover:bg-[#3448F5] disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4 text-[#D7F542]" />
                {submitting ? 'Sending...' : 'Send Enquiry'}
              </button>
            </form>
          </div>
        </div>

        {/* Helpful Support Guidance */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {topic.sections.map(([heading, body]) => (
            <section key={heading} className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-lg font-bold text-[#151515]">{heading}</h2>
              <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">{body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
