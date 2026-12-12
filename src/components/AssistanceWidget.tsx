import { FormEvent, useState } from 'react';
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
import { WHATSAPP_CONFIG } from '../data/storesData';
import { useSpexsy } from '../context/SpexsyContext';

export function AssistanceWidget() {
  const [open, setOpen] = useState(false);
  const [showMessageForm, setShowMessageForm] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const { setBookingPrefill, submitEnquiry } = useSpexsy();
  const navigate = useNavigate();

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
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:right-5 z-40">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mb-3 w-[min(340px,calc(100vw-2rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain bg-[#F8F6EF] border border-[#151515]/15 rounded-2xl shadow-2xl"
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
                    Talk to SPEXSY (Send Enquiry)
                  </button>

                  {/* WhatsApp Config Status */}
                  <div className="pt-2 border-t border-[#E4E0D5] text-[11px] text-[#52524E]">
                    {WHATSAPP_CONFIG.phoneNumber ? (
                      <a
                        href={`https://wa.me/${WHATSAPP_CONFIG.phoneNumber}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#3448F5] hover:underline"
                      >
                        Chat on verified SPEXSY WhatsApp
                      </a>
                    ) : (
                      <p>
                        WhatsApp direct link: <span className="font-semibold text-[#151515]">Setup required</span> (configure verified official SPEXSY number before launch).
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <form onSubmit={handleEnquirySubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[#151515]">Send a Demo Enquiry</p>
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
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg focus:outline-none focus:border-[#3448F5]"
                  />
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Mobile or email"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg focus:outline-none focus:border-[#3448F5]"
                  />
                  <textarea
                    required
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can our opticians help?"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg focus:outline-none focus:border-[#3448F5]"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] rounded-lg cursor-pointer"
                  >
                    Submit Message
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
        aria-label="Open SPEXSY Studio Assistance"
        className="h-12 px-4 rounded-full bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] shadow-lg flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer"
      >
        <MessageCircle className="w-4 h-4 text-[#D7F542]" />
        <span className="hidden sm:inline">Assist</span>
      </button>
    </div>
  );
}
