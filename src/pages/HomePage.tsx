import { ReactNode, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  COLLECTIONS,
  FAQ_ITEMS,
  VISION_EDIT_ARTICLES,
} from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { CinematicHero } from '../components/hero/CinematicHero';
import { ProductCard } from '../components/ProductCard';
import { ProductCarousel } from '../components/ProductCarousel';
import { ContinueJourney } from '../components/ContinueJourney';
import { EditorialOffer } from '../components/EditorialOffer';
import { EmptyState } from '../components/EmptyState';
import { SectionHeading } from '../components/SectionHeading';
import { ResilientImage } from '../components/ResilientImage';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';
import { useMotionQuality } from '../hooks/useMotionQuality';
import { SPEXSY_TRANSITIONS } from '../config/motion';
import { WHATSAPP_CONFIG } from '../data/storesData';
import { track } from '../seo/analytics';
import { ASSETS } from '../data/catalogData';

const FrameFinderWidget = lazy(() =>
  import('../components/FrameFinderWidget').then((mod) => ({
    default: mod.FrameFinderWidget,
  }))
);
const FindYourShape = lazy(() =>
  import('../components/FindYourShape').then((mod) => ({
    default: mod.FindYourShape,
  }))
);
const LiveStoreMap = lazy(() =>
  import('../components/LiveStoreMap').then((mod) => ({
    default: mod.LiveStoreMap,
  }))
);

function OnApproach({
  children,
  fallback,
  id,
  rootMargin = '240px',
}: {
  children: ReactNode;
  fallback: ReactNode;
  id?: string;
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [rootMargin]);

  return (
    <div ref={ref} id={id}>
      {ready ? <Suspense fallback={fallback}>{children}</Suspense> : fallback}
    </div>
  );
}

function WidgetPlaceholder({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-hidden="true"
      className={`${heightClass} w-full rounded-2xl bg-[#151515]/[0.04] border border-[#151515]/5`}
    />
  );
}

type ShowcaseTab = 'featured' | 'sunglasses' | 'computer' | 'kids';
type FrameDiscoveryMode = 'quiz' | 'shapes';

