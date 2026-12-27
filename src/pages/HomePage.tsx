import { useEffect, ReactNode, Suspense, lazy, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { track } from '../seo/analytics';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  SPEXSY_TRANSITIONS,
} from '../config/motion';
import {
  ASSETS,
  COLLECTIONS,
  FAQ_ITEMS,
  VISION_EDIT_ARTICLES,
} from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { CinematicHero } from '../components/hero/CinematicHero';
import { SPEXSY_PERSPECTIVE_ITEMS } from '../data/perspectiveRailData';
import { BrandStatementMarquee } from '../components/BrandStatementMarquee';
import { ProductCard } from '../components/ProductCard';
import { ProductCarousel } from '../components/ProductCarousel';
import { ContinueJourney } from '../components/ContinueJourney';
import { EditorialOffer, RewardsSummary } from '../components/EditorialOffer';
import { SectionHeading } from '../components/SectionHeading';
import { MagneticButton } from '../components/MagneticButton';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyLogo } from '../components/SpexsyLogo';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';
import { FindYourShape } from '../components/FindYourShape';
import { LiveStoreMap, buildGoogleDirectionsUrl } from '../components/LiveStoreMap';
import { CONTACT_LENS_MEDIA } from '../data/contactLensData';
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

function OnApproach({children,fallback,id,rootMargin='220px'}:{children:ReactNode;fallback:ReactNode;id?:string;rootMargin?:string}){
 const ref=useRef<HTMLDivElement>(null)
 const [ready,setReady]=useState(false)
 useEffect(()=>{
  if(!ref.current||!window.IntersectionObserver){setReady(true);return}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){setReady(true);observer.disconnect()}
  },{rootMargin})
  observer.observe(ref.current)
  return ()=>observer.disconnect()
 },[rootMargin])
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

type ShowcaseTab = 'featured' | 'sunglasses' | 'computer' | 'kids';

