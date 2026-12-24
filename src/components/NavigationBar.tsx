import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Coins,
  Heart,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COLLECTIONS } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { useMotionQuality } from '../hooks/useMotionQuality';
import { ResilientImage } from './ResilientImage';
import { SpexsyLogo } from './SpexsyLogo';

type ActiveDropdown = 'discover' | 'contactlenses' | 'services' | 'rewards' | null;

export function NavigationBar() {
  const { customer, wishlistIds, setSearchOpen, setBookingPrefill, openFrameRequestModal } =
    useSpexsy();
  const { coinWallet } = usePlatform();
  const { isFull } = useMotionQuality();
  const [openMenu, setOpenMenu] = useState<ActiveDropdown>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setMobileOpen(false);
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
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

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

  const handleRequestFrameNav = () => {
    setOpenMenu(null);
    setMobileOpen(false);
    openFrameRequestModal();
  };

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-50 border-b border-[#E4E0D5] ${
        isFull ? 'bg-[#F8F6EF] lg:bg-[#F8F6EF]/96 lg:backdrop-blur-md' : 'bg-[#F8F6EF]'
      }`}
      onMouseLeave={() => setOpenMenu(null)}
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Official SPEXSY Brand Logo */}
        <Link
          to="/"
          aria-label="SPEXSY home"
          className="inline-flex items-center shrink-0 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded-md py-1"
        >
          <SpexsyLogo
            variant="full"
            theme="light"
            size="header"
            animated
            interactive
            scrolled={isScrolled}
            ariaLabel="SPEXSY"
            className="max-w-[128px] min-[360px]:max-w-none"
          />
        </Link>

        {/* Desktop Primary Links — Discover, Contact Lenses, Services, Rewards, Stores */}
        <nav
          aria-label="Primary navigation"
          className="hidden xl:flex items-center gap-6 text-sm font-medium text-[#151515]"
        >
          {(
            [
              {
                id: 'discover',
                label: 'Discover',
                matchPrefixes: ['/shop', '/product', '/eyeglasses', '/sunglasses', '/computer-glasses', '/kids-eyewear', '/learn', '/quiz', '/frame-finder', '/lens-finder', '/lens-lab'],
              },
              {
                id: 'contactlenses',
                label: 'Contact Lenses',
                matchPrefixes: ['/contact-lenses'],
              },
              {
                id: 'services',
                label: 'Services',
                matchPrefixes: ['/book', '/eye-care', '/care', '/prescriptions', '/repairs', '/frame-repair', '/reminders', '/feedback'],
              },
              {
                id: 'rewards',
                label: 'Rewards',
                matchPrefixes: ['/account', '/rewards', '/referrals', '/challenges'],
              },
            ] as const
          ).map((group) => {
            const active = openMenu === group.id;
            const routeMatch = group.matchPrefixes.some((prefix) =>
              location.pathname.startsWith(prefix)
            );
            return (
              <button
                key={group.id}
                type="button"
                onMouseEnter={() => setOpenMenu(group.id)}
                onClick={() => setOpenMenu(active ? null : group.id)}
                aria-expanded={active}
                className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 min-h-[44px] py-2 cursor-pointer ${
                  active || routeMatch
                    ? 'text-[#3448F5] font-semibold'
                    : 'hover:text-[#3448F5]'
                } ${routeMatch ? 'underline decoration-2 underline-offset-8' : ''}`}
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
            aria-current={location.pathname.startsWith('/stores') ? 'page' : undefined}
            className={`transition-colors whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center py-2 ${
              location.pathname.startsWith('/stores')
                ? 'text-[#3448F5] font-semibold underline decoration-2 underline-offset-8'
                : 'hover:text-[#3448F5]'
            }`}
          >
            Find a Store
          </Link>
        </nav>

        {/* Utility Icons + Coins Shortcut + Prominent Book Eye Checkup CTA */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Open product search"
            className="w-11 h-11 rounded-lg flex items-center justify-center text-[#151515] hover:bg-[#151515]/5 transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          {customer.signedIn ? (
            <Link
              to="/rewards/wallet"
              aria-label={`SPEXSY Coins Wallet (${coinWallet.balance} coins)`}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg bg-[#151515] text-[#D7F542] hover:bg-[#3448F5] hover:text-white font-mono text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>{coinWallet.balance}</span>
            </Link>
          ) : (
            <Link
              to="/rewards/wallet"
              aria-label="SPEXSY Rewards & Wallet"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg bg-[#151515] text-[#D7F542] hover:bg-[#3448F5] hover:text-white font-mono text-[11px] font-bold transition-colors whitespace-nowrap shrink-0"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Rewards</span>
            </Link>
          )}

          <Link
            to="/wishlist"
            aria-current={location.pathname === '/wishlist' ? 'page' : undefined}
            className="relative w-11 h-11 rounded-lg flex items-center justify-center text-[#151515] hover:bg-[#151515]/5 transition-colors"
          >
            <Heart className="w-[18px] h-[18px]" aria-hidden="true" />
            <span className="sr-only">Saved styles</span>
            {wishlistIds.length > 0 && (
              <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#3448F5] text-white font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <Link
            to="/account"
            aria-label="Customer account & rewards"
            className="hidden sm:flex w-11 h-11 rounded-lg items-center justify-center text-[#151515] hover:bg-[#151515]/5 transition-colors"
          >
            <User className="w-[18px] h-[18px]" />
          </Link>

          <button
            type="button"
            onClick={handleBookClick}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 min-h-[44px] py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] active:scale-[0.98] rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515]"
          >
            Book Eye Checkup
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="xl:hidden w-11 h-11 rounded-lg flex items-center justify-center text-[#151515] hover:bg-[#151515]/5 cursor-pointer"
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
            className="hidden xl:block absolute inset-x-0 top-16 bg-[#F8F6EF] border-b border-[#E4E0D5] shadow-xl"
          >
            {openMenu === 'discover' && (
              <div className="max-w-[1440px] mx-auto px-10 py-8 grid grid-cols-12 gap-8">
                <div className="col-span-4 flex flex-col justify-between border-r border-[#E4E0D5] pr-6">
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#3448F5]">
                      DISCOVER EYEWEAR &amp; OPTICAL CARE
                    </p>
                    <ul className="mt-4 space-y-2.5 text-sm font-semibold text-[#151515]">
                      <li>
                        <Link to="/shop?category=Eyeglasses" className="hover:text-[#3448F5]">
                          Eyeglasses Lookbook
                        </Link>
                      </li>
                      <li>
                        <Link to="/shop?category=Sunglasses" className="hover:text-[#3448F5]">
                          Sunglasses Lookbook
                        </Link>
                      </li>
                      <li>
                        <Link
                          to="/#find-your-shape"
                          onClick={handleFindShapeClick}
                          className="hover:text-[#3448F5]"
                        >
                          Find Your Shape (Eyeglasses &amp; Sunglasses)
                        </Link>
                      </li>
                      <li>
                        <Link to="/quiz" className="hover:text-[#3448F5]">
                          Vision Profile Quiz
                        </Link>
                      </li>
                      <li>
                        <Link to="/learn" className="hover:text-[#3448F5]">
                          Lens Knowledge Centre
                        </Link>
                      </li>
                      <li>
                        <Link to="/lens-finder" className="hover:text-[#3448F5]">
                          What’s My Lens? Matcher
                        </Link>
                      </li>
                      <li>
                        <Link to="/care?tab=companion" className="hover:text-[#3448F5]">
                          Eye Care Hub &amp; 20-20-20 Timer
                        </Link>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={handleRequestFrameNav}
                    className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-[#3448F5] hover:underline cursor-pointer text-left"
                  >
                    Looking for a specific frame? Request This Frame
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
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

            {openMenu === 'contactlenses' && (
              <div className="max-w-[1440px] mx-auto px-10 py-7 grid grid-cols-4 gap-5">
                {[
                  {
                    to: '/contact-lenses',
                    title: 'Explore Contact Lenses',
                    desc: 'Daily disposable, bi-weekly, monthly, coloured, spherical, toric, multifocal & care solutions.',
                  },
                  {
                    to: '/contact-lenses#request-lenses',
                    title: 'Request Contact Lenses',
                    desc: 'Contact a branch or preview a contact lens request.',
                  },
                  {
                    to: '/contact-lenses#delivery-check',
                    title: 'Check Delivery Eligibility',
                    desc: 'Check local contact lens delivery options.',
                  },
                  {
                    to: '/contact-lenses?mode=pickup#request-lenses',
                    title: 'Store Pickup',
                    desc: 'Ask your nearest studio about pickup.',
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

            {openMenu === 'services' && (
              <div className="max-w-[1440px] mx-auto px-10 py-7 grid grid-cols-5 gap-4">
                {[
                  {
                    to: '/book?service=eye-checkup',
                    title: 'Book Eye Checkup',
                    desc: 'Schedule an in-store vision checkup or contact lens consultation.',
                  },
                  {
                    to: '/book?service=eyewear-repair',
                    title: 'Book Repair',
                    desc: 'Reserve workshop alignment, screw fitting, or nose-pad service.',
                  },
                  {
                    to: '/prescriptions',
                    title: 'Submit Prescription',
                    desc: 'Upload your prescription image or PDF for optometrist review.',
                  },
                  {
                    to: '/repairs',
                    title: 'Track Repair',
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

                <button
                  type="button"
                  onClick={handleRequestFrameNav}
                  className="p-5 rounded-xl bg-[#151515] text-[#F8F6EF] hover:bg-[#3448F5] transition-colors space-y-1.5 text-left cursor-pointer"
                >
                  <p className="font-display text-base font-bold text-[#D7F542]">
                    Request a Frame
                  </p>
                  <p className="text-xs text-white/80 leading-relaxed">
                    Enquire about a specific silhouette or upload an inspiration
                    photo for our store team.
                  </p>
                </button>
              </div>
            )}

            {openMenu === 'rewards' && (
              <div className="max-w-[1440px] mx-auto px-10 py-7 grid grid-cols-5 gap-4">
                {[
                  {
                    to: '/account',
                    title: '₹500 Welcome Voucher',
                    desc: 'Unlock your one-time digital ₹500 voucher for eligible in-store redemption.',
                  },
                  {
                    to: '/rewards/wallet',
                    title: 'SPEXSY Coins',
                    desc: 'View your coin wallet (1 Coin = ₹1), ledger history, and in-store redemptions.',
                  },
                  {
                    to: '/rewards/wallet',
                    title: 'Daily Check-In',
                    desc: 'Check in once daily (IST) to earn SPEXSY Coins and build your streak.',
                  },
                  {
                    to: '/referrals',
                    title: 'Refer a Friend',
                    desc: 'Share your personal referral link after a staff-verified purchase.',
                  },
                  {
                    to: '/account?tab=requests',
                    title: 'Membership & Requests',
                    desc: 'Digital Bengaluru pass, Frame Requests, Contact Lens Requests & Profile.',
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

      {/* Mobile Navigation Drawer — Complete Access to All Journey Groups */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="xl:hidden bg-[#F8F6EF] border-t border-[#E4E0D5] px-4 sm:px-6 py-5 pb-24 space-y-5 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain shadow-xl"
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
                <Link to="/shop?category=Eyeglasses" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Eyeglasses</Link>
                <Link to="/shop?category=Sunglasses" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Sunglasses</Link>
                <Link
                  to="/#find-your-shape"
                  onClick={handleFindShapeClick}
                  className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]"
                >
                  Find Your Shape
                </Link>
                <Link to="/quiz" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Vision Profile Quiz</Link>
                <Link to="/learn" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Lens Knowledge</Link>
                <Link to="/lens-finder" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">What’s My Lens?</Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">CONTACT LENSES</p>
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-[#151515]">
                <Link to="/contact-lenses" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Explore Contact Lenses</Link>
                <Link to="/contact-lenses#request-lenses" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Request Lenses</Link>
                <Link to="/contact-lenses#delivery-check" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Delivery Check</Link>
                <Link to="/contact-lenses?mode=pickup#request-lenses" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Store Pickup</Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">SERVICES</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-semibold text-[#151515]">
                <button
                  type="button"
                  onClick={handleRequestFrameNav}
                  className="min-h-[44px] flex items-center py-2.5 px-3 bg-[#151515] text-[#D7F542] rounded-lg cursor-pointer text-left"
                >
                  Request a Frame
                </button>
                <Link to="/book?service=eye-checkup" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Book Checkup</Link>
                <Link to="/book?service=eyewear-repair" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Book Repair</Link>
                <Link to="/prescriptions" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Submit Prescription</Link>
                <Link to="/repairs" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Track Repair</Link>
                <Link to="/stores" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Find a Store</Link>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] font-bold text-[#3448F5]">REWARDS &amp; ACCOUNT</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-semibold text-[#151515]">
                <Link to="/account" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">₹500 Voucher &amp; Profile</Link>
                <Link to="/rewards/wallet" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">
                  {customer.signedIn ? `SPEXSY Coins (${coinWallet.balance})` : 'SPEXSY Coins'}
                </Link>
                <Link to="/account?tab=requests" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">My Requests</Link>
                <Link to="/account?tab=appointments" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">My Appointments</Link>
                <Link to="/referrals" className="min-h-[44px] flex items-center py-2.5 px-3 bg-white rounded-lg border border-[#E4E0D5]">Refer a Friend</Link>
                <Link to="/wishlist" className="min-h-[44px] flex items-center py-2.5 px-3 bg-[#151515] text-[#D7F542] rounded-lg">
                  Saved Styles ({wishlistIds.length})
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
