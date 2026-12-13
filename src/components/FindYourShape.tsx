import {
  KeyboardEvent,
  MutableRefObject,
  PointerEvent as ReactPointerEvent,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Compass,
  Shuffle,
} from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { FRAME_SHAPES, FrameShapeItem } from '../data/frameShapesData';
import { useSpexsy } from '../context/SpexsyContext';
import { useInViewport, useMotionQuality } from '../hooks/useMotionQuality';
import { MagneticButton } from './MagneticButton';
import { ResilientImage } from './ResilientImage';

interface ShapeCardProps {
  shape: FrameShapeItem;
  index: number;
  isActive: boolean;
  isReduced: boolean;
  onSelect: (index: number) => void;
  wasDraggedRef: MutableRefObject<boolean>;
}

const ShapeGalleryCard = memo(function ShapeGalleryCard({
  shape,
  index,
  isActive,
  isReduced,
  onSelect,
  wasDraggedRef,
}: ShapeCardProps) {
  const handleClick = () => {
    if (wasDraggedRef.current) return;
    onSelect(index);
  };

  return (
    <button
      type="button"
      role="option"
      aria-selected={isActive}
      aria-label={`${shape.name} frame shape — ${shape.tagline}`}
      onClick={handleClick}
      className="group relative w-[205px] sm:w-[228px] lg:w-[244px] shrink-0 snap-center text-left rounded-2xl p-2 bg-white/85 hover:bg-white transition-colors duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] focus-visible:ring-offset-2"
    >
      {/* Shared-layout animated active border */}
      {isActive ? (
        <motion.span
          layoutId="find-your-shape-active-border"
          transition={
            isReduced
              ? { duration: 0.08 }
              : { type: 'spring', stiffness: 420, damping: 34, mass: 0.7 }
          }
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl border-2 border-[#3448F5] shadow-[0_12px_30px_-14px_rgba(52,72,245,0.4)]"
        />
      ) : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl border border-[#151515]/10 group-hover:border-[#151515]/30 transition-colors duration-200"
        />
      )}

      {/* Photorealistic 4:3 eyewear studio card stage */}
      <div
        className="relative aspect-[4/3] w-full rounded-[10px] overflow-hidden"
        style={{ backgroundColor: shape.cardStageBg }}
      >
        <ResilientImage
          src={shape.image}
          alt={shape.alt}
          fallbackTitle={shape.name}
          accentHex={shape.accentHex}
          width={480}
          height={360}
          className={`w-full h-full object-cover transition-transform duration-500 ease-out ${
            isActive ? 'scale-[1.03]' : 'group-hover:scale-[1.06]'
          }`}
        />

        {/* Subtle editorial index marker */}
        <span
          className={`absolute top-2.5 left-2.5 font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded ${
            isActive
              ? 'bg-[#D7F542] text-[#151515]'
              : 'bg-[#151515]/75 text-[#F8F6EF]'
          }`}
        >
          {shape.indexLabel}
        </span>
      </div>

      {/* Editorial typography footer */}
      <div className="pt-3 pb-1.5 px-1.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            className={`font-display text-base font-bold tracking-tight truncate transition-colors ${
              isActive ? 'text-[#3448F5]' : 'text-[#151515]'
            }`}
          >
            {shape.shortLabel}
          </p>
          <p className="text-[11px] text-[#52524E] truncate mt-0.5">
            {shape.tagline}
          </p>
        </div>

        <span
          aria-hidden="true"
          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
            isActive
              ? 'bg-[#D7F542] text-[#151515] translate-x-0'
              : 'bg-[#F3F1EA] text-[#151515]/70 group-hover:bg-[#151515] group-hover:text-[#F8F6EF]'
          }`}
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </button>
  );
});

export interface FindYourShapeProps {
  initialShapeSlug?: string;
  sectionId?: string;
}

