import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Droplets,
  Eye,
  Info,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ContactLensCategory, ContactLensType } from '../../../shared/contracts/contactLenses';
import { TEMP_CONTACT_LENS_MEDIA } from '../../data/imageRegistry';
import { StoreLinks } from '../../seo/Locator';
import { ResilientImage } from '../ResilientImage';

interface LensGuideEntry {
  id: string;
  title: string;
  tag: string;
  schedule: string;
  summary: string;
  whoItSuits: string;
  careSummary: string;
  image: string;
  imageAlt: string;
  catalogCategorySlug?: string;
  catalogLensType?: ContactLensType;
  requiresInStoreOnly?: boolean;
}

const LENS_GUIDE_ENTRIES: readonly LensGuideEntry[] = [
  {
    id: 'daily',
    title: 'Daily Disposable',
    tag: 'SINGLE-USE HYGIENE',
    schedule: 'Fresh sterile pair every day · Discard after removal',
    summary:
      'Designed for wearers who want fresh hydration every morning with zero overnight cleaning cases or disinfecting bottles.',
    whoItSuits: 'Occasional wear, travel, sports, or sensitive eyes.',
    careSummary: 'Wash & dry hands cleanly before insertion; discard safely after one wear.',
    image: TEMP_CONTACT_LENS_MEDIA.dailyPack,
    imageAlt: 'Daily disposable sterile contact lens blister packs arranged cleanly',
    catalogCategorySlug: 'daily-disposable',
  },
  {
    id: 'two-week',
    title: 'Bi-Weekly / Two-Week',
    tag: '14-DAY CYCLE',
    schedule: 'Replace every 14 days · Clean & soak nightly',
    summary:
      'Balanced moisture retention and oxygen breathability on a structured fortnightly replacement rhythm.',
    whoItSuits: 'Consistent weekday office or campus wearers.',
    careSummary: 'Rub, rinse, and store nightly in fresh multipurpose solution.',
    image: TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
    imageAlt: 'Two-week clear soft contact lens sterile 6-pack trays',
    catalogCategorySlug: 'two-week-disposable',
  },
  {
    id: 'monthly',
    title: 'Monthly Disposable',
    tag: '30-DAY SCHEDULE',
    schedule: 'Replace every 30 days from opening · Daily disinfecting care',
    summary:
      'Cost-effective everyday soft lenses in 3-lens and 6-lens packs engineered for full-month wearing comfort.',
    whoItSuits: 'Full-time daily contact lens wearers comfortable with evening lens care.',
    careSummary: 'Use fresh solution every evening and replace the storage case quarterly.',
    image: TEMP_CONTACT_LENS_MEDIA.monthlyPack,
    imageAlt: 'Monthly disposable clear soft contact lens tray and blister pack',
    catalogCategorySlug: 'monthly-disposable',
  },
  {
    id: 'spherical',
    title: 'Spherical Clear',
    tag: 'MYOPIA / HYPEROPIA',
    schedule: 'Available in Daily, Two-Week & Monthly clear soft packs',
    summary:
      'Standard single-vision soft clear lenses correcting nearsightedness (minus powers) or farsightedness (plus powers).',
    whoItSuits: 'Wearers with stable spherical prescriptions verified by an optometrist.',
    careSummary: 'Verify both Left Eye (OS) and Right Eye (OD) powers separately before ordering.',
    image: TEMP_CONTACT_LENS_MEDIA.neutralFallback,
    imageAlt: 'Clear spherical soft optical lens balanced on travertine studio table',
    catalogLensType: 'clear',
  },
  {
    id: 'toric',
    title: 'Toric (Astigmatism)',
    tag: 'CYLINDER & AXIS',
    schedule: 'Orientation-stabilised lenses requiring CYL & Axis fit',
    summary:
      'Engineered with dual-axis stability so the lens settles consistently across irregular corneal curvature.',
    whoItSuits: 'Astigmatism prescriptions specifying Sphere, Cylinder, and Axis.',
    careSummary: 'Never substitute spherical powers; studio fitting confirms rotational stability.',
    image: TEMP_CONTACT_LENS_MEDIA.toric,
    imageAlt: 'Astigmatism toric clear contact lens beside transparent crystal block',
    catalogCategorySlug: 'toric-contact-lenses',
    catalogLensType: 'toric',
  },
  {
    id: 'multifocal',
    title: 'Multifocal',
    tag: 'DISTANCE + NEAR ADD',
    schedule: 'Graduated zones for far, screen & reading focus',
    summary:
      'Transition optical designs allowing natural focus from distant signs to laptops and reading without switching glasses.',
    whoItSuits: 'Presbyopic wearers needing Addition (+ADD) support alongside distance power.',
    careSummary: 'Adaptation check during fitting helps calibrate clear binocular vision.',
    image: TEMP_CONTACT_LENS_MEDIA.multifocal,
    imageAlt: 'Multifocal contact lens with graduated concentric optical zone detail',
    catalogCategorySlug: 'multifocal-contact-lenses',
    catalogLensType: 'multifocal',
  },
  {
    id: 'coloured',
    title: 'Coloured & Cosmetic',
    tag: 'PLANO & POWERED',
    schedule: 'Tinted aesthetic lenses · Rx required if powered',
    summary:
      'Natural-finish tones crafted with breathable hydrogel materials in both zero-power (0.00) and powered options.',
    whoItSuits: 'Style refreshes or subtle iris colour enhancement with optician guidance.',
    careSummary: 'Never share cosmetic lenses; strictly clean and store in sterile solution.',
    image: TEMP_CONTACT_LENS_MEDIA.colourTrio,
    imageAlt: 'Coloured contact lenses in Natural Brown, Ocean Blue and Mist Grey',
    catalogCategorySlug: 'coloured-contact-lenses',
    catalogLensType: 'coloured',
  },
  {
    id: 'solutions',
    title: 'Solutions & Care Hygiene',
    tag: 'NO RX REQUIRED',
    schedule: 'Multipurpose disinfecting solutions & storage cases',
    summary:
      'Daily lens rinsing, protein cleaning, moisture conditioning, and sterile dual-well storage cases.',
    whoItSuits: 'Two-week and monthly soft contact lens routines.',
    careSummary: 'Discard open solution bottles after the manufacturer’s 90-day window.',
    image: TEMP_CONTACT_LENS_MEDIA.solution360,
    imageAlt: 'Multipurpose contact lens disinfecting solution bottle and storage case',
    catalogCategorySlug: 'lens-solutions-accessories',
  },
  {
    id: 'rgp-specialty',
    title: 'Specialty / Rigid Gas Permeable',
    tag: 'STUDIO FITTING ONLY',
    schedule: 'Not supplied in online catalog · Optometrist assessment required',
    summary:
      'Rigid Gas Permeable (RGP) and custom corneal lenses require corneal topography and in-studio trial fitting, and are not listed as stocked online packs.',
    whoItSuits: 'Keratoconus, high astigmatism, or specialty optometry prescriptions.',
    careSummary: 'Book an in-studio Contact Lens Consultation at Kengeri or Mallathalli.',
    image: '/images/temporary/services/eye-checkup-table.webp',
    imageAlt: 'Optometry trial lens case prepared for specialist studio contact lens assessment',
    requiresInStoreOnly: true,
  },
];

