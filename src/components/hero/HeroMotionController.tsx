import { ReactNode, useEffect, useRef } from 'react';
import {
  useDocumentVisible,
  useInViewport,
  useMotionQuality,
} from '../../hooks/useMotionQuality';

interface HeroMotionControllerProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  isTransitioning: boolean;
  children: (ctx: {
    parallaxRef: React.RefObject<HTMLDivElement | null>;
    shouldPauseFloat: boolean;
    isReduced: boolean;
  }) => ReactNode;
}

/**
 * Coordinates IntersectionObserver viewport pause, tab-visibility pause,
 * reduced-motion gating, and zero-rerender rAF CSS-variable mouse parallax.
 */
export function HeroMotionController({
  sectionRef,
  isTransitioning,
  children,
}: HeroMotionControllerProps) {
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewport(sectionRef, '120px 0px', true);
  const docVisible = useDocumentVisible();
  const { isReduced, isFull } = useMotionQuality();

  const shouldPauseFloat =
    isReduced || !isFull || !inView || !docVisible || isTransitioning;

  useEffect(() => {
    const section = sectionRef.current;
    const targetEl = parallaxRef.current;
    if (!section || !targetEl) return;

    const resetVars = () => {
      targetEl.style.setProperty('--hero-px', '0px');
      targetEl.style.setProperty('--hero-py', '0px');
      targetEl.style.setProperty('--hero-pr', '0deg');
    };

    if (
      isReduced ||
      !isFull ||
      !inView ||
      !docVisible ||
      typeof window === 'undefined' ||
      window.innerWidth < 1024 ||
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      resetVars();
      return;
    }

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let targetR = 0;
    let curX = 0;
    let curY = 0;
    let curR = 0;

    const tick = () => {
      curX += (targetX - curX) * 0.12;
      curY += (targetY - curY) * 0.12;
      curR += (targetR - curR) * 0.12;

      targetEl.style.setProperty('--hero-px', `${curX.toFixed(2)}px`);
      targetEl.style.setProperty('--hero-py', `${curY.toFixed(2)}px`);
      targetEl.style.setProperty('--hero-pr', `${curR.toFixed(3)}deg`);

      if (
        Math.abs(targetX - curX) > 0.04 ||
        Math.abs(targetY - curY) > 0.04 ||
        Math.abs(targetR - curR) > 0.004
      ) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const startLoop = () => {
      if (!rafId) rafId = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = section.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      // Strict limits: max ±8px horizontal, ±5px vertical, ±0.5deg rotation
      targetX = Math.max(-8, Math.min(8, nx * 16));
      targetY = Math.max(-5, Math.min(5, ny * 10));
      targetR = Math.max(-0.5, Math.min(0.5, nx * 1.0));
      startLoop();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      targetR = 0;
      startLoop();
    };

    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
      resetVars();
    };
  }, [sectionRef, isReduced, isFull, inView, docVisible]);

  return <>{children({ parallaxRef, shouldPauseFloat, isReduced })}</>;
}
