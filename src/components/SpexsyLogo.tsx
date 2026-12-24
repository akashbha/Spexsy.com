import { memo, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useMotionQuality } from '../hooks/useMotionQuality';

export type SpexsyLogoVariant =
  | 'full'
  | 'symbol'
  | 'horizontal'
  | 'stacked'
  | 'icon'
  | 'wordmark';

export type SpexsyLogoTheme = 'light' | 'dark' | 'auto' | 'lime' | 'cobalt';

export type SpexsyLogoSize =
  | 'header'
  | 'mobile'
  | 'footer'
  | 'loader'
  | 'custom'
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl';

export interface SpexsyLogoProps {
  variant?: SpexsyLogoVariant;
  theme?: SpexsyLogoTheme;
  size?: SpexsyLogoSize;
  animated?: boolean;
  trigger?: 'mount' | 'inView';
  interactive?: boolean;
  scrolled?: boolean;
  showTagline?: boolean;
  className?: string;
  ariaLabel?: string;
}

const SESSION_REVEAL_KEY = 'spexsy_brand_reveal_v1';
let hasPlayedSessionRevealMem = false;

type ThemeColors = {
  ink: string;
  cobalt: string;
  lime: string;
  tagline: string;
};

const THEME_COLORS: Record<SpexsyLogoTheme, ThemeColors> = {
  light: {
    ink: '#151515',
    cobalt: '#2438F5',
    lime: '#D7F542',
    tagline: '#151515',
  },
  dark: {
    ink: '#F8F6EF',
    cobalt: '#3448F5',
    lime: '#D7F542',
    tagline: '#F8F6EF',
  },
  auto: {
    ink: 'currentColor',
    cobalt: '#3448F5',
    lime: '#D7F542',
    tagline: 'currentColor',
  },
  lime: {
    ink: '#F8F6EF',
    cobalt: '#3448F5',
    lime: '#D7F542',
    tagline: '#D7F542',
  },
  cobalt: {
    ink: '#3448F5',
    cobalt: '#3448F5',
    lime: '#D7F542',
    tagline: '#3448F5',
  },
};

// Width-driven responsive sizing preserves exact aspect ratio (864:91 for full, 277:80 for symbol)
// and guarantees zero clipping of the extended P or layout shift (CLS = 0).
const FULL_SIZE_CLASSES: Record<SpexsyLogoSize, string> = {
  header:
    'w-[124px] min-[375px]:w-[138px] sm:w-[154px] md:w-[166px] lg:w-[180px] xl:w-[200px] aspect-[864/91] h-auto',
  mobile: 'w-[132px] min-[375px]:w-[144px] aspect-[864/91] h-auto',
  footer: 'w-[172px] sm:w-[196px] lg:w-[216px] aspect-[864/91] h-auto',
  loader: 'w-[220px] sm:w-[280px] md:w-[320px] aspect-[864/91] h-auto',
  custom: 'aspect-[864/91]',
  xs: 'w-[120px] sm:w-[136px] aspect-[864/91] h-auto',
  sm: 'w-[148px] sm:w-[172px] aspect-[864/91] h-auto',
  md: 'w-[164px] sm:w-[192px] aspect-[864/91] h-auto',
  lg: 'w-[200px] sm:w-[236px] aspect-[864/91] h-auto',
  xl: 'w-[240px] sm:w-[290px] aspect-[864/91] h-auto',
};

const SYMBOL_SIZE_CLASSES: Record<SpexsyLogoSize, string> = {
  header: 'w-[42px] sm:w-[48px] aspect-[277/80] h-auto',
  mobile: 'w-[40px] aspect-[277/80] h-auto',
  footer: 'w-[56px] sm:w-[64px] aspect-[277/80] h-auto',
  loader: 'w-[84px] sm:w-[104px] aspect-[277/80] h-auto',
  custom: 'aspect-[277/80]',
  xs: 'w-[38px] aspect-[277/80] h-auto',
  sm: 'w-[46px] aspect-[277/80] h-auto',
  md: 'w-[58px] aspect-[277/80] h-auto',
  lg: 'w-[76px] aspect-[277/80] h-auto',
  xl: 'w-[96px] aspect-[277/80] h-auto',
};

