import {usePanel} from './Panel'
import {stores} from '../data/storesData'
import {track} from '../seo/analytics'
import { FormEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { useSpexsy } from '../context/SpexsyContext';

export function AssistanceWidget() {
  const [open, setOpen] = useState(false);
  const [showMessageForm, setShowMessageForm] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const {
    setBookingPrefill,
    submitEnquiry,

    quickPreviewProduct,
    frameRequestModalPrefill,
  } = useSpexsy();
  const navigate = useNavigate();
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (widgetRef.current && !widgetRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
    };
  }, [open]);

  const {panel}=usePanel()
  useEffect(()=>{if(panel)setOpen(false)},[panel])
  const overlayActive = panel || Boolean(quickPreviewProduct) || Boolean(frameRequestModalPrefill);
  if (overlayActive) return null;

  const handleEnquirySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !contact.trim() || !message.trim()) return;
    submitEnquiry({
      customerName: senderName.trim(),
      contact: contact.trim(),
      topic: 'Floating Assistance Enquiry',
      message: message.trim(),
    });
    setSenderName('');
    setContact('');
    setMessage('');
    setShowMessageForm(false);
    setOpen(false);
  };

  return (
    <div
      ref={widgetRef}
      className="sx-assistant fixed bottom-[calc(88px+env(safe-area-inset-bottom,0px))] min-[960px]:bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 sm:right-5 z-40"
    >
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 w-[min(340px,calc(100vw-2rem))] max-h-[calc(100dvh-12rem)] overflow-y-auto overscroll-contain bg-[#F8F6EF] border border-[#151515]/15 rounded-2xl shadow-[0_18px_48px_-24px_rgba(21,21,21,0.32)]"
          >
            <div className="bg-[#151515] text-[#F8F6EF] px-5 py-4 flex items-center justify-between">
              <div>
                <p className="font-display text-sm font-bold">SPEXSY Studio Desk</p>
                <p className="text-[11px] text-white/65">
                  Quick optical help &amp; visit planning
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistance panel"
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              {!showMessageForm ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPrefill({ serviceId: 'eye-checkup' });
                      setOpen(false);
                      navigate('/book');
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#D7F542] border border-[#E4E0D5] text-left text-xs font-semibold text-[#151515] transition-colors cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 shrink-0" />
                    Book an eye checkup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate('/frame-finder');
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#ECE9DF] border border-[#E4E0D5] text-left text-xs font-semibold text-[#151515] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 shrink-0 text-[#3448F5]" />
                    Ask about frames / Frame Finder
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate('/stores');
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#ECE9DF] border border-[#E4E0D5] text-left text-xs font-semibold text-[#151515] transition-colors cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 shrink-0 text-[#FF794A]" />
                    Find the nearest Bengaluru studio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPrefill({ serviceId: 'eyewear-repair' });
                      setOpen(false);
                      navigate('/book');
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#ECE9DF] border border-[#E4E0D5] text-left text-xs font-semibold text-[#151515] transition-colors cursor-pointer"
                  >
                    <Wrench className="w-4 h-4 shrink-0" />
                    Request repair assistance
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMessageForm(true)}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#151515] text-[#F8F6EF] text-left text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4 shrink-0 text-[#D7F542]" />
                    Quick message summary
                  </button>

                  {/* WhatsApp Config Status */}
                  <div className="pt-2 border-t border-[#E4E0D5] text-[11px] text-[#52524E]">
                    {stores.map(s=><a key={s.slug} className="block py-2 font-semibold text-[#3448F5]" href={"https://wa.me/"+s.whatsapp} onClick={()=>track("whatsapp_click")}>WhatsApp · {s.locality}</a>)}
                  </div>
                </>
              ) : (
                <form onSubmit={handleEnquirySubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#151515]">Send a Quick Enquiry</p>
                    <button
                      type="button"
                      onClick={() => setShowMessageForm(false)}
                      className="text-[11px] text-[#52524E] hover:text-[#151515] cursor-pointer"
                    >
                      Back
                    </button>
                  </div>
                  <input
                    type="text"
                    name="name"
                    autoComplete="name"
                    aria-label="Your name"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Your name"
                    className="spexsy-input w-full px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    name="contact"
                    autoComplete="tel"
                    aria-label="Mobile number or email address"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Mobile or email"
                    className="spexsy-input w-full px-3 py-2 text-xs"
                  />
                  <textarea
                    required
                    rows={3}
                    name="message"
                    aria-label="How can our opticians help?"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can our opticians help?"
                    className="spexsy-input w-full px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] rounded-lg cursor-pointer"
                  >
                    Preview message
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Assist — Open SPEXSY Studio Assistance"
        className="min-h-[48px] min-w-[48px] h-12 px-3.5 sm:px-4 rounded-full bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] shadow-lg flex items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
      >
        <MessageCircle className="w-4 h-4 text-[#D7F542]" aria-hidden="true" />
        <span className="hidden sm:inline">Assist</span>
      </button>
    </div>
  );
}
