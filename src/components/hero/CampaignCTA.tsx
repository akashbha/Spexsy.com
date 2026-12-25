import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface CampaignCTAProps {
  campaign: HeroCampaign;
  hasSwitched: boolean;
  introSettled: boolean;
  isReduced: boolean;
}

/**
 * Primary Explore pill link:
 * - Default: Warm Ivory (#F8F6EF) + Premium Black (#151515)
 * - Hover: Cobalt Blue (#3448F5) + Pure White (#FFFFFF), scale 1.015, diagonal arrow +3.5px
 * - Tap: scale 0.98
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
    <div key={`cta-${campaign.id}`} className={`mt-6 sm:mt-8 inline-block ${animClass}`}>
      <Link
        to={campaign.destination}
        className="group inline-flex items-center justify-center gap-2.5 h-[48px] sm:h-[54px] lg:h-[60px] px-6 sm:px-8 lg:px-9 rounded-full bg-[#F8F6EF] text-[#151515] hover:bg-[#3448F5] hover:text-[#FFFFFF] text-[15px] sm:text-[16px] font-bold tracking-[-0.01em] shadow-[0_12px_32px_-8px_rgba(7,19,40,0.45)] transition-[background-color,color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-[1.015] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071328] whitespace-nowrap"
      >
        <span>{campaign.ctaLabel}</span>
        <ArrowUpRight
          className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[3.5px] group-hover:-translate-y-[3.5px]"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