export function HomePage() {
  const { products, recentlyViewedIds, studios, setBookingPrefill } = useSpexsy();
  const { isFull } = useMotionQuality();
  const navigate = useNavigate();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('featured');
  const [activeMapStudioId, setActiveMapStudioId] = useState<string>(
    () => studios[0]?.id || 'spexsy-kengeri'
  );
  const activeMapStudio =
    studios.find((s) => s.id === activeMapStudioId) || studios[0];

  const featuredProducts = useMemo(() => products.filter((p) => p.featured), [products]);
  const sunglassesProducts = useMemo(
    () => products.filter((p) => p.category === 'Sunglasses' || p.collections.includes('statement-sunglasses')),
    [products]
  );
  const computerProducts = useMemo(
    () => products.filter((p) => p.category === 'Computer' || p.collections.includes('computer-eyewear')),
    [products]
  );
  const kidsProducts = useMemo(
    () => products.filter((p) => p.category === 'Kids' || p.collections.includes('kids-eyewear')),
    [products]
  );
  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [products, recentlyViewedIds]
  );

  const activeShowcase = useMemo(() => {
    if (showcaseTab === 'sunglasses') {
      return {
        items: sunglassesProducts,
        viewAllTo: '/shop?category=Sunglasses',
        viewAllLabel: 'View All Sunglasses',
      };
    }
    if (showcaseTab === 'computer') {
      return {
        items: computerProducts,
        viewAllTo: '/shop?category=Computer',
        viewAllLabel: 'View All Computer Glasses',
      };
    }
    if (showcaseTab === 'kids') {
      return {
        items: kidsProducts,
        viewAllTo: '/shop?category=Kids',
        viewAllLabel: "View All Kids' Eyewear",
      };
    }
    return {
      items: featuredProducts,
      viewAllTo: '/shop',
      viewAllLabel: 'View All Frames',
    };
  }, [showcaseTab, featuredProducts, sunglassesProducts, computerProducts, kidsProducts]);

  return (
    <div className="home-content w-full min-w-0">
      {/* 1. FULL-BLEED CINEMATIC CAMPAIGN HERO */}
      <CinematicHero />

      {/* 1B. SPEXSY PERSPECTIVE RAIL — INTERACTIVE 3D DEPTH CAROUSEL */}
      <OnApproach id="perspective-rail" rootMargin="700px" fallback={<div className="min-h-[760px] bg-[#EEF1FD]" />}>
        <DepthCarousel id="studio-carousel" items={SPEXSY_PERSPECTIVE_ITEMS} />
      </OnApproach>

      {/* 2. ANIMATED BRAND STATEMENT MARQUEE */}
      <BrandStatementMarquee />

      {/* 2B. CONTEXTUAL ZEIGARNIK REMINDER (Max 1, never over hero) */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-8 sm:pt-10">
        <ContinueJourney />
      </div>

      {/* 3. EDITORIAL COLLECTION SHOWCASE (Asymmetric lookbook composition) */}
      <section className="py-16 lg:py-24 bg-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Explore Collections"
            title="Six distinct silhouettes. Built for real Indian days."
            action={{ label: 'Explore Full Lookbook', to: '/shop', variant: 'tertiary' }}
            className="mb-10 sm:mb-12"
          />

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

      {/* 4. FEATURED & CATEGORY EYEWEAR PEEK CAROUSEL (Law of Closure) */}
      <section className="py-16 lg:py-24 bg-[#EFECE3] border-y border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
          <ProductCarousel
            items={activeShowcase.items}
            getKey={(item) => `${showcaseTab}-${item.id}`}
            ariaLabel="Featured eyewear lookbook"
            eyebrow="Featured Studio Lookbook"
            title="Switch colours live. Shortlist for store trial."
            viewAllTo={activeShowcase.viewAllTo}
            viewAllLabel={activeShowcase.viewAllLabel}
            density={activeShowcase.items.length <= 4 ? 'editorial' : 'standard'}
            headerAction={
              <LayoutGroup id="lookbook-showcase-tabs">
                <div
                  role="tablist"
                  aria-label="Filter lookbook carousel"
                  className="flex flex-wrap items-center gap-1 bg-white/85 border border-[#E4E0D5] rounded-2xl sm:rounded-full p-1"
                >
                  {(
                    [
                      { id: 'featured', label: 'Trending' },
                      { id: 'sunglasses', label: 'Sunglasses' },
                      { id: 'computer', label: 'Computer' },
                      { id: 'kids', label: "Kids'" },
                    ] as const
                  ).map((t) => {
                    const isActiveTab = showcaseTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={isActiveTab}
                        onClick={() => setShowcaseTab(t.id)}
                        className={`relative min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] ${
                          isActiveTab
                            ? 'text-white'
                            : 'text-[#151515] hover:bg-[#F8F6EF]'
                        }`}
                      >
                        {isActiveTab && (
                          <motion.span
                            layoutId="lookbook-active-pill"
                            aria-hidden="true"
                            transition={
                              !isFull
                                ? SPEXSY_TRANSITIONS.reduced
                                : SPEXSY_TRANSITIONS.tabPill
                            }
                            className="absolute inset-0 rounded-full bg-[#3448F5] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>
            }
            renderItem={(product) => <ProductCard product={product} />}
          />

          {recentlyViewedProducts.length > 0 && (
            <div className="pt-10 border-t border-[#E4E0D5]">
              <ProductCarousel
                items={recentlyViewedProducts}
                getKey={(item) => `recent-${item.id}`}
                ariaLabel="Recently viewed frames"
                eyebrow="Recently Viewed"
                title="Pick up where you left off."
                density={recentlyViewedProducts.length <= 4 ? 'editorial' : 'standard'}
                viewAllTo="/wishlist"
                viewAllLabel="View Saved Frames"
                renderItem={(product) => <ProductCard product={product} compact />}
              />
            </div>
          )}
        </div>
      </section>

      {/* 4B. FIND YOUR SHAPE — INTERACTIVE EDITORIAL LOOKBOOK */}
      <FindYourShape />

      {/* 5. FIND YOUR FRAME INTERACTIVE QUIZ (Soft Lavender) */}
      <section className="py-16 lg:py-24 bg-[#DCD2FF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Find Your Frame · No Account Required"
            title="Five quick taps to discover silhouettes that fit your face."
            tone="lavender"
            className="mb-10"
          />

          <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[420px]" />}>
            <FrameFinderWidget />
          </OnApproach>
        </div>
      </section>

      {/* 5B. ₹500 WELCOME VOUCHER — INTEGRATED EDITORIAL MEMBERSHIP CARD */}
      <section className="py-16 lg:py-20 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <EditorialOffer />
        </div>
      </section>

      {/* 6. IMMERSIVE SPEXSY LENS LAB (Ink Black) */}
      <section className="py-16 lg:py-24 bg-[#151515] text-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <SectionHeading
            eyebrow="SPEXSY Lens Lab"
            title="See how lenses transform sunlight and screens."
            tone="dark"
            action={{ label: 'Open Fullscreen Lens Lab', to: '/lens-lab', variant: 'tertiary' }}
            className="mb-10 sm:mb-12"
          />

          <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[480px]" />}>
            <LensLabWidget />
          </OnApproach>
        </div>
      </section>

      {/* 7. CONTACT LENSES & LOCAL DELIVERY EDITORIAL SECTION */}
      <section className="py-16 lg:py-24 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
              Contact Lenses · Local Delivery &amp; Store Pickup
            </p>
            <h2 className="font-display text-[clamp(1.85rem,3.6vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515]">
              Your lenses, closer to home.
            </h2>
            <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
              Explore daily disposable, bi-weekly, monthly, coloured, spherical,
              toric, and multifocal lenses verified by our Bengaluru optical team—with
              local delivery eligibility checks and convenient pickup at Kengeri or Mallathalli.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/contact-lenses#request-lenses"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors group"
              >
                <span>Explore Contact Lenses</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
              <Link
                to="/contact-lenses#delivery-check"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 rounded-xl bg-white border border-[#151515]/20 hover:border-[#151515] text-[#151515] text-xs sm:text-sm font-bold transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#3448F5]" />
                <span>Check Delivery Area</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Link
              to="/contact-lenses"
              aria-label="Explore SPEXSY Contact Lenses"
              className="group block aspect-[16/10] rounded-3xl overflow-hidden border border-[#E4E0D5] bg-white shadow-sm"
            >
              <ResilientImage
                src={CONTACT_LENS_MEDIA.hero}
                alt="Minimalist optical macro view of SPEXSY contact lenses"
                fallbackTitle="SPEXSY Contact Lenses"
                className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. EYE CHECKUP & FRAME TRIAL BOOKING CAMPAIGN */}
      <section className="py-16 lg:py-24 bg-[#FFF0E8] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#AB3C15] font-semibold">
              In-Store Optical Care
            </p>
            <h2 className="font-display text-[clamp(1.85rem,3.6vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515] text-balance">
              Found your style? Let&apos;s perfect the fit.
            </h2>
            <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
              Online tools help you explore styles, but accurate prescriptions and bridge fitting deserve hands-on optometry. Reserve a dedicated eye checkup, lens consultation, or frame trial at a SPEXSY Bengaluru studio.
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

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <MagneticButton
                onClick={() => {
                  setBookingPrefill({ serviceId: 'frame-trial' });
                  navigate('/book');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 text-sm font-bold text-white bg-[#3448F5] hover:bg-[#2334D6] rounded-xl transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Arrange a Frame Trial</span>
              </MagneticButton>
              <Link
                to="/stores"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 text-sm font-bold text-[#151515] bg-[#F8F6EF] border border-[#151515]/20 hover:border-[#151515] rounded-xl transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#3448F5]" />
                <span>Find Your Nearest Store</span>
              </Link>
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
              BEYOND VISION LOOKBOOK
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
      <section aria-labelledby="home-stores-heading" className="py-20 lg:py-28 bg-[#151515] text-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-3xl">
              <p className="font-mono text-xs text-[#D7F542] font-semibold">
                FIND A SPEXSY STORE NEAR YOU · BENGALURU
              </p>
              <h2
                id="home-stores-heading"
                className="mt-2 font-display text-[clamp(2rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-balance"
              >
                SPEXSY Optical Stores in Kengeri &amp; Mallathalli, Bengaluru.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-white/75 leading-relaxed">
                SPEXSY is an official Bengaluru eyewear studio offering{' '}
                <Link to="/eyeglasses" className="text-[#D7F542] underline underline-offset-4 hover:text-white">
                  prescription eyeglasses
                </Link>
                ,{' '}
                <Link to="/sunglasses" className="text-[#D7F542] underline underline-offset-4 hover:text-white">
                  sunglasses &amp; cooling glasses
                </Link>
                ,{' '}
                <Link to="/computer-glasses" className="text-[#D7F542] underline underline-offset-4 hover:text-white">
                  computer glasses
                </Link>
                ,{' '}
                <Link to="/contact-lenses" className="text-[#D7F542] underline underline-offset-4 hover:text-white">
                  contact lenses
                </Link>{' '}
                and in-store{' '}
                <Link to="/book" className="text-[#D7F542] underline underline-offset-4 hover:text-white">
                  eye checkups &amp; frame fittings
                </Link>
                . Visit either branch below for hands-on optical care.
              </p>
            </div>
            <Link
              to="/stores"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#D7F542] hover:underline whitespace-nowrap shrink-0"
            >
              Find Nearest Store
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {studios.map((studio) => {
              const whatsappHref = studio.whatsapp
                ? `https://wa.me/${studio.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Hello ${studio.name}, I would like to enquire about eyewear or an appointment.`,
                  )}`
                : null;
              return (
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
                          <Link to={`/stores/${studio.slug}`} className="hover:underline">
                            {studio.name}
                          </Link>
                        </h3>
                        <span className="font-mono text-[11px] text-[#D7F542]">
                          {studio.verificationStatus === 'verified' ? 'Verified' : 'Provisional'}
                        </span>
                      </div>
                      <p className="text-sm text-white/80 leading-relaxed">
                        {studio.optometryNote}
                      </p>
                      <p className="text-sm text-white/75 flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
                        <span>{studio.addressText}</span>
                      </p>
                      <p className="text-xs text-white/70">
                        Hours: {studio.hoursText} · Phone:{' '}
                        <a
                          href={`tel:${studio.phoneText}`}
                          onClick={() => track('phone_call_click')}
                          className="text-[#D7F542] underline underline-offset-2"
                        >
                          {studio.phoneText}
                        </a>
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 pb-6 pt-3 border-t border-white/10 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                        navigate(`/book?store=${studio.id}`);
                      }}
                      className="min-h-[40px] px-4 py-2 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-lg cursor-pointer"
                    >
                      Book at {studio.locality}
                    </button>
                    <Link
                      to={`/stores/${studio.slug}`}
                      className="min-h-[40px] inline-flex items-center px-4 py-2 text-xs font-semibold text-[#F8F6EF] border border-white/20 hover:border-white rounded-lg"
                    >
                      View Store Details
                    </Link>
                    <a
                      href={`tel:${studio.phoneText}`}
                      onClick={() => track('phone_call_click')}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F8F6EF] border border-white/20 hover:border-white rounded-lg"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#D7F542]" />
                      Call
                    </a>
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('whatsapp_click')}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#F8F6EF] border border-white/20 hover:border-white rounded-lg"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#D7F542]" />
                        WhatsApp
                      </a>
                    )}
                    <a
                      href={studio.directionsNote || buildGoogleDirectionsUrl(studio)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('get_directions_click')}
                      className="min-h-[40px] inline-flex items-center px-3.5 py-2 text-xs font-semibold text-[#D7F542] border border-[#D7F542]/40 hover:border-[#D7F542] rounded-lg"
                    >
                      Google Maps ↗
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {activeMapStudio && (
            <div className="mt-8 rounded-2xl border border-white/12 overflow-hidden">
              <LiveStoreMap
                studios={studios}
                activeStudio={activeMapStudio}
                onSelectStudio={setActiveMapStudioId}
                heightClass="min-h-[320px] sm:min-h-[380px]"
              />
            </div>
          )}
        </div>
      </section>

      {/* 9B. INTEGRATED SPEXSY REWARDS INFORMATION */}
      <section className="py-16 lg:py-20 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <RewardsSummary />
        </div>
      </section>

      {/* 10. EYE CARE HUB ("THE VISION EDIT" + Optical Guides Peek Carousel) */}
      <section className="py-16 lg:py-24 bg-[#DCD2FF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
          <SectionHeading
            eyebrow="The Vision Edit · Eye Care Hub"
            title="Practical optical habits for sharper days."
            tone="lavender"
            action={{ label: 'Read All Optical Guides', to: '/eye-care', variant: 'tertiary' }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[440px]" />}>
                <EyeBreakTimer />
              </OnApproach>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <ProductCarousel
                items={VISION_EDIT_ARTICLES}
                getKey={(art) => art.id}
                ariaLabel="SPEXSY optical guides"
                density="editorial"
                tone="lavender"
                viewAllTo="/learn"
                viewAllLabel="All Eyewear Guides"
                renderItem={(art) => (
                  <Link
                    to={`/eye-care#${art.id}`}
                    className="h-full bg-[#F8F6EF] border border-[#151515]/10 hover:border-[#151515] rounded-2xl p-6 flex flex-col justify-between transition-colors group"
                  >
                    <div>
                      <p className="font-mono text-[11px] text-[#3448F5] font-semibold">
                        {art.tag}
                      </p>
                      <h3 className="mt-2 font-display text-lg font-bold text-[#151515] group-hover:text-[#3448F5] transition-colors">
                        {art.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm text-[#52524E] leading-relaxed line-clamp-3">
                        {art.summary}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#151515]">
                      <span>Read Guide</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  </Link>
                )}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 11. HONEST CLIENT STORIES SECTION (No fabricated reviews) */}
      <section className="py-16 lg:py-20 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs text-[#52524E] font-semibold">
              SHARE YOUR STUDIO EXPERIENCE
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
              to="/feedback"
              className="inline-flex items-center gap-2 px-5 py-3 text-xs font-bold text-[#151515] bg-white border border-[#151515] hover:bg-[#D7F542] rounded-xl transition-colors"
            >
              Share Visit Feedback
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 12. FREQUENTLY ASKED QUESTIONS (Animated Accordion) */}
      <section className="py-20 lg:py-24 bg-[#F8F6EF]">
        <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
          <p className="font-mono text-xs text-[#3448F5] font-semibold">
            FREQUENTLY ASKED QUESTIONS
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,3.5vw,3rem)] font-bold tracking-tight text-[#151515] mb-10">
            Clear answers before your visit
          </h2>

          <div className="divide-y divide-[#E4E0D5] border-y border-[#E4E0D5]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              const triggerId = `faq-trigger-${idx}`;
              const panelId = `faq-panel-${idx}`;
              return (
                <div key={item.question} className="py-5">
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
                  >
                    <span className="font-display text-base sm:text-lg font-bold text-[#151515]">
                      {item.question}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`w-5 h-5 shrink-0 text-[#52524E] transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isOpen ? 'rotate-180 text-[#3448F5]' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={triggerId}
                        initial={!isFull ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={!isFull ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={!isFull ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={
                          !isFull
                            ? SPEXSY_TRANSITIONS.reduced
                            : SPEXSY_TRANSITIONS.accordion
                        }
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
              variant="full"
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
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 min-h-[48px] px-8 py-4 text-sm font-bold text-white bg-[#3448F5] hover:bg-[#2334D6] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            Book Your Eye Checkup
          </MagneticButton>
        </div>
      </section>
    </div>
  );
}
