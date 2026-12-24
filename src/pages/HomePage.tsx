import { useEffect, ReactNode, Suspense, lazy, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronDown,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ASSETS,
  COLLECTIONS,
  FAQ_ITEMS,
  VISION_EDIT_ARTICLES,
} from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { CinematicHero } from '../components/CinematicHero';
import { SPEXSY_PERSPECTIVE_ITEMS } from '../data/perspectiveRailData';
import { BrandStatementMarquee } from '../components/BrandStatementMarquee';
import { ProductCard } from '../components/ProductCard';
import { MagneticButton } from '../components/MagneticButton';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyLogo } from '../components/SpexsyLogo';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';
import { FindYourShape } from '../components/FindYourShape';
import { SpexsyCoinBadge } from '../components/SpexsyCoinVisual';
import { CONTACT_LENS_MEDIA } from '../data/contactLensData';
import { usePlatform } from '../context/PlatformContext';
import { useMotionQuality } from '../hooks/useMotionQuality';

const DepthCarousel = lazy(() =>
  import('../components/DepthCarousel').then((mod) => ({
    default: mod.DepthCarousel,
  }))
);
const FrameFinderWidget = lazy(() =>
  import('../components/FrameFinderWidget').then((mod) => ({
    default: mod.FrameFinderWidget,
  }))
);
const LensLabWidget = lazy(() =>
  import('../components/LensLabWidget').then((mod) => ({
    default: mod.LensLabWidget,
  }))
);
const EyeBreakTimer = lazy(() =>
  import('../components/EyeBreakTimer').then((mod) => ({
    default: mod.EyeBreakTimer,
  }))
);

function OnApproach({children,fallback,id}:{children:ReactNode;fallback:ReactNode;id?:string}){
 const ref=useRef<HTMLDivElement>(null)
 const [ready,setReady]=useState(false)
 useEffect(()=>{
  if(!ref.current||!window.IntersectionObserver){setReady(true);return}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){setReady(true);observer.disconnect()}
  },{rootMargin:'220px'})
  observer.observe(ref.current)
  return ()=>observer.disconnect()
 },[])
 return <div ref={ref} id={id}>{ready?<Suspense fallback={fallback}>{children}</Suspense>:fallback}</div>
}

function WidgetPlaceholder({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-hidden="true"
      className={`${heightClass} w-full rounded-2xl bg-black/5 animate-pulse`}
    />
  );
}

