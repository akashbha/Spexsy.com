import { PointerEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Info,
  Moon,
  MoveHorizontal,
  RotateCcw,
  Sun,
  Monitor,
  Sparkles,
} from 'lucide-react';
import { ASSETS } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { ResilientImage } from './ResilientImage';

type SimSceneId =
  | 'daylight-glare'
  | 'night-driving'
  | 'road-reflections'
  | 'indoor-lighting'
  | 'outdoor-sun'
  | 'lens-tints';

interface SimSceneConfig {
  id: SimSceneId;
  label: string;
  envLabel: string;
  image: string;
  recommendedLens: string;
  description: string;
  defaultGlare: number;
  defaultTint: number;
  tintHex: string;
}

const SIM_SCENES: SimSceneConfig[] = [
  {
    id: 'daylight-glare',
    label: 'Daylight Glare',
    envLabel: 'Outdoor Noon Sunlight',
    image: ASSETS.lensOutdoor,
    recommendedLens: 'Polarised Sun Lens',
    description:
      'Compare intense afternoon sunlight wash (left) against balanced contrast through a simulated polarised filter (right).',
    defaultGlare: 70,
    defaultTint: 65,
    tintHex: '#0F5132',
  },
  {
    id: 'night-driving',
    label: 'Night-Driving Glare',
    envLabel: 'Evening / Night Commute',
    image: ASSETS.lensOutdoor,
    recommendedLens: 'Multi-Coat Anti-Reflective',
    description:
      'Illustrates distracting oncoming headlight halos on an uncoated surface (left) versus calmer contrast with an anti-reflective stack (right).',
    defaultGlare: 78,
    defaultTint: 12,
    tintHex: '#1E293B',
  },
  {
    id: 'road-reflections',
    label: 'Road Reflections',
    envLabel: 'Wet Asphalt & Horizon Bounce',
    image: ASSETS.lensOutdoor,
    recommendedLens: 'Polarised Commute Lens',
    description:
      'Visualises horizontal glare reflected off bright pavements and car bonnets compared with directional glare softening.',
    defaultGlare: 75,
    defaultTint: 60,
    tintHex: '#334155',
  },
  {
    id: 'indoor-lighting',
    label: 'Indoor Lighting',
    envLabel: 'Office LEDs & Monitors',
    image: ASSETS.lensIndoor,
    recommendedLens: 'Digital Screen Comfort + AR',
    description:
      'Compares washed-out overhead LED reflection on untreated glass against calm desk contrast during extended screen work.',
    defaultGlare: 60,
    defaultTint: 18,
    tintHex: '#3448F5',
  },
  {
    id: 'outdoor-sun',
    label: 'Outdoor Environments',
    envLabel: 'Indoor-to-Outdoor UV Shift',
    image: ASSETS.lookbookFashion,
    recommendedLens: 'Photochromic Adaptive Lens',
    description:
      'Preview how UV-reactive adaptive lenses shift smoothly in bright outdoor environments while preserving detail.',
    defaultGlare: 65,
    defaultTint: 72,
    tintHex: '#43382E',
  },
  {
    id: 'lens-tints',
    label: 'Lens Tint Effects',
    envLabel: 'Studio Fashion & Comfort Washes',
    image: ASSETS.lensOutdoor,
    recommendedLens: 'Custom Studio Tinted Lens',
    description:
      'Experiment with Emerald, Warm Amber, Cobalt, and Coral tint densities to explore visual warmth and styling.',
    defaultGlare: 50,
    defaultTint: 58,
    tintHex: '#D97706',
  },
];

const TINT_SWATCHES = [
  { name: 'Warm Amber', hex: '#D97706' },
  { name: 'Emerald Sun', hex: '#0F5132' },
  { name: 'Cobalt Haze', hex: '#3448F5' },
  { name: 'Coral Sunset', hex: '#E11D48' },
];

