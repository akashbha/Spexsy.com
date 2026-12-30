import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Eye, Glasses, MapPin, ShieldCheck } from 'lucide-react';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { ASSETS } from '../data/catalogData';
import { topics } from '../seo/content';

export function AboutPage() {
  const topic = topics['/about'];

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-20">
      <section className="bg-[#151515] text-[#F8F6EF] spx-section border-b border-white/10">
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyXMark variant="on-dark" size={26} />
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
                BENGALURU OPTICAL STORES · BEYOND VISION
              </p>
            </div>
            <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.7rem)] font-bold tracking-tight leading-[1.03]">
              {topic.title}
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
              {topic.summary} We combine expressive frame craftsmanship, in-store optometry, and neighbourhood care across Kengeri Satellite Town and Mallathalli.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/stores"
                className="min-h-[46px] px-5 py-3 rounded-full bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <MapPin className="w-4 h-4" />
                <span>Our Bengaluru Stores</span>
              </Link>
              <Link
                to="/book?service=eye-checkup"
                className="min-h-[46px] px-5 py-3 rounded-full border border-white/25 hover:border-white text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <Calendar className="w-4 h-4 text-[#D7F542]" />
                <span>Book Eye Checkup</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-white/15">
              <ResilientImage
                src={ASSETS[topic.image]}
                alt="SPEXSY architectural eyewear lookbook editorial portrait"
                fallbackTitle="About SPEXSY Bengaluru"
                priority
                width={840}
                height={630}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="spx-shell mt-12 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'In-Studio Frame Fitting',
              body: 'Spectacles and sunglasses are showcased online so you can explore silhouettes before calibrating bridge weight and temple alignment in store.',
              Icon: Glasses,
            },
            {
              title: 'Optometry & Verification',
              body: 'Every prescription checkup, child frame fitting, and adjustment happens face-to-face with trained optical specialists.',
              Icon: Eye,
            },
            {
              title: 'Local Contact Lens Delivery',
              body: 'Contact lenses and care solutions can be ordered online for eligible Bengaluru doorstep delivery or free pickup at Kengeri and Mallathalli.',
              Icon: ShieldCheck,
            },
          ].map(({ title, body, Icon }) => (
            <div key={title} className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-center text-[#3448F5]">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="font-display text-xl font-bold text-[#151515]">{title}</h2>
              <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">{body}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {topic.sections.map(([heading, body]) => (
            <section
              key={heading}
              className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 space-y-2.5"
            >
              <h2 className="font-display text-2xl font-bold text-[#151515]">{heading}</h2>
              <p className="text-sm text-[#52524E] leading-relaxed">{body}</p>
            </section>
          ))}
        </div>

        <div className="bg-[#EFECE3] border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#151515]">
              Ready to explore frames or services?
            </h2>
            <p className="text-sm text-[#52524E]">
              Shortlist styles in our lookbook or talk directly to Kengeri or Mallathalli.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/shop"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151515] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>Explore Lookbook</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/services"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold inline-flex items-center"
            >
              View All Services
            </Link>
            <Link
              to="/contact"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center"
            >
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
