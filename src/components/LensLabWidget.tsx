import { PointerEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MoveHorizontal, Sun, Monitor } from 'lucide-react';
import { ASSETS } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { ResilientImage } from './ResilientImage';

type LensDemoId = 'clear' | 'tinted' | 'polarised' | 'photochromic' | 'anti-reflective';
type SceneEnv = 'outdoor' | 'indoor';

interface LensDemoConfig {
  id: LensDemoId;
  label: string;
  headline: string;
  summary: string;
  defaultEnv: SceneEnv;
  defaultTint: number;
  baseTintHex: string;
}

const LENS_DEMOS: LensDemoConfig[] = [
  {
    id: 'polarised',
    label: 'Polarised',
    headline: 'Softens horizontal asphalt & water glare',
    summary:
      'Illustrative view comparing harsh afternoon road reflection on the left against balanced contrast through a polarised sun lens on the right.',
    defaultEnv: 'outdoor',
    defaultTint: 65,
    baseTintHex: '#0F5132',
  },
  {
    id: 'anti-reflective',
    label: 'Anti-Reflective',
    headline: 'Reduces distracting screen & window bounce',
    summary:
      'Illustrative indoor view showing how multi-layer anti-reflective coatings minimise washed-out surface reflections during desk work and night commutes.',
    defaultEnv: 'indoor',
    defaultTint: 15,
    baseTintHex: '#3448F5',
  },
  {
    id: 'photochromic',
    label: 'Photochromic',
    headline: 'Adapts dynamically between indoor clarity and outdoor shade',
    summary:
      'Toggle between Indoor and Outdoor environments or adjust sunlight intensity to preview how adaptive lenses transition in bright daylight.',
    defaultEnv: 'outdoor',
    defaultTint: 75,
    baseTintHex: '#43382E',
  },
  {
    id: 'tinted',
    label: 'Tinted',
    headline: 'Custom fashion & comfort colour washes',
    summary:
      'Explore warm amber, emerald, or coral studio tint intensities tailored for sunny streets and expressive eyewear styling.',
    defaultEnv: 'outdoor',
    defaultTint: 55,
    baseTintHex: '#D97706',
  },
  {
    id: 'clear',
    label: 'Clear Lenses',
    headline: 'Natural true-colour everyday optical transparency',
    summary:
      'Crisp daily single-vision and progressive lens clarity with balanced colour neutrality across work, reading, and social settings.',
    defaultEnv: 'indoor',
    defaultTint: 0,
    baseTintHex: '#3448F5',
  },
];

const TINT_HUES = [
  { name: 'Emerald Sun', hex: '#0F5132' },
  { name: 'Warm Amber', hex: '#D97706' },
  { name: 'Cobalt Haze', hex: '#3448F5' },
  { name: 'Coral Sunset', hex: '#E11D48' },
];