export function VisionLabSimulator() {
  const [sceneId, setSceneId] = useState<SimSceneId>('daylight-glare');
  const [sliderPct, setSliderPct] = useState(50);
  const [glareIntensity, setGlareIntensity] = useState(70);
  const [tintStrength, setTintStrength] = useState(65);
  const [customHue, setCustomHue] = useState(TINT_SWATCHES[0].hex);
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const { setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  const activeScene = SIM_SCENES.find((s) => s.id === sceneId) || SIM_SCENES[0];

  const selectScene = (scene: SimSceneConfig) => {
    setSceneId(scene.id);
    setGlareIntensity(scene.defaultGlare);
    setTintStrength(scene.defaultTint);
  };

  const resetControls = () => {
    setSliderPct(50);
    setGlareIntensity(activeScene.defaultGlare);
    setTintStrength(activeScene.defaultTint);
    setCustomHue(TINT_SWATCHES[0].hex);
  };

  const updateFromClientX = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPct(Math.max(6, Math.min(94, pct)));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const isNight = sceneId === 'night-driving';
  const beforeFilter = isNight
    ? `brightness(${0.58 + glareIntensity * 0.002}) contrast(1.18) saturate(0.75)`
    : `brightness(${1.05 + glareIntensity * 0.004}) contrast(${1 - glareIntensity * 0.0018}) saturate(0.86)`;

  const afterFilter = isNight
    ? `brightness(0.68) contrast(1.25) saturate(1.05)`
    : `brightness(${1.02 - tintStrength * 0.0032}) contrast(1.16) saturate(1.14)`;

  const activeTintHex = sceneId === 'lens-tints' ? customHue : activeScene.tintHex;
  const activeTintAlpha =
    isNight ? 0.08 : Math.min(0.42, (tintStrength / 100) * 0.38);

  return (
    <div className="space-y-6">
      {/* Prominent Educational Simulation Disclaimer */}
      <div className="bg-[#FFF0E8] border border-[#FF794A]/35 rounded-2xl p-4 flex items-start gap-3 text-xs text-[#151515]">
        <Info className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>SPEXSY Vision Lab — Educational Simulation:</strong> These interactive visuals illustrate general concepts of glare, reflection, and lens tinting. They are <strong>not</strong> accurate clinical predictions of real-world optical performance.
        </p>
      </div>

      {/* Environment Selector Strip */}
      <div className="flex flex-wrap gap-2">
        {SIM_SCENES.map((scene) => {
          const active = scene.id === sceneId;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => selectScene(scene)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#151515] text-[#D7F542]'
                  : 'bg-white text-[#151515] border border-[#E4E0D5] hover:border-[#151515]'
              }`}
            >
              {scene.id === 'night-driving' ? (
                <Moon className="w-3.5 h-3.5" />
              ) : scene.id === 'indoor-lighting' ? (
                <Monitor className="w-3.5 h-3.5" />
              ) : scene.id === 'lens-tints' ? (
                <Sparkles className="w-3.5 h-3.5" />
              ) : (
                <Sun className="w-3.5 h-3.5" />
              )}
              {scene.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Draggable Before/After Comparison Stage */}
        <div className="lg:col-span-8 space-y-3">
          <div
            ref={stageRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            role="slider"
            tabIndex={0}
            aria-label="Drag to compare before and after simulated lens view"
            aria-valuemin={6}
            aria-valuemax={94}
            aria-valuenow={Math.round(sliderPct)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSliderPct((p) => Math.max(6, p - 4));
              if (e.key === 'ArrowRight') setSliderPct((p) => Math.min(94, p + 4));
            }}
            className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-[#151515] select-none touch-none cursor-ew-resize border border-[#151515]/15 shadow-lg"
          >
            {/* RIGHT / FULL BASE: AFTER (Simulated Lens Effect) */}
            <div className="absolute inset-0">
              <div className="w-full h-full" style={{ filter: afterFilter }}>
                <ResilientImage
                  src={activeScene.image}
                  alt={`${activeScene.label} simulated lens view`}
                  fallbackTitle={activeScene.label}
                  className="w-full h-full object-cover"
                />
              </div>
              <div
                className="absolute inset-0 pointer-events-none transition-colors duration-300"
                style={{
                  backgroundColor: activeTintHex,
                  opacity: activeTintAlpha,
                  mixBlendMode: 'multiply',
                }}
              />
            </div>

            {/* LEFT CLIPPED LAYER: BEFORE (Higher Glare / Uncoated Simulation) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
            >
              <div className="w-full h-full" style={{ filter: beforeFilter }}>
                <ResilientImage
                  src={activeScene.image}
                  alt={`${activeScene.label} untreated glare view`}
                  fallbackTitle={activeScene.label}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Glare / Reflection Graphical Overlay */}
              {isNight ? (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `radial-gradient(circle at 36% 54%, rgba(255,248,215,${(glareIntensity / 100) * 0.85}) 0%, rgba(255,220,160,${(glareIntensity / 100) * 0.25}) 18%, transparent 45%), radial-gradient(circle at 62% 52%, rgba(255,248,215,${(glareIntensity / 100) * 0.72}) 0%, transparent 32%)`,
                  }}
                />
              ) : sceneId === 'road-reflections' ? (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `linear-gradient(180deg, transparent 42%, rgba(255,255,255,${(glareIntensity / 100) * 0.65}) 68%, rgba(255,250,235,${(glareIntensity / 100) * 0.45}) 100%)`,
                  }}
                />
              ) : (
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background: `linear-gradient(135deg, rgba(255,255,255,${(glareIntensity / 100) * 0.52}) 0%, transparent 58%)`,
                  }}
                />
              )}
            </div>

            {/* Corner Labels */}
            <span className="absolute top-4 left-4 px-3 py-1 rounded-md bg-[#151515]/80 text-[#F8F6EF] font-mono text-[11px] font-bold pointer-events-none">
              BEFORE · UNCOATED / GLARE
            </span>
            <span className="absolute top-4 right-4 px-3 py-1 rounded-md bg-[#D7F542] text-[#151515] font-mono text-[11px] font-bold pointer-events-none">
              AFTER · {activeScene.recommendedLens.toUpperCase()}
            </span>

            {/* Vertical Divider & Handle */}
            <div
              className="absolute inset-y-0 w-0.5 bg-[#F8F6EF] shadow-lg pointer-events-none"
              style={{ left: `${sliderPct}%` }}
            >
              <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[#D7F542] border-2 border-[#151515] text-[#151515] flex items-center justify-center shadow-xl">
                <MoveHorizontal className="w-5 h-5" />
              </div>
            </div>
          </div>

          <p className="text-xs text-[#52524E]">
            Drag left or right (or use arrow keys) to compare the simulated glare condition with the lens illustration.
          </p>
        </div>

        {/* Interactive Controls Panel */}
        <div className="lg:col-span-4 bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
          <div>
            <p className="font-mono text-[11px] font-bold text-[#3448F5]">
              {activeScene.envLabel.toUpperCase()}
            </p>
            <h3 className="mt-1 font-display text-xl font-bold text-[#151515]">
              {activeScene.label}
            </h3>
            <p className="mt-1.5 text-xs text-[#52524E] leading-relaxed">
              {activeScene.description}
            </p>
          </div>

          <div className="space-y-4 pt-3 border-t border-[#F2EFE7]">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <label htmlFor="sim-glare">Simulated Glare Intensity</label>
                <span className="font-mono">{glareIntensity}%</span>
              </div>
              <input
                id="sim-glare"
                type="range"
                min={15}
                max={100}
                value={glareIntensity}
                onChange={(e) => setGlareIntensity(Number(e.target.value))}
                className="w-full accent-[#FF794A] cursor-pointer"
              />
            </div>

            {!isNight && (
              <div>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <label htmlFor="sim-tint">Lens Filter / Tint Density</label>
                  <span className="font-mono">{tintStrength}%</span>
                </div>
                <input
                  id="sim-tint"
                  type="range"
                  min={0}
                  max={90}
                  value={tintStrength}
                  onChange={(e) => setTintStrength(Number(e.target.value))}
                  className="w-full accent-[#3448F5] cursor-pointer"
                />
              </div>
            )}

            {sceneId === 'lens-tints' && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#151515]">Select Tint Hue</p>
                <div className="flex flex-wrap gap-2">
                  {TINT_SWATCHES.map((sw) => (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() => setCustomHue(sw.hex)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border flex items-center gap-1.5 cursor-pointer ${
                        customHue === sw.hex
                          ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                          : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: sw.hex }}
                      />
                      {sw.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#F2EFE7] flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                setBookingPrefill({ serviceId: 'lens-consultation' });
                navigate('/book?service=lens-consultation');
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Book a Lens Consultation
            </button>

            <button
              type="button"
              onClick={resetControls}
              className="w-full py-2.5 px-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Simulator Controls
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
