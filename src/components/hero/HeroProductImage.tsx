import { useEffect, useRef, useState } from 'react';
import { Glasses } from 'lucide-react';
import { HeroCampaign } from '../../data/heroCampaigns';
import { ProductShadow } from './ProductShadow';

interface HeroProductImageProps {
  campaign: HeroCampaign;
  nextCampaign: HeroCampaign;
  parallaxRef: React.RefObject<HTMLDivElement | null>;
  isReduced: boolean;
  onTransitionStateChange?: (transitioning: boolean) => void;
}

function getPreferredAssetUrl(campaign: HeroCampaign, preferAvif: boolean): string {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
  const asset = isMobile ? campaign.mobileImage : campaign.desktopImage;
  return preferAvif ? asset.avif : asset.webp;
}

function PictureCutout({
  campaign,
  priority,
  imgRef,
  onError,
}: {
  campaign: HeroCampaign;
  priority: boolean;
  imgRef?: React.RefObject<HTMLImageElement | null>;
  onError?: () => void;
}) {
  const d = campaign.desktopImage;
  const m = campaign.mobileImage;

  return (
    <picture className="block w-full h-full">
      <source
        media="(max-width: 1023px)"
        type="image/avif"
        srcSet={m.avif}
      />
      <source
        media="(max-width: 1023px)"
        type="image/webp"
        srcSet={m.webp}
      />
      <source type="image/avif" srcSet={d.avif} />
      <img
        ref={imgRef}
        src={d.webp}
        alt={campaign.altText}
        width={d.width}
        height={d.height}
        sizes="(max-width: 1023px) 92vw, 68vw"
        loading="eager"
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onError={onError}
        className="w-full h-full object-contain select-none"
      />
    </picture>
  );
}

/**
 * Layer 3 + Layer 4: Separate nested wrappers for entrance, mouse parallax,
 * subtle float, and incoming/outgoing crossfade without mounting all 4 assets.
 */
export function HeroProductImage({
  campaign,
  nextCampaign,
  parallaxRef,
  isReduced,
  onTransitionStateChange,
}: HeroProductImageProps) {
  const [displayed, setDisplayed] = useState<HeroCampaign>(campaign);
  const [exiting, setExiting] = useState<HeroCampaign | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  const activeImgRef = useRef<HTMLImageElement | null>(null);
  const requestSeqRef = useRef(0);
  const exitTimerRef = useRef<number | undefined>(undefined);
  const prefetchedRef = useRef<Set<string>>(new Set([campaign.id]));

  const usesAvif = () =>
    Boolean(activeImgRef.current?.currentSrc?.includes('.avif'));

  useEffect(() => {
    return () => {
      window.clearTimeout(exitTimerRef.current);
    };
  }, []);

  // Preload target campaign image on demand; latest selection always wins
  useEffect(() => {
    if (campaign.id === displayed.id) {
      onTransitionStateChange?.(false);
      return;
    }

    const seq = ++requestSeqRef.current;
    onTransitionStateChange?.(true);

    if (isReduced) {
      setExiting(null);
      setDisplayed(campaign);
      onTransitionStateChange?.(false);
      return;
    }

    const preload = new Image();
    preload.src = getPreferredAssetUrl(campaign, usesAvif());

    const commitSwap = () => {
      if (seq !== requestSeqRef.current) return;
      prefetchedRef.current.add(campaign.id);
      setExiting(displayed);
      setDisplayed(campaign);

      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = window.setTimeout(() => {
        if (seq !== requestSeqRef.current) return;
        setExiting(null);
        onTransitionStateChange?.(false);
      }, 400);
    };

    if (preload.complete) {
      commitSwap();
    } else {
      preload.onload = commitSwap;
      preload.onerror = commitSwap;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign.id, isReduced]);

  // Idle prefetch of the next campaign only on capable connections
  useEffect(() => {
    if (typeof window === 'undefined' || prefetchedRef.current.has(nextCampaign.id)) {
      return;
    }
    const nav = navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    };
    if (
      nav.connection?.saveData ||
      nav.connection?.effectiveType === '2g' ||
      nav.connection?.effectiveType === 'slow-2g'
    ) {
      return;
    }

    const runPrefetch = () => {
      if (prefetchedRef.current.has(nextCampaign.id)) return;
      prefetchedRef.current.add(nextCampaign.id);
      const img = new Image();
      img.src = getPreferredAssetUrl(nextCampaign, usesAvif());
    };

    const win = window as Window & typeof globalThis;
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(runPrefetch, { timeout: 2200 });
      return () => win.cancelIdleCallback(id);
    }
    const t = win.setTimeout(runPrefetch, 1200);
    return () => win.clearTimeout(t);
  }, [nextCampaign]);

  const renderLayer = (item: HeroCampaign, priority: boolean, isActive: boolean) => {
    if (failedId === item.id) {
      return (
        <div
          className="w-full h-full flex flex-col items-center justify-center text-[#151515]/75 gap-2"
          role="img"
          aria-label={item.altText}
        >
          <Glasses className="w-16 h-16 stroke-[1.4]" style={{ color: item.accentColor }} />
          <span className="font-display text-sm font-bold">{item.productName}</span>
        </div>
      );
    }

    return (
      <PictureCutout
        campaign={item}
        priority={priority}
        imgRef={isActive ? activeImgRef : undefined}
        onError={() => setFailedId(item.id)}
      />
    );
  };

  return (
    <div className="relative w-full flex flex-col items-center justify-center select-none">
      {/* Wrapper 1: Entrance transform (visible opacity:1 from first paint) */}
      <div className="spx-hero-intro-eyewear relative w-full">
        {/* Wrapper 2: Pointer parallax (CSS variables, 0 React re-renders) */}
        <div ref={parallaxRef} className="spx-hero-parallax will-change-transform">
          {/* Wrapper 3: Subtle continuous studio float (paused offscreen / hidden / reduced) */}
          <div className="spx-hero-float-active relative w-full aspect-[820/335] max-h-[430px] lg:max-h-[490px]">
            {exiting && (
              <div
                key={`exit-${exiting.id}`}
                aria-hidden="true"
                className="spx-hero-product-exit pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                {renderLayer(exiting, false, false)}
              </div>
            )}

            <div
              key={`active-${displayed.id}`}
              className={`absolute inset-0 flex items-center justify-center ${
                exiting ? 'spx-hero-product-enter' : ''
              }`}
            >
              {renderLayer(displayed, displayed.id === 'electric-cobalt', true)}
            </div>
          </div>
        </div>
      </div>

      {/* Layer 3: Synchronised Floating Shadow */}
      <div className="w-full -mt-2 sm:-mt-3 lg:-mt-4">
        <ProductShadow shadowRgba={displayed.shadowRgba} />
      </div>
    </div>
  );
}
