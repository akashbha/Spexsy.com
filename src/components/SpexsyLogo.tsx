import { memo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useMotionQuality } from '../hooks/useMotionQuality';

export type SpexsyLogoVariant = 'horizontal' | 'stacked' | 'icon' | 'wordmark';
export type SpexsyLogoTheme = 'light' | 'dark' | 'lime' | 'cobalt';
export type SpexsyLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface SpexsyLogoProps {
  variant?: SpexsyLogoVariant;
  theme?: SpexsyLogoTheme;
  size?: SpexsyLogoSize;
  animated?: boolean;
  interactive?: boolean;
  showTagline?: boolean;
  className?: string;
  ariaLabel?: string;
}

// Track initial visit entrance globally so the signature animation plays strictly once
let hasPlayedInitialEntrance = false;

const THEME_COLOR_MAP: Record<SpexsyLogoTheme, string> = {
  light: '#151515',
  dark: '#FFFFFF',
  lime: '#D7F542',
  cobalt: '#3448F5',
};

// Fixed height classes keep aspect ratio exact and prevent layout shift (CLS = 0)
const SIZE_HEIGHT_MAP: Record<SpexsyLogoVariant, Record<SpexsyLogoSize, string>> = {
  horizontal: {
    xs: 'h-4 sm:h-[18px]',
    sm: 'h-5 sm:h-6',
    md: 'h-6 sm:h-7',
    lg: 'h-9',
    xl: 'h-11 sm:h-12',
  },
  stacked: {
    xs: 'h-10',
    sm: 'h-12',
    md: 'h-16',
    lg: 'h-20',
    xl: 'h-24',
  },
  icon: {
    xs: 'h-3.5',
    sm: 'h-4',
    md: 'h-5',
    lg: 'h-7',
    xl: 'h-9',
  },
  wordmark: {
    xs: 'h-4',
    sm: 'h-5',
    md: 'h-6',
    lg: 'h-8',
    xl: 'h-12',
  },
};

// Official Geometric Vision X interlocking eyewear ribbons (viewBox 0 0 148 48, exact mirror around x=74)
const SYMBOL_RIBBON_LEFT =
  'M 47 4.5 L 9.5 4.5 L 3.5 10.5 L 22 43.5 L 57 43.5 L 96 4.5 L 87 4.5 L 53 38.5 L 25.5 38.5 L 11.5 13.3 L 13.8 11 L 53.5 11 Z';
const SYMBOL_RIBBON_RIGHT =
  'M 101 4.5 L 138.5 4.5 L 144.5 10.5 L 126 43.5 L 91 43.5 L 52 4.5 L 61 4.5 L 95 38.5 L 122.5 38.5 L 136.5 13.3 L 134.2 11 L 94.5 11 Z';

// Custom geometric SVG path wordmark: SPEXSY (viewBox 0 0 268 44, zero font dependency)
const WORDMARK_GLYPHS: { d: string; evenOdd?: boolean }[] = [
  // S
  {
    d: 'M 35 4 L 35 11 L 11 11 L 9 13 L 9 17.5 L 11 19 L 31 19 L 36 24 L 36 35 L 31 40 L 2 40 L 2 33 L 27 33 L 29 31 L 29 26.5 L 27 25 L 7 25 L 2 20 L 2 9 L 7 4 Z',
  },
  // P
  {
    d: 'M 48 4 L 76 4 L 82 10 L 82 22 L 76 28 L 55 28 L 55 40 L 48 40 Z M 55 11 L 55 21 L 73 21 L 75 19 L 75 13 L 73 11 Z',
    evenOdd: true,
  },
  // E
  {
    d: 'M 94 4 L 126 4 L 126 11 L 101 11 L 101 18.5 L 122 18.5 L 122 25.5 L 101 25.5 L 101 33 L 126 33 L 126 40 L 94 40 Z',
  },
  // X (2 intersecting diagonals echoing the Vision X symbol)
  { d: 'M 136 4 L 144.5 4 L 174 40 L 165.5 40 Z' },
  { d: 'M 165.5 4 L 174 4 L 144.5 40 L 136 40 Z' },
  // S
  {
    d: 'M 217 4 L 217 11 L 193 11 L 191 13 L 191 17.5 L 193 19 L 213 19 L 218 24 L 218 35 L 213 40 L 184 40 L 184 33 L 209 33 L 211 31 L 211 26.5 L 209 25 L 189 25 L 184 20 L 184 9 L 189 4 Z',
  },
  // Y
  {
    d: 'M 228 4 L 236.5 4 L 247 18.5 L 257.5 4 L 266 4 L 250.5 24.5 L 250.5 40 L 243.5 40 L 243.5 24.5 Z',
  },
];

