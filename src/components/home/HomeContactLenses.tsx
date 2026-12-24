import { Link } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import { CONTACT_LENS_MEDIA } from '../../data/contactLensData';
import { ResilientImage } from '../ResilientImage';

export function HomeContactLenses() {
  return (
    <section className="py-16 lg:py-24 bg-[#F8F6EF] border-b border-[#E4E0D5]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
            Contact Lenses · Local Delivery &amp; Store Pickup
          </p>
          <h2 className="font-display text-[clamp(2rem,4vw,3.4rem)] font-bold tracking-tight leading-[1.03] text-[#151515]">
            Comfort that fits your daily routine.
          </h2>
          <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
            Explore daily disposable, bi-weekly, monthly, coloured, spherical,
            toric, and multifocal lenses plus care solutions. Submit a request
            online for store pickup or check local delivery eligibility near our
            Bengaluru studios.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/contact-lenses"
              className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors"
            >
              Explore Contact Lenses
              <ArrowRight className="w-4 h-4 text-[#D7F542]" aria-hidden="true" />
            </Link>
            <Link
              to="/contact-lenses#delivery-check"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-3 rounded-xl bg-white border border-[#151515] hover:bg-[#D7F542] text-[#151515] text-xs font-bold transition-colors"
            >
              <MapPin className="w-4 h-4" aria-hidden="true" />
              Check Delivery Area
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <Link
            to="/contact-lenses"
            className="group block aspect-[16/10] rounded-2xl overflow-hidden border border-[#E4E0D5] bg-white shadow-sm"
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
  );
}
