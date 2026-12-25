import { useEffect, useRef, useState } from 'react';
import { HeroCampaign } from '../../data/heroCampaigns';

interface CampaignMediaProps {
  campaign: HeroCampaign;
  hasSwitched: boolean;
  isReduced: boolean;
  isMotionPaused: boolean;
  canPlayVideo: boolean;
}

function getPosterPicture(
  item: HeroCampaign,
  isPrimaryInitial: boolean,
  className: string
) {
  return (
    <picture
      className="block w-full h-full"
      style={{
        ['--hero-pos-mob' as string]: item.focalPositionMobile,
        ['--hero-pos-desk' as string]: item.focalPositionDesktop,
      }}
    >
      {/* Desktop & landscape tablets receive widescreen 16:9 poster */}
      <source
        media="(min-width: 1024px), (min-width: 768px) and (orientation: landscape)"
        srcSet={item.desktopPosterAvif}
        type="image/avif"
      />
      <source
        media="(min-width: 1024px), (min-width: 768px) and (orientation: landscape)"
        srcSet={item.desktopPosterWebp}
        type="image/webp"
      />
      {/* Mobile & portrait tablets receive portrait 720x1120 art direction */}
      <source srcSet={item.mobilePosterAvif} type="image/avif" />
      <source srcSet={item.mobilePosterWebp} type="image/webp" />
      <img
        src={item.desktopPosterWebp}
        alt={item.alt}
        width={1600}
        height={900}
        loading="eager"
        decoding={isPrimaryInitial ? 'sync' : 'async'}
        fetchPriority={isPrimaryInitial ? 'high' : 'auto'}
        draggable={false}
        className={className}
      />
    </picture>
  );
}

/**
 * Poster-first responsive campaign background media with:
 * - Zero flash: outgoing campaign stays visible until incoming poster is ready
 * - Latest-selection-wins cancellation on rapid category switching
 * - Optional streaming `<video>` upgrade after first paint when assets are configured
 *   and Data Saver / reduced motion are off
 */
