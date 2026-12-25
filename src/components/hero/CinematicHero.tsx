import { TouchEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  HERO_CAMPAIGN_DURATION_MS,
  HERO_CAMPAIGNS,
} from '../../data/heroCampaigns';
import { HeroMotionController } from './HeroMotionController';
import { CampaignMedia } from './CampaignMedia';
import { CampaignHeadline } from './CampaignHeadline';
import { CampaignCTA } from './CampaignCTA';
import { CategoryThumbnails } from './CategoryThumbnails';
import { PlaybackControls } from './PlaybackControls';

/**
 * Full-bleed luxury eyewear campaign showcase hero for SPEXSY — Beyond Vision.
 * Features:
 * - Three curated campaigns: Eyeglasses, Contact Lenses, Sunglasses
 * - Poster-first AVIF/WebP loading with orientation-matched art direction
 * - Optional streaming video upgrade when video assets are configured & network permits
 * - Masked two-line sans/serif-italic headline & warm-ivory-to-cobalt CTA pill
 * - Bottom-left category thumbnails + bottom-right GPU scaleX progress & play/pause
 * - Swipe left/right on touch devices preserving vertical page scroll
 */
export function CinematicHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasSwitched, setHasSwitched] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);

  const sectionRef = useRef<HTMLElement>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const total = HERO_CAMPAIGNS.length;
  const activeCampaign = HERO_CAMPAIGNS[activeIndex] || HERO_CAMPAIGNS[0];

  const selectCampaign = useCallback(
    (idx: number, isManualUserAction: boolean) => {
      const normalized = ((idx % total) + total) % total;
      if (isManualUserAction) {
        // Honour rule: manual category/swipe pauses auto-rotation until user resumes
        setIsUserPaused(true);
      }
      if (normalized === activeIndex) {
        setCycleKey((c) => c + 1);
        return;
      }
      setHasSwitched(true);
      setActiveIndex(normalized);
      setCycleKey((c) => c + 1);
    },
    [activeIndex, total]
  );

  const handleTogglePause = useCallback(() => {
    setIsUserPaused((prev) => {
      const nextPaused = !prev;
      if (!nextPaused) setCycleKey((c) => c + 1);
      return nextPaused;
    });
  }, []);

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

    // Require clear horizontal swipe intent so vertical page scrolling & browser back gestures remain untouched
    if (Math.abs(dy) > Math.abs(dx) * 0.9) return;

    const heroWidth = sectionRef.current?.clientWidth || window.innerWidth || 390;
    const thresholdPx = Math.max(48, heroWidth * 0.16);
    const isIntentionalSwipe =
      Math.abs(dx) >= thresholdPx || (Math.abs(vx) >= 340 && Math.abs(dx) >= 28);

    if (!isIntentionalSwipe) return;

    if (dx < 0) selectCampaign(activeIndex + 1, true);
    else selectCampaign(activeIndex - 1, true);
  };

  return (
    <HeroMotionController sectionRef={sectionRef}>
      {({ isReduced, inView, docVisible, canPlayVideo, introSettled }) => {
        const autoPlaying =
          !isUserPaused &&
          !isReduced &&
          inView &&
          docVisible &&
          !isHovered &&
          !isFocused &&
          total > 1;

        const mediaPaused = !inView || !docVisible || isUserPaused || isReduced;

        return (
          <CinematicHeroTimer
            autoPlaying={autoPlaying}
            activeIndex={activeIndex}
            durationMs={HERO_CAMPAIGN_DURATION_MS}
            onAdvance={() => selectCampaign(activeIndex + 1, false)}
          >
            <section
              ref={sectionRef}
              id="hero"
              aria-roledescription="carousel"
              aria-label="SPEXSY Featured Campaigns"
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              onFocusCapture={() => setIsFocused(true)}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setIsFocused(false);
                }
              }}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className={`relative w-full min-h-[calc(100svh-var(--bar,66px))] lg:min-h-[clamp(580px,89svh,880px)] flex flex-col justify-end overflow-hidden touch-pan-y select-none ${
                mediaPaused ? 'spx-hero-paused' : ''
              }`}
              style={{
                backgroundColor: activeCampaign.backgroundFallbackColor,
                touchAction: 'pan-y pinch-zoom',
              }}
            >
              {/* Screen-reader announcement of active campaign (only polite updates after switch) */}
              <div className="sr-only" aria-live="polite" aria-atomic="true">
                {activeCampaign.category}: {activeCampaign.headlineLine1}{' '}
                {activeCampaign.headlineLine2}
              </div>

              {/* Layer 1: Full-Bleed Responsive Poster + Optional Video + Contrast Scrim */}
              <CampaignMedia
                campaign={activeCampaign}
                hasSwitched={hasSwitched}
                isReduced={isReduced}
                isMotionPaused={mediaPaused}
                canPlayVideo={canPlayVideo}
              />

              {/* Layer 2: Editorial Content + Bottom Controls Overlay */}
              <div className="relative z-10 w-full max-w-[1600px] mx-auto px-[5%] sm:px-[6%] pt-20 sm:pt-24 lg:pt-24 pb-[calc(92px+env(safe-area-inset-bottom,0px))] lg:pb-10 flex-1 flex flex-col justify-end lg:justify-between gap-8 lg:gap-10">
                {/* Spacer pushes editorial headline/CTA into lower portion on portrait and vertically centred on desktop */}
                <div className="hidden lg:block" aria-hidden="true" />

                {/* Left Content Area (positioned 5-7% from left edge on desktop; lower portion above portrait dock on mobile) */}
                <div className="max-w-[540px] lg:max-w-[660px] mt-auto lg:my-auto pt-36 sm:pt-48 md:landscape:pt-12 lg:pt-4">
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

                {/* Bottom Bar: Category Thumbnails (Bottom-Left) + Progress & Play/Pause (Bottom-Right) */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 sm:pr-28 lg:pr-0">
                  <CategoryThumbnails
                    campaigns={HERO_CAMPAIGNS}
                    activeIndex={activeIndex}
                    hasSwitched={hasSwitched}
                    introSettled={introSettled}
                    isReduced={isReduced}
                    onSelect={(idx) => selectCampaign(idx, true)}
                  />

                  <PlaybackControls
                    activeIndex={activeIndex}
                    cycleKey={cycleKey}
                    durationMs={HERO_CAMPAIGN_DURATION_MS}
                    isUserPaused={isUserPaused}
                    isAutoPlaying={autoPlaying}
                    isReduced={isReduced}
                    introSettled={introSettled}
                    hasSwitched={hasSwitched}
                    onTogglePause={handleTogglePause}
                  />
                </div>
              </div>
            </section>
          </CinematicHeroTimer>
        );
      }}
    </HeroMotionController>
  );
}

function CinematicHeroTimer({
  autoPlaying,
  activeIndex,
  durationMs,
  onAdvance,
  children,
}: {
  autoPlaying: boolean;
  activeIndex: number;
  durationMs: number;
  onAdvance: () => void;
  children: React.ReactNode;
}) {
  const onAdvanceRef = useRef(onAdvance);
  onAdvanceRef.current = onAdvance;

  useEffect(() => {
    if (!autoPlaying) return;
    const id = window.setTimeout(() => {
      onAdvanceRef.current();
    }, durationMs);
    return () => window.clearTimeout(id);
  }, [autoPlaying, activeIndex, durationMs]);

  return <>{children}</>;
}
