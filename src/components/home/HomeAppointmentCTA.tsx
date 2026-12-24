import { Link, useNavigate } from 'react-router-dom';
import { Calendar, MapPin } from 'lucide-react';
import { useSpexsy } from '../../context/SpexsyContext';
import { MagneticButton } from '../MagneticButton';
import { SpexsyLogo } from '../SpexsyLogo';

export function HomeAppointmentCTA() {
  const { setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  return (
    <section className="py-16 lg:py-24 bg-[#D7F542] text-[#151515]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
        <div className="max-w-3xl">
          <SpexsyLogo variant="full" theme="light" size="sm" showTagline />
          <h2 className="mt-4 font-display text-[clamp(2.2rem,5vw,4.3rem)] font-extrabold tracking-[-0.04em] leading-[0.96] text-balance">
            Ready to visit a SPEXSY studio?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#151515]/85 max-w-xl">
            Book an eye checkup, consultation, or frame trial in Kengeri or
            Mallathalli and bring your shortlisted styles along.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <MagneticButton
            onClick={() => {
              setBookingPrefill({ serviceId: 'eye-checkup' });
              navigate('/book');
            }}
            className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-7 py-3.5 text-sm font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#D7F542]" aria-hidden="true" />
            Book Eye Checkup
          </MagneticButton>

          <Link
            to="/stores"
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3.5 text-sm font-bold text-[#151515] bg-white/75 hover:bg-white border border-[#151515]/20 rounded-xl transition-colors whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" aria-hidden="true" />
            Find a Store
          </Link>
        </div>
      </div>
    </section>
  );
}