export function HomePage() {
  const {
    products,
    productsLoading,
    recentlyViewedIds,
    studios,
    setBookingPrefill,
    openFrameRequestModal,
  } = useSpexsy();
  const { isFull } = useMotionQuality();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>('featured');
  const [hasHydrated, setHasHydrated] = useState(false);
  useEffect(() => {
    setHasHydrated(true);
  }, []);
  const [discoveryMode, setDiscoveryMode] = useState<FrameDiscoveryMode>(() =>
    location.hash === '#find-your-shape' || searchParams.has('shape') ? 'shapes' : 'quiz'
  );
  const [activeMapStudioId, setActiveMapStudioId] = useState<string>(
    () => studios[0]?.id || 'spexsy-kengeri'
  );

  // Sync merged "Find Your Perfect Frame" mode when navigating to /#find-your-shape or /?shape=...
  useEffect(() => {
    if (location.hash === '#find-your-shape' || searchParams.has('shape')) {
      setDiscoveryMode('shapes');
    }
  }, [location.hash, searchParams]);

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
      {/* 01. CINEMATIC HERO (Poster-first LCP + 3 Campaigns) */}
      <CinematicHero />

      {/* Conditional Journey Resume Card (renders zero height unless genuine progress exists) */}
      <ContinueJourney className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-8 sm:pt-10" />

      {/* 02. EXPLORE COLLECTIONS */}
      <section className="py-16 lg:py-24 bg-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <SectionHeading
            eyebrow="Explore Collections"
            title="Six distinct silhouettes. Built for real Indian days."
            action={{ label: 'Explore Full Lookbook', to: '/shop', variant: 'tertiary' }}
            className="mb-10 sm:mb-12"
          />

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
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/80 via-[#151515]/25 to-transparent" />
              <div className="relative z-10 text-[#F8F6EF] max-w-md">
                <p className="font-mono text-xs text-[#D7F542]">{COLLECTIONS[0].kicker}</p>
                <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold">
                  {COLLECTIONS[0].title}
                </h2>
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
                className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/82 via-[#151515]/25 to-transparent" />
              <div className="relative z-10 text-[#F8F6EF]">
                <p className="font-mono text-xs text-[#FF794A]">{COLLECTIONS[1].kicker}</p>
                <h2 className="mt-1 font-display text-3xl font-bold">
                  {COLLECTIONS[1].title}
                </h2>
                <p className="mt-2 text-sm text-white/80">{COLLECTIONS[1].description}</p>
              </div>
            </Link>

            {/* Remaining 4 Collections */}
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
                    className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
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

      {/* 03. FEATURED EYEWEAR & CONDITIONAL RECENTLY VIEWED */}
      <section className="py-16 lg:py-24 bg-[#EFECE3] border-y border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
          {hasHydrated && !productsLoading && activeShowcase.items.length === 0 ? (
            <EmptyState
              variant="filter"
              eyebrow="FEATURED EYEWEAR"
              title="Live studio catalogue is currently syncing."
              description="Our Bengaluru branches in Kengeri and Mallathalli carry curated prescription, computer, sun, and kids’ eyewear ready for in-person trial."
              primaryAction={{
                label: 'Request a Frame Enquiry',
                onClick: () => openFrameRequestModal(),
              }}
              secondaryAction={{ label: 'Find a Bengaluru Store', to: '/stores' }}
              tertiaryAction={{ label: 'Browse Shop Categories', to: '/shop' }}
            />
          ) : (
            <ProductCarousel
              items={activeShowcase.items}
              getKey={(item) => `${showcaseTab}-${item.id}`}
              ariaLabel="Featured eyewear lookbook"
              eyebrow="Featured Eyewear"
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
          )}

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

      {/* 04. FIND YOUR PERFECT FRAME (Unified Frame Finder Quiz + Find Your Shape) */}
      <section
        id="find-your-perfect-frame"
        className="py-16 lg:py-24 bg-[#DCD2FF] scroll-mt-24"
      >
        {/* Preserves /#find-your-shape hash & deep links seamlessly */}
        <span id="find-your-shape" className="block scroll-mt-24" aria-hidden="true" />
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Find Your Perfect Frame"
              title="Match silhouettes to your face, fit, and daily comfort."
              tone="lavender"
            />

            <div
              role="tablist"
              aria-label="Frame discovery mode"
              className="inline-flex flex-wrap items-center gap-1.5 bg-white/85 border border-[#151515]/10 rounded-2xl sm:rounded-full p-1 self-start lg:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={discoveryMode === 'quiz'}
                onClick={() => setDiscoveryMode('quiz')}
                className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  discoveryMode === 'quiz'
                    ? 'bg-[#151515] text-[#D7F542]'
                    : 'text-[#151515] hover:bg-white'
                }`}
              >
                5-Step Frame Quiz
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={discoveryMode === 'shapes'}
                onClick={() => setDiscoveryMode('shapes')}
                className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  discoveryMode === 'shapes'
                    ? 'bg-[#151515] text-[#D7F542]'
                    : 'text-[#151515] hover:bg-white'
                }`}
              >
                Browse by Shape
              </button>
            </div>
          </div>

          {discoveryMode === 'quiz' ? (
            <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[400px]" />}>
              <FrameFinderWidget />
            </OnApproach>
          ) : (
            <Suspense fallback={<WidgetPlaceholder heightClass="min-h-[440px]" />}>
              <FindYourShape />
            </Suspense>
          )}
        </div>
      </section>

      {/* 05. CONTACT LENSES AND DELIVERY */}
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
                src="/campaigns/contact-lenses/poster-desktop.webp"
                alt="Minimalist optical macro view of SPEXSY contact lenses"
                fallbackTitle="SPEXSY Contact Lenses"
                width={1280}
                height={800}
                className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* 06. EYE CHECKUP AND FRAME TRIAL */}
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
              <button
                type="button"
                onClick={() => {
                  setBookingPrefill({ serviceId: 'frame-trial' });
                  navigate('/book');
                }}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 text-sm font-bold text-white bg-[#3448F5] hover:bg-[#2334D6] rounded-xl transition-colors active:scale-[0.98] cursor-pointer"
              >
                <span>Arrange a Frame Trial</span>
                <ArrowRight className="w-4 h-4" />
              </button>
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
                width={960}
                height={720}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 07. KENGERI AND MALLATHALLI STORES */}
      <section className="py-16 lg:py-24 bg-[#151515] text-[#F8F6EF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
            <div>
              <p className="font-mono text-xs text-[#D7F542] font-semibold">
                FIND A SPEXSY STUDIO · BENGALURU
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
            {studios.map((studio) => {
              const waDigits =
                studio.id === 'spexsy-kengeri'
                  ? '918553336722'
                  : studio.id === 'spexsy-mallathalli'
                    ? '917204258824'
                    : (WHATSAPP_CONFIG.phoneNumber || '').replace(/\D/g, '');
              const whatsappHref = waDigits
                ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
                    `Hello ${studio.name}, I would like to arrange an in-store visit.`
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
                          ? `${studio.locality} · Studio tour`
                          : 'SPEXSY Bengaluru Studio'}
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
                      href={
                        studio.directionsNote ||
                        `https://www.google.com/maps/dir/?api=1&destination=${studio.coordinates.lat},${studio.coordinates.lng}`
                      }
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
              <OnApproach fallback={<WidgetPlaceholder heightClass="min-h-[380px]" />}>
                <LiveStoreMap
                  studios={studios}
                  activeStudio={activeMapStudio}
                  onSelectStudio={setActiveMapStudioId}
                  heightClass="min-h-[320px] sm:min-h-[380px]"
                />
              </OnApproach>
            </div>
          )}
        </div>
      </section>

      {/* 08. MEMBERSHIP AND WELCOME VOUCHER */}
      <section id="membership" className="py-16 lg:py-20 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <EditorialOffer />
        </div>
      </section>

      {/* 09. EYE-CARE GUIDES */}
      <section className="py-16 lg:py-24 bg-[#DCD2FF]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
          <SectionHeading
            eyebrow="The Vision Edit · Eye-Care Guides"
            title="Practical optical habits for sharper days."
            tone="lavender"
            action={{ label: 'Read All Guides', to: '/learn', variant: 'tertiary' }}
          />

          <ProductCarousel
            items={VISION_EDIT_ARTICLES}
            getKey={(art) => art.id}
            ariaLabel="SPEXSY optical guides"
            density="editorial"
            tone="lavender"
            viewAllTo="/eye-care"
            viewAllLabel="Explore Eye Care Hub"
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
      </section>

      {/* 10. FREQUENTLY ASKED QUESTIONS */}
      <section className="py-16 lg:py-24 bg-[#F8F6EF]">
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
    </div>
  );
}
