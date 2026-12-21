import {
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent,
  TouchEvent as ReactTouchEvent,
  WheelEvent,
  memo,
  useCallback,
  useEffect,
  useMemo,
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
import {
  AnimatePresence,
  MotionValue,
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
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

function getViewportTier(width: number): ViewportTier {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

/** Shortest signed distance on a circular infinite rail */
function getCircularOffset(index: number, activeIndex: number, total: number): number {
  let diff = index - activeIndex;
  const half = total / 2;
  if (diff > half) diff -= total;
  if (diff <= -half) diff += total;
  return diff;
}

function wrapIndex(index: number, total: number): number {
  return ((index % total) + total) % total;
}

function toWebp(src: string): string {
  return src.startsWith('/src/assets/images/') && src.endsWith('.jpg')
    ? `${src.slice(0, -4)}.webp`
    : src;
}

interface CardTransformParams {
  x: number;
  z: number;
  rotateY: number;
  scale: number;
  opacity: number;
}

function computeCardTransform(
  d: number,
  viewportTier: ViewportTier,
  isReduced: boolean,
  maxVisibleRadius: number
): CardTransformParams {
  const absD = Math.abs(d);

  if (isReduced) {
    const spacing =
      viewportTier === 'mobile' ? 275 : viewportTier === 'tablet' ? 355 : 420;
    return {
      x: d * spacing,
      z: 0,
      rotateY: 0,
      scale: Math.max(0.86, 1 - absD * 0.1),
      opacity: absD > maxVisibleRadius + 0.35 ? 0 : Math.max(0.35, 1 - absD * 0.45),
    };
  }

  if (viewportTier === 'desktop') {
    const sign = Math.sign(d);
    const curvedX = absD <= 1 ? absD * 372 : 372 + (absD - 1) * 235;
    return {
      x: sign * curvedX,
      z: -absD * 175,
      rotateY: Math.max(-44, Math.min(44, -d * 24)),
      scale: Math.max(0.7, 1 - absD * 0.13),
      opacity: absD > 2.45 ? 0 : Math.max(0.32, 1 - absD * 0.28),
    };
  }

  if (viewportTier === 'tablet') {
    return {
      x: d * 290,
      z: -absD * 155,
      rotateY: Math.max(-34, Math.min(34, -d * 22)),
      scale: Math.max(0.76, 1 - absD * 0.15),
      opacity: absD > 1.55 ? 0 : Math.max(0.38, 1 - absD * 0.38),
    };
  }

  // Mobile touch-first: prominent active card + peeking adjacent cards
  return {
    x: d * 260,
    z: -absD * 105,
    rotateY: Math.max(-22, Math.min(22, -d * 15)),
    scale: Math.max(0.82, 1 - absD * 0.12),
    opacity: absD > 1.4 ? 0 : Math.max(0.45, 1 - absD * 0.38),
  };
}

interface DepthCarouselCardProps {
  item: DepthCarouselItem;
  idx: number;
  total: number;
  baseOffset: number;
  isCenter: boolean;
  viewportTier: ViewportTier;
  dragStepPx: number;
  maxVisibleRadius: number;
  cardWidthClass: string;
  isDragging: boolean;
  isReduced: boolean;
  isFull: boolean;
  dragOffsetMV: MotionValue<number>;
  activeTiltRotateX: MotionValue<number>;
  activeTiltRotateY: MotionValue<number>;
  activeImgShiftX: MotionValue<number>;
  activeImgShiftY: MotionValue<number>;
  onPointerMoveActive: (e: PointerEvent<HTMLDivElement>) => void;
  onPointerLeaveActive: () => void;
  onCardAction: (idx: number, isCenter: boolean, route: string) => void;
}

const DepthCarouselCard = memo(function DepthCarouselCard({
  item,
  idx,
  total,
  baseOffset,
  isCenter,
  viewportTier,
  dragStepPx,
  maxVisibleRadius,
  cardWidthClass,
  isDragging,
  isReduced,
  isFull,
  dragOffsetMV,
  activeTiltRotateX,
  activeTiltRotateY,
  activeImgShiftX,
  activeImgShiftY,
  onPointerMoveActive,
  onPointerLeaveActive,
  onCardAction,
}: DepthCarouselCardProps) {
  // Derive GPU-only 3D transforms directly from dragOffsetMV with ZERO React re-renders per frame
  const x = useTransform(dragOffsetMV, (offsetPx) => {
    const d = baseOffset + offsetPx / dragStepPx;
    return computeCardTransform(d, viewportTier, isReduced, maxVisibleRadius).x;
  });
  const z = useTransform(dragOffsetMV, (offsetPx) => {
    const d = baseOffset + offsetPx / dragStepPx;
    return computeCardTransform(d, viewportTier, isReduced, maxVisibleRadius).z;
  });
  const rotateY = useTransform(dragOffsetMV, (offsetPx) => {
    const d = baseOffset + offsetPx / dragStepPx;
    return computeCardTransform(d, viewportTier, isReduced, maxVisibleRadius).rotateY;
  });
  const scale = useTransform(dragOffsetMV, (offsetPx) => {
    const d = baseOffset + offsetPx / dragStepPx;
    return computeCardTransform(d, viewportTier, isReduced, maxVisibleRadius).scale;
  });
  const opacity = useTransform(dragOffsetMV, (offsetPx) => {
    const d = baseOffset + offsetPx / dragStepPx;
    return computeCardTransform(d, viewportTier, isReduced, maxVisibleRadius).opacity;
  });

  const panelOpacity=useTransform(opacity,value=>value===0?0:Math.max(0.84,value));
  const imageOpacity=useTransform(opacity,value=>value/Math.max(0.84,value));
  const absBase = Math.abs(baseOffset);
  const zIndex = Math.round(50 - absBase * 10);
  const isInteractive = absBase <= maxVisibleRadius;

  return (
    <motion.div
      aria-hidden={!isInteractive}
      style={{
        x,
        z,
        rotateY,
        scale,
        opacity:panelOpacity,
        zIndex,
        transformStyle: 'preserve-3d',
        pointerEvents: isInteractive ? 'auto' : 'none',
        willChange: isInteractive ? 'transform, opacity' : 'auto',
      }}
      className={`absolute top-2 sm:top-4 ${cardWidthClass}`}
    >
      <motion.div
        onPointerMove={isCenter && isFull ? onPointerMoveActive : undefined}
        onPointerLeave={isCenter && isFull ? onPointerLeaveActive : undefined}
        style={
          isCenter && isFull
            ? {
                rotateX: activeTiltRotateX,
                rotateY: activeTiltRotateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        onClick={() => onCardAction(idx, isCenter, item.route)}
        role="group"
        aria-roledescription="slide"
        aria-label={`${item.number} of ${String(total).padStart(2, '0')}: ${item.title}`}
        className={`group relative rounded-2xl overflow-hidden bg-white border transition-shadow duration-300 ${
          isCenter
            ? 'border-[#151515]/18 shadow-[0_24px_48px_-16px_rgba(21,21,21,0.26)]'
            : 'border-[#151515]/10 shadow-[0_12px_26px_-14px_rgba(21,21,21,0.14)] hover:border-[#151515]/25'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-pointer'}`}
      >
        {/* Top Campaign Accent Hairline */}
        <div
          aria-hidden="true"
          className="h-1.5 w-full transition-opacity duration-300"
          style={{
            backgroundColor: item.accentHex,
            opacity: isCenter ? 1 : 0.6,
          }}
        />

        {/* Card Visual Stage */}
        <div className="relative aspect-[16/10] bg-[#ECE9DF] overflow-hidden">
          <motion.div
            style={
              isCenter && isFull
                ? { x: activeImgShiftX, y: activeImgShiftY, opacity:imageOpacity }
                : {opacity:imageOpacity}
            }
            className="w-full h-full"
          >
            <ResilientImage
              src={item.image}
              alt={item.imageAlt}
              fallbackTitle={item.title}
              accentHex={item.accentHex}
              priority={isCenter}
              width={640}
              height={400}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          </motion.div>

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
      </motion.div>
    </motion.div>
  );
});

export function DepthCarousel({
  items,
  id = 'perspective-rail',
  eyebrow = 'SPEXSY PERSPECTIVE RAIL',
  title = 'Discover a new perspective.',
  subtitle = 'More than eyewear. Explore everything SPEXSY has to offer.',
  autoAdvanceMs = 5000,
}: DepthCarouselProps) {
  const navigate = useNavigate();
  const { isReduced, isFull } = useMotionQuality();
  const total = items.length;

  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInViewport(sectionRef, '180px 0px', false);
  const docVisible = useDocumentVisible();

  const [activeIndex, setActiveIndex] = useState(0);
  const [viewportTier, setViewportTier] = useState<ViewportTier>(() =>
    typeof window !== 'undefined' ? getViewportTier(window.innerWidth) : 'desktop'
  );

  // Auto-advance & pause controls (starts paused if user prefers reduced motion)
  const [userPaused, setUserPaused] = useState<boolean>(() => isReduced);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // GPU MotionValue drives live dragging & spring snap with ZERO React re-renders per frame
  const dragOffsetMV = useMotionValue(0);
  const snapAnimRef = useRef<ReturnType<typeof animate> | null>(null);

  // Refs for rock-solid mouse drag, touch swipe, momentum inertia & wheel cooldown
  const stageRef = useRef<HTMLDivElement>(null);
  const mouseDraggingRef = useRef(false);
  const touchTrackingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartYRef = useRef(0);
  const lastClientXRef = useRef(0);
  const lastTimeRef = useRef(0);
  const velocityXRef = useRef(0);
  const dragDistanceRef = useRef(0);
  const dragLockedAxisRef = useRef<'none' | 'x' | 'y'>('none');
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | undefined>(undefined);
  const wheelLockUntilRef = useRef(0);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  // Subtle cursor-responsive depth for active center card (desktop mouse in 'full' mode only)
  const cardTiltPointerX = useMotionValue(0);
  const cardTiltPointerY = useMotionValue(0);
  const tiltSpring = { stiffness: 170, damping: 24, mass: 0.5 };
  const activeTiltRotateY = useSpring(
    useTransform(cardTiltPointerX, [-0.5, 0.5], [-4.5, 4.5]),
    tiltSpring
  );
  const activeTiltRotateX = useSpring(
    useTransform(cardTiltPointerY, [-0.5, 0.5], [3.5, -3.5]),
    tiltSpring
  );
  const activeImgShiftX = useSpring(
    useTransform(cardTiltPointerX, [-0.5, 0.5], [-8, 8]),
    tiltSpring
  );
  const activeImgShiftY = useSpring(
    useTransform(cardTiltPointerY, [-0.5, 0.5], [-6, 6]),
    tiltSpring
  );

  const dragStepPx =
    viewportTier === 'mobile' ? 215 : viewportTier === 'tablet' ? 270 : 320;
  const dragStepRef = useRef(dragStepPx);
  dragStepRef.current = dragStepPx;

  useEffect(() => {
    let resizeTimer: number | undefined;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        setViewportTier(getViewportTier(window.innerWidth));
      }, 120);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    };
  }, []);

  useEffect(() => {
    if (isReduced) {
      setUserPaused(true);
    }
  }, [isReduced]);

  useEffect(() => {
    return () => {
      snapAnimRef.current?.stop();
      window.clearTimeout(suppressTimerRef.current);
    };
  }, []);

  // Preload adjacent card WebP images when carousel is in view
  useEffect(() => {
    if (!inView || total < 2) return;
    const prevItem = items[wrapIndex(activeIndex - 1, total)];
    const nextItem = items[wrapIndex(activeIndex + 1, total)];
    if (prevItem) {
      const img = new Image();
      img.src = toWebp(prevItem.image);
    }
    if (nextItem) {
      const img = new Image();
      img.src = toWebp(nextItem.image);
    }
  }, [activeIndex, inView, items, total]);

  const springOffsetToZero = useCallback(
    (startPx: number) => {
      snapAnimRef.current?.stop();
      dragOffsetMV.set(startPx);
      snapAnimRef.current = animate(
        dragOffsetMV,
        0,
        isReduced
          ? { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
          : { type: 'spring', stiffness: 255, damping: 30, mass: 0.85 }
      );
    },
    [dragOffsetMV, isReduced]
  );

  const stepBy = useCallback(
    (delta: number) => {
      if (delta === 0) return;
      const clampedDelta = Math.max(-2, Math.min(2, delta));
      const startPx = dragOffsetMV.get() + clampedDelta * dragStepRef.current;
      setActiveIndex((prev) => wrapIndex(prev + delta, total));
      springOffsetToZero(startPx);
    },
    [dragOffsetMV, springOffsetToZero, total]
  );

  const stepTo = useCallback(
    (targetIndex: number) => {
      const current = activeIndexRef.current;
      const diff = getCircularOffset(wrapIndex(targetIndex, total), current, total);
      if (diff === 0) return;
      stepBy(diff);
    },
    [stepBy, total]
  );

  const goNext = useCallback(() => stepBy(1), [stepBy]);
  const goPrev = useCallback(() => stepBy(-1), [stepBy]);

  // Pause auto-advance when scrolled off-screen, tab hidden, hovered, focused, dragging, or paused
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
      goNext();
    }, autoAdvanceMs);
    return () => window.clearInterval(timer);
  }, [autoAdvanceActive, autoAdvanceMs, goNext, activeIndex]);

  const commitDragGesture = useCallback(
    (dx: number, vx: number) => {
      const step = dragStepRef.current;
      const projectedPx = dx + vx * 0.17;
      let steps = Math.round(-projectedPx / step);

      if (steps === 0 && (Math.abs(dx) > Math.max(36, step * 0.16) || Math.abs(vx) > 320)) {
        const direction = Math.abs(vx) > 320 ? vx : dx;
        steps = direction < 0 ? 1 : -1;
      }

      steps = Math.max(-2, Math.min(2, steps));

      if (dragDistanceRef.current > 6) {
        suppressClickRef.current = true;
        window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }

      if (steps !== 0) {
        setActiveIndex((prev) => wrapIndex(prev + steps, total));
        springOffsetToZero(dx + steps * step);
      } else {
        springOffsetToZero(dx);
      }

      setIsDragging(false);
      dragLockedAxisRef.current = 'none';
      velocityXRef.current = 0;
    },
    [springOffsetToZero, total]
  );

  // ---------------- DESKTOP / LAPTOP MOUSE DRAG ----------------
  const handleStageMouseDown = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    snapAnimRef.current?.stop();
    mouseDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    lastClientXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
    velocityXRef.current = 0;
    dragDistanceRef.current = 0;
    dragLockedAxisRef.current = 'none';
    suppressClickRef.current = false;

    const onWindowMouseMove = (moveEvent: MouseEvent) => {
      if (!mouseDraggingRef.current) return;
      const dx = moveEvent.clientX - dragStartXRef.current;
      if (Math.abs(dx) > 4 && dragLockedAxisRef.current === 'none') {
        dragLockedAxisRef.current = 'x';
        setIsDragging(true);
      }
      if (dragLockedAxisRef.current !== 'x') return;

      moveEvent.preventDefault();
      const now = performance.now();
      const dt = Math.max(8, now - lastTimeRef.current);
      const instVelocity = ((moveEvent.clientX - lastClientXRef.current) / dt) * 1000;
      velocityXRef.current = velocityXRef.current * 0.5 + instVelocity * 0.5;
      lastClientXRef.current = moveEvent.clientX;
      lastTimeRef.current = now;
      dragDistanceRef.current = Math.max(dragDistanceRef.current, Math.abs(dx));

      const maxDrag = dragStepRef.current * 1.85;
      dragOffsetMV.set(Math.max(-maxDrag, Math.min(maxDrag, dx)));
    };

    const onWindowMouseUp = () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      if (!mouseDraggingRef.current) return;
      mouseDraggingRef.current = false;
      if (dragLockedAxisRef.current === 'x') {
        commitDragGesture(dragOffsetMV.get(), velocityXRef.current);
      } else {
        setIsDragging(false);
      }
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
  };

  // ---------------- LAPTOP TRACKPAD / MOUSE WHEEL HORIZONTAL SWIPE ----------------
  const handleStageWheel = (e: WheelEvent<HTMLDivElement>) => {
    const isHorizontalSwipe =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 14;
    const isShiftWheel = e.shiftKey && Math.abs(e.deltaY) > 12;

    if (!isHorizontalSwipe && !isShiftWheel) return;

    const now = performance.now();
    if (now < wheelLockUntilRef.current) return;
    wheelLockUntilRef.current = now + 340;

    const delta = isHorizontalSwipe ? e.deltaX : e.deltaY;
    if (delta > 0) goNext();
    else goPrev();
  };

  // ---------------- MOBILE & TABLET NATIVE TOUCH SWIPE ----------------
  const handleStageTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    snapAnimRef.current?.stop();
    const touch = e.touches[0];
    touchTrackingRef.current = true;
    dragStartXRef.current = touch.clientX;
    dragStartYRef.current = touch.clientY;
    lastClientXRef.current = touch.clientX;
    lastTimeRef.current = performance.now();
    velocityXRef.current = 0;
    dragDistanceRef.current = 0;
    dragLockedAxisRef.current = 'none';
    suppressClickRef.current = false;
  };

  const handleStageTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!touchTrackingRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - dragStartXRef.current;
    const dy = touch.clientY - dragStartYRef.current;

    if (dragLockedAxisRef.current === 'none') {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        if (Math.abs(dx) > Math.abs(dy) * 0.9) {
          dragLockedAxisRef.current = 'x';
          setIsDragging(true);
        } else {
          dragLockedAxisRef.current = 'y';
          touchTrackingRef.current = false;
          return;
        }
      } else {
        return;
      }
    }

    if (dragLockedAxisRef.current !== 'x') return;

    const now = performance.now();
    const dt = Math.max(8, now - lastTimeRef.current);
    const instVelocity = ((touch.clientX - lastClientXRef.current) / dt) * 1000;
    velocityXRef.current = velocityXRef.current * 0.5 + instVelocity * 0.5;
    lastClientXRef.current = touch.clientX;
    lastTimeRef.current = now;
    dragDistanceRef.current = Math.max(dragDistanceRef.current, Math.abs(dx));

    const maxDrag = dragStepRef.current * 1.65;
    dragOffsetMV.set(Math.max(-maxDrag, Math.min(maxDrag, dx)));
  };

  const handleStageTouchEnd = () => {
    if (!touchTrackingRef.current) return;
    touchTrackingRef.current = false;
    if (dragLockedAxisRef.current === 'x') {
      commitDragGesture(dragOffsetMV.get(), velocityXRef.current);
    } else {
      setIsDragging(false);
    }
  };

  const handleRegionKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    }
  };

  const handleActiveCardPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!isFull || isDragging || e.pointerType !== 'mouse') return;
      const rect = e.currentTarget.getBoundingClientRect();
      cardTiltPointerX.set((e.clientX - rect.left) / rect.width - 0.5);
      cardTiltPointerY.set((e.clientY - rect.top) / rect.height - 0.5);
    },
    [cardTiltPointerX, cardTiltPointerY, isDragging, isFull]
  );

  const handleActiveCardPointerLeave = useCallback(() => {
    cardTiltPointerX.set(0);
    cardTiltPointerY.set(0);
  }, [cardTiltPointerX, cardTiltPointerY]);

  const handleCardAction = useCallback(
    (idx: number, isCenter: boolean, route: string) => {
      if (suppressClickRef.current) return;
      if (isCenter) {
        navigate(route);
      } else {
        stepTo(idx);
      }
    },
    [navigate, stepTo]
  );

  const activeItem = items[activeIndex];
  const maxVisibleRadius = viewportTier === 'desktop' ? 2 : 1;

  // Virtualise mounted cards to active ± (maxVisibleRadius + 1) so distant off-rail cards don't consume GPU layers
  const visibleCards = useMemo(() => {
    const mountRadius = maxVisibleRadius + 1;
    const list: { item: DepthCarouselItem; idx: number; baseOffset: number }[] = [];
    for (let idx = 0; idx < total; idx++) {
      const baseOffset = getCircularOffset(idx, activeIndex, total);
      if (Math.abs(baseOffset) <= mountRadius) {
        list.push({ item: items[idx], idx, baseOffset });
      }
    }
    return list;
  }, [items, activeIndex, total, maxVisibleRadius]);

  const cardWidthClass =
    viewportTier === 'mobile'
      ? 'w-[min(82vw,328px)]'
      : viewportTier === 'tablet'
        ? 'w-[370px]'
        : 'w-[404px] xl:w-[432px]';

  const perspectivePx =
    viewportTier === 'mobile' ? 920 : viewportTier === 'tablet' ? 1150 : 1440;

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
      onMouseLeave={() => {
        setIsHovered(false);
        handleActiveCardPointerLeave();
      }}
      onFocus={() => setIsFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
        }
      }}
      style={{ backgroundColor: activeItem.sectionBgHex }}
      className="relative py-16 sm:py-20 lg:py-24 border-b border-[#151515]/10 overflow-hidden transition-colors duration-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3448F5]"
    >
      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        Slide {activeItem.number} of {String(total).padStart(2, '0')}: {activeItem.title}.{' '}
        {activeItem.description}
      </div>

      {/* Lightweight Ambient Radial Glow Behind Active Card (zero GPU filter blur) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] sm:w-[860px] h-[420px] sm:h-[520px] rounded-full transition-opacity duration-700"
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
              <span className="sm:hidden">Swipe to explore</span>
              <span className="hidden sm:inline">Drag to explore</span>
            </span>

            <div className="flex items-baseline gap-1 font-mono tabular-nums border-l border-[#151515]/15 pl-4">
              <div className="h-7 overflow-hidden flex items-center">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={activeItem.number}
                    initial={isReduced ? false : { y: 16, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={isReduced ? undefined : { y: -16, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                    className="text-xl sm:text-2xl font-bold text-[#151515]"
                  >
                    {activeItem.number}
                  </motion.span>
                </AnimatePresence>
              </div>
              <span className="text-xs font-semibold text-[#52524E]">
                / {String(total).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>

        {/* 3D PERSPECTIVE STAGE (Mouse Drag + Trackpad Wheel + Mobile Touch Swipe) */}
        <div
          ref={stageRef}
          onMouseDown={handleStageMouseDown}
          onWheel={handleStageWheel}
          onTouchStart={handleStageTouchStart}
          onTouchMove={handleStageTouchMove}
          onTouchEnd={handleStageTouchEnd}
          onTouchCancel={handleStageTouchEnd}
          onDragStart={(e) => e.preventDefault()}
          style={{
            perspective: `${perspectivePx}px`,
            touchAction: 'pan-y',
          }}
          className={`relative h-[465px] sm:h-[505px] lg:h-[530px] w-full flex items-center justify-center select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Minimal Architectural Curved Perspective Rail / Floor Beneath Cards */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 flex flex-col items-center justify-end overflow-hidden"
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

          {/* 3D Rail Plane (virtualised to visible window) */}
          <div
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-full h-full flex items-center justify-center"
          >
            {visibleCards.map(({ item, idx, baseOffset }) => (
              <DepthCarouselCard
                key={item.id}
                item={item}
                idx={idx}
                total={total}
                baseOffset={baseOffset}
                isCenter={idx === activeIndex}
                viewportTier={viewportTier}
                dragStepPx={dragStepPx}
                maxVisibleRadius={maxVisibleRadius}
                cardWidthClass={cardWidthClass}
                isDragging={isDragging}
                isReduced={isReduced}
                isFull={isFull}
                dragOffsetMV={dragOffsetMV}
                activeTiltRotateX={activeTiltRotateX}
                activeTiltRotateY={activeTiltRotateY}
                activeImgShiftX={activeImgShiftX}
                activeImgShiftY={activeImgShiftY}
                onPointerMoveActive={handleActiveCardPointerMove}
                onPointerLeaveActive={handleActiveCardPointerLeave}
                onCardAction={handleCardAction}
              />
            ))}
          </div>
        </div>

        {/* BOTTOM NAVIGATION, ANIMATED PAGINATION & PAUSE/RESUME CONTROLS */}
        <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous perspective"
              className="w-11 h-11 rounded-xl bg-white border border-[#151515]/14 hover:border-[#151515] text-[#151515] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next perspective"
              className="w-11 h-11 rounded-xl bg-white border border-[#151515]/14 hover:border-[#151515] text-[#151515] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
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
              className="h-11 px-4 rounded-xl bg-white border border-[#151515]/14 hover:border-[#151515] text-xs font-bold text-[#151515] inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5]"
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
            className="flex items-center gap-1.5 sm:gap-2"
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
                  onClick={() => stepTo(idx)}
                  className="group relative h-8 min-w-6 flex items-center justify-center px-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded"
                >
                  <span
                    className={`relative block h-2 rounded-full overflow-hidden transition-[width,background-color] duration-300 ${
                      active
                        ? 'w-10 sm:w-12 bg-[#151515]/18'
                        : 'w-2 sm:w-2.5 bg-[#151515]/25 group-hover:bg-[#151515]/50'
                    }`}
                  >
                    {active && (
                      <motion.span
                        key={`progress-${activeIndex}-${autoAdvanceActive ? 'play' : 'hold'}`}
                        initial={{ scaleX: autoAdvanceActive ? 0 : 1 }}
                        animate={{ scaleX: 1 }}
                        transition={
                          autoAdvanceActive
                            ? { duration: autoAdvanceMs / 1000, ease: 'linear' }
                            : { duration: 0.2 }
                        }
                        style={{
                          transformOrigin: 'left',
                          backgroundColor:
                            item.accentHex === '#D7F542' ? '#151515' : item.accentHex,
                        }}
                        className="absolute inset-0 rounded-full"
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
