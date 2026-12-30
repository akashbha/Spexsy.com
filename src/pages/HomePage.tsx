import { useEffect } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Eye,
  Glasses,
  MapPin,
  MessageCircle,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { COLLECTIONS } from '../data/catalogData';
import { TEMPORARY_EYEWEAR_SHOWCASE } from '../data/temporaryEyewearShowcase';
import { TEMP_CONTACT_LENS_MEDIA } from '../data/imageRegistry';
import { WHATSAPP_CONFIG } from '../data/storesData';
import { useSpexsy } from '../context/SpexsyContext';
import { CinematicHero } from '../components/hero/CinematicHero';
import { ResilientImage } from '../components/ResilientImage';
import { SectionHeading } from '../components/SectionHeading';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { track } from '../seo/analytics';

const COLLECTION_SHOWCASE_LEAD: Record<string, { image: string; dedicatedRoute: string }> = {
  'everyday-eyeglasses': {
    image: '/images/showcase/everyday/transparent-acetate.webp',
    dedicatedRoute: '/eyeglasses',
  },
  'statement-sunglasses': {
    image: '/images/showcase/sunglasses/black-aviator.webp',
    dedicatedRoute: '/sunglasses',
  },
  'minimal-frames': {
    image: '/images/showcase/minimal/thin-gold-metal.webp',
    dedicatedRoute: '/shop?collection=minimal-frames',
  },
  'bold-oversized': {
    image: '/images/showcase/oversized/bold-geometric.webp',
    dedicatedRoute: '/shop?collection=bold-oversized',
  },
  'computer-eyewear': {
    image: '/images/showcase/computer/transparent-computer.webp',
    dedicatedRoute: '/computer-glasses',
  },
  'kids-eyewear': {
    image: '/images/showcase/kids/colourful-flexible.webp',
    dedicatedRoute: '/kids-eyewear',
  },
};

const SERVICE_HIGHLIGHTS = [
  {
    id: 'eye-checkup',
    title: 'Eye Checkup',
    description:
      'Thorough vision testing and refractive assessment with our optometry team in Kengeri and Mallathalli.',
    to: '/book?service=eye-checkup',
    cta: 'Book Eye Checkup',
    Icon: Eye,
  },
  {
    id: 'prescription-glasses',
    title: 'Prescription Glasses',
    description:
      'Guided frame selection, digital PD measurement, and single-vision, computer, or progressive lens fitting.',
    to: '/eyeglasses',
    cta: 'Explore Eyeglasses',
    Icon: Glasses,
  },
  {
    id: 'contact-lens-consultation',
    title: 'Contact Lens Consultation',
    description:
      'Tear-film suitability checks, spherical or toric trials, and replacement-schedule guidance.',
    to: '/book?service=contact-lens-consultation',
    cta: 'Book Lens Fitting',
    Icon: Sparkles,
  },
  {
    id: 'frame-repair-fitting',
    title: 'Frame Repair & Fitting',
    description:
      'Nose-pad replacement, temple balancing, screw tightening, and ultrasonic frame care in store.',
    to: '/book?service=eyewear-repair',
    cta: 'Book Fitting / Repair',
    Icon: Wrench,
  },
] as const;

