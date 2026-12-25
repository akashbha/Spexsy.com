import { KeyboardEvent } from 'react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface CampaignColourSelectorProps {
  campaigns: HeroCampaign[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

/**
 * Layer 6 (Bottom-Left): Four realistic material-inspired circular colour
 * selectors with 44px touch targets, vertical divider, and accessible live readout.
 */
export function CampaignColourSelector({
  campaigns,
  activeIndex,
  onSelect,
}: CampaignColourSelectorProps) {
  const activeCampaign = campaigns[activeIndex] || campaigns[0];

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = (idx + 1) % campaigns.length;
      onSelect(next);
      (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = (idx - 1 + campaigns.length) % campaigns.length;
      onSelect(prev);
      (e.currentTarget.parentElement?.children[prev] as HTMLElement | undefined)?.focus();
    }
  };

  return (
    <div className="spx-hero-intro-controls flex flex-col min-[390px]:flex-row items-center justify-center lg:justify-start gap-2 min-[390px]:gap-3 sm:gap-4">
      <div
        role="radiogroup"
        aria-label="Select SPEXSY campaign colour"
        className="flex items-center gap-1.5 sm:gap-2.5"
      >
        {campaigns.map((item, idx) => {
          const isSelected = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${item.campaignName} — ${item.productName}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => onSelect(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="group relative min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] focus-visible:ring-offset-2"
            >
              <span
                className={`relative block w-[34px] h-[34px] lg:w-[44px] lg:h-[44px] rounded-full border border-[#151515]/25 transition-transform duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isSelected
                    ? 'scale-[1.06] ring-[1.5px] ring-[#151515] ring-offset-[4px] ring-offset-transparent shadow-sm'
                    : 'group-hover:scale-[1.06]'
                }`}
                style={{ background: item.swatchGradient }}
              >
                {/* Upper-left studio material specular highlight */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[14%] left-[18%] w-[32%] h-[22%] rounded-full bg-white/55 blur-[0.5px] rotate-[-24deg]"
                />
                {/* Subtle non-colour selection dot indicator */}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#151515]/80 ring-1 ring-white/70" />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Thin vertical divider */}
      <span
        aria-hidden="true"
        className="hidden min-[390px]:block w-px h-5 bg-[#151515]/25 shrink-0"
      />

      {/* Active campaign colour name */}
      <span
        aria-live="polite"
        className="text-xs sm:text-sm font-bold tracking-[0.02em] text-[#151515] whitespace-nowrap"
      >
        {activeCampaign.campaignName}
      </span>
    </div>
  );
}
