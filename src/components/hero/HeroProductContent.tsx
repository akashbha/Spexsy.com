import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface HeroProductContentProps {
  campaign: HeroCampaign;
  isReduced: boolean;
  hasSwitched: boolean;
  introSettled: boolean;
}

/**
 * Layer 5: Bold condensed editorial typography (Bebas Neue), contrasting
 * campaign number, concise real specs, and accessible View frame ↗ CTA.
 */
export function HeroProductContent({
  campaign,
  isReduced,
  hasSwitched,
  introSettled,
}: HeroProductContentProps) {
  const specsAnimClass = isReduced
    ? ''
    : hasSwitched
      ? 'spx-hero-specs-swap'
      : introSettled
        ? ''
        : 'spx-hero-intro-specs';

  return (
    <div className="relative z-20 flex flex-col items-center text-center lg:items-start lg:text-left min-w-0">
      {/* Semantic H1 preserving SPEXSY Beyond Vision brand & current product */}
      <h1 className="font-condensed uppercase tracking-[-0.015em] leading-[0.86] text-[#151515] select-none">
        <span className="sr-only">SPEXSY Beyond Vision — </span>
        <span className="block overflow-hidden py-[0.04em]">
          <span
            key={`name-${campaign.id}`}
            className={`block text-[clamp(54px,15vw,82px)] lg:text-[clamp(90px,9.2vw,180px)] ${
              isReduced
                ? ''
                : hasSwitched
                  ? 'spx-hero-num-swap'
                  : introSettled
                    ? ''
                    : 'spx-hero-intro-title'
            }`}
          >
            {campaign.productFamily}
          </span>
        </span>
        <span className="block overflow-hidden py-[0.04em] mt-0.5 lg:mt-1">
          <span
            key={`num-${campaign.id}`}
            className={`block text-[clamp(48px,13.5vw,72px)] lg:text-[clamp(90px,9.2vw,180px)] tabular-nums transition-colors duration-300 ${
              isReduced
                ? ''
                : hasSwitched
                  ? 'spx-hero-num-swap'
                  : introSettled
                    ? ''
                    : 'spx-hero-intro-num'
            }`}
            style={{ color: campaign.accentColor }}
          >
            {campaign.displayNumber}
          </span>
        </span>
      </h1>

      {/* Short real product specifications (desktop renders inline; mobile slots below image) */}
      <p
        key={`specs-${campaign.id}`}
        className={`mt-3 lg:mt-5 hidden lg:block text-[18px] xl:text-[21px] font-medium text-[#151515]/85 tracking-[-0.01em] ${specsAnimClass}`}
      >
        {campaign.specs}
      </p>

      {/* Primary View Frame CTA (desktop renders inline; mobile slots below image) */}
      <div
        className={`mt-6 lg:mt-7 hidden lg:block ${
          isReduced || introSettled || hasSwitched ? '' : 'spx-hero-intro-cta'
        }`}
      >
        <HeroViewFrameLink campaign={campaign} />
      </div>
    </div>
  );
}

export function HeroViewFrameLink({
  campaign,
  className = '',
}: {
  campaign: HeroCampaign;
  className?: string;
}) {
  return (
    <Link
      to={campaign.route}
      className={`group inline-flex items-center justify-center gap-2.5 min-h-[52px] lg:min-h-[56px] px-7 py-3.5 rounded-[14px] bg-[#151515] hover:bg-[var(--hero-accent)] text-[#F8F6EF] text-[15px] sm:text-[16px] font-bold transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.015] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] focus-visible:ring-offset-3 ${className}`}
      style={{ ['--hero-accent' as string]: campaign.accentColor }}
    >
      <span>View frame</span>
      <ArrowUpRight
        className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[3px] group-hover:-translate-y-[3px]"
        aria-hidden="true"
      />
    </Link>
  );
}