interface ContactLensTypeGuideProps {
  liveCategories: ContactLensCategory[];
  onFilterCatalog: (opts: {
    categoryId?: string;
    schedule?: '' | import('../../../shared/contracts/contactLenses').ReplacementSchedule;
    lensType?: '' | ContactLensType;
  }) => void;
}

export function ContactLensTypeGuide({
  liveCategories,
  onFilterCatalog,
}: ContactLensTypeGuideProps) {
  const [selectedId, setSelectedId] = useState<string>(LENS_GUIDE_ENTRIES[0].id);
  const active = LENS_GUIDE_ENTRIES.find((item) => item.id === selectedId) ?? LENS_GUIDE_ENTRIES[0];
  const matchedCategory = active.catalogCategorySlug
    ? liveCategories.find((c) => c.slug === active.catalogCategorySlug)
    : undefined;

  return (
    <section id="lens-categories" className="scroll-mt-24 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3448F5] font-semibold">
            FIND THE RIGHT LENS TYPE &amp; SCHEDULE
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
            Compare schedules &amp; optical lens designs
          </h2>
        </div>
        <p className="text-xs text-[#52524E] max-w-md">
          Only categories verified in our Bengaluru studio catalog are available for online
          requesting or cart checkout.
        </p>
      </div>

      {/* Horizontal pill strip */}
      <div
        className="flex gap-2 overflow-x-auto pb-1.5 -mx-1 px-1"
        role="tablist"
        aria-label="Contact lens type guide"
      >
        {LENS_GUIDE_ENTRIES.map((item) => {
          const isSelected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(item.id)}
              className={`min-h-[42px] px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                isSelected
                  ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                  : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]/50'
              }`}
            >
              {item.title}
            </button>
          );
        })}
      </div>

      {/* Selected Detail Panel */}
      <div className="bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 aspect-[4/3] rounded-xl bg-[#F8F6EF] p-3 flex items-center justify-center overflow-hidden">
          <ResilientImage
            src={active.image}
            alt={active.imageAlt}
            fallbackTitle={active.title}
            fallbackVariant="contact-lens"
            width={840}
            height={630}
            className={
              active.requiresInStoreOnly
                ? 'w-full h-full object-cover rounded-lg'
                : 'w-full h-full object-contain'
            }
          />
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
              {active.tag}
            </span>
            <span className="font-mono text-xs text-[#3448F5] font-semibold">
              {active.schedule}
            </span>
          </div>
          <h3 className="font-display text-2xl font-bold text-[#151515]">{active.title}</h3>
          <p className="text-sm text-[#52524E] leading-relaxed">{active.summary}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
              <p className="font-bold text-[#151515]">Typically suited for</p>
              <p className="mt-1 text-[#52524E]">{active.whoItSuits}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
              <p className="font-bold text-[#151515]">General optical note</p>
              <p className="mt-1 text-[#52524E]">{active.careSummary}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 flex flex-col gap-3">
          {active.requiresInStoreOnly ? (
            <Link
              to="/book?service=contact-lens-consultation"
              className="min-h-[44px] px-5 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Calendar className="w-4 h-4" />
              Book Specialty Lens Assessment
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                onFilterCatalog({
                  categoryId: matchedCategory?.id ?? '',
                  lensType: active.catalogLensType ?? '',
                });
                document.getElementById('catalog-browse')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="min-h-[44px] px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#D7F542]" />
              Browse {active.title} in Catalog
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <Link
            to="/book?service=contact-lens-consultation"
            className="min-h-[44px] px-5 py-3 rounded-xl bg-[#F8F6EF] hover:bg-[#D7F542] border border-[#E4E0D5] text-[#151515] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Calendar className="w-4 h-4" />
            Consult Bengaluru Optometrist
          </Link>
        </div>
      </div>
    </section>
  );
}