export function CampaignMedia({
  campaign,
  hasSwitched,
  isReduced,
  isMotionPaused,
  canPlayVideo,
}: CampaignMediaProps) {
  const [displayed, setDisplayed] = useState<HeroCampaign>(campaign);
  const [outgoing, setOutgoing] = useState<HeroCampaign | null>(null);
  const [videoReady, setVideoReady] = useState(false);

  const displayedRef = useRef<HeroCampaign>(campaign);
  const requestTokenRef = useRef(0);
  const exitTimerRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (campaign.id === displayedRef.current.id) return;

    const token = ++requestTokenRef.current;
    window.clearTimeout(exitTimerRef.current);
    setVideoReady(false);

    const isPortraitViewport =
      typeof window !== 'undefined' &&
      !(
        window.matchMedia('(min-width: 1024px)').matches ||
        (window.matchMedia('(min-width: 768px)').matches &&
          window.matchMedia('(orientation: landscape)').matches)
      );

    // Preload matching WebP (always universal fallback) and match orientation
    const preloadImg = new Image();
    preloadImg.decoding = 'async';
    preloadImg.src = isPortraitViewport
      ? campaign.mobilePosterWebp
      : campaign.desktopPosterWebp;

    let committed = false;
    const commitSwitch = () => {
      if (committed || token !== requestTokenRef.current) return;
      committed = true;
      const previous = displayedRef.current;
      displayedRef.current = campaign;
      setOutgoing(previous);
      setDisplayed(campaign);

      exitTimerRef.current = window.setTimeout(() => {
        if (token === requestTokenRef.current) {
          setOutgoing(null);
        }
      }, isReduced ? 60 : 720);
    };

    preloadImg.onload = commitSwitch;
    preloadImg.onerror = commitSwitch;

    // Fallback commit guard so slow connections never stall indefinitely
    const maxWaitId = window.setTimeout(commitSwitch, 900);

    return () => {
      window.clearTimeout(maxWaitId);
      preloadImg.onload = null;
      preloadImg.onerror = null;
    };
  }, [campaign, isReduced]);

  useEffect(() => {
    return () => {
      window.clearTimeout(exitTimerRef.current);
    };
  }, []);

  // Optional single-video playback once assets exist & connection permits
  const activeVideoSrc = (() => {
    if (!canPlayVideo || isReduced || !displayed.video) return null;
    const isPortraitViewport =
      typeof window !== 'undefined' &&
      window.innerWidth < 768;
    const webm = isPortraitViewport ? displayed.video.mobileWebm : displayed.video.desktopWebm;
    const mp4 = isPortraitViewport ? displayed.video.mobileMp4 : displayed.video.desktopMp4;
    if (!webm && !mp4) return null;
    return { webm, mp4 };
  })();

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !activeVideoSrc) return;
    if (isMotionPaused) {
      vid.pause();
    } else {
      vid.play().catch(() => {
        setVideoReady(false);
      });
    }
  }, [activeVideoSrc, isMotionPaused]);

  const mediaKenBurnsClass =
    !isReduced && !isMotionPaused ? 'spx-cine-kenburns' : '';
  const focalImgClass =
    'w-full h-full object-cover [object-position:var(--hero-pos-mob)] md:landscape:[object-position:var(--hero-pos-desk)] lg:[object-position:var(--hero-pos-desk)]';

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ backgroundColor: displayed.backgroundFallbackColor }}
    >
      {/* Outgoing layer kept visible until crossfade settles (zero blank flash) */}
      {outgoing && (
        <div
          key={`out-${outgoing.id}`}
          aria-hidden="true"
          className="absolute inset-0 z-0"
        >
          {getPosterPicture(outgoing, false, focalImgClass)}
        </div>
      )}

      {/* Active incoming / current campaign poster */}
      <div
        key={`in-${displayed.id}`}
        className={`relative z-[1] w-full h-full ${
          outgoing && !isReduced ? 'spx-cine-media-in' : ''
        }`}
      >
        {getPosterPicture(
          displayed,
          !hasSwitched && displayed.id === 'eyeglasses',
          `${focalImgClass} ${mediaKenBurnsClass}`
        )}
      </div>

      {/* Optional single video stream layer (renders only when video URLs are present) */}
      {activeVideoSrc && (
        <video
          ref={videoRef}
          key={`vid-${displayed.id}`}
          muted
          playsInline
          loop
          autoPlay={!isMotionPaused}
          preload="metadata"
          aria-hidden="true"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoReady(false)}
          style={{
            ['--hero-pos-mob' as string]: displayed.focalPositionMobile,
            ['--hero-pos-desk' as string]: displayed.focalPositionDesktop,
          }}
          className={`absolute inset-0 z-[2] ${focalImgClass} transition-opacity duration-700 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {activeVideoSrc.webm && <source src={activeVideoSrc.webm} type="video/webm" />}
          {activeVideoSrc.mp4 && <source src={activeVideoSrc.mp4} type="video/mp4" />}
        </video>
      )}

      {/* Contrast Scrim: left-to-right on desktop/landscape; bottom-to-top on portrait/mobile */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[3] transition-[background] duration-700 hidden md:landscape:block lg:block"
        style={{
          background: `linear-gradient(90deg, rgba(${displayed.scrimColorRgb}, 0.84) 0%, rgba(${displayed.scrimColorRgb}, 0.56) 36%, rgba(${displayed.scrimColorRgb}, 0.14) 64%, rgba(${displayed.scrimColorRgb}, 0.04) 100%), linear-gradient(0deg, rgba(${displayed.scrimColorRgb}, 0.62) 0%, transparent 32%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[3] transition-[background] duration-700 md:landscape:hidden lg:hidden"
        style={{
          background: `linear-gradient(0deg, rgba(${displayed.scrimColorRgb}, 0.92) 0%, rgba(${displayed.scrimColorRgb}, 0.72) 34%, rgba(${displayed.scrimColorRgb}, 0.22) 58%, transparent 80%)`,
        }}
      />
    </div>
  );
}
