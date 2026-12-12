import { PointerEvent, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUpRight,
  Calendar,
  Compass,
  Sparkles,
} from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { HERO_THEMES } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import {
  useDocumentVisible,
  useInViewport,
  useMotionQuality,
} from '../hooks/useMotionQuality';
import { MagneticButton } from './MagneticButton';
import { ResilientImage } from './ResilientImage';
import { SpexsyLogo } from './SpexsyLogo';

const HEADLINE_ROW_1 = ['SEE', 'DIFFERENT.'];
const HEADLINE_ROW_2 = ['BE', 'DIFFERENT.'];

function toWebp(src: string): string {
  return src.startsWith('/src/assets/images/') && src.endsWith('.jpg')
    ? `${src.slice(0, -4)}.webp`
    : src;
}

export function CinematicHero() {
  const [themeIndex, setThemeIndex] = useState(0);
  const { products, setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();
  const { isReduced, isFull } = useMotionQuality();

  const heroRef = useRef<HTMLElement>(null);
  const inView = useInViewport(heroRef, '150px 0px', true);
  const docVisible = useDocumentVisible();

  const canRunAmbientLoops = !isReduced && inView && docVisible;
  const enableParallax = isFull && inView && docVisible;

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const springCfg = { stiffness: 120, damping: 22, mass: 0.6 };
  const bgShiftX = useSpring(useTransform(pointerX, [-0.5, 0.5], [-26, 26]), springCfg);
  const bgShiftY = useSpring(useTransform(pointerY, [-0.5, 0.5], [-20, 20]), springCfg);
  const eyewearX = useSpring(useTransform(pointerX, [-0.5, 0.5], [-16, 16]), springCfg);
  const eyewearY = useSpring(useTransform(pointerY, [-0.5, 0.5], [-12, 12]), springCfg);
  const portraitShiftX = useSpring(useTransform(pointerX, [-0.5, 0.5], [10, -10]), springCfg);
  const tiltX = useSpring(useTransform(pointerY, [-0.5, 0.5], [6, -6]), springCfg);
  const tiltY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-8, 8]), springCfg);

  const activeTheme = HERO_THEMES[themeIndex];
  const featuredProduct =
    products.find((p) => p.id === activeTheme.featuredProductId) || products[0];
  const isDarkTheme = activeTheme.bgHex === '#151515';

  // Gently preload only the next campaign theme's portrait & eyewear when idle
  useEffect(() => {
    const nextTheme = HERO_THEMES[(themeIndex + 1) % HERO_THEMES.length];
    if (!nextTheme) return;
    const timer = window.setTimeout(() => {
      const preloadPortrait = new Image();
      preloadPortrait.src = toWebp(nextTheme.editorialImage);
      const preloadEyewear = new Image();
      preloadEyewear.src = toWebp(nextTheme.floatingEyewearImage);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [themeIndex]);

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (!enableParallax || e.pointerType !== 'mouse' || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5);
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    if (!enableParallax) return;
    pointerX.set(0);
    pointerY.set(0);
  };

  const scrollToNextSection = () => {
    const target =
      document.getElementById('perspective-rail') ||
      document.getElementById('statement-marquee');
    if (target) {
      target.scrollIntoView({ behavior: isReduced ? 'auto' : 'smooth' });
    }
  };

  return (
    <section
      ref={heroRef}
      onPointerMove={enableParallax ? handlePointerMove : undefined}
      onPointerLeave={enableParallax ? handlePointerLeave : undefined}
      style={{
        backgroundColor: activeTheme.bgHex,
        color: activeTheme.inkHex,
      }}
      className="relative min-h-[calc(100dvh-4rem)] flex flex-col justify-between overflow-hidden transition-colors duration-700"
    >
      {/* LAYER 0: Dynamic Campaign Gradient Environment */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`env-${activeTheme.id}`}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: isReduced ? 0.15 : 0.65, ease: [0.16, 1, 0.3, 1] }}
          style={{ backgroundImage: activeTheme.bgGradient }}
          className="pointer-events-none absolute inset-0"
        />
      </AnimatePresence>

      {/* LAYER 1: Lightweight Micro-Dot Editorial Texture (replaces heavy SVG feTurbulence filter) */}
      {isFull && (
        <div
          aria-hidden="true"
          style={{
            backgroundImage: isDarkTheme
              ? 'radial-gradient(rgba(248,246,239,0.06) 1px, transparent 0)'
              : 'radial-gradient(rgba(21,21,21,0.045) 1px, transparent 0)',
            backgroundSize: '18px 18px',
          }}
          className="pointer-events-none absolute inset-0"
        />
      )}

      {/* LAYER 2: Animated Concentric Optical Refraction Rings & Sculptural Arc */}
      <motion.div
        aria-hidden="true"
        style={enableParallax ? { x: bgShiftX, y: bgShiftY } : undefined}
        className="pointer-events-none absolute -top-28 right-[-8%] lg:right-[6%] w-[520px] h-[520px] lg:w-[680px] lg:h-[680px] opacity-60 hidden sm:block"
      >
        <svg viewBox="0 0 600 600" className="w-full h-full">
          <defs>
            <linearGradient id="opticArc" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={activeTheme.accentHex} stopOpacity="0.45" />
              <stop offset="100%" stopColor={activeTheme.secondaryAccentHex} stopOpacity="0.06" />
            </linearGradient>
          </defs>
          <motion.circle
            cx="300"
            cy="300"
            r="268"
            fill="none"
            stroke="url(#opticArc)"
            strokeWidth="1.2"
            strokeDasharray="10 14"
            animate={isFull && canRunAmbientLoops ? { rotate: 360 } : { rotate: 0 }}
            transition={
              isFull && canRunAmbientLoops
                ? { duration: 58, repeat: Infinity, ease: 'linear' }
                : { duration: 0 }
            }
            style={{ originX: '300px', originY: '300px' }}
          />
          <motion.circle
            cx="300"
            cy="300"
            r="204"
            fill="none"
            stroke={activeTheme.accentHex}
            strokeOpacity="0.2"
            strokeWidth="1"
            animate={isFull && canRunAmbientLoops ? { rotate: -360 } : { rotate: 0 }}
            transition={
              isFull && canRunAmbientLoops
                ? { duration: 42, repeat: Infinity, ease: 'linear' }
                : { duration: 0 }
            }
            style={{ originX: '300px', originY: '300px' }}
          />
          <circle
            cx="300"
            cy="300"
            r="138"
            fill="none"
            stroke={isDarkTheme ? '#F8F6EF' : '#151515'}
            strokeOpacity="0.08"
            strokeWidth="1"
          />
          {/* Subtle sculptural optical lens crosshairs */}
          <line
            x1="300"
            y1="18"
            x2="300"
            y2="52"
            stroke={activeTheme.accentHex}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <line
            x1="548"
            y1="300"
            x2="582"
            y2="300"
            stroke={activeTheme.accentHex}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
        </svg>
      </motion.div>

      {/* Lightweight Radial Glow (replaces expensive blur-3xl composite layer) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-28 w-[380px] h-[380px] rounded-full opacity-35 transition-opacity duration-700"
        style={{
          backgroundImage: `radial-gradient(circle, ${activeTheme.secondaryAccentHex} 0%, transparent 70%)`,
        }}
      />

      {/* MAIN EDITORIAL CANVAS */}
      <div className="relative z-10 max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-12 pt-6 pb-6 lg:pt-8 lg:pb-8 flex-1 flex flex-col justify-between gap-7 lg:gap-6">
        {/* TOP EDITORIAL CAMPAIGN HEADER BAR */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-current/12 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="overflow-hidden h-5 flex items-center">
              <AnimatePresence mode="wait">
                <motion.span
                  key={activeTheme.campaignNumber}
                  initial={isReduced ? false : { y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={isReduced ? undefined : { y: -16, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="font-mono text-xs font-bold tracking-widest"
                  style={{ color: activeTheme.accentHex }}
                >
                  {activeTheme.campaignNumber} / 04
                </motion.span>
              </AnimatePresence>
            </div>
            <span className="w-6 h-px bg-current opacity-25" aria-hidden="true" />
            <AnimatePresence mode="wait">
              <motion.p
                key={activeTheme.campaignTag}
                initial={isReduced ? false : { opacity: 0 }}
                animate={{ opacity: 0.78 }}
                exit={isReduced ? undefined : { opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="font-mono text-[11px] sm:text-xs tracking-[0.14em]"
              >
                {activeTheme.campaignTag}
              </motion.p>
            </AnimatePresence>
          </div>

          <div className="hidden md:flex items-center gap-2.5 opacity-75">
            <SpexsyLogo
              variant="icon"
              theme={isDarkTheme ? 'lime' : 'light'}
              size="xs"
            />
            <span className="font-mono text-[11px] tracking-[0.16em]">
              BENGALURU OPTICAL STUDIOS
            </span>
          </div>
        </div>

        {/* CENTRAL ASYMMETRIC FASHION CAMPAIGN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-center my-auto">
          {/* LEFT COLUMN: Art-Directed Typography, Story, Conversion CTAs & Campaign Switcher */}
          <div className="lg:col-span-7 lg:pr-4 xl:pr-8 relative z-20 flex flex-col justify-center">
            {/* Art-Directed 2-Line Locked Editorial Display Type */}
            <h1 className="font-display font-extrabold uppercase tracking-[-0.032em] leading-[1.08] text-[clamp(1.45rem,6.6vw,2.65rem)] sm:text-[clamp(2.4rem,6vw,3.55rem)] lg:text-[clamp(2.3rem,3.8vw,3.2rem)] xl:text-[clamp(3rem,3.95vw,3.95rem)]">
              <span className="block overflow-hidden py-[0.04em]">
                <span className="inline-flex flex-nowrap items-baseline gap-x-[0.26em] whitespace-nowrap">
                  {HEADLINE_ROW_1.map((word, idx) => (
                    <motion.span
                      key={word}
                      initial={isReduced ? false : { y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: 0.52,
                        delay: idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="inline-block"
                    >
                      {word}
                    </motion.span>
                  ))}
                </span>
              </span>

              <span className="block overflow-hidden py-[0.04em] mt-0.5">
                <span className="inline-flex flex-nowrap items-baseline gap-x-[0.26em] whitespace-nowrap">
                  {HEADLINE_ROW_2.map((word, idx) => (
                    <motion.span
                      key={`${activeTheme.id}-${word}`}
                      initial={isReduced ? false : { y: '105%', opacity: 0 }}
                      animate={{ y: '0%', opacity: 1 }}
                      transition={{
                        duration: 0.48,
                        delay: 0.1 + idx * 0.08,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="inline-block"
                      style={{
                        color: activeTheme.accentHex,
                      }}
                    >
                      {word}
                    </motion.span>
                  ))}
                </span>
              </span>
            </h1>

            {/* Crisp Optical Accent Divider */}
            <motion.div
              aria-hidden="true"
              key={`rule-${activeTheme.id}`}
              initial={isReduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              style={{ backgroundColor: activeTheme.accentHex, transformOrigin: 'left' }}
              className="mt-5 h-[2px] w-14 opacity-80"
            />

            {/* Campaign Story Copy */}
            <AnimatePresence mode="wait">
              <motion.div
                key={`copy-${activeTheme.id}`}
                initial={isReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={isReduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 max-w-[34rem] space-y-2.5"
              >
                <p className="text-base sm:text-[1.06rem] leading-[1.6] opacity-85 font-normal">
                  {activeTheme.subCopy}
                </p>
                <p className="font-mono text-[11px] tracking-wide opacity-65">
                  {activeTheme.materialNote} · {activeTheme.lensDetailNote}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Primary & Secondary Conversion CTAs */}
            <div className="mt-6 sm:mt-7 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-3.5">
              <MagneticButton
                onClick={() => {
                  setBookingPrefill({ serviceId: 'eye-checkup' });
                  navigate('/book');
                }}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 sm:py-4 text-sm font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer shadow-lg ${
                  isDarkTheme
                    ? 'bg-[#D7F542] text-[#151515] hover:bg-[#c8e733]'
                    : 'bg-[#151515] text-[#F8F6EF] hover:bg-[#3448F5]'
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0" />
                Book an Eye Checkup
              </MagneticButton>

              <MagneticButton
                onClick={() => navigate('/quiz')}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 sm:py-4 text-sm font-bold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                  isDarkTheme
                    ? 'border-white/25 text-[#F8F6EF] hover:bg-white/10 hover:border-[#D7F542]'
                    : 'border-[#151515]/25 text-[#151515] hover:bg-[#D7F542] hover:border-[#151515]'
                }`}
              >
                <Compass className="w-4 h-4 shrink-0" />
                Discover Your Vision
              </MagneticButton>
            </div>

            {/* Immersive Campaign Edition Switcher */}
            <div className="mt-8 pt-6 border-t border-current/12 max-w-[35rem]">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] opacity-65">
                  Select Campaign Edition
                </span>
                <span className="font-mono text-[11px] font-bold" style={{ color: activeTheme.accentHex }}>
                  {activeTheme.swatchLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {HERO_THEMES.map((t, idx) => {
                  const active = idx === themeIndex;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeIndex(idx)}
                      aria-label={`Switch campaign to ${t.campaignNumber} ${t.swatchLabel}`}
                      className={`relative text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] ${
                        active
                          ? isDarkTheme
                            ? 'bg-white/10 border-[#D7F542]'
                            : 'bg-white/85 border-[#151515] shadow-sm'
                          : isDarkTheme
                            ? 'bg-white/[0.03] border-white/12 hover:border-white/30'
                            : 'bg-white/35 border-[#151515]/12 hover:border-[#151515]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: t.swatchHex }}
                        />
                        <span className="font-mono text-[10px] font-bold opacity-60">
                          {t.campaignNumber}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] font-bold truncate">
                        {t.swatchLabel}
                      </p>
                      {active && (
                        <motion.span
                          layoutId="hero-campaign-bar"
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          className="absolute inset-x-3 bottom-0 h-[2px]"
                          style={{ backgroundColor: activeTheme.accentHex }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Art-Directed Fashion Portrait + Transparent Floating Eyewear Sculpture */}
          <div className="lg:col-span-5 relative w-full max-w-[540px] mx-auto lg:max-w-none lg:mx-0">
            <div className="relative lg:pl-4 xl:pl-6">
              {/* Primary Editorial Campaign Frame with GPU-Friendly Reveal */}
              <motion.div
                style={enableParallax ? { x: portraitShiftX } : undefined}
                className="relative aspect-[4/4.2] sm:aspect-[4/3.9] lg:aspect-[3/3.65] rounded-[1.5rem] overflow-hidden shadow-2xl border border-current/10 bg-black/5"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`portrait-${activeTheme.id}`}
                    initial={
                      isReduced
                        ? { opacity: 0 }
                        : isFull
                          ? { scale: 1.045, opacity: 0.35 }
                          : { opacity: 0 }
                    }
                    animate={{ scale: 1, opacity: 1 }}
                    exit={
                      isReduced
                        ? { opacity: 0 }
                        : { scale: 0.985, opacity: 0 }
                    }
                    transition={{ duration: isFull ? 0.52 : 0.32, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full h-full"
                  >
                    <ResilientImage
                      src={activeTheme.editorialImage}
                      alt={`SPEXSY Beyond Vision Campaign ${activeTheme.campaignNumber} — ${activeTheme.swatchLabel}`}
                      fallbackTitle="SPEXSY Beyond Vision"
                      accentHex={activeTheme.accentHex}
                      priority
                      width={960}
                      height={1168}
                      className="w-full h-full object-cover object-top"
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Subtle Bottom Vignette strictly below shoulder line for frame caption legibility */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#151515]/55 via-[#151515]/15 to-transparent"
                />

                {/* Top-Right Macro Texture & Optical Lens Detail Medallion */}
                <button
                  type="button"
                  onClick={() => navigate(`/product/${featuredProduct.slug}`)}
                  className={`group absolute top-4 right-4 z-10 flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-full border border-white/15 text-[#F8F6EF] cursor-pointer hover:bg-[#151515] transition-colors ${
                    isFull ? 'bg-[#151515]/80 backdrop-blur-sm' : 'bg-[#151515]/92'
                  }`}
                >
                  <span className="w-8 h-8 rounded-full overflow-hidden border border-white/25 shrink-0">
                    <ResilientImage
                      src={activeTheme.macroImage}
                      alt={`${activeTheme.frameTitle} macro material texture`}
                      fallbackTitle="Macro"
                      width={64}
                      height={64}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                  </span>
                  <span className="text-left leading-tight">
                    <span className="block font-mono text-[9px] text-[#D7F542] tracking-wider">
                      MACRO CRAFT
                    </span>
                    <span className="block text-[11px] font-semibold">
                      {featuredProduct.material}
                    </span>
                  </span>
                </button>

                {/* Bottom-Right Subtle Editorial Index Caption */}
                <div className="absolute bottom-4 right-4 z-10 text-right text-[#F8F6EF] pointer-events-none">
                  <p className="font-mono text-[10px] tracking-[0.14em] text-[#D7F542]">
                    {activeTheme.campaignNumber} · LOOKBOOK
                  </p>
                  <p className="font-display text-sm font-bold">
                    {activeTheme.frameTitle}
                  </p>
                </div>
              </motion.div>

              {/* ARTISTIC TRANSPARENT FLOATING EYEWEAR SHOWCASE (No E-Commerce Card or Prices!) */}
              <motion.button
                type="button"
                onClick={() => navigate(`/product/${featuredProduct.slug}`)}
                aria-label={`Inspect ${activeTheme.frameTitle} optical details`}
                style={
                  enableParallax
                    ? {
                        x: eyewearX,
                        y: eyewearY,
                        rotateX: tiltX,
                        rotateY: tiltY,
                        transformPerspective: 1000,
                      }
                    : undefined
                }
                whileHover={isFull ? { scale: 1.03 } : undefined}
                className="group relative mt-4 lg:mt-0 lg:absolute lg:-bottom-6 lg:-left-6 xl:-left-10 z-30 w-full lg:w-[248px] xl:w-[292px] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded-2xl"
              >
                {/* Soft Atmospheric Halo Stage behind Transparent Eyewear */}
                <div
                  className={`relative rounded-2xl px-4 pt-3 pb-3.5 border transition-colors duration-500 ${
                    isDarkTheme
                      ? isFull
                        ? 'bg-[#151515]/88 backdrop-blur-sm border-white/15 shadow-[0_20px_42px_-12px_rgba(0,0,0,0.7)]'
                        : 'bg-[#151515]/95 border-white/15 shadow-xl'
                      : isFull
                        ? 'bg-[#F8F6EF]/90 backdrop-blur-sm border-[#151515]/12 shadow-[0_20px_40px_-14px_rgba(21,21,21,0.2)]'
                        : 'bg-[#F8F6EF]/96 border-[#151515]/12 shadow-lg'
                  }`}
                >
                  {/* Floating Levitating Transparent Eyewear Render */}
                  <div className="relative h-[126px] sm:h-[138px] flex items-center justify-center overflow-visible">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`float-${activeTheme.id}`}
                        initial={
                          isReduced
                            ? { opacity: 0 }
                            : { opacity: 0, y: 10, scale: 0.95 }
                        }
                        animate={
                          canRunAmbientLoops
                            ? {
                                opacity: 1,
                                y: [0, -6, 0],
                                scale: 1,
                              }
                            : { opacity: 1, y: 0, scale: 1 }
                        }
                        exit={
                          isReduced
                            ? { opacity: 0 }
                            : { opacity: 0, y: -8, scale: 0.96 }
                        }
                        transition={{
                          opacity: { duration: 0.3 },
                          scale: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
                          y: canRunAmbientLoops
                            ? {
                                duration: 4.2,
                                repeat: Infinity,
                                ease: 'easeInOut',
                              }
                            : { duration: 0.25 },
                        }}
                        className="w-full h-full flex items-center justify-center"
                      >
                        <ResilientImage
                          src={activeTheme.floatingEyewearImage}
                          alt={`${activeTheme.frameTitle} sculpted eyewear object`}
                          fallbackTitle={activeTheme.frameTitle}
                          priority
                          width={560}
                          height={280}
                          className={`w-[94%] h-full object-contain transition-transform duration-500 group-hover:scale-105 ${
                            activeTheme.floatingBlendMode === 'multiply'
                              ? 'mix-blend-multiply'
                              : 'mix-blend-lighten'
                          }`}
                        />
                      </motion.div>
                    </AnimatePresence>

                    {/* Lightweight Floating Elliptical Cast Shadow (radial gradient, no blur filter) */}
                    <motion.div
                      aria-hidden="true"
                      animate={
                        canRunAmbientLoops
                          ? { scaleX: [1, 0.9, 1], opacity: [0.3, 0.16, 0.3] }
                          : { scaleX: 1, opacity: 0.24 }
                      }
                      transition={
                        canRunAmbientLoops
                          ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
                          : { duration: 0.2 }
                      }
                      className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-[72%] h-4 rounded-full"
                      style={{
                        backgroundImage: `radial-gradient(ellipse at center, ${
                          isDarkTheme ? 'rgba(215,245,66,0.45)' : 'rgba(21,21,21,0.42)'
                        } 0%, transparent 72%)`,
                      }}
                    />
                  </div>

                  {/* Minimal Editorial Silhouette Caption (No Pricing!) */}
                  <div className="mt-2 pt-2.5 border-t border-current/12 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.12em] opacity-65 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" style={{ color: activeTheme.accentHex }} />
                        STUDIO PIECE · {featuredProduct.weightGrams}G
                      </p>
                      <p className="font-display text-sm font-bold truncate mt-0.5">
                        {activeTheme.frameTitle}
                      </p>
                    </div>
                    <span
                      className="w-8 h-8 rounded-full border border-current/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform"
                      aria-hidden="true"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </motion.button>
            </div>
          </div>
        </div>

        {/* BOTTOM EDITORIAL RAIL + INTERACTIVE CIRCULAR SCROLL INDICATOR */}
        <div className="pt-4 lg:pt-6 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-xs font-medium opacity-75">
              Your vision. Your style. Your SPEXSY.
            </p>
            <p className="font-mono text-[10px] tracking-[0.12em] opacity-50 hidden sm:block">
              OPTICAL CONSULTATIONS · KENGERI &amp; MALLATHALLI
            </p>
          </div>

          {/* Interactive Circular Typography Scroll Indicator */}
          <button
            type="button"
            onClick={scrollToNextSection}
            aria-label="Scroll down to explore SPEXSY"
            className="group relative mr-14 sm:mr-20 lg:mr-0 w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded-full"
          >
            <motion.svg
              viewBox="0 0 100 100"
              className="w-full h-full"
              animate={canRunAmbientLoops ? { rotate: 360 } : { rotate: 0 }}
              transition={
                canRunAmbientLoops
                  ? { duration: 18, repeat: Infinity, ease: 'linear' }
                  : { duration: 0 }
              }
              aria-hidden="true"
            >
              <defs>
                <path
                  id="heroScrollCircle"
                  d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
                />
              </defs>
              <text
                fill="currentColor"
                fontSize="9.2"
                fontFamily="monospace"
                fontWeight="600"
                letterSpacing="2.4"
                opacity="0.72"
              >
                <textPath href="#heroScrollCircle">
                  SCROLL TO EXPLORE · BEYOND VISION ·
                </textPath>
              </text>
            </motion.svg>
            <motion.span
              animate={canRunAmbientLoops ? { y: [0, 3, 0] } : { y: 0 }}
              transition={
                canRunAmbientLoops
                  ? { duration: 1.7, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0 }
              }
              className="absolute w-8 h-8 rounded-full border border-current/25 group-hover:border-current flex items-center justify-center transition-colors"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </motion.span>
          </button>
        </div>
      </div>
    </section>
  );
}
