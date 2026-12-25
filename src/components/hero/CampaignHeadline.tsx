import { HeroCampaign } from '../../data/heroCampaigns';

interface CampaignHeadlineProps {
  campaign: HeroCampaign;
  hasSwitched: boolean;
  introSettled: boolean;
  isReduced: boolean;
}

/**
 * Two-line editorial campaign headline:
 * - Line 1: Bold clean sans-serif (Manrope)
 * - Line 2: High-contrast italic serif (Instrument Serif Italic)
 * Single semantic H1 with overflow-hidden masked reveal.
 */
export function CampaignHeadline({
  campaign,
  hasSwitched,
  introSettled,
  isReduced,
}: CampaignHeadlineProps) {
  const line1Anim = isReduced
    ? ''
    : hasSwitched
      ? 'spx-cine-swap-line1'
      : introSettled
        ? ''
        : 'spx-cine-intro-line1';

  const line2Anim = isReduced
    ? ''
    : hasSwitched
      ? 'spx-cine-swap-line2'
      : introSettled
        ? ''
        : 'spx-cine-intro-line2';

  return (
    <h1 className="text-[#FFFFFF] select-none tracking-[-0.025em] leading-[1.02]">
      <span className="sr-only">SPEXSY Beyond Vision — {campaign.category}: </span>
      <span className="block overflow-hidden py-[0.04em]">
        <span
          key={`l1-${campaign.id}`}
          className={`block font-sans font-extrabold text-[clamp(38px,9.6vw,64px)] md:text-[clamp(52px,6.8vw,84px)] lg:text-[clamp(62px,5.8vw,108px)] leading-[0.98] ${line1Anim}`}
        >
          {campaign.headlineLine1}
        </span>
      </span>
      <span className="block overflow-hidden py-[0.06em] mt-0.5 sm:mt-1">
        <span
          key={`l2-${campaign.id}`}
          className={`block font-serif-italic italic font-normal text-[clamp(42px,10.5vw,68px)] md:text-[clamp(56px,7.2vw,88px)] lg:text-[clamp(66px,6.2vw,116px)] leading-[0.98] tracking-[-0.015em] ${line2Anim}`}
        >
          {campaign.headlineLine2}
        </span>
      </span>
    </h1>
  );
}
