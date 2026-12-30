import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Eye,
  FileText,
  Glasses,
  MapPin,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { useSpexsy } from '../context/SpexsyContext';

const SERVICE_CARDS = [
  {
    id: 'eye-examination',
    title: 'Comprehensive Eye Examination',
    duration: '30 min · In Store',
    summary:
      'Refractive vision testing, lens power checks, and guidance for comfortable daily and study prescriptions.',
    image: '/images/temporary/services/eye-checkup-table.webp',
    alt: 'Optical diagnostic trial lens kit for eye examinations at SPEXSY',
    ctaLabel: 'Book Eye Checkup',
    to: '/book?service=eye-checkup',
    Icon: Eye,
  },
  {
    id: 'frame-fitting',
    title: 'Precision Frame Fitting & Styling',
    duration: '20 min · In Store',
    summary:
      'Face-shape calibration, bridge width verification, temple balancing, and side-by-side daylight frame trials.',
    image: '/images/temporary/services/frame-styling-plinth.webp',
    alt: 'Minimalist eyewear frame display arranged for personal in-store fitting',
    ctaLabel: 'Arrange Frame Trial',
    to: '/book?service=frame-trial',
    Icon: Glasses,
  },
  {
    id: 'lens-consultation',
    title: 'Prescription Lens Consultation',
    duration: '20 min · In Store',
    summary:
      'Compare high-index single vision, blue-filter office designs, polarised tints, and photochromic coatings.',
    image: '/images/temporary/services/lens-coatings-macro.webp',
    alt: 'Optical lens cross-section and coating showcase for glare control',
    ctaLabel: 'Book Lens Consultation',
    to: '/book?service=lens-consultation',
    Icon: Sparkles,
  },
  {
    id: 'contact-lens-fitting',
    title: 'Contact Lens Fitting & Trial',
    duration: '25 min · In Store',
    summary:
      'Suitability checks, insertion/removal training, and spherical, toric, or multifocal lens schedule fitting.',
    image: '/images/temporary/contact-lenses/neutral-lens-fallback.webp',
    alt: 'Soft contact lens fitting tray and sterile hydrating solution',
    ctaLabel: 'Book Lens Consultation',
    to: '/book?service=contact-lens-consultation',
    Icon: ShieldCheck,
  },
  {
    id: 'prescription-assistance',
    title: 'Prescription Verification & Records',
    duration: 'Online & In Store',
    summary:
      'Save your verified OD/OS sphere, cylinder, axis, and near addition securely in your SPEXSY profile before ordering.',
    image: '/images/temporary/services/acetate-hinge-craft.webp',
    alt: 'Precision optical craftsmanship for spectacle lens assembly',
    ctaLabel: 'Manage Prescriptions',
    to: '/prescriptions',
    Icon: FileText,
  },
  {
    id: 'frame-repair',
    title: 'Frame Repair & Hinge Restoration',
    duration: '20 min Assessment',
    summary:
      'In-studio inspection for loose screws, nose-pad replacements, temple alignment, and ultrasonic deep cleaning.',
    image: '/images/temporary/services/acetate-hinge-craft.webp',
    alt: 'Detailed spectacle hinge inspection and alignment bench',
    ctaLabel: 'Book Repair / Track',
    to: '/book?service=eyewear-repair',
    secondaryTo: '/repairs',
    secondaryLabel: 'Track Existing Repair',
    Icon: Wrench,
  },
  {
    id: 'eyewear-maintenance',
    title: 'Ongoing Eyewear Maintenance & Care',
    duration: 'Self-Guided + In Store',
    summary:
      'Digital eye-strain timers (20-20-20 rule), lens coating care routines, and periodic alignment check-ins.',
    image: '/images/temporary/services/lens-coatings-macro.webp',
    alt: 'Anti-reflective optical coating maintenance surface',
    ctaLabel: 'Open Care Hub',
    to: '/care',
    Icon: SearchCheck,
  },
] as const;

