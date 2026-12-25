import { ReactNode, RefObject, useEffect, useState } from 'react';
import {
  useDocumentVisible,
  useInViewport,
  useMotionQuality,
} from '../../hooks/useMotionQuality';

interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
}

export interface HeroMotionState {
  isReduced: boolean;
  inView: boolean;
  docVisible: boolean;
  canPlayVideo: boolean;
  introSettled: boolean;
}

interface HeroMotionControllerProps {
  sectionRef: RefObject<HTMLElement | null>;
  children: (state: HeroMotionState) => ReactNode;
}

function checkCanStreamVideo(isReduced: boolean): boolean {
  if (typeof navigator === 'undefined' || isReduced) return false;
  const conn = (navigator as Navigator & { connection?: NetworkConnectionLike }).connection;
  if (conn?.saveData) return false;
  const eff = conn?.effectiveType;
  if (eff === 'slow-2g' || eff === '2g') return false;
  return true;
}

/**
 * Coordinates reduced-motion, viewport intersection, tab visibility,
 * initial entrance settle timer, and network-aware video eligibility.
 */
export function HeroMotionController({
  sectionRef,
  children,
}: HeroMotionControllerProps) {
  const { isReduced } = useMotionQuality();
  const inView = useInViewport(sectionRef, '0px', true);
  const docVisible = useDocumentVisible();
  const [introSettled, setIntroSettled] = useState(false);
  const [canPlayVideo, setCanPlayVideo] = useState<boolean>(() =>
    checkCanStreamVideo(isReduced)
  );

  useEffect(() => {
    const id = window.setTimeout(() => setIntroSettled(true), 900);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    setCanPlayVideo(checkCanStreamVideo(isReduced));
    const conn = (navigator as Navigator & { connection?: NetworkConnectionLike }).connection;
    const onChange = () => setCanPlayVideo(checkCanStreamVideo(isReduced));
    conn?.addEventListener?.('change', onChange);
    return () => conn?.removeEventListener?.('change', onChange);
  }, [isReduced]);

  return (
    <>
      {children({
        isReduced,
        inView,
        docVisible,
        canPlayVideo,
        introSettled,
      })}
    </>
  );
}