function buildBranchWhatsAppHref(storeId: string, studioName: string): string | null {
  const digits =
    storeId === 'spexsy-kengeri'
      ? '918553336722'
      : storeId === 'spexsy-mallathalli'
        ? '917204258824'
        : (WHATSAPP_CONFIG.phoneNumber || '').replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(
    `Hello ${studioName}, I would like to enquire about an eyewear style or book a studio visit.`
  )}`;
}

export function HomePage() {
  const {
    studios,
    deliveryStores,
    deliveryStoresLoading,
    ensureDeliveryStoresLoaded,
    openFrameRequestModal,
  } = useSpexsy();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Fetch lightweight public store delivery configuration once to display live delivery radius dynamically
  useEffect(() => {
    ensureDeliveryStoresLoaded();
  }, [ensureDeliveryStoresLoaded]);

  // Preserve legacy deep links /#find-your-shape and /?shape=... cleanly on /frame-finder
  if (location.hash === '#find-your-shape' || searchParams.has('shape')) {
    return <Navigate to={`/frame-finder${location.search}${location.hash}`} replace />;
  }

  const activeDeliveryStores = deliveryStores.filter((s) => s.deliveryEnabled);
  const configuredRadii = Array.from(
    new Set(activeDeliveryStores.map((s) => s.radiusKm).filter((r) => Number.isFinite(r) && r > 0))
  );
  const radiusText =
    configuredRadii.length === 1
      ? `Currently active within ${configuredRadii[0]} km of Kengeri & Mallathalli stores`
      : configuredRadii.length > 1
        ? `Currently active within ${Math.min(...configuredRadii)}–${Math.max(...configuredRadii)} km of our Bengaluru stores`
        : null;

  const primaryWaHref =
    buildBranchWhatsAppHref('spexsy-kengeri', 'SPEXSY Bengaluru') ||
    'https://wa.me/918553336722';

  return (
    <div className="home-content w-full min-w-0 bg-[#F8F6EF] text-[#151515]">
      {/* 01. PREMIUM CINEMATIC HERO (65-75svh desktop / 60-70svh mobile, manual campaign switcher) */}
      <CinematicHero />

      {/* 01A. STABLE BRAND IDENTITY & BENGALURU INTRODUCTION */}
      <section className="bg-[#F8F6EF] border-b border-[#E4E0D5] py-8 sm:py-10">
        <div className="spx-shell flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#151515]">
              SPEXSY Optical Stores in Bengaluru
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#52524E] leading-relaxed">
              SPEXSY is a Bengaluru optical brand with stores in{' '}
              <Link to="/stores/bengaluru-kengeri" className="underline font-semibold text-[#151515]">
                Kengeri
              </Link>{' '}
              and{' '}
              <Link to="/stores/bengaluru-mallathalli" className="underline font-semibold text-[#151515]">
                Mallathalli
              </Link>
              , offering prescription eyeglasses, sunglasses, contact lenses, eye checkups and personalised optical care.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0 text-xs font-bold">
            <Link
              to="/stores/bengaluru-kengeri"
              className="px-4 py-2.5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515]"
            >
              Visit SPEXSY Kengeri
            </Link>
            <Link
              to="/stores/bengaluru-mallathalli"
              className="px-4 py-2.5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515]"
            >
              Visit SPEXSY Mallathalli
            </Link>
          </div>
        </div>
      </section>

      {/* 02. EXPLORE EYEWEAR (6 editorial collections reusing 30 showcase styles, showroom trial actions only) */}
      <section className="spx-section bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="spx-shell">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
            <div className="flex items-start gap-3">
              <SpexsyXMark size={30} className="mt-1 hidden sm:block" />
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
                  IN-STORE STYLE DISCOVERY · BENGALURU
                </p>
                <h2 className="mt-1 font-display text-[clamp(1.85rem,3.6vw,3rem)] font-bold tracking-tight leading-[1.06] text-[#151515]">
                  Explore Eyewear
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#52524E] max-w-xl leading-relaxed">
                  Shortlist eyeglasses, sunglasses, computer frames, and kids&apos; styles online, then try them in daylight at our Kengeri or Mallathalli studios.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/shop"
                className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#151515] hover:bg-[#3448F5] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>Explore Full Lookbook</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/frame-finder"
                className="min-h-[44px] px-4 py-2.5 rounded-full bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Find Your Frame</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {COLLECTIONS.map((col) => {
              const lead = COLLECTION_SHOWCASE_LEAD[col.slug];
              const collectionUrl = `/shop?collection=${col.slug}`;
              const showcaseCount = TEMPORARY_EYEWEAR_SHOWCASE.filter(
                (item) => item.collectionSlug === col.slug
              ).length;
              const imgSrc = lead?.image || col.image;

              return (
                <article
                  key={col.slug}
                  className="group bg-white border border-[#E4E0D5] hover:border-[#151515]/55 rounded-2xl overflow-hidden flex flex-col justify-between transition-[border-color,transform] duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <Link
                      to={collectionUrl}
                      className="block relative aspect-[4/3] bg-[#FFFFFF] border-b border-[#F2EFE7] p-4 overflow-hidden"
                    >
                      <ResilientImage
                        src={imgSrc}
                        alt={`${col.title} studio eyewear preview`}
                        fallbackTitle={col.title}
                        width={840}
                        height={630}
                        className="w-full h-full object-contain transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                      />
                    </Link>

                    <div className="p-5 sm:p-6 space-y-2">
                      <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#3448F5] font-semibold">
                        {col.kicker}
                        {showcaseCount > 0 ? ` · ${showcaseCount} Styles` : ''}
                      </p>
                      <h3 className="font-display text-xl sm:text-2xl font-bold text-[#151515] leading-snug">
                        <Link to={collectionUrl} className="hover:text-[#3448F5] transition-colors">
                          {col.title}
                        </Link>
                      </h3>
                      <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">
                        {col.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-[#F2EFE7] flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={collectionUrl}
                      className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-bold text-[#151515] hover:text-[#3448F5] transition-colors"
                    >
                      <span>Explore Collection</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        to="/book?service=frame-trial"
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F8F6EF] hover:bg-[#D7F542] text-[#151515] text-[11px] font-bold inline-flex items-center transition-colors"
                      >
                        Try In Store
                      </Link>
                      <a
                        href={primaryWaHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => track('whatsapp_click')}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#3448F5]" aria-hidden="true" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 03. CONTACT LENS HOME DELIVERY (Compact promotional section linking to dedicated pages) */}
      <section className="spx-section bg-[#081426] text-[#F8F6EF]">
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyXMark variant="on-dark" size={26} />
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#D7F542] font-semibold">
                ONLINE CONTACT LENS SERVICE · BENGALURU
              </p>
            </div>
            <h2 className="font-display text-[clamp(1.9rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-balance">
              Your contact lenses. Delivered to your doorstep.
            </h2>
            <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed">
              Local contact lens delivery near our Kengeri and Mallathalli stores, subject to location and availability. Free store pickup is always open at both branches.
            </p>

            {!deliveryStoresLoading && radiusText && (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-[#D7F542] font-mono font-semibold">
                <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{radiusText}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/contact-lenses/home-delivery"
                className="min-h-[48px] px-6 py-3 rounded-full bg-[#3448F5] hover:bg-[#D7F542] text-white hover:text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>Check Home Delivery</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/contact-lenses"
                className="min-h-[48px] px-5 py-3 rounded-full border border-white/25 hover:border-[#F8F6EF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>Explore Contact Lenses</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-white/15 p-2.5 flex items-center justify-center">
              <ResilientImage
                src={TEMP_CONTACT_LENS_MEDIA.dailyPack}
                alt="SPEXSY daily sterile breathable contact lens blister pack in natural studio lighting"
                fallbackTitle="Contact Lens Home Delivery"
                fallbackVariant="contact-lens"
                priority
                width={840}
                height={630}
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 04. OUR OPTICAL SERVICES (4 clean visual service highlights -> /services) */}
      <section className="spx-section bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="spx-shell">
          <SectionHeading
            eyebrow="IN-STORE CLINICAL CARE & FITTING"
            title="Our Optical Services"
            action={{ label: 'Explore All Services', to: '/services', variant: 'secondary' }}
            className="mb-8 sm:mb-10"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SERVICE_HIGHLIGHTS.map(({ id, title, description, to, cta, Icon }) => (
              <div
                key={id}
                className="bg-white border border-[#E4E0D5] hover:border-[#151515]/50 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors"
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-center text-[#3448F5]">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#151515]">{title}</h3>
                  <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">{description}</p>
                </div>

                <Link
                  to={to}
                  className="min-h-[40px] pt-3 border-t border-[#F2EFE7] inline-flex items-center justify-between text-xs font-bold text-[#151515] hover:text-[#3448F5] transition-colors"
                >
                  <span>{cta}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 05. VISIT OUR STORES (Two clean Kengeri & Mallathalli previews; maps/videos load on /stores pages) */}
      <section className="spx-section bg-[#EFECE3] border-b border-[#E4E0D5]">
        <div className="spx-shell">
          <SectionHeading
            eyebrow="BENGALURU OPTICAL STUDIOS"
            title="Visit Our Stores"
            action={{ label: 'View Interactive Maps & Details', to: '/stores', variant: 'tertiary' }}
            className="mb-8 sm:mb-10"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {studios.map((studio) => (
              <article
                key={studio.id}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#3448F5] font-semibold">
                      {studio.locality}, Bengaluru · Verified Store
                    </span>
                    <SpexsyXMark size={22} />
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                    {studio.name}
                  </h3>
                  <p className="text-sm text-[#52524E] flex items-start gap-2.5 leading-relaxed">
                    <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-1" aria-hidden="true" />
                    <span>{studio.addressText}</span>
                  </p>
                  <p className="text-xs sm:text-sm text-[#151515] font-medium flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#3448F5] shrink-0" aria-hidden="true" />
                    <span>{studio.hoursText}</span>
                  </p>
                </div>

                <div className="pt-4 border-t border-[#F2EFE7] flex flex-wrap items-center gap-2.5">
                  <Link
                    to={`/stores/${studio.slug}`}
                    className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>View Store</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <a
                    href={studio.directionsNote || `https://www.google.com/maps/dir/?api=1&destination=${studio.coordinates.lat},${studio.coordinates.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track('get_directions_click')}
                    className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Get Directions</span>
                    <ExternalArrow />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      openFrameRequestModal({
                        frameName: `Visit ${studio.locality} Studio`,
                      })
                    }
                    className="min-h-[44px] px-3.5 py-2.5 rounded-full text-xs font-bold text-[#3448F5] hover:underline cursor-pointer"
                  >
                    Enquire Frame Stock
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 06. FINAL APPOINTMENT CTA */}
      <section className="spx-section bg-[#151515] text-[#F8F6EF]">
        <div className="spx-shell flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyXMark variant="on-dark" size={28} />
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#D7F542] font-semibold">
                SPEXSY · KENGERI &amp; MALLATHALLI
              </p>
            </div>
            <h2 className="font-display text-[clamp(2rem,4vw,3.4rem)] font-bold tracking-tight leading-[1.04]">
              Better vision starts here.
            </h2>
            <p className="text-sm sm:text-base text-white/75 leading-relaxed">
              Visit our Bengaluru optical studios for an eye examination, frame trial, contact lens fitting, or personal advice.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/book?service=eye-checkup"
              className="min-h-[50px] px-6 py-3.5 rounded-full bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>Book an Eye Checkup</span>
            </Link>
            <Link
              to="/contact"
              className="min-h-[50px] px-6 py-3.5 rounded-full border border-white/25 hover:border-[#F8F6EF] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <span>Contact Us</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function ExternalArrow() {
  return <ArrowUpRight className="w-3.5 h-3.5 text-[#3448F5]" aria-hidden="true" />;
}
