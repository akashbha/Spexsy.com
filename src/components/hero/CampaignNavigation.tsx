import { PointerEvent, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface CampaignNavigationProps {
  activeIndex: number;
  total: number;
  activeCampaign: HeroCampaign;
  isReduced: boolean;
  onPrev: () => void;
  onNext: () => void;
}

function MagneticArrowButton({
  direction,
  label,
  isReduced,
  onClick,
}: {
  direction: 'prev' | 'next';
  label: string;
  isReduced: boolean;
  onClick: () => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (isReduced || e.pointerType !== 'mouse' || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const dx = Math.max(-3, Math.min(3, ((e.clientX - rect.left) / rect.width - 0.5) * 6));
    const dy = Math.max(-3, Math.min(3, ((e.clientY - rect.top) / rect.height - 0.5) * 6));
    btnRef.current.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleLeave = () => {
    if (btnRef.current) btnRef.current.style.transform = 'translate3d(0px, 0px, 0)';
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      aria-label={label}
      className="group w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full border border-[#151515]/80 bg-transparent hover:bg-[#151515] text-[#151515] hover:text-[#F8F6EF] flex items-center justify-center transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] focus-visible:ring-offset-2"
    >
      {direction === 'prev' ? (
        <ArrowLeft
          className="w-4 h-4 sm:w-[18px] sm:h-[18px] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-x-[3px]"
          aria-hidden="true"
        />
      ) : (
        <ArrowRight
          className="w-4 h-4 sm:w-[18px] sm:h-[18px] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-[3px]"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

/**
 * Layer 6 (Bottom-Right): Circular previous/next arrow controls and
 * tabular slide indicator (01 / 04). Manual switching without autoplay.
 */
export function CampaignNavigation({
  activeIndex,
  total,
  activeCampaign,
  isReduced,
  onPrev,
  onNext,
}: CampaignNavigationProps) {
  const totalLabel = String(total).padStart(2, '0');

  return (
    <div
      className="spx-hero-intro-controls flex items-center justify-center lg:justify-end gap-3.5 sm:gap-4"
      aria-label="Campaign navigation"
    >
      <MagneticArrowButton
        direction="prev"
        label="Previous campaign edition"
        isReduced={isReduced}
        onClick={onPrev}
      />

      <span
        className="font-mono text-xs sm:text-sm font-bold tracking-[0.08em] text-[#151515] tabular-nums min-w-[54px] text-center"
        aria-live="polite"
        aria-label={`Campaign ${activeIndex + 1} of ${total}: ${activeCampaign.campaignName}`}
      >
        {activeCampaign.displayNumber} / {totalLabel}
      </span>

      <MagneticArrowButton
        direction="next"
        label="Next campaign edition"
        isReduced={isReduced}
        onClick={onNext}
      />
    </div>
  );
}