const STACKED_SIZE_CLASSES: Record<SpexsyLogoSize, string> = {
  header: 'w-[140px] aspect-[550/185] h-auto',
  mobile: 'w-[130px] aspect-[550/185] h-auto',
  footer: 'w-[170px] aspect-[550/185] h-auto',
  loader: 'w-[220px] aspect-[550/185] h-auto',
  custom: 'aspect-[550/185]',
  xs: 'w-[120px] aspect-[550/185] h-auto',
  sm: 'w-[152px] aspect-[550/185] h-auto',
  md: 'w-[184px] aspect-[550/185] h-auto',
  lg: 'w-[220px] aspect-[550/185] h-auto',
  xl: 'w-[260px] aspect-[550/185] h-auto',
};

const WORDMARK_SIZE_CLASSES: Record<SpexsyLogoSize, string> = {
  header: 'w-[140px] aspect-[550/91] h-auto',
  mobile: 'w-[124px] aspect-[550/91] h-auto',
  footer: 'w-full aspect-[550/91] h-auto',
  loader: 'w-[220px] aspect-[550/91] h-auto',
  custom: 'aspect-[550/91]',
  xs: 'w-[110px] aspect-[550/91] h-auto',
  sm: 'w-[140px] aspect-[550/91] h-auto',
  md: 'w-[172px] aspect-[550/91] h-auto',
  lg: 'w-[220px] aspect-[550/91] h-auto',
  xl: 'w-full aspect-[550/91] h-auto',
};

// Official SPEXSY Vector Geometry (verified 1:1 against master brand artwork)
const GLASSES_LEFT_FRAME =
  'M 14 0 L 84 0 L 98 14.5 L 17 14.5 L 43 64.5 L 99 64.5 L 122.4 41.4 L 122.4 60.2 L 103 79 L 36 79 L 0 16 Z';
const GLASSES_LEFT_TOP_ARM =
  'M 93 0 L 112 0 L 122.4 10.4 L 122.4 29.4 Z';
const GLASSES_RIGHT_FRAME =
  'M 262 0 L 192 0 L 178 14.5 L 259 14.5 L 233 64.5 L 177 64.5 L 153.6 41.4 L 153.6 60.2 L 173 79 L 240 79 L 276 16 Z';
const GLASSES_RIGHT_TOP_ARM =
  'M 183 0 L 164 0 L 153.6 10.4 L 153.6 29.4 Z';
const GLASSES_BRIDGE_DIAG_1 =
  'M 121.8 9.8 L 121.8 28.8 L 154.2 61.2 L 154.2 42.2 Z';
const GLASSES_BRIDGE_DIAG_2 =
  'M 154.2 9.8 L 154.2 28.8 L 121.8 61.2 L 121.8 42.2 Z';
const GLASSES_DIAMOND = 'M 138 26.5 L 147 35.5 L 138 44.5 L 129 35.5 Z';

const LETTER_S_FIRST =
  'M 329 2 L 391 2 L 379 16.5 L 333 16.5 L 333 31 L 380 31 L 391 42 L 391 62 L 379 75 L 316 75 L 327 60 L 376 60 L 376 46 L 330 46 L 318 32 L 318 13 Z';
const LETTER_P =
  'M 411 2 L 469 2 L 482 15 L 482 38 L 469 51 L 426 51 L 426 90 L 411 90 Z M 426 17 L 426 36 L 463 36 L 467 32 L 467 21 L 463 17 Z';
const LETTER_E =
  'M 514 2 L 573 2 L 568 17 L 519 17 L 519 31 L 564 31 L 564 46 L 519 46 L 519 60 L 573 60 L 573 75 L 502 75 L 502 14 Z';
const LETTER_X_LEFT = 'M 588 1 L 608.5 1 L 677 75 L 656.5 75 Z';
const LETTER_X_RIGHT = 'M 657.5 1 L 678 1 L 608.5 75 L 588 75 Z';
const LETTER_X_DIAMOND = 'M 633 27.5 L 642.5 37.5 L 633 47.5 L 623.5 37.5 Z';
const LETTER_S_SECOND =
  'M 702 2 L 764 2 L 752 16.5 L 706 16.5 L 706 31 L 753 31 L 764 42 L 764 62 L 752 75 L 689 75 L 700 60 L 749 60 L 749 46 L 703 46 L 691 32 L 691 13 Z';
const LETTER_Y =
  'M 777 1 L 796.5 1 L 820 29.5 L 843.5 1 L 863 1 L 828 44 L 828 75 L 812 75 L 812 44 Z';

function hasPlayedSessionReveal(): boolean {
  if (hasPlayedSessionRevealMem) return true;
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(SESSION_REVEAL_KEY) === '1';
  } catch {
    return false;
  }
}

