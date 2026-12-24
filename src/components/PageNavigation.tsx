import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { usePanel } from './Panel';

export function useBack() {
  const { pathname: p, search } = useLocation(),
    navigate = useNavigate();
  const fallback =
    p.startsWith('/product/') || (p === '/shop' && !!new URLSearchParams(search).get('collection'))
      ? '/shop'
      : p.startsWith('/learn/')
        ? '/learn'
        : p.startsWith('/stores/')
          ? '/stores'
          : '/';
  return () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback, { replace: true }));
}

export function CompactTitle({ compact }: { compact: boolean }) {
  const { pathname: p, search } = useLocation();
  const { open } = usePanel();
  const back = useBack();
  const [title, setTitle] = useState('');
  const progress = useRef<HTMLDivElement>(null);
  const article = p.startsWith('/learn/');
  useEffect(() => {
    setTitle('');
    if (['/', '/book', '/dashboard', '/admin'].includes(p)) return;
    const main = document.querySelector('main')!;
    let heading: HTMLElement | null = null;
    function update() {
      const next = main.querySelector('h1');
      if (next !== heading) {
        observer.disconnect();
        heading = next;
        if (next) observer.observe(next);
      }
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.target !== heading) return;
        const past = entry.boundingClientRect.bottom < 75;
        heading?.classList.toggle('sx-past', past);
        setTitle(past ? heading?.textContent?.trim() || '' : '');
      },
      { rootMargin: '-72px 0px 0px' },
    );
    const changes = new MutationObserver(update);
    changes.observe(main, { subtree: true, childList: true });
    update();
    let distance = 1;
    const resize = article
      ? new ResizeObserver(() => {
          distance = Math.max(1, main.offsetHeight - innerHeight);
          read();
        })
      : null;
    resize?.observe(main);
    function read() {
      if (progress.current)
        progress.current.style.transform =
          'scaleX(' + Math.max(0, Math.min(1, scrollY / distance)) + ')';
    }
    if (article) {
      read();
      window.addEventListener('scroll', read, { passive: true });
    }
    return () => {
      observer.disconnect();
      changes.disconnect();
      resize?.disconnect();
      heading?.classList.remove('sx-past');
      window.removeEventListener('scroll', read);
    };
  }, [p, search, article]);
  return (
    <>
      {compact && title && (
        <div className="sx-title">
          <button className="sx-icon" aria-label="Go back" onClick={back}>
            <ArrowLeft />
          </button>
          <strong aria-hidden="true">{title}</strong>
          {p === '/shop' && (
            <button onClick={() => open('filters')}>
              <SlidersHorizontal size={16} /> Filters
            </button>
          )}
          {p.startsWith('/stores') && <button onClick={() => open('Store')}>Stores</button>}
        </div>
      )}
      {article && <div className="sx-progress" ref={progress} />}
    </>
  );
}

