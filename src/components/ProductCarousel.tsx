import {
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useMotionQuality } from '../hooks/useMotionQuality';

interface ProgressIndicatorProps {
  progressPct: number;
  currentIndex: number;
  totalItems: number;
  tone?: 'light' | 'dark' | 'lavender';
  viewAllTo?: string;
  viewAllLabel?: string;
}

export function ProgressIndicator({
  progressPct,
  currentIndex,
  totalItems,
  tone = 'light',
  viewAllTo,
  viewAllLabel = 'View All',
}: ProgressIndicatorProps) {
  const isDark = tone === 'dark';
  const clampedPct = Math.max(8, Math.min(100, Math.round(progressPct)));
  const currentLabel = String(Math.min(totalItems, Math.max(1, currentIndex + 1))).padStart(2, '0');
  const totalLabel = String(totalItems).padStart(2, '0');

  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex items-center gap-3 flex-1 min-w-[160px] max-w-md">
        <span
          className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
            isDark ? 'text-[#D7F542]' : 'text-[#151515]'
          }`}
          aria-live="polite"
        >
          {currentLabel} / {totalLabel}
        </span>
        <div
          className={`h-1.5 flex-1 rounded-full overflow-hidden ${
            isDark ? 'bg-white/15' : 'bg-[#151515]/12'
          }`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedPct}
          aria-label="Carousel scroll progress"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isDark ? 'bg-[#D7F542]' : 'bg-[#3448F5]'
            }`}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>

      {viewAllTo && (
        <Link
          to={viewAllTo}
          className={`inline-flex items-center gap-1.5 min-h-[44px] text-xs sm:text-sm font-bold underline-offset-4 hover:underline transition-colors group ${
            isDark ? 'text-[#D7F542] hover:text-white' : 'text-[#151515] hover:text-[#3448F5]'
          }`}
        >
          <span>{viewAllLabel}</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}

export function PeekCard({
  children,
  density = 'standard',
  className = '',
}: {
  children: ReactNode;
  density?: 'standard' | 'editorial';
  className?: string;
}) {
  return (
    <div
      className={`${
        density === 'editorial' ? 'sx-peek-card-editorial' : 'sx-peek-card'
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface ProductCarouselProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  getKey: (item: T, index: number) => string;
  ariaLabel: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  viewAllTo?: string;
  viewAllLabel?: string;
  density?: 'standard' | 'editorial';
  tone?: 'light' | 'dark' | 'lavender';
  headerAction?: ReactNode;
  showControls?: boolean;
}

export function ProductCarousel<T>({
  items,
  renderItem,
  getKey,
  ariaLabel,
  eyebrow,
  title,
  description,
  viewAllTo,
  viewAllLabel = 'View All',
  density = 'standard',
  tone = 'light',
  headerAction,
  showControls = true,
}: ProductCarouselProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const { isReduced } = useMotionQuality();
  const isDark = tone === 'dark';

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(items.length > 1);
  const [activeIdx, setActiveIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(items.length <= 1 ? 100 : 25);
  const [isDragging, setIsDragging] = useState(false);

  const pointerDownRef = useRef(false);
  const dragStartXRef = useRef(0);
  const scrollStartRef = useRef(0);
  const draggedRef = useRef(false);

  const syncMetrics = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const left = el.scrollLeft;

    setCanPrev(left > 6);
    setCanNext(maxScroll > 6 && left < maxScroll - 6);

    if (maxScroll <= 2) {
      setProgressPct(100);
      setActiveIdx(0);
      return;
    }

    const ratio = left / maxScroll;
    const visibleFraction = el.clientWidth / el.scrollWidth;
    const pct = visibleFraction * 100 + ratio * (1 - visibleFraction) * 100;
    setProgressPct(pct);

    const children = Array.from(el.children) as HTMLElement[];
    if (children.length > 0) {
      let closestIdx = 0;
      let minDist = Infinity;
      for (let i = 0; i < children.length; i++) {
        const dist = Math.abs(children[i].offsetLeft - left);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      }
      setActiveIdx(closestIdx);
    }
  }, []);

  useEffect(() => {
    syncMetrics();
    const el = trackRef.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncMetrics) : null;
    ro?.observe(el);
    window.addEventListener('resize', syncMetrics, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncMetrics);
    };
  }, [items.length, syncMetrics]);

  const scrollByStep = useCallback(
    (dir: -1 | 1) => {
      const el = trackRef.current;
      if (!el) return;
      const firstCard = el.firstElementChild as HTMLElement | null;
      const gap = parseFloat(getComputedStyle(el).columnGap || '20') || 20;
      const cardStep = firstCard ? firstCard.offsetWidth + gap : el.clientWidth * 0.75;
      el.scrollBy({
        left: dir * cardStep,
        behavior: isReduced ? 'auto' : 'smooth',
      });
    },
    [isReduced]
  );

  const scrollToIndex = useCallback(
    (idx: number) => {
      const el = trackRef.current;
      if (!el) return;
      const target = el.children[idx] as HTMLElement | undefined;
      if (!target) return;
      el.scrollTo({
        left: target.offsetLeft,
        behavior: isReduced ? 'auto' : 'smooth',
      });
    },
    [isReduced]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollByStep(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollByStep(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      scrollToIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      scrollToIndex(Math.max(0, items.length - 1));
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select')) return;
    const el = trackRef.current;
    if (!el) return;
    pointerDownRef.current = true;
    draggedRef.current = false;
    dragStartXRef.current = e.clientX;
    scrollStartRef.current = el.scrollLeft;
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    const el = trackRef.current;
    if (!el) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 6 && !draggedRef.current) {
      draggedRef.current = true;
      setIsDragging(true);
    }
    if (draggedRef.current) {
      el.scrollLeft = scrollStartRef.current - dx;
    }
  };

  const handlePointerUp = () => {
    pointerDownRef.current = false;
    if (isDragging) {
      setIsDragging(false);
      window.setTimeout(() => {
        draggedRef.current = false;
      }, 60);
    }
  };

  const handleClickCapture = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (draggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  if (items.length === 0) return null;

  return (
    <div className="min-w-0 w-full">
      {(eyebrow || title || showControls || headerAction) && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            {eyebrow && (
              <p
                className={`font-mono text-xs font-semibold uppercase tracking-[0.08em] ${
                  isDark ? 'text-[#D7F542]' : tone === 'lavender' ? 'text-[#2837C4]' : 'text-[#3448F5]'
                }`}
              >
                {eyebrow}
              </p>
            )}
            {title && (
              <h2
                className={`mt-2 font-display text-[clamp(1.65rem,3.4vw,3rem)] font-bold tracking-tight leading-[1.05] text-balance ${
                  isDark ? 'text-[#F8F6EF]' : 'text-[#151515]'
                }`}
              >
                {title}
              </h2>
            )}
            {description && (
              <p
                className={`mt-2.5 text-sm sm:text-base leading-relaxed ${
                  isDark ? 'text-white/75' : 'text-[#52524E]'
                }`}
              >
                {description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerAction}
            {showControls && items.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollByStep(-1)}
                  disabled={!canPrev}
                  aria-label={`Previous in ${ariaLabel}`}
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed group ${
                    isDark
                      ? 'bg-white/5 border-white/20 text-[#F8F6EF] hover:border-[#D7F542] hover:text-[#D7F542]'
                      : 'bg-white border-[#E4E0D5] text-[#151515] hover:border-[#151515]'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByStep(1)}
                  disabled={!canNext}
                  aria-label={`Next in ${ariaLabel}`}
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed group ${
                    isDark
                      ? 'bg-white/5 border-white/20 text-[#F8F6EF] hover:border-[#D7F542] hover:text-[#D7F542]'
                      : 'bg-white border-[#E4E0D5] text-[#151515] hover:border-[#151515]'
                  }`}
                >
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Carousel Viewport with subtle right closure edge fade when more cards remain */}
      <div className="relative">
        <div
          ref={trackRef}
          role="region"
          aria-roledescription="carousel"
          aria-label={ariaLabel}
          tabIndex={0}
          onScroll={syncMetrics}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClickCapture={handleClickCapture}
          className={`sx-peek-track no-scrollbar focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] focus-visible:ring-offset-4 rounded-xl ${
            isDragging ? 'is-dragging' : ''
          }`}
        >
          {items.map((item, index) => (
            <PeekCard key={getKey(item, index)} density={density}>
              {renderItem(item, index)}
            </PeekCard>
          ))}
        </div>

        {/* Subtle Law-of-Closure edge hint on right when overflow remains */}
        {canNext && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 bottom-3 w-8 sm:w-12"
            style={{
              background: isDark
                ? 'linear-gradient(to left, rgba(21,21,21,0.55), transparent)'
                : 'linear-gradient(to left, rgba(248,246,239,0.55), transparent)',
            }}
          />
        )}
      </div>

      {items.length > 1 && (
        <ProgressIndicator
          progressPct={progressPct}
          currentIndex={activeIdx}
          totalItems={items.length}
          tone={tone}
          viewAllTo={viewAllTo}
          viewAllLabel={viewAllLabel}
        />
      )}
    </div>
  );
}
