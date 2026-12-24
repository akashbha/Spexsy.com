import { useNavigate } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import { ASSETS } from '../../data/catalogData';
import { useSpexsy } from '../../context/SpexsyContext';
import { MagneticButton } from '../MagneticButton';
import { ResilientImage } from '../ResilientImage';

export function HomeEyeCare() {
  const { setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  return (
    <section className="py-16 lg:py-24 bg-[#FFF0E8] border-y border-[#E4E0D5]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="font-mono text-xs text-[#AB3C15] font-semibold uppercase tracking-[0.16em]">
            In-Store Optical Care
          </p>
          <h2 className="font-display text-[clamp(2rem,4vw,3.4rem)] font-bold tracking-tight leading-[1.03] text-[#151515] text-balance">
            Real eye checkups happen face to face.
          </h2>
          <p className="text-base text-[#52524E] leading-relaxed max-w-xl">
            Online tools help you explore styles, while accurate vision testing
            and bridge fitting happen in person. Reserve an eye checkup, lens
            consultation, or frame trial at our Bengaluru studios.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            {[
              { title: 'Eye Checkup', desc: 'In-store vision testing and optical review' },
              { title: 'Frame Trial', desc: 'Compare saved silhouettes in natural light' },
              { title: 'Fit & Repairs', desc: 'Temple balancing, cleaning, and hinge care' },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl p-4"
              >
                <p className="font-display text-base font-bold text-[#151515]">
                  {item.title}
                </p>
                <p className="mt-1 text-xs text-[#52524E]">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="pt-1">
            <MagneticButton
              onClick={() => {
                setBookingPrefill({ serviceId: 'eye-checkup' });
                navigate('/book');
              }}
              className="inline-flex items-center gap-2 min-h-[46px] px-6 py-3.5 text-sm font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-[#D7F542]" aria-hidden="true" />
              Book Eye Checkup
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
  );
}