// Only editorial text and unoccupied detail-page space participate. Leave both edges to the OS.
export function useDetailSwipe() {
  const { pathname, search } = useLocation();
  const back = useBack();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (
      !/^\/(product|learn|stores)\//.test(pathname) &&
      !(pathname === '/shop' && search.includes('collection='))
    )
      return;
    const area = document.querySelector('main')!;
    let x = 0,
      y = 0,
      start = 0,
      dx = 0,
      tracking = false,
      locked = false;
    function reset() {
      tracking = locked = false;
      dx = 0;
      area.style.removeProperty('transition');
      area.style.removeProperty('transform');
    }
    function begin(e: TouchEvent) {
      reset();
      const target = e.target as Element;
      const t = e.touches[0];
      if (
        innerWidth > 1024 ||
        e.touches.length !== 1 ||
        t.clientX < 38 ||
        t.clientX > innerWidth * 0.55 ||
        area.querySelector('form,[contenteditable]') ||
        target.closest(
          'a,button,input,select,textarea,video,iframe,canvas,svg,img,dialog,[role],.sx-tabs,[class*="overflow-x-auto"],[class*="overflow-x-scroll"],[class*="aspect-"],[class*="sticky"]',
        )
      )
        return;
      x = t.clientX;
      y = t.clientY;
      start = performance.now();
      tracking = true;
    }
    function move(e: TouchEvent) {
      if (!tracking) return;
      if (e.touches.length !== 1) return reset();
      const t = e.touches[0],
        delta = t.clientX - x;
      if (!locked) {
        if (Math.hypot(delta, t.clientY - y) < 12) return;
        if (delta < 1.7 * Math.abs(t.clientY - y)) return reset();
        locked = true;
      }
      dx = Math.max(0, delta);
      if (!reduced) {
        area.style.transition = 'none';
        area.style.transform = 'translateX(' + dx * 0.75 + 'px)';
      }
    }
    function end() {
      const go =
        locked && (dx > innerWidth * 0.32 || (dx > 65 && dx / (performance.now() - start) > 0.55));
      reset();
      if (go) back();
    }
    area.addEventListener('touchstart', begin, { passive: true });
    area.addEventListener('touchmove', move, { passive: true });
    area.addEventListener('touchcancel', reset);
    area.addEventListener('touchend', end);
    return () => {
      reset();
      area.removeEventListener('touchstart', begin);
      area.removeEventListener('touchmove', move);
      area.removeEventListener('touchcancel', reset);
      area.removeEventListener('touchend', end);
    };
  }, [pathname, search, reduced]);
}

export function SwipeTabs({
  label,
  items,
  index,
  select,
}: {
  label: string;
  items: string[];
  index: number;
  select: (index: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const origin = useRef<number[]>([]);
  const skip = useRef(false);
  useEffect(() => {
    const row = ref.current!,
      item = row.children[index] as HTMLElement;
    if (!item) return;
    function reveal() {
      const width = row.clientWidth;
      if (!width) return;
      const visible = Math.max(1, Math.floor((width + 1) / item.offsetWidth));
      const left =
        row.scrollWidth > width + 1
          ? Math.max(0, index - Math.floor(visible / 2)) * item.offsetWidth
          : 0;
      row.scrollTo({ left, behavior: reduced ? 'instant' : 'smooth' });
    }
    const resize = new ResizeObserver(reveal);
    resize.observe(row);
    reveal();
    return () => resize.disconnect();
  }, [index, reduced]);
  function change(i: number, focus = false) {
    if (i < 0 || i >= items.length) return;
    select(i);
    if (focus) (ref.current?.children[i] as HTMLElement)?.focus({ preventScroll: true });
  }
  return (
    <div className="sx-tabs" role="group" aria-label={label}>
      <button
        type="button"
        disabled={!index}
        onClick={() => change(index - 1)}
        aria-label={'Previous ' + label}
      >
        <ChevronLeft />
      </button>
      <div
        ref={ref}
        onKeyDown={(e) => {
          const i = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[
            e.key
          ];
          if (i !== undefined) {
            e.preventDefault();
            change(i, true);
          }
        }}
        onTouchStart={(e) => {
          skip.current = false;
          const t = e.touches[0];
          origin.current =
            e.touches.length === 1 && t.clientX > 28 && t.clientX < innerWidth - 28
              ? [t.clientX, t.clientY]
              : [];
        }}
        onTouchMove={(e) => {
          if (!origin.current.length) return;
          const t = e.touches[0],
            dy = Math.abs(t.clientY - origin.current[1]);
          if (e.touches.length > 1 || dy > Math.max(10, Math.abs(t.clientX - origin.current[0]) * 0.6))
            origin.current = [];
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - origin.current[0];
          if (Math.abs(dx) > 38) {
            skip.current = true;
            change(index + (dx < 0 ? 1 : -1));
          }
          origin.current = [];
        }}
        onClickCapture={(e) => {
          if (skip.current && e.detail) {
            e.stopPropagation();
            skip.current = false;
          }
        }}
      >
        {items.map((name, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={i === index}
            tabIndex={i === index ? 0 : -1}
            onClick={() => change(i)}
          >
            {i === index && (
              <motion.span
                layoutId={'tab-' + label}
                transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              />
            )}
            {name}
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={index === items.length - 1}
        onClick={() => change(index + 1)}
        aria-label={'Next ' + label}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