export function LensCareGuidanceSection() {
  const pillars = [
    {
      icon: Sparkles,
      title: 'Clean, Dry Hands First',
      copy: 'Wash with mild soap and dry thoroughly with a lint-free towel before inserting or removing any lens.',
    },
    {
      icon: Droplets,
      title: 'Fresh Solution Every Soak',
      copy: 'Never top up yesterday’s solution or rinse contact lenses with tap or drinking water.',
    },
    {
      icon: ShieldCheck,
      title: 'Respect Replacement Timing',
      copy: 'Replace daily, two-week, or monthly lenses strictly on schedule even if worn fewer days.',
    },
    {
      icon: Info,
      title: 'When to Remove & Check',
      copy: 'If redness, pain, or blurred vision appears, remove lenses promptly and visit a SPEXSY optometrist.',
    },
  ];

  return (
    <section className="rounded-2xl bg-[#151515] text-[#F8F6EF] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
            DELIVERY, PICKUP &amp; LENS HYGIENE CARE
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold">
            Wear comfortably with optician-verified care
          </h2>
          <p className="text-xs sm:text-sm text-[#F8F6EF]/80 leading-relaxed">
            General hygiene guidance below supports everyday lens safety and does not replace a
            professional eye examination or contact lens fitting.
          </p>
        </div>
        <Link
          to="/book?service=contact-lens-consultation"
          className="min-h-[44px] px-5 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
        >
          <Calendar className="w-4 h-4" />
          Book Contact Lens Consultation
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {pillars.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2"
            >
              <Icon className="w-5 h-5 text-[#D7F542]" />
              <h3 className="font-display text-sm font-bold text-[#F8F6EF]">{item.title}</h3>
              <p className="text-xs text-[#F8F6EF]/75 leading-relaxed">{item.copy}</p>
            </div>
          );
        })}
      </div>

      <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <p className="text-[#F8F6EF]/75">
          Need lens fitting advice in person? Reach Kengeri or Mallathalli studio directly:
        </p>
        <div className="bg-[#F8F6EF] text-[#151515] rounded-xl px-4 py-2">
          <StoreLinks />
        </div>
      </div>
    </section>
  );
}

