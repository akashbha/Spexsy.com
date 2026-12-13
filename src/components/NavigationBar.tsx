import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COLLECTIONS } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { useMotionQuality } from '../hooks/useMotionQuality';
import { ResilientImage } from './ResilientImage';
import { SpexsyLogo } from './SpexsyLogo';

type ActiveDropdown = 'discover' | 'services' | 'eyecare' | 'membership' | null;

export function NavigationBar() {
  const { wishlistIds, setSearchOpen, setBookingPrefill } = useSpexsy();
  const { isFull } = useMotionQuality();
  const [openMenu, setOpenMenu] = useState<ActiveDropdown>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleBookClick = () => {
    setBookingPrefill({ serviceId: 'eye-checkup' });
    navigate('/book');
  };

  const handleFindShapeClick = () => {
    setOpenMenu(null);
    setMobileOpen(false);
    if (location.pathname === '/') {
      const target = document.getElementById('find-your-shape');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b border-[#E4E0D5] ${
        isFull ? 'bg-[#F8F6EF]/92 backdrop-blur-md' : 'bg-[#F8F6EF]/98'
      }`}
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        {/* Official Geometric Vision X Brand Logo */}
        <Link
          to="/"
          aria-label="SPEXSY — Beyond Vision Home"
          className="inline-flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded-md py-1"
        >
          <SpexsyLogo
            variant="horizontal"
            theme="light"
            size="md"
            animated
            interactive
            className="[&_svg]:h-6 sm:[&_svg]:h-7"
          />
        </Link>

        {/* Desktop Primary Links — Extended Journey Groups */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#151515]"
        >
          {(
            [
              { id: 'discover', label: 'Discover' },
              { id: 'services', label: 'Services' },
              { id: 'eyecare', label: 'Eye Care' },
              { id: 'membership', label: 'Membership' },
            ] as const
          ).map((group) => {
            const active = openMenu === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onMouseEnter={() => setOpenMenu(group.id)}
                onClick={() => setOpenMenu(active ? null : group.id)}
                aria-expanded={active}
                className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                  active ? 'text-[#3448F5]' : 'hover:text-[#3448F5]'
                }`}
              >
                {group.label}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    active ? 'rotate-180' : ''
                  }`}
                />
              </button>
            );
          })}

          <Link
            to="/stores"
            className="hover:text-[#3448F5] transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Find a Store
          </Link>
        </nav>

        {/* Utility Icons + Prominent Book Eye Checkup CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open product search"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#151515] hover:bg-[#151515]/5 transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <Link
            to="/wishlist"
            aria-label={`Saved wishlist (${wishlistIds.length})`}
            className="relative w-10 h-10 rounded-lg flex items-center justify-center text-[#151515] hover:bg-[#151515]/5 transition-colors"
          >
            <Heart className="w-[18px] h-[18px]" />
            {wishlistIds.length > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#3448F5] text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <Link
            to="/account"
            aria-label="Customer account"
            className="hidden sm:flex w-10 h-10 rounded-lg items-center justify-center text-[#151515] hover:bg-[#151515]/5 transition-colors"
          >
            <User className="w-[18px] h-[18px]" />
          </Link>

          <button
            type="button"
            onClick={handleBookClick}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515]"
          >
            Book Eye Checkup
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-[#151515] hover:bg-[#151515]/5 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Animated Desktop Mega Menu Panels */}
      <AnimatePresence>
        {openMenu && (
          <motion.div
            key={openMenu}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block absolute inset-x-0 top-16 bg-[#F8F6EF] border-b border-[#E4E0D5] shadow-xl"
          >
            {openMenu === 'discover' && (
              <div className="max-w-[1440px] mx-auto px-10 py-8 grid grid-cols-12 gap-8">
                <div className="col-span-4 flex flex-col justify-between border-r border-[#E4E0D5] pr-6">
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#3448F5]">
                      DISCOVER SPEXSY
                    </p>
                    <ul className="mt-4 space-y-2.5 text-sm font-semibold text-[#151515]">
                      <li>
                        <Link to="/stores" className="hover:text-[#3448F5]">
                          Smart Store Locator (Bengaluru)
                        </Link>
                      </li>
                      <li>
                        <Link to="/learn" className="hover:text-[#3448F5]">
                          Lens Knowledge Centre
                        </Link>
                      </li>
                      <li>
                        <Link to="/quiz" className="hover:text-[#3448F5]">
                          Vision Profile Quiz
                        </Link>
                      </li>
                      <li>
                        <Link to="/lens-finder" className="hover:text-[#3448F5]">
                          What’s My Lens? Matcher
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/#find-your-shape"
                          onClick={handleFindShapeClick}
                          className="hover:text-[#3448F5]"
                        >
                          Find Your Shape
                        </Link>
                      </li>
                      <li>
                        <Link to="/frame-finder" className="hover:text-[#3448F5]">
                          Find Your Frame Style Quiz
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop" className="hover:text-[#3448F5]">
                          Editorial Eyewear Lookbook
                        </Link>
                      </li>
                    </ul>
                  </div>

                  <Link
                    to="/book"
                    className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#3448F5] hover:underline"
                  >
                    Schedule an in-store eye checkup
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="col-span-8 grid grid-cols-3 gap-4">
                  {COLLECTIONS.map((col) => (
                    <Link
                      key={col.slug}
                      to={`/shop?collection=${col.slug}`}
                      className="group flex items-center gap-3 p-2.5 rounded-xl hover:bg-white transition-colors"
                    >
                      <div className="w-16 h-14 rounded-lg overflow-hidden bg-[#ECE9DF] shrink-0">
                        <ResilientImage
                          src={col.image}
                          alt={col.title}
                          fallbackTitle={col.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-xs font-bold text-[#151515] group-hover:text-[#3448F5] truncate">
                          {col.title}
                        </p>
                        <p className="text-[11px] text-[#52524E] line-clamp-2 mt-0.5">
                          {col.description}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {openMenu === 'services' && (
              <div className="max-w-[1440px] mx-auto px-10 py-7 grid grid-cols-4 gap-5">
                {[
                  {
                    to: '/book?service=eye-checkup',
                    title: 'Book Eye Checkup',
                    desc: 'Schedule an in-store vision assessment at Kengeri or Mallathalli.',
                  },
                  {
                    to: '/book?service=eyewear-repair',
                    title: 'Book Eyewear Repair',
                    desc: 'Reserve workshop alignment, screw fitting, or nose-pad service.',
                  },
                  {
                    to: '/prescriptions',
                    title: 'Submit Prescription',
                    desc: 'Upload your prescription image or PDF for optometrist review.',
                  },
                  {
                    to: '/repairs',
                    title: 'Track Repair Status',
                    desc: 'Follow real-time workshop milestones with your ticket code.',
                  },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="p-5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] transition-colors space-y-1.5"
                  >
                    <p className="font-display text-base font-bold text-[#151515]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#52524E] leading-relaxed">
                      {item.desc}
                    </p>
                  </Link>
                ))}
              </div>
            )}

            {openMenu === 'eyecare' && (
              <div className="max-w-[1440px] mx-auto px-10 py-7 grid grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  { to: '/care?tab=companion', title: 'Care Companion', desc: 'Cleaning & maintenance guides' },
                  { to: '/care?tab=tracker', title: 'Frame Care Tracker', desc: 'Personal care logs & tasks' },
                  { to: '/care?tab=timer', title: '20-20-20 Timer', desc: 'Screen focus & break rhythm' },
                  { to: '/care?tab=simulators', title: 'Vision Lab', desc: 'Glare & commute simulators' },
                  { to: '/challenges', title: 'Weekly Challenges', desc: 'Daily non-medical habit streaks' },
                  { to: '/reminders', title: 'Eye-Care Reminders', desc: 'Consent-based visit alerts' },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="p-4 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#3448F5] transition-colors space-y-1"
                  >
                    <p className="font-display text-sm font-bold text-[#151515]">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#52524E]">{item.desc}</p>
                  </Link>
                ))}
              </div>
            )}

            {openMenu === 'membership' && (
              <div className="max-w-[1440px] mx-auto px-10 py-7 grid grid-cols-4 gap-5">
                {[
                  {
                    to: '/account',
                    title: 'My Account & Digital Card',
                    desc: 'Unified Bengaluru membership, visits, and preferences.',
                  },
                  {
                    to: '/account',
                    title: 'Welcome & Birthday Rewards',
                    desc: 'Reveal in-store member coupons verified by studio staff.',
                  },
                  {
                    to: '/referrals',
                    title: 'Refer a Friend',
                    desc: 'Share your referral link once a studio purchase is verified.',
                  },
                  {
                    to: '/feedback',
                    title: 'Post-Visit Feedback',
                    desc: 'Rate your studio visit or request a manager callback.',
                  },
                ].map((item) => (
                  <Link
                    key={item.title}
                    to={item.to}
                    className="p-5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] transition-colors space-y-1.5"
                  >
                    <p className="font-display text-base font-bold text-[#151515]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#52524E] leading-relaxed">
                      {item.desc}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Navigation Drawer — Complete Access to All Features */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lg:hidden bg-[#F8F6EF] border-t border-[#E4E0D5] px-4 sm:px-6 py-5 pb-8 space-y-5 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain shadow-xl"
          >
            <button
              type="button"
              onClick={handleBookClick}
              className="w-full min-h-[46px] py-3.5 px-5 text-sm font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer"
            >
              Book an Eye Checkup
            </button>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">DISCOVER</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-semibold text-[#151515]">
                <Link
                  to="/#find-your-shape"
                  onClick={handleFindShapeClick}
                  className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]"
                >
                  Find Your Shape
                </Link>
                <Link to="/shop" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Eyewear Lookbook</Link>
                <Link to="/frame-finder" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Find Your Frame</Link>
                <Link to="/stores" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Store Locator</Link>
                <Link to="/learn" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Lens Knowledge</Link>
                <Link to="/quiz" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Vision Profile Quiz</Link>
                <Link to="/lens-finder" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">What’s My Lens?</Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">SERVICES</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold text-[#151515]">
                <Link to="/book?service=eye-checkup" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Book Checkup</Link>
                <Link to="/book?service=eyewear-repair" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Book Repair</Link>
                <Link to="/prescriptions" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Submit Prescription</Link>
                <Link to="/repairs" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Track Repair</Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">EYE CARE</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-semibold text-[#151515]">
                <Link to="/care?tab=companion" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Care Companion</Link>
                <Link to="/care?tab=tracker" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Frame Tracker</Link>
                <Link to="/care?tab=timer" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">20-20-20 Timer</Link>
                <Link to="/care?tab=simulators" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Vision Lab</Link>
                <Link to="/challenges" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Weekly Challenges</Link>
                <Link to="/reminders" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Reminders</Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">MEMBERSHIP &amp; STAFF</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold text-[#151515]">
                <Link to="/account" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">My Account</Link>
                <Link to="/referrals" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Refer a Friend</Link>
                <Link to="/feedback" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Visit Feedback</Link>
                <Link to="/dashboard" className="min-h-[44px] flex items-center py-2.5 px-3 bg-[#151515] text-[#D7F542] rounded-lg">Store Dashboard</Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
