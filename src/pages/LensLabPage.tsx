import { usePageMeta } from '../hooks/usePageMeta';
import { LensLabWidget } from '../components/LensLabWidget';
import { SpexsyLogo } from '../components/SpexsyLogo';

export function LensLabPage() {
  usePageMeta(
    'SPEXSY Lens Lab — Interactive Lens Demonstrations',
    'Compare clear, tinted, polarised, photochromic, and anti-reflective lens simulations with our draggable environmental slider.'
  );

  return (
    <div className="bg-[#151515] text-[#F8F6EF] min-h-screen py-14 lg:py-20">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="max-w-2xl mb-12 space-y-3">
          <SpexsyLogo variant="horizontal" theme="lime" size="sm" />
          <p className="font-mono text-xs text-[#D7F542] font-semibold">
            OPTICAL DEMONSTRATION · INTERACTIVE LENS LAB
          </p>
          <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-bold tracking-tight leading-[1.02]">
            SPEXSY Lens Lab
          </h1>
          <p className="mt-3 text-base text-white/75">
            Drag the divider across realistic outdoor and indoor photography to explore how different lens finishes and tints behave before consulting our optical team in person.
          </p>
        </div>

        <LensLabWidget />
      </div>
    </div>
  );
}