export function HomePage() {

  const { customer, products, studios, setBookingPrefill, openFrameRequestModal } = useSpexsy();
  const { coinWallet, hasCheckedInTodayIst } = usePlatform();
  const { isFull } = useMotionQuality();
  const navigate = useNavigate();
  const galleryScrollRef = useRef<HTMLDivElement>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured),
    [products]
  );

  const scrollGallery = (dir: -1 | 1) => {
    galleryScrollRef.current?.scrollBy({
      left: dir * 360,
      behavior: 'smooth',
    });
  };

  return (
    <div className="home-content">
      {/* 1. CINEMATIC INTERACTIVE HERO */}
      <CinematicHero />

      {/* 1B. SPEXSY PERSPECTIVE RAIL — INTERACTIVE 3D DEPTH CAROUSEL */}
      <OnApproach id="perspective-rail" fallback={<div className="min-h-[760px] bg-[#EEF1FF]" />}>
        <DepthCarousel id="studio-carousel" items={SPEXSY_PERSPECTIVE_ITEMS} />
      </OnApproach>

      {/* 2. ANIMATED BRAND STATEMENT MARQUEE */}
      <BrandStatementMarquee />

      {/* 3. EDITORIAL COLLECTION SHOWCASE (Asymmetric lookbook composition) */}
      <section className="py-20 lg:py-28 bg-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                01. EXPLORE COLLECTIONS
              </p>
              <h2 className="mt-2 font-display text-[clamp(2rem,4vw,3.5rem)] font-bold tracking-tight leading-[1.02] text-[#151515] text-balance">
                Six distinct silhouettes. Built for real Indian days.
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 text-sm font-bold text-[#151515] hover:text-[#3448F5] transition-colors whitespace-nowrap"
            >
              Explore Full Lookbook
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Asymmetric Editorial Grid (2 large lead panels + 4 expressive sculptural cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6">
            {/* Large Left Feature: Everyday Eyeglasses */}
            <Link
              to={`/shop?collection=${COLLECTIONS[0].slug}`}
              className="group sm:col-span-2 lg:col-span-7 relative rounded-2xl overflow-hidden bg-[#ECE9DF] min-h-[340px] sm:min-h-[420px] lg:min-h-[460px] flex flex-col justify-end p-6 sm:p-9"
            >
              <ResilientImage
                src={COLLECTIONS[0].image}
                alt={COLLECTIONS[0].title}
                fallbackTitle={COLLECTIONS[0].title}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/80 via-[#151515]/25 to-transparent" />
              <div className="relative z-10 text-[#F8F6EF] max-w-md">
                <p className="font-mono text-xs text-[#D7F542]">{COLLECTIONS[0].kicker}</p>
                <h3 className="mt-1 font-display text-3xl sm:text-4xl font-bold">
                  {COLLECTIONS[0].title}
                </h3>
                <p className="mt-2 text-sm text-white/80">{COLLECTIONS[0].description}</p>
              </div>
            </Link>

            {/* Tall Right Feature: Statement Sunglasses */}
            <Link
              to={`/shop?collection=${COLLECTIONS[1].slug}`}
              className="group sm:col-span-2 lg:col-span-5 relative rounded-2xl overflow-hidden bg-[#FF794A] min-h-[340px] sm:min-h-[420px] lg:min-h-[460px] flex flex-col justify-end p-6 sm:p-9"
            >
              <ResilientImage
                src={COLLECTIONS[1].image}
                alt={COLLECTIONS[1].title}
                fallbackTitle={COLLECTIONS[1].title}
                className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/82 via-[#151515]/25 to-transparent" />
              <div className="relative z-10 text-[#F8F6EF]">
                <p className="font-mono text-xs text-[#FF794A]">{COLLECTIONS[1].kicker}</p>
                <h3 className="mt-1 font-display text-3xl font-bold">
                  {COLLECTIONS[1].title}
                </h3>
                <p className="mt-2 text-sm text-white/80">{COLLECTIONS[1].description}</p>
              </div>
            </Link>

            {/* Bottom Asymmetric Row: Minimal, Bold & Oversized, Computer, Kids */}
            {COLLECTIONS.slice(2).map((col) => (
              <Link
                key={col.slug}
                to={`/shop?collection=${col.slug}`}
                className="group lg:col-span-3 rounded-2xl overflow-hidden border border-[#E4E0D5] flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1"
                style={{ backgroundColor: col.accentBg, color: col.accentText }}
              >
                <div className="aspect-[4/3] overflow-hidden bg-black/5">
                  <ResilientImage
                    src={col.image}
                    alt={col.title}
                    fallbackTitle={col.title}
                    className="w-full h-full object-cover transition-transform duration-400 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 flex flex-col justify-between flex-1">
                  <div>
                    <p className="font-mono text-[11px] opacity-70">{col.kicker}</p>
                    <h3 className="mt-1 font-display text-xl font-bold">{col.title}</h3>
                    <p className="mt-1.5 text-xs opacity-80 leading-relaxed">
                      {col.description}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold">
                    Explore
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED EYEWEAR HORIZONTAL GALLERY */}
      <section className="py-20 lg:py-24 bg-[#EFECE3] border-y border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="font-mono text-xs text-[#52524E] font-semibold">
                02. FEATURED STUDIO LOOKBOOK
              </p>
              <h2 className="mt-2 font-display text-[clamp(1.9rem,3.5vw,3rem)] font-bold tracking-tight text-[#151515]">
                Switch colours live. Shortlist for store trial.
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollGallery(-1)}
                aria-label="Scroll featured eyewear left"
                className="w-11 h-11 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollGallery(1)}
                aria-label="Scroll featured eyewear right"
                className="w-11 h-11 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={galleryScrollRef}
            className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory no-scrollbar"
          >
            {featuredProducts.map((product) => (
              <div
                key={product.id}
                className="w-[min(82vw,300px)] sm:w-[330px] shrink-0 snap-start"
              >
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4B. FIND YOUR SHAPE — INTERACTIVE EDITORIAL LOOKBOOK */}
      <FindYourShape />

      {/* 4C. WELCOME VOUCHER + SPEXSY COINS DAILY CHECK-IN + CONTACT LENSES CAMPAIGNS */}
      <section className="py-20 lg:py-24 bg-[#111111] text-[#F8F6EF] border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Welcome Voucher Campaign Card */}
          <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-[#181B26] to-[#111111] border border-[#D7F542]/35 p-7 sm:p-10 flex flex-col justify-between gap-6 relative overflow-hidden">
            <div className="space-y-4 relative z-10">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D7F542] text-[#111111] font-mono text-[11px] font-bold uppercase tracking-wider">
                ₹500 WELCOME VOUCHER · FIRST REGISTRATION
              </span>
              <h2 className="font-display text-[clamp(2rem,3.6vw,3.3rem)] font-extrabold tracking-tight leading-[1.02] text-white">
                NEW HERE? YOUR FIRST ₹500 IS ON US.
              </h2>
              <p className="text-sm sm:text-base text-white/75 max-w-xl leading-relaxed">
                Join SPEXSY and unlock your welcome voucher for eligible in-store
                redemption. Your first step towards better vision comes with a
                ₹500 welcome voucher.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 relative z-10">
              <Link
                to="/account?mode=register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#111111] text-xs font-bold transition-colors"
              >
                Create Your Account
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => openFrameRequestModal()}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Request a Frame
              </button>
            </div>
          </div>

          {/* SPEXSY Coins & Daily Check-In Campaign Card */}
          <div className="lg:col-span-5 rounded-3xl bg-[#F8F6EF] text-[#151515] border border-[#E4E0D5] p-7 sm:p-9 flex flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#3448F5]">
                  SPEXSY COINS · 1 COIN = ₹1 IN-STORE
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  GOOD VISION. GREAT REWARDS.
                </h2>
                <p className="text-sm text-[#52524E] leading-relaxed">
                  Check in daily. Earn coins. Redeem at SPEXSY.
                </p>
              </div>
              <SpexsyCoinBadge size={74} />
            </div>

            <div className="p-4 rounded-2xl bg-white border border-[#E4E0D5] flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-mono text-[10px] text-[#52524E] uppercase">
                  {customer.signedIn ? 'Member Coin Balance' : 'Member Rewards Program'}
                </p>
                <p className="font-display text-lg sm:text-xl font-bold text-[#151515] tabular-nums">
                  {customer.signedIn
                    ? `${coinWallet.balance} Coins (₹${coinWallet.balance})`
                    : 'Sign in to check your balance'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold shrink-0">
                {customer.signedIn
                  ? hasCheckedInTodayIst
                    ? 'Checked In Today'
                    : '+1 Coin Ready'
                  : '1 Coin = ₹1'}
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to={customer.signedIn ? '/rewards/wallet' : '/account?redirect=/rewards/wallet'}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] hover:text-white text-xs font-bold transition-colors"
              >
                {customer.signedIn
                  ? hasCheckedInTodayIst
                    ? 'Open Coins Wallet'
                    : 'Claim Daily Coin'
                  : 'Sign In to Open Wallet'}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to={customer.signedIn ? '/referrals' : '/rewards/wallet'}
                className="min-h-[44px] inline-flex items-center justify-center px-4 py-3 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors"
              >
                {customer.signedIn ? 'Refer a Friend' : 'How Coins Work'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4D. CONTACT LENSES & LOCAL DELIVERY CAMPAIGN */}
      <section className="py-20 lg:py-24 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
              CONTACT LENSES · LOCAL DELIVERY &amp; STORE PICKUP
            </p>
            <h2 className="font-display text-[clamp(2.1rem,4vw,3.6rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
              COMFORT THAT COMES TO YOU.
            </h2>
            <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
              Request your contact lenses for local delivery or convenient store
              pickup. Daily disposable, bi-weekly, monthly, coloured, spherical,
              toric, multifocal lenses, and hygiene essentials verified by our
              Bengaluru optical team.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/contact-lenses#request-lenses"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors"
              >
                Request Contact Lenses
                <ArrowRight className="w-4 h-4 text-[#D7F542]" />
              </Link>
              <Link
                to="/contact-lenses#delivery-check"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white border border-[#151515] hover:bg-[#D7F542] text-[#151515] text-xs font-bold transition-colors"
              >
                <MapPin className="w-4 h-4" />
                Check Delivery Area
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Link
              to="/contact-lenses"
              className="group block aspect-[16/10] rounded-3xl overflow-hidden border border-[#E4E0D5] bg-white shadow-sm"
            >
              <ResilientImage
                src={CONTACT_LENS_MEDIA.hero}
                alt="Minimalist optical macro view of SPEXSY contact lenses"
                fallbackTitle="SPEXSY Contact Lenses"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. FIND YOUR FRAME INTERACTIVE EXPERIENCE (Soft Lavender) */}
      <section className="py-20 lg:py-28 bg-[#DCD2FF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="max-w-2xl mb-10">
            <p className="font-mono text-xs text-[#2837C4] font-semibold">
              03. FIND YOUR FRAME · NO ACCOUNT REQUIRED
            </p>
            <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515] text-balance">
              Five quick taps to discover silhouettes that fit your face.
            </h2>
          </div>

          <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[420px]" />}>
            <FrameFinderWidget />
          </OnApproach>
        </div>
      </section>

      {/* 6. IMMERSIVE SPEXSY LENS LAB (Ink Black) */}
      <section className="py-20 lg:py-28 bg-[#151515] text-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="font-mono text-xs text-[#D7F542] font-semibold">
                04. SPEXSY LENS LAB
              </p>
              <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-balance">
                See how lenses transform sunlight and screens.
              </h2>
            </div>
            <Link
              to="/lens-lab"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#D7F542] hover:underline whitespace-nowrap"
            >
              Open Fullscreen Lens Lab
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[480px]" />}>
            <LensLabWidget />
          </OnApproach>
        </div>
      </section>

      {/* 7. EYE CHECKUP BOOKING CAMPAIGN (Warm Tangerine Tint) */}
      <section className="py-20 lg:py-28 bg-[#FFF0E8] border-y border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-xs text-[#AB3C15] font-semibold">
              05. IN-STORE OPTICAL CARE
            </p>
            <h2 className="font-display text-[clamp(2.1rem,4vw,3.6rem)] font-bold tracking-tight leading-[1.02] text-[#151515] text-balance">
              Real eye checkups happen face to face.
            </h2>
            <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
              Online tools help you explore styles, but accurate prescriptions and bridge fitting deserve hands-on optometry. Reserve a dedicated eye checkup, lens consultation, or frame trial at a SPEXSY Bengaluru studio in under a minute.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {[
                { title: 'Eye Checkup', desc: 'Dedicated vision testing and optical review' },
                { title: 'Frame Trial', desc: 'Try your saved wishlist frames side by side' },
                { title: 'Fit & Care', desc: 'Precision temple balancing and repair assessment' },
              ].map((item) => (
                <div key={item.title} className="bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl p-4">
                  <p className="font-display text-base font-bold text-[#151515]">{item.title}</p>
                  <p className="mt-1 text-xs text-[#52524E]">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <MagneticButton
                onClick={() => {
                  setBookingPrefill({ serviceId: 'eye-checkup' });
                  navigate('/book');
                }}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#D7F542]" />
                Start 5-Step Booking Request
              </MagneticButton>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-[#151515]/10 bg-white aspect-[4/3]">
              <ResilientImage
                src={ASSETS.macroAcetate}
                alt="Close-up craftsmanship of SPEXSY acetate hinge and optical lens edge"
                fallbackTitle="SPEXSY Studio Craftsmanship"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 8. LIFESTYLE & FASHION EDITORIAL GALLERY */}
      <section className="py-20 lg:py-28 bg-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="mb-12 max-w-2xl">
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              06. BEYOND VISION LOOKBOOK
            </p>
            <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515] text-balance">
              Designed for campus corridors, sunlit drives, and late studio nights.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            <motion.div
              initial={false}
              whileInView={isFull ? { opacity: 1, y: 0 } : undefined}
              viewport={{ once: true, amount: 0.08 }}
              transition={{ duration: 0.45 }}
              className="md:col-span-5 rounded-2xl overflow-hidden bg-[#ECE9DF] aspect-[3/4]"
            >
              <ResilientImage
                src={ASSETS.lookbookFashion}
                alt="SPEXSY sunlit tortoiseshell fashion lookbook portrait"
                fallbackTitle="SPEXSY Editorial Lookbook"
                className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
              />
            </motion.div>

            <div className="md:col-span-7 flex flex-col gap-6">
              <motion.div
                initial={false}
                whileInView={isFull ? { opacity: 1, y: 0 } : undefined}
                viewport={{ once: true, amount: 0.08 }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="flex-1 rounded-2xl overflow-hidden bg-[#ECE9DF] min-h-[260px]"
              >
                <ResilientImage
                  src={ASSETS.heroCampaign}
                  alt="SPEXSY electric cobalt eyewear studio campaign portrait"
                  fallbackTitle="Chromatic Studio Lookbook"
                  className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                />
              </motion.div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="rounded-2xl overflow-hidden bg-[#ECE9DF] aspect-[4/3]">
                  <ResilientImage
                    src={ASSETS.kidsComputer}
                    alt="SPEXSY student and kids cobalt lime frames"
                    fallbackTitle="Junior & Student Flex"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="rounded-2xl bg-[#151515] text-[#F8F6EF] p-6 flex flex-col justify-between">
                  <Sparkles className="w-5 h-5 text-[#D7F542]" />
                  <div>
                    <p className="font-display text-xl font-bold leading-snug">
                      Save favourite silhouettes online. Try them in natural Bengaluru light.
                    </p>
                    <Link
                      to="/wishlist"
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#D7F542] hover:underline"
                    >
                      Open Saved Frames
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. SPEXSY PHYSICAL STUDIO SHOWCASE (Bengaluru Kengeri & Mallathalli) */}
      <section className="py-20 lg:py-28 bg-[#151515] text-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="font-mono text-xs text-[#D7F542] font-semibold">
                07. FIND A SPEXSY STUDIO · BENGALURU
              </p>
              <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-balance">
                Visit SPEXSY in Kengeri and Mallathalli.
              </h2>
            </div>
            <Link
              to="/stores"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#D7F542] hover:underline whitespace-nowrap"
            >
              Explore All Studios
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {studios.map((studio) => (
              <div
                key={studio.id}
                className="bg-white/5 border border-white/12 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/9] overflow-hidden bg-black/30">
                    {studio.tourVideoUrl ? (
                      <StudioVideoPlayer
                        src={studio.tourVideoUrl}
                        poster={studio.heroImage}
                        title={studio.name}
                        label={studio.tourVideoLabel || 'Studio Fly-Through Tour'}
                      />
                    ) : (
                      <ResilientImage
                        src={studio.heroImage}
                        alt={`${studio.name} studio concept`}
                        fallbackTitle={studio.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute top-3 left-3 bg-[#151515]/85 text-[#F8F6EF] px-3 py-1 rounded-md text-[11px] font-mono">
                      {studio.tourVideoUrl
                        ? `${studio.locality} · Studio concept film`
                        : 'Illustrative studio concept'}
                    </div>
                  </div>

                  <div className="p-6 sm:p-7 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-2xl font-bold">
                        <Link to={`/stores/${studio.slug}`} className="hover:underline">{studio.name}</Link>
                      </h3>
                      <span className="font-mono text-[11px] text-[#D7F542]">
                        {studio.verificationStatus === 'verified' ? 'Verified' : 'Provisional'}
                      </span>
                    </div>
                    <p className="text-sm text-white/75 flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
                      <span>{studio.addressText}</span>
                    </p>
                    <p className="text-xs text-white/60">
                      Hours: {studio.hoursText} · Contact: {studio.phoneText}
                    </p>
                  </div>
                </div>

                <div className="px-6 sm:px-7 pb-6 pt-3 border-t border-white/10 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                      navigate('/book');
                    }}
                    className="px-4 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-lg cursor-pointer"
                  >
                    Book at {studio.locality}
                  </button>
                  <Link
                    to={`/stores/${studio.slug}`}
                    className="px-4 py-2.5 text-xs font-semibold text-[#F8F6EF] border border-white/20 hover:border-white rounded-lg"
                  >
                    Studio Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. EYE CARE HUB ("THE VISION EDIT") */}
      <section className="py-20 lg:py-28 bg-[#DCD2FF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <p className="font-mono text-xs text-[#2837C4] font-semibold">
                08. THE VISION EDIT · EYE CARE HUB
              </p>
              <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515]">
                Practical optical habits for sharper days.
              </h2>
            </div>
            <Link
              to="/eye-care"
              className="inline-flex items-center gap-2 text-sm font-bold text-[#151515] hover:text-[#3448F5] whitespace-nowrap"
            >
              Read All Optical Guides
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[440px]" />}>
                <EyeBreakTimer />
              </OnApproach>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {VISION_EDIT_ARTICLES.slice(0, 4).map((art) => (
                <Link
                  key={art.id}
                  to={`/eye-care#${art.id}`}
                  className="bg-[#F8F6EF] border border-[#151515]/10 hover:border-[#151515] rounded-2xl p-6 flex flex-col justify-between transition-colors"
                >
                  <div>
                    <p className="font-mono text-[11px] text-[#3448F5] font-semibold">
                      {art.tag}
                    </p>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#151515]">
                      {art.title}
                    </h3>
                    <p className="mt-2 text-xs text-[#52524E] leading-relaxed line-clamp-3">
                      {art.summary}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#151515]">
                    Read Guide
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 11. HONEST CLIENT STORIES SECTION (No fabricated reviews) */}
      <section className="py-16 lg:py-20 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs text-[#52524E] font-semibold">
              09. REAL CUSTOMER VOICES
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
              How did your visit go?
            </h2>
            <p className="mt-2.5 text-sm text-[#52524E] max-w-2xl leading-relaxed">
              Have you visited us? Tell the team how your frames fit and what we could improve.
            </p>
          </div>
          <div className="lg:col-span-5 flex lg:justify-end">
            <Link
              to="/book"
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-bold text-[#151515] bg-white border border-[#151515] hover:bg-[#D7F542] rounded-xl transition-colors"
            >
              Experience SPEXSY In-Store
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 12. FREQUENTLY ASKED QUESTIONS (Animated Accordion) */}
      <section className="py-20 lg:py-24 bg-[#F8F6EF]">
        <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
          <p className="font-mono text-xs text-[#3448F5] font-semibold">
            10. FREQUENTLY ASKED QUESTIONS
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,3.5vw,3rem)] font-bold tracking-tight text-[#151515] mb-10">
            Clear answers before your visit
          </h2>

          <div className="divide-y divide-[#E4E0D5] border-y border-[#E4E0D5]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.question} className="py-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-display text-base sm:text-lg font-bold text-[#151515]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-[#52524E] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#3448F5]' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pt-3 pr-8 text-sm text-[#52524E] leading-relaxed">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. BOLD APPOINTMENT CTA */}
      <section className="py-20 lg:py-28 bg-[#D7F542] text-[#151515]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <SpexsyLogo
              variant="horizontal"
              theme="light"
              size="sm"
              showTagline
            />
            <h2 className="mt-4 font-display text-[clamp(2.4rem,5.5vw,4.8rem)] font-extrabold tracking-[-0.04em] leading-[0.95] text-balance">
              Ready to see different in person?
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#151515]/80 max-w-xl">
              Book an eye checkup, consultation, or frame trial at our Bengaluru studios and bring your shortlisted SPEXSY styles along.
            </p>
          </div>

          <MagneticButton
            onClick={() => {
              setBookingPrefill({ serviceId: 'eye-checkup' });
              navigate('/book');
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 text-sm font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#D7F542]" />
            Book Your Eye Checkup
          </MagneticButton>
        </div>
      </section>
    </div>
  );
}