const CONTACT_LENS_FAQS = [
  {
    q: 'Which Bengaluru areas are eligible for home delivery?',
    a: 'Local home delivery operates within the active studio radius configured for SPEXSY Kengeri (560060) and SPEXSY Mallathalli (560056) — default 4 km radius. Enter your PIN code, select a landmark, or use GPS in the Delivery Checker above to view real distance and charges.',
  },
  {
    q: 'What if my Bengaluru PIN code is outside the 4 km delivery radius?',
    a: 'You can collect any confirmed pack free of charge at SPEXSY Kengeri or SPEXSY Mallathalli, or sign in to submit an Extended Special Delivery Request for studio staff review.',
  },
  {
    q: 'Do I need a prescription to buy contact lenses?',
    a: 'Yes. All powered soft lenses (clear spherical, toric, multifocal, and powered coloured lenses) require an appropriate optical prescription and studio verification before dispatch or pickup preparation. Solutions and cases do not require a prescription.',
  },
  {
    q: 'What is the difference between placing an order and submitting a request?',
    a: 'Clicking View Details on an available catalog pack lets you select your SKU and powers, add items to your cart, and place a tracked order (/cart to /checkout) when signed in. The Request Lenses form submits a branch verification enquiry—never falsely marked as a completed order.',
  },
  {
    q: 'Are Rigid Gas Permeable (RGP) or custom lenses sold online?',
    a: 'No. RGP and specialty corneal lenses are not part of our online stocked catalog because they require custom clinical measurements. Book a Contact Lens Consultation for in-studio fitting guidance.',
  },
  {
    q: 'How do I track my orders, special delivery requests, or prescriptions?',
    a: 'Signed-in customers can track persisted contact lens orders under My Account > Appointments & Orders (/account?tab=appointments), special delivery approvals, and prescription review status.',
  },
];

export function ContactLensFaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section aria-label="Contact Lens Frequently Asked Questions" className="space-y-5">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3448F5] font-semibold">
          FREQUENTLY ASKED QUESTIONS
        </p>
        <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
          Answers about Bengaluru delivery, Rx &amp; studio pickup
        </h2>
      </div>

      <div className="divide-y divide-[#E4E0D5] bg-white border border-[#E4E0D5] rounded-2xl overflow-hidden">
        {CONTACT_LENS_FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          const panelId = `cl-faq-panel-${idx}`;
          const btnId = `cl-faq-btn-${idx}`;
          return (
            <div key={item.q}>
              <h3>
                <button
                  id={btnId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full px-5 sm:px-6 py-4 min-h-[52px] text-left flex items-center justify-between gap-4 hover:bg-[#F8F6EF]/60 transition-colors cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-base font-bold text-[#151515]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#52524E] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </h3>
              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className="px-5 sm:px-6 pb-4 text-xs sm:text-sm text-[#52524E] leading-relaxed"
                >
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
