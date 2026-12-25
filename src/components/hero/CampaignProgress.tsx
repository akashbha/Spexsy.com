import { useEffect, useRef } from 'react';

interface CampaignProgressProps {
  activeIndex: number;
  cycleKey: number;
  durationMs: number;
  isAutoPlaying: boolean;
  isReduced: boolean;
}

/**
 * GPU-only scaleX progress bar (`200-280px` desktop, responsive mobile).
 * Animates via a single CSS transform transition with zero React state ticks.
 */
export function CampaignProgress({
  activeIndex,
  cycleKey,
  durationMs,
  isAutoPlaying,
  isReduced,
}: CampaignProgressProps) {
  const fillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = fillRef.current;
    if (!el) return;

    el.style.transition = 'none';
    if (!isAutoPlaying || isReduced) {
      el.style.transform = 'scaleX(1)';
      return;
    }

    el.style.transform = 'scaleX(0)';
    // Flush initial zero scale before applying duration sweep
    void el.offsetWidth;
    el.style.transition = `transform ${durationMs}ms linear`;
    el.style.transform = 'scaleX(1)';
  }, [activeIndex, cycleKey, durationMs, isAutoPlaying, isReduced]);

  return (
    <div
      aria-hidden="true"
      className="relative w-28 sm:w-48 lg:w-[240px] h-[2px] rounded-full bg-[#FFFFFF]/28 overflow-hidden"
    >
      <span
        ref={fillRef}
        className="absolute inset-0 rounded-full bg-[#FFFFFF] origin-left block will-change-transform"
      />
    </div>
  );
}
