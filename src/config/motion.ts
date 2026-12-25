import type { Transition } from 'motion/react';

/**
 * SPEXSY unified editorial motion language.
 * Shared across Motion Primitives-inspired components, Kokonut UI
 * micro-interactions, and directional transition panels.
 */
export const SPEXSY_EASE: readonly [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPEXSY_TIMING = {
  micro: 0.14,
  button: 0.18,
  dropdown: 0.22,
  accordion: 0.26,
  panel: 0.32,
  cardHover: 0.24,
  sectionReveal: 0.45,
} as const;

export const SPEXSY_TRANSITIONS = {
  micro: { duration: SPEXSY_TIMING.micro, ease: SPEXSY_EASE } satisfies Transition,
  button: { duration: SPEXSY_TIMING.button, ease: SPEXSY_EASE } satisfies Transition,
  dropdown: { duration: SPEXSY_TIMING.dropdown, ease: SPEXSY_EASE } satisfies Transition,
  accordion: { duration: SPEXSY_TIMING.accordion, ease: SPEXSY_EASE } satisfies Transition,
  panel: { duration: SPEXSY_TIMING.panel, ease: SPEXSY_EASE } satisfies Transition,
  tabPill: { type: 'spring', stiffness: 460, damping: 36, mass: 0.85 } satisfies Transition,
  reduced: { duration: 0.01 } satisfies Transition,
} as const;

/**
 * Directional slide transition variants used in multi-step flows
 * (FrameFinderWidget, VisionQuizPage, booking/search step transitions).
 */
export const directionalStepVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 20 : -20,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -20 : 20,
  }),
};
