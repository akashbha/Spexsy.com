import { useRef, useState } from 'react';
import {
  useDocumentVisible,
  useInViewport,
  useMotionQuality,
} from '../hooks/useMotionQuality';

function SilhouetteMark({ variant }: { variant: 'geo' | 'round' | 'cat' }) {
  return (
    <svg
      viewBox="0 0 96 42"
      className="w-16 sm:w-24 h-8 sm:h-10 shrink-0 mx-4 sm:mx-6"
      aria-hidden="true"
    >
      {variant === 'geo' && (
        <>
          <path
            d="M 8 12 L 24 8 L 40 12 L 42 26 L 34 34 L 14 34 L 6 24 Z"
            fill="#D7F542"
            stroke="#151515"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M 56 12 L 72 8 L 88 12 L 90 24 L 82 34 L 62 34 L 54 26 Z"
            fill="#D7F542"
            stroke="#151515"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M 41 18 Q 48 14 55 18" fill="none" stroke="#151515" strokeWidth="2.8" />
        </>
      )}
      {variant === 'round' && (
        <>
          <circle cx="25" cy="21" r="14" fill="#DCD2FF" stroke="#151515" strokeWidth="2.6" />
          <circle cx="71" cy="21" r="14" fill="#DCD2FF" stroke="#151515" strokeWidth="2.6" />
          <path d="M 39 19 Q 48 14 57 19" fill="none" stroke="#151515" strokeWidth="2.6" />
        </>
      )}
      {variant === 'cat' && (
        <>
          <path
            d="M 6 10 Q 24 12 40 18 Q 40 32 28 35 Q 12 34 8 22 Z"
            fill="#FF794A"
            stroke="#151515"
            strokeWidth="2.8"
          />
          <path
            d="M 90 10 Q 72 12 56 18 Q 56 32 68 35 Q 84 34 88 22 Z"
            fill="#FF794A"
            stroke="#151515"
            strokeWidth="2.8"
          />
          <path d="M 40 20 Q 48 16 56 20" fill="none" stroke="#151515" strokeWidth="2.8" />
        </>
      )}
    </svg>
  );
}

const PHRASE_UNITS = [0, 1, 2, 3];

export function BrandStatementMarquee() {
  const containerRef = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState(false);
  const { isReduced } = useMotionQuality();
  const inView = useInViewport(containerRef, '120px 0px', false);
  const docVisible = useDocumentVisible();

  const shouldAnimate = !isReduced && inView && docVisible && !hovered;

  return (
    <section
      id="statement-marquee"
      ref={containerRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label="SPEXSY Brand Statement"
      className="py-6 sm:py-9 bg-[#D7F542] border-y border-[#151515]/15 overflow-hidden select-none"
    >
      <div
        className={`flex items-center w-max ${
          isReduced
            ? ''
            : `spexsy-marquee-track ${shouldAnimate ? '' : 'spexsy-marquee-paused'}`
        }`}
      >
        {PHRASE_UNITS.map((unit) => (
          <div key={unit} className="flex items-center shrink-0">
            <span className="font-display font-extrabold tracking-tight text-4xl sm:text-6xl lg:text-7xl text-[#151515]">
              SEE CLEAR.
            </span>
            <SilhouetteMark variant="geo" />
            <span className="font-display font-extrabold tracking-tight text-4xl sm:text-6xl lg:text-7xl text-stroke-ink">
              LOOK BOLD.
            </span>
            <SilhouetteMark variant="cat" />
            <span className="font-display font-extrabold tracking-tight text-4xl sm:text-6xl lg:text-7xl text-[#151515]">
              LIVE DIFFERENT.
            </span>
            <SilhouetteMark variant="round" />
            <span className="font-display font-extrabold tracking-tight text-4xl sm:text-6xl lg:text-7xl text-[#3448F5] mr-6">
              SPEXSY.
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