function markSessionRevealPlayed(): void {
  hasPlayedSessionRevealMem = true;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_REVEAL_KEY, '1');
  } catch {
    // Ignore storage access restrictions
  }
}

export const SpexsyLogo = memo(function SpexsyLogo({
  variant = 'full',
  theme = 'light',
  size = 'header',
  animated = false,
  trigger = 'mount',
  interactive = false,
  scrolled = false,
  showTagline = false,
  className = '',
  ariaLabel = 'SPEXSY',
}: SpexsyLogoProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLSpanElement>(null);
  const { isReduced, isBalanced } = useMotionQuality();
  const [animMode, setAnimMode] = useState<'static' | 'mount' | 'inView'>('static');

  const normalizedVariant: 'full' | 'symbol' | 'stacked' | 'wordmark' =
    variant === 'horizontal' || variant === 'full'
      ? 'full'
      : variant === 'icon' || variant === 'symbol'
        ? 'symbol'
        : variant;

  const colors = THEME_COLORS[theme];

  // Hydration-safe, zero-flash animation trigger:
  // SSR and initial DOM render visible; useLayoutEffect activates the signature reveal
  // synchronously before first paint ONLY once per session on mount, or once on footer inView.
  useLayoutEffect(() => {
    if (!animated || isReduced) return;

    if (trigger === 'mount') {
      if (hasPlayedSessionReveal()) return;
      markSessionRevealPlayed();
      setAnimMode('mount');
    }
  }, [animated, isReduced, trigger]);

  useEffect(() => {
    if (!animated || isReduced || trigger !== 'inView') return;
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting) {
          setAnimMode('inView');
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animated, isReduced, trigger]);

  const isPlayingMount = animMode === 'mount' && !isReduced;
  const isPlayingInView = animMode === 'inView' && !isReduced;
  const isSimplifiedMobile = isBalanced && typeof window !== 'undefined' && window.innerWidth < 768;

  const animClass = isPlayingMount
    ? isSimplifiedMobile
      ? 'spexsy-anim-mobile'
      : 'spexsy-anim-signature'
    : isPlayingInView
      ? 'spexsy-anim-footer'
      : '';

  const sizeClass =
    normalizedVariant === 'full'
      ? FULL_SIZE_CLASSES[size]
      : normalizedVariant === 'symbol'
        ? SYMBOL_SIZE_CLASSES[size]
        : normalizedVariant === 'stacked'
          ? STACKED_SIZE_CLASSES[size]
          : WORDMARK_SIZE_CLASSES[size];

  const viewBox =
    normalizedVariant === 'full'
      ? '0 0 864 91'
      : normalizedVariant === 'symbol'
        ? '0 0 277 80'
        : normalizedVariant === 'stacked'
          ? '0 0 550 185'
          : '315 0 550 91';

  const symbolTransform =
    normalizedVariant === 'stacked' ? 'translate(136.5 0)' : undefined;
  const wordmarkTransform =
    normalizedVariant === 'stacked' ? 'translate(-315 95)' : undefined;

  const showSymbol = normalizedVariant !== 'wordmark';
  const showWordmark = normalizedVariant !== 'symbol';
  const useMasks = animClass !== '';

  const glassesMaskId = `spx-gm-${uid}`;
  const xLeftMaskId = `spx-xlm-${uid}`;
  const xRightMaskId = `spx-xrm-${uid}`;
  const xSheenClipId = `spx-xsc-${uid}`;

  return (
    <span
      ref={rootRef}
      className={`inline-flex flex-col items-start select-none transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-left ${
        scrolled ? 'scale-[0.9]' : 'scale-100'
      } ${interactive && !isReduced ? 'spexsy-logo-interactive' : ''} ${animClass} ${className}`}
    >
      <svg
        viewBox={viewBox}
        fill="none"
        role="img"
        aria-label={ariaLabel}
        className={`${sizeClass} block shrink-0 overflow-visible`}
      >
        {(useMasks || interactive) && (
          <defs>
            {useMasks && (
              <>
                <mask id={glassesMaskId}>
                  <line
                    x1="138"
                    y1="40"
                    x2="-6"
                    y2="40"
                    stroke="white"
                    strokeWidth="92"
                    className="spexsy-mask-glasses-left"
                  />
                  <line
                    x1="138"
                    y1="40"
                    x2="282"
                    y2="40"
                    stroke="white"
                    strokeWidth="92"
                    className="spexsy-mask-glasses-right"
                  />
                </mask>

                <mask id={xLeftMaskId}>
                  <line
                    x1="594"
                    y1="-4"
                    x2="671"
                    y2="80"
                    stroke="white"
                    strokeWidth="28"
                    className="spexsy-mask-x-left"
                  />
                </mask>
                <mask id={xRightMaskId}>
                  <line
                    x1="671"
                    y1="-4"
                    x2="594"
                    y2="80"
                    stroke="white"
                    strokeWidth="28"
                    className="spexsy-mask-x-right"
                  />
                </mask>
              </>
            )}

            {interactive && (
              <clipPath id={xSheenClipId}>
                <path d={LETTER_X_LEFT} />
                <path d={LETTER_X_RIGHT} />
              </clipPath>
            )}
          </defs>
        )}

        {/* 1. Spectacle Frame Symbol */}
        {showSymbol && (
          <g transform={symbolTransform} className="spexsy-symbol-group">
            <g mask={useMasks ? `url(#${glassesMaskId})` : undefined}>
              <g id="glasses-left" fill={colors.cobalt}>
                <path d={GLASSES_LEFT_FRAME} />
                <path d={GLASSES_LEFT_TOP_ARM} />
              </g>
              <g id="glasses-right" fill={colors.cobalt}>
                <path d={GLASSES_RIGHT_FRAME} />
                <path d={GLASSES_RIGHT_TOP_ARM} />
              </g>
              <g id="glasses-bridge" fill={colors.cobalt}>
                <path d={GLASSES_BRIDGE_DIAG_1} />
                <path d={GLASSES_BRIDGE_DIAG_2} />
              </g>
            </g>
            <g id="glasses-diamond" className="spexsy-bridge-diamond" fill={colors.lime}>
              <path d={GLASSES_DIAMOND} />
            </g>
          </g>
        )}

        {/* 2. Optical Highlight Travelling from Bridge Diamond to Cobalt X */}
        {isPlayingMount && !isSimplifiedMobile && normalizedVariant === 'full' && (
          <g aria-hidden="true" className="spexsy-optical-travel">
            <path
              d="M 138 30.5 L 143 35.5 L 138 40.5 L 133 35.5 Z"
              fill={colors.lime}
            />
          </g>
        )}

        {/* 3. Custom Geometric SPEXSY Wordmark */}
        {showWordmark && (
          <g transform={wordmarkTransform}>
            <g id="letter-s-first" className="spexsy-letter spexsy-l1" fill={colors.ink}>
              <path d={LETTER_S_FIRST} />
            </g>
            <g id="letter-p" className="spexsy-letter spexsy-l2" fill={colors.ink}>
              <path d={LETTER_P} fillRule="evenodd" />
            </g>
            <g id="letter-e" className="spexsy-letter spexsy-l3" fill={colors.ink}>
              <path d={LETTER_E} />
            </g>
            <g
              id="letter-x-left"
              className="spexsy-x-stroke"
              mask={useMasks ? `url(#${xLeftMaskId})` : undefined}
              fill={colors.cobalt}
            >
              <path d={LETTER_X_LEFT} />
            </g>
            <g
              id="letter-x-right"
              className="spexsy-x-stroke"
              mask={useMasks ? `url(#${xRightMaskId})` : undefined}
              fill={colors.cobalt}
            >
              <path d={LETTER_X_RIGHT} />
            </g>

            {interactive && (
              <g aria-hidden="true" clipPath={`url(#${xSheenClipId})`}>
                <rect
                  x="570"
                  y="-6"
                  width="22"
                  height="92"
                  fill="#FFFFFF"
                  fillOpacity="0.45"
                  transform="skewX(-22)"
                  className="spexsy-x-sheen"
                />
              </g>
            )}

            <g id="letter-x-diamond" className="spexsy-x-diamond" fill={colors.lime}>
              <path d={LETTER_X_DIAMOND} />
            </g>
            <g id="letter-s-second" className="spexsy-letter spexsy-l4" fill={colors.ink}>
              <path d={LETTER_S_SECOND} />
            </g>
            <g id="letter-y" className="spexsy-letter spexsy-l5" fill={colors.ink}>
              <path d={LETTER_Y} />
            </g>
          </g>
        )}
      </svg>

      {showTagline && (
        <span
          className="mt-1.5 font-mono text-[9px] sm:text-[10px] font-semibold tracking-[0.28em] uppercase"
          style={{ color: colors.tagline }}
        >
          BEYOND VISION
        </span>
      )}
    </span>
  );
});
