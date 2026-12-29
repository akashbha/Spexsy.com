import { Link } from 'react-router-dom';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface CampaignCTAProps {
  campaign: HeroCampaign;
  hasSwitched: boolean;
  introSettled: boolean;
  isReduced: boolean;
}

/**
 * Primary + optional secondary hero campaign actions:
 * - Primary: Warm Ivory (#F8F6EF) + Premium Black (#151515) -> Cobalt Blue hover
 * - Secondary: High-contrast translucent dark/outline pill
 */
export function CampaignCTA({
  campaign,
  hasSwitched,
  introSettled,
  isReduced,
}: CampaignCTAProps) {
  const animClass = isReduced
    ? ''
    : hasSwitched
      ? 'spx-cine-swap-cta'
      : introSettled
        ? ''
        : 'spx-cine-intro-cta';

  return (
    <div key={`cta-${campaign.id}`} className={`mt-5 sm:mt-7 flex flex-wrap items-center gap-3 ${animClass}`}>
      <Link
        to={campaign.destination}
        className="group inline-flex items-center justify-center gap-2.5 h-[48px] sm:h-[54px] px-6 sm:px-7 rounded-full bg-[#F8F6EF] text-[#151515] hover:bg-[#3448F5] hover:text-[#FFFFFF] text-[14px] sm:text-[15px] font-bold tracking-[-0.01em] shadow-[0_12px_32px_-8px_rgba(7,19,40,0.45)] transition-[background-color,color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.015] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071328] whitespace-nowrap"
      >
        <span>{campaign.ctaLabel}</span>
        <ArrowUpRight
          className="w-4 h-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[3px] group-hover:-translate-y-[3px]"
          aria-hidden="true"
        />
      </Link>

      {campaign.secondaryCtaLabel && campaign.secondaryDestination && (
        <Link
          to={campaign.secondaryDestination}
          className="inline-flex items-center justify-center gap-2 h-[48px] sm:h-[54px] px-5 sm:px-6 rounded-full bg-[#151515]/55 hover:bg-[#D7F542] text-[#F8F6EF] hover:text-[#151515] border border-[#F8F6EF]/35 hover:border-[#D7F542] backdrop-blur-sm text-[13px] sm:text-[14px] font-bold transition-[background-color,color,border-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] whitespace-nowrap"
        >
          <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{campaign.secondaryCtaLabel}</span>
        </Link>
      )}
    </div>
  );
}
