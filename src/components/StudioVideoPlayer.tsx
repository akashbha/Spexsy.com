import { MouseEvent, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  useDocumentVisible,
  useInViewport,
  useMotionQuality,
} from '../hooks/useMotionQuality';

interface StudioVideoPlayerProps {
  src: string;
  poster?: string;
  title: string;
  label?: string;
  className?: string;
  autoPlayInView?: boolean;
  compact?: boolean;
}

export function StudioVideoPlayer({
  src,
  poster,
  title,
  label = 'Studio Fly-Through Tour',
  className = '',
  autoPlayInView = true,
  compact = false,
}: StudioVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const inView = useInViewport(containerRef, '80px 0px', false);
  const docVisible = useDocumentVisible();
  const { isReduced } = useMotionQuality();

  const [isPlaying, setIsPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const shouldPlay =
      autoPlayInView && !isReduced && !userPaused && inView && docVisible;

    if (shouldPlay) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setIsPlaying(false);
        });
      }
    } else if (!inView || !docVisible) {
      if (!video.paused) {
        video.pause();
      }
    }
  }, [autoPlayInView, isReduced, userPaused, inView, docVisible]);

  const handleTogglePlay = (e: MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setUserPaused(false);
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => setIsPlaying(false));
      }
    } else {
      setUserPaused(true);
      video.pause();
    }
  };

  const handleToggleMute = (e: MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted && video.paused) {
      setUserPaused(false);
      video.play().catch(() => {});
    }
  };

  const handleRestart = (e: MouseEvent) => {
    e.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setUserPaused(false);
    video.play().catch(() => {});
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-[#151515] overflow-hidden select-none group ${className}`}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster?.includes('editorial_boutique_studio')?'/eyewear/spexsy-editorial-boutique-studio-900.avif':poster}
        muted={muted}
        loop
        playsInline
        preload="none"
        aria-label={`${title} — ${label}`}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        className="w-full h-full object-cover"
      />

      {/* Subtle bottom vignette solely for control legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#151515]/75 via-[#151515]/20 to-transparent"
      />

      {/* Bottom editorial bar + tactile playback controls */}
      <div
        className={`absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 ${
          compact ? 'px-3 py-2.5' : 'px-4 py-3'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#151515]/80 text-[#D7F542] font-mono text-[10px] font-bold tracking-wider uppercase backdrop-blur-xs">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              isPlaying ? 'bg-[#D7F542]' : 'bg-white/45'
            }`}
          />
          {label}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? `Pause ${title} tour video` : `Play ${title} tour video`}
            className="w-8 h-8 rounded-lg bg-[#151515]/85 hover:bg-[#D7F542] text-[#F8F6EF] hover:text-[#151515] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5" />
            ) : (
              <Play className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            aria-label={`Restart ${title} tour video`}
            className="w-8 h-8 rounded-lg bg-[#151515]/85 hover:bg-white text-[#F8F6EF] hover:text-[#151515] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? `Unmute ${title} tour video` : `Mute ${title} tour video`}
            className="w-8 h-8 rounded-lg bg-[#151515]/85 hover:bg-white text-[#F8F6EF] hover:text-[#151515] border border-white/15 flex items-center justify-center transition-colors cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