export function FindYourShape({
  initialShapeSlug = 'geometric',
  sectionId = 'find-your-shape',
}: FindYourShapeProps) {
  const navigate = useNavigate();
  const { setBookingPrefill } = useSpexsy();
  const { isReduced, isFull } = useMotionQuality();

  const sectionRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const preloadedSetRef = useRef<Set<string>>(new Set());

  // Pointer drag state refs (zero React re-renders while dragging)
  const isPointerDownRef = useRef(false);
  const pointerStartXRef = useRef(0);
  const scrollStartLeftRef = useRef(0);
  const wasDraggedRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const initialIndex = useMemo(() => {
    const idx = FRAME_SHAPES.findIndex((s) => s.slug === initialShapeSlug);
    return idx >= 0 ? idx : 0;
  }, [initialShapeSlug]);

  const [activeIndex, setActiveIndex] = useState<number>(initialIndex);
  const [activeTab, setActiveTab] = useState<'design' | 'styling'>('design');
  const [direction, setDirection] = useState<1 | -1>(1);

  const inViewport = useInViewport(sectionRef, '180px 0px', false);
  const activeShape = FRAME_SHAPES[activeIndex];
  const totalShapes = FRAME_SHAPES.length;

  // Preload ONLY nearby frame images (active - 1, active, active + 1) when in viewport
  useEffect(() => {
    if (!inViewport) return;
    const indices = [
      (activeIndex - 1 + totalShapes) % totalShapes,
      activeIndex,
      (activeIndex + 1) % totalShapes,
    ];

    indices.forEach((idx) => {
      const jpgPath = FRAME_SHAPES[idx]?.image;
      if (!jpgPath) return;
      const webpPath = jpgPath.endsWith('.jpg')
        ? `${jpgPath.slice(0, -4)}.webp`
        : jpgPath;
      if (preloadedSetRef.current.has(webpPath)) return;
      preloadedSetRef.current.add(webpPath);
      const preload = new Image();
      preload.decoding = 'async';
      preload.src = webpPath;
    });
  }, [activeIndex, inViewport, totalShapes]);

  const centerCardInRail = useCallback(
    (index: number) => {
      const rail = railRef.current;
      const cardEl = cardRefs.current[index];
      if (!rail || !cardEl) return;

      const targetLeft =
        cardEl.offsetLeft - rail.clientWidth / 2 + cardEl.clientWidth / 2;
      rail.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: isReduced ? 'auto' : 'smooth',
      });
    },
    [isReduced]
  );

  const selectShape = useCallback(
    (nextIndex: number) => {
      const normalized = ((nextIndex % totalShapes) + totalShapes) % totalShapes;
      setDirection(normalized >= activeIndex ? 1 : -1);
      setActiveIndex(normalized);
      centerCardInRail(normalized);
    },
    [activeIndex, totalShapes, centerCardInRail]
  );

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      const next = (activeIndex + delta + totalShapes) % totalShapes;
      setDirection(delta);
      setActiveIndex(next);
      centerCardInRail(next);
    },
    [activeIndex, totalShapes, centerCardInRail]
  );

  const handleExploreAnother = useCallback(() => {
    handleStep(1);
  }, [handleStep]);

  const handleBookTrial = useCallback(() => {
    setBookingPrefill({
      serviceId: 'frame-trial',
      preferredShape: activeShape.name,
      trialFrameIds: activeShape.suggestedTrialFrameIds,
      notes: `Style preference from Find Your Shape: ${activeShape.name} silhouettes (${activeShape.tagline})`,
    });
    navigate(
      `/book?service=frame-trial&shape=${encodeURIComponent(activeShape.slug)}`
    );
  }, [activeShape, navigate, setBookingPrefill]);

  // Keyboard navigation when gallery rail is focused
  const handleRailKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        selectShape(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        selectShape(totalShapes - 1);
      }
    },
    [handleStep, selectShape, totalShapes]
  );

  // Smooth mouse pointer drag for desktop rail while keeping native touch swipe untouched
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const rail = railRef.current;
    if (!rail) return;

    isPointerDownRef.current = true;
    wasDraggedRef.current = false;
    pointerStartXRef.current = e.clientX;
    scrollStartLeftRef.current = rail.scrollLeft;
    setIsDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    const rail = railRef.current;
    if (!rail) return;

    const dx = e.clientX - pointerStartXRef.current;
    if (Math.abs(dx) > 6) {
      wasDraggedRef.current = true;
    }
    rail.scrollLeft = scrollStartLeftRef.current - dx * 1.15;
  };

  const endPointerDrag = () => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    setIsDragging(false);
    // Reset dragged guard after click microtask
    window.setTimeout(() => {
      wasDraggedRef.current = false;
    }, 60);
  };

  const progressRatio = (activeIndex + 1) / totalShapes;

  return (
    <section
      ref={sectionRef}
      id={sectionId}
      aria-labelledby="find-your-shape-heading"
      className="relative scroll-mt-16 py-20 lg:py-28 border-b border-[#E4E0D5] overflow-x-clip transition-colors duration-500 ease-out"
      style={{ backgroundColor: activeShape.surfaceBg }}
    >
      {/* Subtle architectural colour atmosphere — static GPU-free radial wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          backgroundImage: `radial-gradient(ellipse 56% 52% at 86% 14%, ${activeShape.accentHex}16 0%, transparent 70%), radial-gradient(ellipse 42% 40% at 8% 86%, rgba(215, 245, 66, 0.22) 0%, transparent 66%)`,
        }}
      />

      <div className="relative max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Editorial Top Header */}
        <motion.div
          initial={isReduced ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 lg:pb-12 border-b border-[#151515]/10"
        >
          <div className="max-w-3xl">
            <p className="font-mono text-xs font-semibold tracking-[0.18em] uppercase text-[#151515]/75">
              SHAPES TRENDING NOW
            </p>
            <h2
              id="find-your-shape-heading"
              className="mt-3 font-display text-[clamp(2.6rem,6vw,5.25rem)] font-extrabold tracking-[-0.045em] leading-[0.92] text-[#151515] text-balance"
            >
              FIND YOUR{' '}
              <span className="text-[#3448F5]">SHAPE.</span>
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#52524E] max-w-xl leading-relaxed">
              Different shapes. Different personalities. Find the perspective that feels like you.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
            <p className="text-xs text-[#52524E] font-medium">
              Curated silhouette inspiration · Try in-store at Kengeri &amp; Mallathalli
            </p>
            <Link
              to="/quiz"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#151515] hover:text-[#3448F5] transition-colors whitespace-nowrap group"
            >
              <Compass className="w-4 h-4 text-[#3448F5]" />
              <span>Not sure which shape? Take the Vision Profile Quiz</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </motion.div>

        {/* Main Fashion-Editorial Split Stage */}
        <div className="mt-10 lg:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Featured Photorealistic Eyewear Stage (Left on Desktop, Top on Mobile) */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="group relative flex-1 rounded-2xl lg:rounded-3xl overflow-hidden bg-white border border-[#151515]/10 shadow-[0_24px_50px_-28px_rgba(21,21,21,0.22)] flex flex-col">
              {/* Featured Image Viewport with Lightweight Clip-Path / Opacity Mask Transition */}
              <div
                className="relative flex-1 min-h-[270px] sm:min-h-[380px] lg:min-h-[450px] overflow-hidden"
                style={{ backgroundColor: activeShape.cardStageBg }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeShape.id}
                    initial={
                      isReduced
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            scale: 1.035,
                            clipPath:
                              direction > 0
                                ? 'inset(0% 0% 0% 6%)'
                                : 'inset(0% 6% 0% 0%)',
                          }
                    }
                    animate={
                      isReduced
                        ? { opacity: 1 }
                        : {
                            opacity: 1,
                            scale: 1,
                            clipPath: 'inset(0% 0% 0% 0%)',
                          }
                    }
                    exit={
                      isReduced
                        ? { opacity: 0 }
                        : {
                            opacity: 0,
                            scale: 0.985,
                            clipPath:
                              direction > 0
                                ? 'inset(0% 6% 0% 0%)'
                                : 'inset(0% 0% 0% 6%)',
                          }
                    }
                    transition={{
                      duration: isReduced ? 0.12 : 0.34,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="absolute inset-0 will-change-transform"
                  >
                    <ResilientImage
                      src={activeShape.image}
                      alt={activeShape.alt}
                      fallbackTitle={activeShape.name}
                      accentHex={activeShape.accentHex}
                      priority={inViewport}
                      width={1200}
                      height={900}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Minimal Top-Left Shape Index Overlay */}
                <div className="pointer-events-none absolute top-4 left-4 sm:top-5 sm:left-5 flex items-center gap-2 bg-[#151515]/82 text-[#F8F6EF] px-3 py-1.5 rounded-lg">
                  <span className="font-mono text-xs font-bold text-[#D7F542] tabular-nums">
                    {activeShape.indexLabel}
                  </span>
                  <span className="text-[11px] text-white/50" aria-hidden="true">
                    /
                  </span>
                  <span className="font-mono text-xs text-white/80 tabular-nums">
                    {String(totalShapes).padStart(2, '0')}
                  </span>
                </div>
              </div>

              {/* Clean Editorial Caption Bar (Unobstructed Photography) */}
              <div className="px-5 sm:px-7 py-4 bg-white border-t border-[#151515]/8 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-[#52524E] min-w-0">
                  <span className="font-semibold text-[#151515] whitespace-nowrap">
                    {activeShape.name}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{activeShape.materialNote}</span>
                </div>
                <span className="font-mono text-[11px] text-[#52524E] whitespace-nowrap">
                  Style Inspiration
                </span>
              </div>
            </div>
          </div>

          {/* Active Shape Editorial Dossier & Store Trial CTA (Right Column) */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-white/82 rounded-2xl lg:rounded-3xl border border-[#151515]/10 p-6 sm:p-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeShape.id}
                initial={isReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={isReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{
                  duration: isReduced ? 0.1 : 0.24,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="space-y-6"
              >
                {/* Unboxed Editorial Metadata */}
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#52524E]">
                    <span className="font-mono font-bold text-[#3448F5] tabular-nums">
                      Shape {activeShape.indexLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeShape.tagline}</span>
                  </div>

                  <h3 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#151515]">
                    {activeShape.name}
                  </h3>

                  <p className="mt-3 text-sm sm:text-[15px] text-[#3F3F3B] leading-relaxed">
                    {activeShape.editorialSummary}
                  </p>
                </div>

                {/* Clean Segmented Editorial Switcher: Design Characteristics vs Styling Notes */}
                <div className="pt-5 border-t border-[#151515]/10">
                  <div
                    role="tablist"
                    aria-label="Shape detail views"
                    className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3F1EA]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'design'}
                      onClick={() => setActiveTab('design')}
                      className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        activeTab === 'design'
                          ? 'bg-[#151515] text-[#F8F6EF]'
                          : 'text-[#52524E] hover:text-[#151515]'
                      }`}
                    >
                      Design Characteristics
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'styling'}
                      onClick={() => setActiveTab('styling')}
                      className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        activeTab === 'styling'
                          ? 'bg-[#151515] text-[#F8F6EF]'
                          : 'text-[#52524E] hover:text-[#151515]'
                      }`}
                    >
                      Styling Suggestions
                    </button>
                  </div>

                  <ul className="mt-4 space-y-2.5 text-sm text-[#2A2A27]">
                    {(activeTab === 'design'
                      ? activeShape.characteristics
                      : activeShape.stylingSuggestions
                    ).map((point, idx) => (
                      <li
                        key={point}
                        className="flex items-start gap-3 leading-relaxed"
                      >
                        <span className="font-mono text-[11px] font-bold text-[#3448F5] pt-0.5 tabular-nums shrink-0">
                          0{idx + 1}
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="mt-4 text-[11px] text-[#52524E] leading-relaxed">
                    {activeTab === 'styling'
                      ? 'Style notes are subjective fashion guidance—our Bengaluru opticians help fine-tune bridge comfort and proportions in person.'
                      : 'Proportions vary by material and lens size. Experience multiple widths side by side during an in-store studio trial.'}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Interactive Action Footer */}
            <div className="mt-8 pt-6 border-t border-[#151515]/10 space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <MagneticButton
                  onClick={handleBookTrial}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 text-xs sm:text-sm font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Book an In-Store Frame Trial</span>
                </MagneticButton>

                <button
                  type="button"
                  onClick={handleExploreAnother}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3.5 text-xs font-bold text-[#151515] bg-[#F8F6EF] hover:bg-[#151515] hover:text-[#F8F6EF] border border-[#151515]/15 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Explore Another Shape</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-[#52524E]">
                  Preference saved for trial:{' '}
                  <strong className="text-[#151515]">{activeShape.name}</strong>
                </span>
                <Link
                  to="/quiz"
                  className="font-bold text-[#3448F5] hover:underline whitespace-nowrap"
                >
                  Not sure which shape?
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Horizontal Lookbook Gallery Controls & Progress Bar */}
        <div className="mt-10 lg:mt-12">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <span className="font-mono text-xs font-bold text-[#151515] tabular-nums whitespace-nowrap">
                {activeShape.indexLabel} / {String(totalShapes).padStart(2, '0')}
              </span>

              {/* Animated GPU-composited gallery progress indicator */}
              <div
                aria-hidden="true"
                className="relative h-1 flex-1 max-w-[260px] rounded-full bg-[#151515]/12 overflow-hidden"
              >
                <motion.div
                  className="h-full w-full origin-left bg-[#3448F5] rounded-full"
                  initial={false}
                  animate={{ scaleX: progressRatio }}
                  transition={
                    isReduced
                      ? { duration: 0.08 }
                      : { type: 'spring', stiffness: 320, damping: 32 }
                  }
                />
              </div>

              <span className="hidden sm:inline text-xs text-[#52524E] truncate">
                Drag, swipe, or use arrow keys to compare all 10 shapes
              </span>
            </div>

            {/* Minimal Magnetic Arrow Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {isFull ? (
                <>
                  <MagneticButton
                    onClick={() => handleStep(-1)}
                    aria-label="Previous eyewear shape"
                    className="w-11 h-11 rounded-xl bg-white/90 hover:bg-[#151515] text-[#151515] hover:text-[#F8F6EF] border border-[#151515]/12 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </MagneticButton>
                  <MagneticButton
                    onClick={() => handleStep(1)}
                    aria-label="Next eyewear shape"
                    className="w-11 h-11 rounded-xl bg-white/90 hover:bg-[#151515] text-[#151515] hover:text-[#F8F6EF] border border-[#151515]/12 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </MagneticButton>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    aria-label="Previous eyewear shape"
                    className="w-11 h-11 rounded-xl bg-white/90 active:scale-95 text-[#151515] border border-[#151515]/12 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    aria-label="Next eyewear shape"
                    className="w-11 h-11 rounded-xl bg-white/90 active:scale-95 text-[#151515] border border-[#151515]/12 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Draggable / Swipeable Horizontal Shape Rail */}
          <LayoutGroup id="spexsy-shape-lookbook">
            <div
              ref={railRef}
              role="listbox"
              aria-label="Select an eyewear frame shape"
              tabIndex={0}
              onKeyDown={handleRailKeyDown}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endPointerDrag}
              onPointerCancel={endPointerDrag}
              onPointerLeave={endPointerDrag}
              className={`flex gap-4 overflow-x-auto pt-1 pb-4 snap-x snap-mandatory no-scrollbar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded-2xl ${
                isDragging ? 'cursor-grabbing snap-none' : 'cursor-grab'
              }`}
              style={{ touchAction: 'pan-x pan-y' }}
            >
              {FRAME_SHAPES.map((shape, index) => (
                <div
                  key={shape.id}
                  ref={(el) => {
                    cardRefs.current[index] = el;
                  }}
                  className="shrink-0"
                >
                  <ShapeGalleryCard
                    shape={shape}
                    index={index}
                    isActive={index === activeIndex}
                    isReduced={isReduced}
                    onSelect={selectShape}
                    wasDraggedRef={wasDraggedRef}
                  />
                </div>
              ))}
            </div>
          </LayoutGroup>
        </div>
      </div>
    </section>
  );
}
