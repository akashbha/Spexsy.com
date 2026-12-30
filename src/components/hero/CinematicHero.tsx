import { TouchEvent, useCallback, useRef, useState } from 'react';
import { HERO_CAMPAIGNS } from '../../data/heroCampaigns';
import { HeroMotionController } from './HeroMotionController';
import { CampaignMedia } from './CampaignMedia';
import { CampaignHeadline } from './CampaignHeadline';
import { CampaignCTA } from './CampaignCTA';
import { CategoryThumbnails } from './CategoryThumbnails';

/**
 * Compact luxury eyewear & optical care hero for SPEXSY — Beyond Vision.
 * Features:
 * - Desktop height 65-75svh; Mobile height 60-70svh
 * - Three manually selectable campaigns (no continuous loops or timers)
 * - Responsive AVIF/WebP posters, 480ms crossfade, keyboard tabs & touch swipe
 */
export function CinematicHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasSwitched, setHasSwitched] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const total = HERO_CAMPAIGNS.length;
  const activeCampaign = HERO_CAMPAIGNS[activeIndex] || HERO_CAMPAIGNS[0];

  const selectCampaign = useCallback(
    (idx: number) => {
      const normalized = ((idx % total) + total) % total;
      if (normalized === activeIndex) return;
      setHasSwitched(true);
      setActiveIndex(normalized);
    },
    [activeIndex, total]
  );

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: performance.now(),
    };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const { x, y, time } = touchStartRef.current;
    touchStartRef.current = null;

    const dx = e.changedTouches[0].clientX - x;
    const dy = e.changedTouches[0].clientY - y;
    const dt = Math.max(16, performance.now() - time);
    const vx = (dx / dt) * 1000;

    if (Math.abs(dy) > Math.abs(dx) * 0.9) return;

    const heroWidth = sectionRef.current?.clientWidth || window.innerWidth || 390;
    const thresholdPx = Math.max(48, heroWidth * 0.16);
    const isIntentionalSwipe =
      Math.abs(dx) >= thresholdPx || (Math.abs(vx) >= 340 && Math.abs(dx) >= 28);

    if (!isIntentionalSwipe) return;

    if (dx < 0) selectCampaign(activeIndex + 1);
    else selectCampaign(activeIndex - 1);
  };

  return (
    <HeroMotionController sectionRef={sectionRef}>
      {({ isReduced, introSettled }) => (
        <section
          ref={sectionRef}
          id="hero"
          aria-roledescription="carousel"
          aria-label="SPEXSY Featured Campaigns"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative w-full min-h-[clamp(440px,64svh,580px)] lg:min-h-[clamp(520px,70svh,700px)] flex flex-col justify-end overflow-hidden touch-pan-y select-none spx-hero-paused"
          style={{
            backgroundColor: activeCampaign.backgroundFallbackColor,
            touchAction: 'pan-y pinch-zoom',
          }}
        >
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {activeCampaign.category}: {activeCampaign.headlineLine1} {activeCampaign.headlineLine2}
          </div>

          <CampaignMedia
            campaign={activeCampaign}
            hasSwitched={hasSwitched}
            isReduced={isReduced}
            isMotionPaused
            canPlayVideo={false}
          />

          <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-14 xl:px-20 pt-14 sm:pt-16 pb-7 sm:pb-9 lg:pb-10 flex-1 flex flex-col justify-between gap-6">
            <div className="max-w-[560px] lg:max-w-[640px] my-auto pt-6 sm:pt-4">
              <CampaignHeadline
                campaign={activeCampaign}
                hasSwitched={hasSwitched}
                introSettled={introSettled}
                isReduced={isReduced}
              />
              <CampaignCTA
                campaign={activeCampaign}
                hasSwitched={hasSwitched}
                introSettled={introSettled}
                isReduced={isReduced}
              />
            </div>

            <div className="pt-1 flex items-end justify-between gap-4">
              <CategoryThumbnails
                campaigns={HERO_CAMPAIGNS}
                activeIndex={activeIndex}
                hasSwitched={hasSwitched}
                introSettled={introSettled}
                isReduced={isReduced}
                onSelect={(idx) => selectCampaign(idx)}
              />
            </div>
          </div>
        </section>
      )}
    </HeroMotionController>
  );
}