export function ServicesPage() {
  const { studios } = useSpexsy();

  return (
    <div className="bg-[#F8F6EF] min-h-screen">
      {/* Services Hero */}
      <section className="bg-[#151515] text-[#F8F6EF] spx-section border-b border-white/10">
        <div className="spx-shell max-w-4xl space-y-5">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyXMark variant="on-dark" size={26} />
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
              BENGALURU OPTICAL CARE · KENGERI &amp; MALLATHALLI
            </p>
          </div>
          <h1 className="font-display text-[clamp(2.2rem,4.6vw,3.8rem)] font-bold tracking-tight leading-[1.03]">
            Clinical optometry, fitting &amp; lifelong eyewear care.
          </h1>
          <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
            Every pair of spectacles and every contact lens routine starts with accurate measurements. Explore our seven in-studio services and interactive fitting guides across Bengaluru.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/book?service=eye-checkup"
              className="min-h-[48px] px-6 py-3 rounded-full bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <Calendar className="w-4 h-4" />
              <span>Book an Appointment</span>
            </Link>
            <Link
              to="/stores"
              className="min-h-[48px] px-5 py-3 rounded-full border border-white/25 hover:border-white text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4 text-[#D7F542]" />
              <span>Locate Nearest Store</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Core 7 Optical Services Grid */}
      <section className="spx-section">
        <div className="spx-shell space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SERVICE_CARDS.map((svc) => {
              const Icon = svc.Icon;
              return (
                <article
                  key={svc.id}
                  className="bg-white border border-[#E4E0D5] hover:border-[#151515]/50 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#F2EFE7] overflow-hidden">
                      <ResilientImage
                        src={svc.image}
                        alt={svc.alt}
                        fallbackTitle={svc.title}
                        width={640}
                        height={400}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-6 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#3448F5] font-semibold">
                          {svc.duration}
                        </span>
                        <Icon className="w-4 h-4 text-[#151515]" aria-hidden="true" />
                      </div>
                      <h2 className="font-display text-xl font-bold text-[#151515]">{svc.title}</h2>
                      <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">
                        {svc.summary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-3 border-t border-[#F2EFE7] flex flex-wrap items-center gap-3">
                    <Link
                      to={svc.to}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>{svc.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    {'secondaryTo' in svc && svc.secondaryTo && (
                      <Link
                        to={svc.secondaryTo}
                        className="text-xs font-bold text-[#3448F5] hover:underline"
                      >
                        {svc.secondaryLabel}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Discovery & Simulation Tools */}
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
                INTERACTIVE PRE-VISIT TOOLS
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Prepare before stepping into our Bengaluru stores
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  title: 'Frame Finder & Face Shape',
                  desc: 'Compare frame proportions matched to your face outline.',
                  to: '/frame-finder',
                },
                {
                  title: 'SPEXSY Lens Lab',
                  desc: 'Preview anti-reflective, photochromic, and polarised light scenes.',
                  to: '/lens-lab',
                },
                {
                  title: 'What’s My Lens?',
                  desc: 'Narrow down index and coating choices for desk or travel routines.',
                  to: '/lens-finder',
                },
                {
                  title: 'Optical Guides & FAQs',
                  desc: 'Practical checklists from college specs to kid-friendly adjustments.',
                  to: '/learn',
                },
              ].map((tool) => (
                <Link
                  key={tool.to}
                  to={tool.to}
                  className="group p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] flex flex-col justify-between gap-3 transition-colors"
                >
                  <div>
                    <h3 className="font-display text-base font-bold text-[#151515] group-hover:text-[#3448F5] transition-colors">
                      {tool.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#52524E] leading-relaxed">{tool.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#151515]">
                    Open Tool <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          {/* Studios Offering All Services */}
          <div className="bg-[#EFECE3] border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
                BOTH BENGALURU BRANCHES
              </p>
              <h2 className="font-display text-2xl font-bold text-[#151515]">
                Need in-person help at Kengeri or Mallathalli?
              </h2>
              <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">
                {studios.map((s) => `${s.name} (${s.hoursText})`).join(' · ')}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/stores"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151515] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-4 h-4 text-[#D7F542]" />
                View Branch Maps
              </Link>
              <Link
                to="/contact"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold inline-flex items-center"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