const EASE_OPTICAL: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const SpexsyLogo = memo(function SpexsyLogo({
  variant = 'horizontal',
  theme = 'light',
  size = 'md',
  animated = false,
  interactive = false,
  showTagline = false,
  className = '',
  ariaLabel = 'SPEXSY — Beyond Vision',
}: SpexsyLogoProps) {
  const { isReduced } = useMotionQuality();
  const color = THEME_COLOR_MAP[theme];
  const heightClass = SIZE_HEIGHT_MAP[variant][size];

  // Decide once on mount whether this instance plays the signature initial entrance
  const shouldPlayEntranceRef = useRef(
    Boolean(animated && !isReduced && !hasPlayedInitialEntrance)
  );
  const shouldPlayEntrance = shouldPlayEntranceRef.current;

  useEffect(() => {
    if (shouldPlayEntranceRef.current) {
      hasPlayedInitialEntrance = true;
    }
  }, []);

  const viewBox =
    variant === 'horizontal'
      ? '0 0 436 48'
      : variant === 'stacked'
        ? '0 0 268 114'
        : variant === 'icon'
          ? '0 0 148 48'
          : '0 0 268 44';

  const wordmarkTransform =
    variant === 'horizontal'
      ? 'translate(166 2)'
      : variant === 'stacked'
        ? 'translate(0 68)'
        : undefined;

  const symbolTransform =
    variant === 'stacked' ? 'translate(45 0) scale(1.2)' : undefined;

  const showSymbol = variant !== 'wordmark';
  const showWordmark = variant !== 'icon';
  const allowHoverMicroMotion = interactive && !isReduced;

  return (
    <span
      className={`inline-flex flex-col items-start select-none ${
        allowHoverMicroMotion ? 'spexsy-logo-interactive' : ''
      } ${className}`}
    >
      <svg
        viewBox={viewBox}
        fill="none"
        role="img"
        aria-label={ariaLabel}
        className={`${heightClass} w-auto block shrink-0 overflow-visible`}
      >
        {/* 1. Interlocking Geometric Vision X Eyewear Ribbons */}
        {showSymbol && (
          <g transform={symbolTransform} fill={color}>
            {shouldPlayEntrance ? (
              <>
                <motion.path
                  d={SYMBOL_RIBBON_LEFT}
                  className="spexsy-lens-left"
                  initial={{ x: -8, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.38, delay: 0, ease: EASE_OPTICAL }}
                />
                <motion.path
                  d={SYMBOL_RIBBON_RIGHT}
                  className="spexsy-lens-right"
                  initial={{ x: 8, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.38, delay: 0.08, ease: EASE_OPTICAL }}
                />
              </>
            ) : (
              <>
                <path d={SYMBOL_RIBBON_LEFT} className="spexsy-lens-left" />
                <path d={SYMBOL_RIBBON_RIGHT} className="spexsy-lens-right" />
              </>
            )}
          </g>
        )}

        {/* 2. Custom Geometric SVG Path Wordmark: SPEXSY */}
        {showWordmark && (
          <g fill={color} transform={wordmarkTransform}>
            {shouldPlayEntrance ? (
              <motion.g
                initial={{
                  opacity: 0,
                  x: variant === 'horizontal' ? -6 : 0,
                  y: variant === 'stacked' ? 4 : 0,
                }}
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.34, delay: 0.36, ease: EASE_OPTICAL }}
              >
                {WORDMARK_GLYPHS.map((glyph, idx) => (
                  <path
                    key={idx}
                    d={glyph.d}
                    fillRule={glyph.evenOdd ? 'evenodd' : undefined}
                  />
                ))}
              </motion.g>
            ) : (
              WORDMARK_GLYPHS.map((glyph, idx) => (
                <path
                  key={idx}
                  d={glyph.d}
                  fillRule={glyph.evenOdd ? 'evenodd' : undefined}
                />
              ))
            )}
          </g>
        )}
      </svg>

      {showTagline && (
        <span
          className="mt-1.5 font-mono text-[9px] sm:text-[10px] font-semibold tracking-[0.28em] uppercase"
          style={{ color }}
        >
          BEYOND VISION
        </span>
      )}
    </span>
  );
});
