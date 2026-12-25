import {
  KeyboardEvent,
  PointerEvent as ReactPointerEvent,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  MoveHorizontal,
  Pause,
  Play,
} from 'lucide-react';
import { DepthCarouselItem } from '../data/perspectiveRailData';
import {
  useDocumentVisible,
  useInViewport,
  useMotionQuality,
} from '../hooks/useMotionQuality';
import { ResilientImage } from './ResilientImage';

interface DepthCarouselProps {
  items: DepthCarouselItem[];
  id?: string;
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  autoAdvanceMs?: number;
}

type ViewportTier = 'mobile' | 'tablet' | 'desktop';

interface CardTransform {
  x: number;
  y: number;
  z: number;
  rotateY: number;
  scale: number;
  opacity: number;
}

interface RailMetrics {
  tier: ViewportTier;
  spacingPx: number;
  perspectivePx: number;
  maxVisibleRadius: number;
}

function getViewportTier(width: number): ViewportTier {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

function computeRailMetrics(stageWidth: number): RailMetrics {
  const width = stageWidth > 0 ? stageWidth : typeof window !== 'undefined' ? window.innerWidth : 1280;
  const tier = getViewportTier(width);

  if (tier === 'mobile') {
    const cardW = Math.min(width * 0.82, 316);
    const gap = Math.max(18, Math.min(28, width * 0.055));
    return {
      tier,
      spacingPx: Math.round(cardW + gap),
      perspectivePx: 960,
      maxVisibleRadius: 1,
    };
  }

  if (tier === 'tablet') {
    const spacing = Math.min(350, Math.max(275, Math.round(width * 0.43)));
    return {
      tier,
      spacingPx: spacing,
      perspectivePx: 1180,
      maxVisibleRadius: 1,
    };
  }

  const spacing = Math.min(404, Math.max(336, Math.round(width * 0.30)));
  return {
    tier,
    spacingPx: spacing,
    perspectivePx: 1440,
    maxVisibleRadius: 2,
  };
}

function wrapIndex(index: number, total: number): number {
  return ((index % total) + total) % total;
}

/** Continuous signed distance on a circular track in [-total/2, total/2]. */
function getContinuousCircularDistance(
  cardIndex: number,
  railPos: number,
  total: number
): number {
  let d = (((cardIndex - railPos) % total) + total) % total;
  if (d > total / 2) d -= total;
  return d;
}

/** Smooth shortest integer delta from current active index to target index. */
function getShortestIndexDelta(
  targetIndex: number,
  currentIndex: number,
  total: number
): number {
  let diff = wrapIndex(targetIndex, total) - wrapIndex(currentIndex, total);
  if (diff > total / 2) diff -= total;
  if (diff < -total / 2) diff += total;
  return diff;
}

function smoothStepFade(absD: number, startFade: number, endFade: number): number {
  if (absD <= startFade) return 1;
  if (absD >= endFade) return 0;
  const t = (absD - startFade) / (endFade - startFade);
  return 1 - t * t * (3 - 2 * t);
}

/**
 * Continuous 3D perspective curve evaluated every animation frame from continuous `d`:
 * - Centre (d = 0): scale 1, rotateY 0deg, opacity 1
 * - First neighbours (|d| = 1): scale ~0.90, rotateY ~±8.5deg, opacity ~0.84
 * - Second neighbours desktop (|d| = 2): scale ~0.80, rotateY ~±11.5deg, opacity ~0.58
 */
function evaluateCardTransform(
  d: number,
  metrics: RailMetrics,
  isReduced: boolean
): CardTransform {
  const absD = Math.abs(d);
  const sign = Math.sign(d);

  if (isReduced) {
    const fade = smoothStepFade(absD, metrics.maxVisibleRadius + 0.05, metrics.maxVisibleRadius + 0.55);
    return {
      x: d * (metrics.spacingPx + 24),
      y: 0,
      z: 0,
      rotateY: 0,
      scale: Math.max(0.88, 1 - absD * 0.08),
      opacity: Math.max(0, (1 - absD * 0.25) * fade),
    };
  }

  let visualX: number;
  let visualY: number;
  let z: number;
  let rotateY: number;
  let visualScale: number;
  let opacity: number;

  if (metrics.tier === 'desktop') {
    const curvedDist =
      absD <= 1
        ? absD * metrics.spacingPx
        : metrics.spacingPx + (absD - 1) * (metrics.spacingPx * 0.72);
    visualX = sign * curvedDist;
    visualY = Math.min(8, absD * 3);
    // Keep Z strictly >= 0 inside the visible band so cards never dip behind Z=0 backdrops
    z = Math.max(0, 140 - absD * 70);
    rotateY =
      absD <= 1
        ? -sign * absD * 8.5
        : -sign * Math.min(12, 8.5 + (absD - 1) * 3);
    visualScale = Math.max(0.74, 1 - absD * 0.1);
    const baseOpacity =
      absD <= 1 ? 1 - absD * 0.16 : 0.84 - (absD - 1) * 0.26;
    const fade = smoothStepFade(absD, 2.05, 2.65);
    opacity = Math.max(0, Math.min(1, baseOpacity * fade));
  } else if (metrics.tier === 'tablet') {
    visualX = d * metrics.spacingPx;
    visualY = Math.min(9, absD * 5);
    z = Math.max(0, 96 - absD * 64);
    rotateY = -sign * Math.min(10, absD * 8);
    visualScale = Math.max(0.8, 1 - absD * 0.1);
    const baseOpacity = Math.max(0.5, 1 - absD * 0.2);
    const fade = smoothStepFade(absD, 1.15, 1.68);
    opacity = Math.max(0, Math.min(1, baseOpacity * fade));
  } else {
    // Mobile: prominent active card + 10-15% of neighbour peeking at edges
    visualX = d * metrics.spacingPx;
    visualY = Math.min(10, absD * 7);
    z = Math.max(0, 64 - absD * 44);
    rotateY = -sign * Math.min(8, absD * 6);
    visualScale = Math.max(0.84, 1 - absD * 0.11);
    const baseOpacity = Math.max(0.62, 1 - absD * 0.22);
    const fade = smoothStepFade(absD, 1.05, 1.52);
    opacity = Math.max(0, Math.min(1, baseOpacity * fade));
  }

  // Compensate perspective magnification so screen-space width/spacing stay exact at positive Z
  const pFactor = metrics.perspectivePx / Math.max(200, metrics.perspectivePx - z);
  return {
    x: visualX / pFactor,
    y: visualY / pFactor,
    z,
    rotateY,
    scale: visualScale / pFactor,
    opacity,
  };
}

function toWebp(src: string): string {
  return src.startsWith('/src/assets/images/') && src.endsWith('.jpg')
    ? `${src.slice(0, -4)}.webp`
    : src;
}

interface PerspectiveCardProps {
  item: DepthCarouselItem;
  idx: number;
  total: number;
  isCenter: boolean;
  isAdjacent: boolean;
  cardWidthClass: string;
  isDragging: boolean;
  isReduced: boolean;
  assignRef: (el: HTMLDivElement | null) => void;
  onCardAction: (idx: number, isCenter: boolean, route: string) => void;
}

const PerspectiveCard = memo(function PerspectiveCard({
  item,
  idx,
  total,
  isCenter,
  isAdjacent,
  cardWidthClass,
  isDragging,
  isReduced,
  assignRef,
  onCardAction,
}: PerspectiveCardProps) {
  return (
    <div
      ref={assignRef}
      aria-hidden={!isCenter && !isAdjacent}
      style={{
        transformStyle: 'preserve-3d',
        backfaceVisibility: 'hidden',
        willChange: isCenter || isAdjacent ? 'transform, opacity' : 'auto',
      }}
      className={`absolute top-2 sm:top-4 ${cardWidthClass}`}
    >
      <div
        onClick={() => onCardAction(idx, isCenter, item.route)}
        role="group"
        aria-roledescription="slide"
        aria-label={`${item.number} of ${String(total).padStart(2, '0')}: ${item.title}`}
        className={`group relative rounded-2xl overflow-hidden bg-white border transition-[transform,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          !isReduced && !isDragging
            ? 'hover:-translate-y-[3px] hover:scale-[1.012]'
            : ''
        } ${
          isCenter
            ? 'border-[#151515]/18 shadow-[0_24px_48px_-16px_rgba(21,21,21,0.26)]'
            : 'border-[#151515]/10 shadow-[0_12px_26px_-14px_rgba(21,21,21,0.14)] hover:border-[#151515]/30 hover:shadow-[0_18px_36px_-14px_rgba(21,21,21,0.22)]'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-pointer'}`}
      >
        {/* Top Campaign Accent Hairline */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full transition-opacity duration-300"
          style={{
            backgroundColor: item.accentHex,
            opacity: isCenter ? 1 : 0.65,
          }}
        />

        {/* Card Visual Stage */}
        <div className="relative aspect-[16/10] bg-[#ECE9DF] overflow-hidden">
          <ResilientImage
            src={item.image}
            alt={item.imageAlt}
            fallbackTitle={item.title}
            accentHex={item.accentHex}
            priority={isCenter || isAdjacent}
            width={640}
            height={400}
            className={`w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isReduced || isDragging ? '' : 'group-hover:scale-[1.025]'
            }`}
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#151515]/55 to-transparent"
          />
          <span className="pointer-events-none absolute bottom-3 left-4 font-mono text-xs font-bold tracking-widest text-[#F8F6EF] tabular-nums">
            {item.number}
          </span>
        </div>

        {/* Clean Editorial Typography Body */}
        <div className="p-5 sm:p-6 flex flex-col justify-between min-h-[198px] sm:min-h-[204px]">
          <div>
            <p className="text-xs font-medium text-[#52524E]">{item.category}</p>
            <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-[#151515] leading-tight">
              {item.title}
            </h3>
            <p className="mt-2 text-xs sm:text-[13.5px] text-[#52524E] leading-relaxed">
              {item.description}
            </p>
          </div>

          {/* Interactive Navigation Button */}
          <div className="mt-4 pt-3.5 border-t border-[#151515]/8 flex items-center justify-between gap-3">
            <button
              type="button"
              tabIndex={isCenter ? 0 : -1}
              onClick={(e) => {
                e.stopPropagation();
                onCardAction(idx, isCenter, item.route);
              }}
              style={
                isCenter
                  ? {
                      backgroundColor: item.accentHex,
                      color: item.accentInkHex,
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] ${
                isCenter
                  ? 'shadow-sm hover:opacity-92'
                  : 'bg-[#F4F2EB] text-[#151515] hover:bg-[#E4E0D5]'
              }`}
            >
              {isCenter ? item.ctaLabel : 'Bring Into Focus'}
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>

            <span className="font-mono text-[11px] text-[#52524E] tabular-nums">
              {item.number} / {String(total).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * SPEXSY Perspective Rail (`DepthCarousel`)
 *
 * Single coordinated rAF + exponential damping motion system:
 * - Zero raw delta-to-transform jumps or competing timelines
 * - All cards remain mounted & continuously positioned from `currentPos`
 *   to eliminate empty background flashes and unmounting flicker
 * - Trackpad momentum suppression & normalized wheel accumulation
 * - Responsive Pointer Events drag with direction-locked vertical scroll
 */
export function DepthCarousel({
  items,
  id = 'perspective-rail',
  eyebrow = 'SPEXSY PERSPECTIVE RAIL',
  title = 'Discover a new perspective.',
  subtitle = 'More than eyewear. Explore everything SPEXSY has to offer.',
  autoAdvanceMs = 5000,
}: DepthCarouselProps) {
  const navigate = useNavigate();
  const { isReduced } = useMotionQuality();
  const total = items.length;

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const inView = useInViewport(sectionRef, '180px 0px', false);
  const docVisible = useDocumentVisible();

  const [activeIndex, setActiveIndex] = useState(0);
  const [metrics, setMetrics] = useState<RailMetrics>(() => computeRailMetrics(0));
  const [userPaused, setUserPaused] = useState<boolean>(() => isReduced);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [progressCycle, setProgressCycle] = useState(0);

  // Unified mutable motion state (zero per-frame React re-renders)
  const motionRef = useRef({
    currentPos: 0,
    targetPos: 0,
    dragging: false,
    dragStartPos: 0,
    rafId: 0,
    lastFrameMs: 0,
    smoothingLambda: 9.5,
  });

  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const isReducedRef = useRef(isReduced);
  isReducedRef.current = isReduced;
  const inViewRef = useRef(inView);
  inViewRef.current = inView;
  const docVisibleRef = useRef(docVisible);
  docVisibleRef.current = docVisible;

  // Pointer drag tracking ref
  const pointerRef = useRef({
    active: false,
    pointerId: -1,
    pointerType: 'mouse' as string,
    captured: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    vx: 0,
    maxDist: 0,
    axis: 'none' as 'none' | 'x' | 'y',
  });

  // Wheel / touchpad gesture accumulation & momentum suppression state
  const wheelRef = useRef({
    accumPx: 0,
    anchorPos: 0,
    steppedInStream: false,
    lockedSign: 0,
    lockedAxis: 'none' as 'none' | 'x' | 'y',
    lastAbsDelta: 0,
    lastExternalWheelMs: 0,
    lastStageWheelMs: 0,
    boundaryHoldUntil: 0,
    idleTimer: 0,
  });

  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(0);
  const autoInteractionPauseUntilRef = useRef(0);

  const assignCardRef = useCallback(
    (idx: number) => (el: HTMLDivElement | null) => {
      cardRefs.current[idx] = el;
    },
    []
  );

  // Paint all card DOM transforms directly from `currentPos`
  const applyTransformsToDOM = useCallback(() => {
    const pos = motionRef.current.currentPos;
    const m = metricsRef.current;
    const reduced = isReducedRef.current;
    const fadeLimit = reduced
      ? m.maxVisibleRadius + 0.55
      : m.tier === 'desktop'
        ? 2.65
        : m.tier === 'tablet'
          ? 1.68
          : 1.52;

    for (let i = 0; i < total; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const d = getContinuousCircularDistance(i, pos, total);
      const absD = Math.abs(d);
      const tf = evaluateCardTransform(d, m, reduced);
      const visible = tf.opacity > 0.004 && absD <= fadeLimit;

      el.style.transform = `translate3d(${tf.x.toFixed(2)}px, ${tf.y.toFixed(2)}px, ${tf.z.toFixed(2)}px) rotateY(${tf.rotateY.toFixed(2)}deg) scale(${tf.scale.toFixed(4)})`;
      el.style.opacity = visible ? tf.opacity.toFixed(3) : '0';
      el.style.zIndex = String(Math.round(50 - absD * 10));
      el.style.visibility = visible ? 'visible' : 'hidden';
      el.style.pointerEvents = absD <= m.maxVisibleRadius + 0.25 ? 'auto' : 'none';
    }
  }, [total]);

  const stopLoop = useCallback(() => {
    if (motionRef.current.rafId) {
      window.cancelAnimationFrame(motionRef.current.rafId);
      motionRef.current.rafId = 0;
    }
    motionRef.current.lastFrameMs = 0;
  }, []);

  const tickLoop = useCallback(
    function frame(now: number) {
      const st = motionRef.current;
      if (!inViewRef.current || !docVisibleRef.current) {
        st.rafId = 0;
        st.lastFrameMs = 0;
        return;
      }

      const prevMs = st.lastFrameMs || now;
      st.lastFrameMs = now;
      // Frame-rate independent deltaTime in seconds, clamped against tab sleep spikes
      const dt = Math.min(0.05, Math.max(0.001, (now - prevMs) / 1000));

      const lambda = isReducedRef.current
        ? 24
        : st.dragging
          ? 28
          : st.smoothingLambda;
      const alpha = 1 - Math.exp(-lambda * dt);
      const diff = st.targetPos - st.currentPos;

      st.currentPos += diff * alpha;
      applyTransformsToDOM();

      if (!st.dragging && Math.abs(st.targetPos - st.currentPos) < 0.0008) {
        st.currentPos = st.targetPos;
        // Re-centre floating offset modulo total cleanly while settled (zero visual jump)
        if (Math.abs(st.currentPos) >= total) {
          const shifts = Math.trunc(st.currentPos / total) * total;
          st.currentPos -= shifts;
          st.targetPos -= shifts;
        }
        applyTransformsToDOM();
        st.rafId = 0;
        st.lastFrameMs = 0;
        return;
      }

      st.rafId = window.requestAnimationFrame(frame);
    },
    [applyTransformsToDOM, total]
  );

  const ensureLoopRunning = useCallback(() => {
    if (!inViewRef.current || !docVisibleRef.current) {
      motionRef.current.currentPos = motionRef.current.targetPos;
      applyTransformsToDOM();
      return;
    }
    if (!motionRef.current.rafId) {
      motionRef.current.lastFrameMs = 0;
      motionRef.current.rafId = window.requestAnimationFrame(tickLoop);
    }
  }, [applyTransformsToDOM, tickLoop]);

  // Move to a continuous or integer target position & sync React destination index
  const moveToTarget = useCallback(
    (nextTargetPos: number, lambda = 9.5) => {
      motionRef.current.smoothingLambda = lambda;
      motionRef.current.targetPos = nextTargetPos;
      const committed = wrapIndex(Math.round(nextTargetPos), total);
      setActiveIndex((prev) => (prev === committed ? prev : committed));
      ensureLoopRunning();
    },
    [ensureLoopRunning, total]
  );

  const stepBy = useCallback(
    (delta: number, lambda = 9.5) => {
      if (delta === 0 || total === 0) return;
      const base = Math.round(motionRef.current.targetPos);
      autoInteractionPauseUntilRef.current = performance.now() + 900;
      moveToTarget(base + delta, lambda);
      setProgressCycle((c) => c + 1);
    },
    [moveToTarget, total]
  );

  const stepToIndex = useCallback(
    (targetIdx: number) => {
      const currentCommitted = Math.round(motionRef.current.targetPos);
      const diff = getShortestIndexDelta(targetIdx, currentCommitted, total);
      if (diff === 0) return;
      stepBy(diff, 9.2);
    },
    [stepBy, total]
  );

  const goNext = useCallback(() => stepBy(1, 9.5), [stepBy]);
  const goPrev = useCallback(() => stepBy(-1, 9.5), [stepBy]);

  // Initial mount transform paint + ResizeObserver (re-measures without resetting selection)
  useEffect(() => {
    const stage = stageRef.current;
    const syncSize = () => {
      const width = stage ? stage.clientWidth : window.innerWidth;
      const next = computeRailMetrics(width);
      metricsRef.current = next;
      setMetrics(next);
      applyTransformsToDOM();
    };

    syncSize();
    let observer: ResizeObserver | null = null;
    if (stage && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(syncSize);
      observer.observe(stage);
    }
    window.addEventListener('resize', syncSize, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [applyTransformsToDOM]);

  // Sync reduced-motion changes
  useEffect(() => {
    if (isReduced) {
      setUserPaused(true);
    }
    applyTransformsToDOM();
  }, [isReduced, applyTransformsToDOM]);

  // Pause/resume cleanly on visibility/inView changes & cleanup on unmount
  useEffect(() => {
    if (!inView || !docVisible) {
      stopLoop();
      return;
    }
    if (Math.abs(motionRef.current.targetPos - motionRef.current.currentPos) >= 0.0008) {
      ensureLoopRunning();
    } else {
      applyTransformsToDOM();
    }
  }, [inView, docVisible, stopLoop, ensureLoopRunning, applyTransformsToDOM]);

  useEffect(() => {
    return () => {
      stopLoop();
      window.clearTimeout(suppressTimerRef.current);
      window.clearTimeout(wheelRef.current.idleTimer);
    };
  }, [stopLoop]);

  // Preload all 8 card images silently once carousel is near/in view so zero blank flashes occur
  useEffect(() => {
    if (!inView || total === 0) return;
    const preloaded: HTMLImageElement[] = [];
    for (const item of items) {
      const img = new Image();
      img.decoding = 'async';
      img.src = toWebp(item.image);
      preloaded.push(img);
    }
    return () => {
      for (const img of preloaded) img.src = '';
    };
  }, [inView, items, total]);

  // ---------------- CONTROLLED MOUSE WHEEL & TRACKPAD INPUT ----------------
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const resetWheelGesture = () => {
      const w = wheelRef.current;
      window.clearTimeout(w.idleTimer);
      w.accumPx = 0;
      w.steppedInStream = false;
      w.lockedSign = 0;
      w.lockedAxis = 'none';
      w.lastAbsDelta = 0;
      // Gently snap back any subtle un-committed wheel preview
      if (!motionRef.current.dragging) {
        const rounded = Math.round(motionRef.current.targetPos);
        if (Math.abs(rounded - motionRef.current.targetPos) > 0.002) {
          moveToTarget(rounded, 10.5);
        }
      }
    };

    // Track scroll streams initiated outside the stage so fast page scrolling never snags mid-glide
    const onWindowWheel = (e: globalThis.WheelEvent) => {
      const target = e.target as Node | null;
      if (target && stage.contains(target)) return;
      wheelRef.current.lastExternalWheelMs = performance.now();
    };

    const onWheel = (e: globalThis.WheelEvent) => {
      if (e.ctrlKey || total < 2) return; // Never break pinch-to-zoom

      const now = performance.now();
      const w = wheelRef.current;

      // Normalize delta across DOM_DELTA_PIXEL (0), LINE (1), PAGE (2)
      const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1;
      const dx = Math.max(-95, Math.min(95, e.deltaX * factor));
      const dy = Math.max(-95, Math.min(95, e.deltaY * factor));
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      const isHorizontalIntent = absX > absY * 1.15 && absX > 0.5;
      const isShiftWheel = e.shiftKey && absY > 0.5 && absX <= absY;
      const isVerticalIntent = !isHorizontalIntent && !isShiftWheel && absY > 0.5;

      if (!isHorizontalIntent && !isShiftWheel && !isVerticalIntent) return;

      // If vertical page scroll started outside the rail and cursor crosses over mid-stream, let page scroll flow
      const streamFromOutside =
        w.lockedAxis === 'none' &&
        now - w.lastStageWheelMs > 160 &&
        now - w.lastExternalWheelMs < 140;
      if (isVerticalIntent && streamFromOutside) {
        w.lastExternalWheelMs = now;
        return;
      }

      const axis: 'x' | 'y' = isVerticalIntent ? 'y' : 'x';
      const rawDelta = isHorizontalIntent ? dx : dy;
      const absDelta = Math.abs(rawDelta);
      const sign = Math.sign(rawDelta);
      if (sign === 0) return;

      const currentIdx = wrapIndex(Math.round(motionRef.current.targetPos), total);

      // Vertical scroll boundary release: let page scroll continue smoothly at Slide 01 (up) and Slide 08 (down)
      if (axis === 'y') {
        const atTopBoundaryGoingUp = sign < 0 && currentIdx === 0;
        const atBottomBoundaryGoingDown = sign > 0 && currentIdx === total - 1;
        if (atTopBoundaryGoingUp || atBottomBoundaryGoingDown) {
          if (now < w.boundaryHoldUntil) {
            e.preventDefault(); // Swallow trailing momentum right after hitting the boundary
          }
          return;
        }
      }

      e.preventDefault();
      w.lastStageWheelMs = now;
      window.clearTimeout(w.idleTimer);
      w.idleTimer = window.setTimeout(resetWheelGesture, 160);

      // Allow responsive deliberate direction reversal mid-stream
      if (w.lockedSign !== 0 && sign !== w.lockedSign && absDelta > 8) {
        w.steppedInStream = false;
        w.accumPx = 0;
        w.anchorPos = Math.round(motionRef.current.targetPos);
      }

      // Suppress trackpad/wheel inertia tail once this gesture already stepped 1 card
      if (w.steppedInStream) {
        const isFreshReacceleration = absDelta > w.lastAbsDelta * 2.1 + 16;
        w.lastAbsDelta = absDelta;
        if (!isFreshReacceleration) return;
        w.steppedInStream = false;
        w.accumPx = 0;
        w.anchorPos = Math.round(motionRef.current.targetPos);
      }

      if (w.lockedSign === 0) {
        w.anchorPos = Math.round(motionRef.current.targetPos);
      }
      w.lockedSign = sign;
      w.lockedAxis = axis;
      w.lastAbsDelta = absDelta;
      w.accumPx += rawDelta;

      const THRESHOLD_PX = 48;
      if (Math.abs(w.accumPx) >= THRESHOLD_PX) {
        w.steppedInStream = true;
        w.accumPx = 0;
        const nextIdx = axis === 'y'
          ? Math.max(0, Math.min(total - 1, currentIdx + sign))
          : currentIdx + sign;
        const stepDelta = nextIdx - currentIdx;
        if (axis === 'y' && (nextIdx === 0 || nextIdx === total - 1)) {
          w.boundaryHoldUntil = now + 280;
        }
        autoInteractionPauseUntilRef.current = now + 900;
        moveToTarget(Math.round(w.anchorPos) + stepDelta, 9.5);
        setProgressCycle((c) => c + 1);
      } else {
        // Subtle tactile preview while wheel/touchpad gesture builds toward threshold
        const previewOffset = Math.max(-0.24, Math.min(0.24, w.accumPx / 140));
        motionRef.current.smoothingLambda = 14;
        motionRef.current.targetPos = w.anchorPos + previewOffset;
        ensureLoopRunning();
      }
    };

    window.addEventListener('wheel', onWindowWheel, { passive: true });
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWindowWheel);
      stage.removeEventListener('wheel', onWheel);
      window.clearTimeout(wheelRef.current.idleTimer);
    };
  }, [ensureLoopRunning, moveToTarget, total]);

  // ---------------- UNIFIED POINTER DRAG & MOBILE TOUCH SWIPE ----------------
  const finishPointerDrag = useCallback(
    (clientX: number, cancelled: boolean) => {
      const p = pointerRef.current;
      if (!p.active) return;

      if (p.captured && stageRef.current) {
        try {
          if (stageRef.current.hasPointerCapture(p.pointerId)) {
            stageRef.current.releasePointerCapture(p.pointerId);
          }
        } catch {
          // Ignore release failures when element unmounted
        }
      }

      const wasHorizontal = p.axis === 'x';
      const maxDist = p.maxDist;
      const vx = p.vx;
      const startX = p.startX;

      p.active = false;
      p.captured = false;
      p.axis = 'none';
      motionRef.current.dragging = false;
      setIsDragging(false);

      if (!wasHorizontal) return;

      if (maxDist > 7) {
        suppressClickRef.current = true;
        window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
      }

      if (cancelled) {
        moveToTarget(Math.round(motionRef.current.dragStartPos), 10);
        return;
      }

      const dx = clientX - startX;
      const spacing = metricsRef.current.spacingPx;
      const isMob = metricsRef.current.tier === 'mobile';
      const distRatio = isMob ? 0.18 : 0.2;
      const velMin = isMob ? 240 : 340;
      const minPx = isMob ? 14 : 18;
      const distanceTrigger = dx <= -spacing * distRatio ? 1 : dx >= spacing * distRatio ? -1 : 0;
      const flickTrigger =
        Math.abs(vx) > velMin && Math.abs(dx) > minPx ? (vx < 0 ? 1 : -1) : 0;
      const stepDelta = distanceTrigger !== 0 ? distanceTrigger : flickTrigger;

      // Cap short drag/flick strictly to +/-1 adjacent card
      const finalBase = Math.round(motionRef.current.dragStartPos);
      autoInteractionPauseUntilRef.current = performance.now() + 900;
      moveToTarget(finalBase + stepDelta, 10.2);
      if (stepDelta !== 0) {
        setProgressCycle((c) => c + 1);
      }
    },
    [moveToTarget]
  );

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const p = pointerRef.current;
    p.active = true;
    p.pointerId = e.pointerId;
    p.pointerType = e.pointerType;
    p.captured = false;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.lastX = e.clientX;
    p.lastTime = performance.now();
    p.vx = 0;
    p.maxDist = 0;
    p.axis = 'none';
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pointerRef.current;
    if (!p.active || e.pointerId !== p.pointerId) return;

    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    const dist = Math.hypot(dx, dy);

    if (p.axis === 'none') {
      if (dist < 7) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.1) {
        p.axis = 'y';
        p.active = false;
        return; // Let native vertical page scroll take over
      }
      p.axis = 'x';
      motionRef.current.dragging = true;
      motionRef.current.dragStartPos = Math.round(motionRef.current.targetPos);
      setIsDragging(true);
      if (stageRef.current) {
        try {
          stageRef.current.setPointerCapture(e.pointerId);
          p.captured = true;
        } catch {
          // Non-fatal if browser denies capture
        }
      }
    }

    if (p.axis !== 'x') return;

    const now = performance.now();
    const dt = Math.max(8, now - p.lastTime);
    const instVx = ((e.clientX - p.lastX) / dt) * 1000;
    p.vx = p.vx * 0.55 + instVx * 0.45;
    p.lastX = e.clientX;
    p.lastTime = now;
    p.maxDist = Math.max(p.maxDist, Math.abs(dx));

    const spacing = metricsRef.current.spacingPx;
    const clampedDx = Math.max(-spacing * 1.15, Math.min(spacing * 1.15, dx));
    motionRef.current.targetPos = motionRef.current.dragStartPos - clampedDx / spacing;
    ensureLoopRunning();
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId === pointerRef.current.pointerId) {
      finishPointerDrag(e.clientX, false);
    }
  };

  const handleStagePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId === pointerRef.current.pointerId) {
      finishPointerDrag(e.clientX, true);
    }
  };

  // ---------------- AUTO-ADVANCE & KEYBOARD CONTROLS ----------------
  const autoAdvanceActive =
    !userPaused &&
    !isReduced &&
    inView &&
    docVisible &&
    !isHovered &&
    !isFocused &&
    !isDragging &&
    total > 1;

  useEffect(() => {
    if (!autoAdvanceActive) return;
    const timer = window.setInterval(() => {
      if (performance.now() < autoInteractionPauseUntilRef.current) return;
      goNext();
    }, autoAdvanceMs);
    return () => window.clearInterval(timer);
  }, [autoAdvanceActive, autoAdvanceMs, goNext, activeIndex]);

  // Animate CSS scaleX progress bar cleanly when auto-advancing
  useEffect(() => {
    const bar = progressBarRef.current;
    if (!bar) return;
    bar.style.transition = 'none';
    if (!autoAdvanceActive) {
      bar.style.transform = 'scaleX(1)';
      return;
    }
    bar.style.transform = 'scaleX(0)';
    // Force reflow before starting linear CSS sweep
    void bar.offsetWidth;
    bar.style.transition = `transform ${autoAdvanceMs}ms linear`;
    bar.style.transform = 'scaleX(1)';
  }, [activeIndex, autoAdvanceActive, autoAdvanceMs, progressCycle]);

  const handleRegionKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    }
  };

  const handleCardAction = useCallback(
    (idx: number, isCenter: boolean, route: string) => {
      if (suppressClickRef.current) return;
      if (isCenter) {
        navigate(route);
      } else {
        stepToIndex(idx);
      }
    },
    [navigate, stepToIndex]
  );

  const activeItem = items[activeIndex] || items[0];
  const cardWidthClass =
    metrics.tier === 'mobile'
      ? 'w-[min(82vw,316px)]'
      : metrics.tier === 'tablet'
        ? 'w-[360px]'
        : 'w-[404px] xl:w-[424px]';

  return (
    <section
      ref={sectionRef}
      id={id}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="SPEXSY Perspective Rail"
      onKeyDown={handleRegionKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
      style={{ backgroundColor: activeItem.sectionBgHex }}
      className="relative pt-14 pb-12 sm:py-20 lg:py-24 border-b border-[#151515]/10 overflow-hidden transition-colors duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3448F5]"
    >
      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Slide {activeItem.number} of {String(total).padStart(2, '0')}: {activeItem.title}.{' '}
        {activeItem.description}
      </div>

      {/* Lightweight Ambient Radial Glow Behind Active Card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] sm:w-[860px] h-[420px] sm:h-[520px] rounded-full transition-opacity duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          backgroundImage: `radial-gradient(ellipse at center, ${activeItem.haloHex} 0%, transparent 70%)`,
        }}
      />

      <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8 sm:mb-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2.5 text-xs font-mono text-[#52524E]">
              <span className="font-semibold text-[#3448F5]">{eyebrow}</span>
              <span aria-hidden="true">·</span>
              <span>{activeItem.category}</span>
            </div>
            <h2 className="mt-2 font-display text-[clamp(2rem,4vw,3.4rem)] font-bold tracking-[-0.03em] leading-[1.03] text-[#151515] text-balance">
              {title}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#52524E] leading-relaxed">
              {subtitle}
            </p>
          </div>

          {/* Active Slide Counter + Device-Aware Interaction Hint */}
          <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52524E] select-none">
              <MoveHorizontal className="w-3.5 h-3.5 text-[#151515]/60" aria-hidden="true" />
              <span className="sm:hidden">Swipe or tap arrows</span>
              <span className="hidden sm:inline">Scroll, drag or use arrows</span>
            </span>

            <div className="flex items-baseline gap-1 font-mono tabular-nums border-l border-[#151515]/15 pl-4">
              <div className="h-7 overflow-hidden flex items-center">
                <span
                  key={activeItem.number}
                  className="spx-rail-counter text-xl sm:text-2xl font-bold text-[#151515]"
                >
                  {activeItem.number}
                </span>
              </div>
              <span className="text-xs font-semibold text-[#52524E]">
                / {String(total).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>

        {/* 3D PERSPECTIVE STAGE (Pointer Drag + Controlled Touchpad/Wheel + Touch) */}
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerCancel}
          onLostPointerCapture={handleStagePointerCancel}
          onDragStart={(e) => e.preventDefault()}
          style={{
            perspective: `${metrics.perspectivePx}px`,
            touchAction: 'pan-y pinch-zoom',
          }}
          className={`relative h-[422px] sm:h-[505px] lg:h-[530px] w-full flex items-center justify-center select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Minimal Architectural Curved Perspective Rail / Floor Beneath Cards (isolated z-0) */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative z-0 w-full h-full flex flex-col items-center justify-end overflow-hidden"
          >
            <div
              className={`w-[280px] sm:w-[360px] lg:w-[440px] h-8 rounded-full mb-3 transition-transform duration-300 ${
                isDragging ? 'scale-x-90 opacity-45' : 'scale-x-100 opacity-75'
              }`}
              style={{
                backgroundImage: `radial-gradient(ellipse at center, ${activeItem.haloHex} 0%, transparent 72%)`,
              }}
            />
            <svg
              viewBox="0 0 1200 96"
              preserveAspectRatio="none"
              className="w-full max-w-[1160px] h-16 sm:h-20 opacity-45"
            >
              <path
                d="M 24 14 Q 600 88 1176 14"
                fill="none"
                stroke="#151515"
                strokeOpacity="0.24"
                strokeWidth="1.25"
              />
              <path
                d="M 110 42 Q 600 92 1090 42"
                fill="none"
                stroke="#151515"
                strokeOpacity="0.1"
                strokeWidth="1"
                strokeDasharray="4 8"
              />
              <line
                x1="600"
                y1="44"
                x2="600"
                y2="62"
                stroke={activeItem.accentHex}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* 3D Rail Plane (z-10 isolated above rail floor; pointer-events-none on plane itself) */}
          <div
            style={{ transformStyle: 'preserve-3d' }}
            className="pointer-events-none absolute inset-0 z-10 w-full h-full flex items-center justify-center"
          >
            {items.map((item, idx) => {
              const dist = Math.abs(getShortestIndexDelta(idx, activeIndex, total));
              return (
                <PerspectiveCard
                  key={item.id}
                  item={item}
                  idx={idx}
                  total={total}
                  isCenter={idx === activeIndex}
                  isAdjacent={dist <= metrics.maxVisibleRadius}
                  cardWidthClass={cardWidthClass}
                  isDragging={isDragging}
                  isReduced={isReduced}
                  assignRef={assignCardRef(idx)}
                  onCardAction={handleCardAction}
                />
              );
            })}
          </div>
        </div>

        {/* BOTTOM NAVIGATION, PROGRESS INDICATOR & PAUSE/RESUME CONTROLS */}
        <div className="mt-3 sm:mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-2">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous perspective"
              className="w-12 h-11 sm:w-11 rounded-xl bg-white border border-[#151515]/14 hover:border-[#151515] active:scale-95 text-[#151515] flex items-center justify-center transition-[transform,colors,border-color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next perspective"
              className="w-12 h-11 sm:w-11 rounded-xl bg-white border border-[#151515]/14 hover:border-[#151515] active:scale-95 text-[#151515] flex items-center justify-center transition-[transform,colors,border-color] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
            >
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-pressed={userPaused}
              aria-label={
                userPaused
                  ? 'Resume automatic slide rotation'
                  : 'Pause automatic slide rotation'
              }
              className="min-h-[44px] px-4 rounded-xl bg-white border border-[#151515]/14 hover:border-[#151515] active:scale-95 text-xs font-bold text-[#151515] inline-flex items-center gap-2 transition-[transform,colors,border-color] duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
            >
              {userPaused ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              )}
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Choose a SPEXSY perspective slide"
            className="flex items-center gap-0.5 sm:gap-1.5"
          >
            {items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Go to ${item.number} ${item.title}`}
                  onClick={() => stepToIndex(idx)}
                  className="group relative min-h-[44px] min-w-[28px] sm:min-w-6 flex items-center justify-center px-1 sm:px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded"
                >
                  <span
                    className={`relative block h-2 rounded-full overflow-hidden transition-[width,background-color] duration-300 ${
                      active
                        ? 'w-10 sm:w-12 bg-[#151515]/18'
                        : 'w-2 sm:w-2.5 bg-[#151515]/25 group-hover:bg-[#151515]/50'
                    }`}
                  >
                    {active && (
                      <span
                        ref={progressBarRef}
                        style={{
                          transformOrigin: 'left',
                          backgroundColor:
                            item.accentHex === '#D7F542' ? '#151515' : item.accentHex,
                        }}
                        className="absolute inset-0 rounded-full block"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