export function LensLabWidget() {
  const [activeLens, setActiveLens] = useState<LensDemoId>('polarised');
  const [sceneEnv, setSceneEnv] = useState<SceneEnv>('outdoor');
  const [sliderPct, setSliderPct] = useState(52);
  const [tintStrength, setTintStrength] = useState(65);
  const [customHue, setCustomHue] = useState(TINT_HUES[0].hex);
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const { setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  const currentConfig = LENS_DEMOS.find((l) => l.id === activeLens) || LENS_DEMOS[0];

  const handleSelectLens = (demo: LensDemoConfig) => {
    setActiveLens(demo.id);
    setSceneEnv(demo.defaultEnv);
    setTintStrength(demo.defaultTint);
    if (demo.id === 'tinted') setCustomHue(TINT_HUES[1].hex);
  };

  const updateSliderFromClientX = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPct(Math.max(6, Math.min(94, pct)));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateSliderFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const sceneImg = sceneEnv === 'outdoor' ? ASSETS.lensOutdoor : ASSETS.lensIndoor;

  // Before (left side): harsher glare/haze; After (right side): simulated lens effect
  const beforeFilter =
    sceneEnv === 'outdoor'
      ? 'brightness(1.22) contrast(0.9) saturate(0.88)'
      : 'brightness(1.12) contrast(0.92)';

  const afterFilter = (() => {
    if (activeLens === 'polarised') {
      return `contrast(1.16) saturate(1.18) brightness(${1.04 - tintStrength * 0.003})`;
    }
    if (activeLens === 'anti-reflective') {
      return 'contrast(1.1) brightness(1.0) saturate(1.06)';
    }
    if (activeLens === 'photochromic') {
      const dark = sceneEnv === 'outdoor' ? tintStrength : Math.min(12, tintStrength * 0.15);
      return `brightness(${1.02 - dark * 0.0042}) contrast(1.12)`;
    }
    if (activeLens === 'tinted') {
      return `brightness(${1.03 - tintStrength * 0.003}) contrast(1.08)`;
    }
    return 'contrast(1.04) brightness(1.01)';
  })();

  const activeOverlayHex = activeLens === 'tinted' ? customHue : currentConfig.baseTintHex;
  const activeOverlayAlpha = (() => {
    if (activeLens === 'clear') return 0.03;
    if (activeLens === 'anti-reflective') return 0.06;
    if (activeLens === 'photochromic') {
      return sceneEnv === 'outdoor' ? (tintStrength / 100) * 0.36 : 0.04;
    }
    return (tintStrength / 100) * 0.34;
  })();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Interactive Controls */}
      <div className="lg:col-span-5 space-y-6">
        {/* Lens Mode Switcher */}
        <div role="tablist" aria-label="Lens demonstration options" className="flex flex-wrap gap-2">
          {LENS_DEMOS.map((demo) => {
            const active = demo.id === activeLens;
            return (
              <button
                key={demo.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectLens(demo)}
                className={`min-h-[44px] px-3.5 py-2.5 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#D7F542] text-[#151515] border-[#D7F542]'
                    : 'bg-white/5 text-[#F8F6EF] border-white/15 hover:border-white/40'
                }`}
              >
                {demo.label}
              </button>
            );
          })}
        </div>

        <div>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F6EF] text-balance">
            {currentConfig.headline}
          </h3>
          <p className="mt-2.5 text-sm text-white/75 leading-relaxed">
            {currentConfig.summary}
          </p>
        </div>

        {/* Indoor / Outdoor Toggle */}
        <div className="grid grid-cols-2 sm:flex items-center gap-2 p-1 rounded-xl bg-white/8 border border-white/12 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setSceneEnv('outdoor')}
            className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              sceneEnv === 'outdoor'
                ? 'bg-[#F8F6EF] text-[#151515]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" />
            Outdoor Sunlight
          </button>
          <button
            type="button"
            onClick={() => setSceneEnv('indoor')}
            className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              sceneEnv === 'indoor'
                ? 'bg-[#F8F6EF] text-[#151515]'
                : 'text-white/75 hover:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5 shrink-0" />
            Indoor Studio
          </button>
        </div>

        {/* Interactive Tint & Intensity Controls */}
        {(activeLens === 'tinted' || activeLens === 'photochromic' || activeLens === 'polarised') && (
          <div className="bg-white/6 border border-white/12 rounded-xl p-4 space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-white/75 font-medium">
                  {activeLens === 'photochromic' ? 'Simulated Daylight Exposure' : 'Lens Tint Intensity'}
                </span>
                <span className="font-mono text-[#D7F542] tabular-nums">{tintStrength}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={95}
                value={tintStrength}
                onChange={(e) => setTintStrength(Number(e.target.value))}
                aria-label="Adjust simulated lens tint intensity"
                className="w-full accent-[#D7F542] cursor-pointer"
              />
            </div>

            {activeLens === 'tinted' && (
              <div className="flex items-center gap-2.5">
                <span className="text-xs text-white/70">Tint Tone:</span>
                {TINT_HUES.map((hue) => (
                  <button
                    key={hue.name}
                    type="button"
                    title={hue.name}
                    aria-label={hue.name}
                    onClick={() => setCustomHue(hue.hex)}
                    className={`w-6 h-6 rounded-full cursor-pointer ${
                      customHue === hue.hex ? 'ring-2 ring-offset-2 ring-offset-[#151515] ring-[#D7F542]' : ''
                    }`}
                    style={{ backgroundColor: hue.hex }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Explicit Illustrative Disclaimer */}
        <p className="text-xs text-white/55 leading-relaxed border-t border-white/12 pt-4">
          Illustrative simulation only: visual comparisons demonstrate general optical concepts and do not guarantee specific prescription or clinical performance.
        </p>

        <button
          type="button"
          onClick={() => {
            setBookingPrefill({ serviceId: 'lens-consultation' });
            navigate('/book');
          }}
          className="inline-flex items-center gap-2 px-5 py-3 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl transition-colors cursor-pointer"
        >
          <Calendar className="w-4 h-4" />
          Discuss Lens Options With an Optician
        </button>
      </div>

      {/* Right Draggable Before-and-After Comparison Stage */}
      <div className="lg:col-span-7">
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative aspect-[4/3] sm:aspect-[16/10] w-full rounded-2xl overflow-hidden border border-white/15 select-none touch-none cursor-ew-resize bg-black"
        >
          {/* Left Layer: Standard / Unfiltered Glare */}
          <div className="absolute inset-0" style={{ filter: beforeFilter }}>
            <ResilientImage
              src={sceneImg}
              alt="Standard unfiltered environmental scene"
              fallbackTitle="SPEXSY Lens Lab Comparison"
              className="w-full h-full object-cover"
            />
            {/* Simulated surface glare wash on left side */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  sceneEnv === 'outdoor'
                    ? 'linear-gradient(125deg, rgba(255,255,255,0.28) 0%, transparent 55%, rgba(255,244,214,0.22) 100%)'
                    : 'linear-gradient(115deg, rgba(255,255,255,0.22) 0%, transparent 45%, rgba(191,219,254,0.18) 100%)',
              }}
            />
          </div>

          {/* Right Layer: Simulated SPEXSY Lens View clipped from sliderPct to 100% */}
          <div
            className="absolute inset-0"
            style={{
              clipPath: `inset(0 0 0 ${sliderPct}%)`,
              filter: afterFilter,
            }}
          >
            <ResilientImage
              src={sceneImg}
              alt={`Simulated ${currentConfig.label} lens view`}
              fallbackTitle={currentConfig.label}
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mix-blend-multiply transition-colors duration-200"
              style={{
                backgroundColor: activeOverlayHex,
                opacity: activeOverlayAlpha,
              }}
            />
          </div>

          {/* Labels */}
          <div className="pointer-events-none absolute top-4 left-4 bg-[#151515]/80 text-[#F8F6EF] px-3 py-1.5 rounded-lg text-[11px] font-semibold">
            Standard View
          </div>
          <div className="pointer-events-none absolute top-4 right-4 bg-[#D7F542] text-[#151515] px-3 py-1.5 rounded-lg text-[11px] font-bold">
            With {currentConfig.label}
          </div>

          {/* Draggable Divider Line & Handle */}
          <div
            style={{ left: `${sliderPct}%` }}
            className="pointer-events-none absolute inset-y-0 -translate-x-1/2 w-0.5 bg-[#D7F542] shadow-[0_0_14px_rgba(0,0,0,0.6)]"
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#D7F542] text-[#151515] shadow-xl flex items-center justify-center border-2 border-[#151515]">
              <MoveHorizontal className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* Accessible keyboard range fallback for slider */}
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 text-xs text-white/60">
          <span>Drag handle or use slider to compare</span>
          <input
            type="range"
            min={6}
            max={94}
            value={Math.round(sliderPct)}
            onChange={(e) => setSliderPct(Number(e.target.value))}
            aria-label="Lens comparison split position"
            className="w-full sm:w-36 accent-[#D7F542] cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
}
