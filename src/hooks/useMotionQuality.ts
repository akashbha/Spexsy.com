import { RefObject, useEffect, useState } from 'react';

export type MotionQuality = 'full' | 'balanced' | 'reduced';

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

function resolveMotionQuality(): MotionQuality {
  if (typeof window === 'undefined') return 'balanced';

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return 'reduced';
  }

  const nav = navigator as NavigatorWithHints;
  const saveData = Boolean(nav.connection?.saveData);
  const lowCores =
    typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
  const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
  const smallViewport = window.innerWidth < 768;

  if (saveData || lowCores || lowMemory || smallViewport) {
    return 'balanced';
  }

  return 'full';
}

/**
 * Adaptive 3-tier motion quality system:
 * - 'reduced': honours prefers-reduced-motion (minimal transitions, no loops)
 * - 'balanced': mobile / lower-power devices (crisp GPU transitions, no heavy blur/parallax)
 * - 'full': desktop/laptop hardware (full 3D perspective, magnetic hover, editorial motion)
 */
export function useMotionQuality() {
  const [quality, setQuality] = useState<MotionQuality>(() => resolveMotionQuality());

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let resizeTimer: number | undefined;

    const update = () => setQuality(resolveMotionQuality());
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(update, 180);
    };

    media.addEventListener('change', update);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      media.removeEventListener('change', update);
      window.removeEventListener('resize', handleResize);
      window.clearTimeout(resizeTimer);
    };
  }, []);

  return {
    quality,
    isReduced: quality === 'reduced',
    isBalanced: quality === 'balanced',
    isFull: quality === 'full',
  };
}

/**
 * Tracks browser tab visibility so background timers and continuous animations
 * pause automatically when the user switches tabs.
 */
export function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );

  useEffect(() => {
    const onVisibilityChange = () => {
      setVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  return visible;
}

/**
 * Tracks whether a section is near or inside the viewport via IntersectionObserver
 * so off-screen animations and timers pause cleanly.
 */
export function useInViewport(
  ref: RefObject<Element | null>,
  rootMargin = '120px 0px',
  initialValue = true
): boolean {
  const [inView, setInView] = useState<boolean>(initialValue);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return inView;
}

/**
 * Debounces rapidly changing values (e.g. live search inputs) to avoid
 * synchronous list-filtering churn on every keystroke.
 */
export function useDebouncedValue<T>(value: T, delayMs = 150): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
