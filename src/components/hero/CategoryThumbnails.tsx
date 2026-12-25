import { KeyboardEvent } from 'react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface CategoryThumbnailsProps {
  campaigns: HeroCampaign[];
  activeIndex: number;
  hasSwitched: boolean;
  introSettled: boolean;
  isReduced: boolean;
  onSelect: (index: number) => void;
}

/**
 * Bottom-left interactive category selector tabs:
 * Desktop: 88x68px thumbnails | Tablet: 68x54px | Mobile: 48x38px (or clean labels at <370px)
 * Active state shows full brightness, stronger label weight, and animated white underline.
 */
export function CategoryThumbnails({
  campaigns,
  activeIndex,
  hasSwitched,
  introSettled,
  isReduced,
  onSelect,
}: CategoryThumbnailsProps) {
  const animClass =
    isReduced || hasSwitched || introSettled ? '' : 'spx-cine-intro-thumbs';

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
    <div
      role="tablist"
      aria-label="Campaign collections"
      className={`flex items-end gap-3 sm:gap-5 lg:gap-6 ${animClass}`}
    >
      {campaigns.map((item, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={`Switch hero campaign to ${item.category}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(idx)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className="group relative min-h-[44px] flex flex-col items-start text-left cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071328]"
          >
            {/* Thumbnail frame (88x68 desktop, 68x54 tablet, 48x38 mobile >= 370px) */}
            <div
              className={`hidden min-[370px]:block relative w-[48px] h-[38px] sm:w-[68px] sm:h-[54px] lg:w-[88px] lg:h-[68px] rounded-md sm:rounded-lg overflow-hidden border transition-[border-color,opacity,filter] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isActive
                  ? 'border-[#FFFFFF]/90 brightness-100 opacity-100 shadow-[0_6px_18px_rgba(0,0,0,0.35)]'
                  : 'border-[#FFFFFF]/25 brightness-[0.76] opacity-80 group-hover:brightness-95 group-hover:opacity-95 group-hover:border-[#FFFFFF]/55'
              }`}
              style={{ backgroundColor: item.backgroundFallbackColor }}
            >
              <img
                src={item.thumbnail}
                alt=""
                aria-hidden="true"
                width={176}
                height={136}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover object-center transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
              />
            </div>

            {/* Category label + animated active underline */}
            <span
              className={`mt-1.5 sm:mt-2 block text-[12px] sm:text-[13px] lg:text-[14px] leading-tight whitespace-nowrap transition-[color,transform,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[2px] ${
                isActive
                  ? 'font-bold text-[#FFFFFF]'
                  : 'font-medium text-[#FFFFFF]/78 group-hover:text-[#FFFFFF]'
              }`}
            >
              {item.category}
            </span>

            <span
              aria-hidden="true"
              className={`mt-1 block h-[2px] w-full rounded-full bg-[#FFFFFF] origin-left transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-50'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
