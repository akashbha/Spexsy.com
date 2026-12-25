import { TouchEvent, useCallback, useEffect, useRef, useState } from 'react';
import { HERO_CAMPAIGNS } from '../../data/heroCampaigns';
import { HeroMotionController } from './HeroMotionController';
import { HeroProductContent, HeroViewFrameLink } from './HeroProductContent';
import { HeroProductImage } from './HeroProductImage';
import { CampaignColourSelector } from './CampaignColourSelector';
import { CampaignNavigation } from './CampaignNavigation';

/**
 * Full-width studio eyewear launch hero for SPEXSY — Beyond Vision.
 * Implements layered composition:
 * 1. Studio background (smooth CSS transition)
 * 2. Soft ambient lighting radial gradient
 * 3. Synchronised floating shadow (ProductShadow)
 * 4. Transparent eyewear cutout (HeroProductImage)
 * 5. Oversized condensed typography & CTA (HeroProductContent)
 * 6. Bottom-left colour selectors + Bottom-right circular navigation
 */
export function ProductHero() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasSwitched, setHasSwitched] = useState(false);
  const [introSettled, setIntroSettled] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setIntroSettled(true), 850);
    return () => window.clearTimeout(id);
  }, []);

  const total = HERO_CAMPAIGNS.length;
  const activeCampaign = HERO_CAMPAIGNS[activeIndex] || HERO_CAMPAIGNS[0];
  const nextCampaign = HERO_CAMPAIGNS[(activeIndex + 1) % total];

  const selectIndex = useCallback(
    (idx: number) => {
      const normalized = ((idx % total) + total) % total;
      if (normalized === activeIndex) return;
      setHasSwitched(true);
      setActiveIndex(normalized);
    },
    [activeIndex, total]
  );

  const handlePrev = useCallback(() => selectIndex(activeIndex - 1), [activeIndex, selectIndex]);
  const handleNext = useCallback(() => selectIndex(activeIndex + 1), [activeIndex, selectIndex]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <HeroMotionController sectionRef={sectionRef} isTransitioning={isTransitioning}>
      {({ parallaxRef, shouldPauseFloat, isReduced }) => (
        <section
          ref={sectionRef}
          aria-label="Featured eyewear campaign showcase"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`relative w-full min-h-[calc(100svh-66px)] lg:min-h-[clamp(560px,88svh,860px)] flex flex-col justify-between overflow-hidden touch-pan-y transition-[background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            shouldPauseFloat ? 'spx-hero-paused' : ''
          }`}
          style={{
            backgroundColor: activeCampaign.background,
            color: activeCampaign.textColor,
          }}
        >
          {/* Layer 2: Soft Studio Ambient Lighting */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{ backgroundImage: activeCampaign.ambientRadial }}
          />

          {/* Main Studio Composition Container */}
          <div className="relative z-10 max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-5 pb-[calc(96px+env(safe-area-inset-bottom,0px))] sm:pt-7 sm:pb-[calc(104px+env(safe-area-inset-bottom,0px))] lg:pt-10 lg:pb-10 flex-1 flex flex-col justify-between gap-5 lg:gap-4">
            {/* Desktop: Asymmetric 28% Left / 72% Right | Mobile: Stacked Top Title -> Image -> Specs -> CTA */}
            <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-4 items-center">
              {/* Left Product Typography & Desktop CTA (~28% width on desktop) */}
              <div className="lg:col-span-4 xl:col-span-4 min-w-0">
                <HeroProductContent
                  campaign={activeCampaign}
                  isReduced={isReduced}
                  hasSwitched={hasSwitched}
                  introSettled={introSettled}
                />
              </div>

              {/* Right Oversized Transparent Eyewear & Synchronised Shadow (~72% width on desktop) */}
              <div className="lg:col-span-8 xl:col-span-8 w-full max-w-[940px] mx-auto lg:-ml-4 xl:-ml-8 min-w-0">
                <HeroProductImage
                  campaign={activeCampaign}
                  nextCampaign={nextCampaign}
                  parallaxRef={parallaxRef}
                  isReduced={isReduced}
                  onTransitionStateChange={setIsTransitioning}
                />
              </div>
            </div>

            {/* Mobile-only Specs + View Frame CTA below centred product image */}
            <div className="flex flex-col items-center text-center gap-4 lg:hidden">
              <p
                key={`mob-specs-${activeCampaign.id}`}
                className={`text-[15px] sm:text-[17px] font-medium text-[#151515]/85 ${
                  isReduced ? '' : hasSwitched ? 'spx-hero-specs-swap' : introSettled ? '' : 'spx-hero-intro-specs'
                }`}
              >
                {activeCampaign.specs}
              </p>
              <HeroViewFrameLink campaign={activeCampaign} className="w-full max-w-xs" />
            </div>

            {/* Bottom Controls Row: Colour Selectors (Left) + Slide Navigation (Right) */}
            <div className="pt-2 lg:pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6">
              <CampaignColourSelector
                campaigns={HERO_CAMPAIGNS}
                activeIndex={activeIndex}
                onSelect={selectIndex}
              />

              <CampaignNavigation
                activeIndex={activeIndex}
                total={total}
                activeCampaign={activeCampaign}
                isReduced={isReduced}
                onPrev={handlePrev}
                onNext={handleNext}
              />
            </div>
          </div>
        </section>
      )}
    </HeroMotionController>
  );
}
