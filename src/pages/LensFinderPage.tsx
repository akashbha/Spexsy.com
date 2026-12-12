import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Check,
  Info,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { VERIFIED_LENS_OPTIONS, VerifiedLensOption } from '../data/platformData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { SpexsyLogo } from '../components/SpexsyLogo';

export function LensFinderPage() {
  usePageMeta(
    "What's My Lens? — Interactive Lens Matcher | SPEXSY",
    'Answer quick lifestyle and preference questions to compare verified SPEXSY-offered lens options and book a studio lens consultation.'
  );

  const [primaryEnv, setPrimaryEnv] = useState<'screens' | 'mixed' | 'outdoor'>(
    'mixed'
  );
  const [glareSensitivity, setGlareSensitivity] = useState<'low' | 'medium' | 'high'>(
    'medium'
  );
  const [pairPreference, setPairPreference] = useState<'one-pair' | 'dedicated-sun' | 'fashion-tint'>(
    'one-pair'
  );
  const [compareIds, setCompareIds] = useState<string[]>([
    'spexsy-screen-comfort',
    'spexsy-photochromic',
  ]);

  const { setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  const rankedLenses = useMemo(() => {
    const score = (lens: VerifiedLensOption): number => {
      let pts = 0;
      if (primaryEnv === 'screens') {
        if (lens.id === 'spexsy-screen-comfort') pts += 5;
        if (lens.id === 'spexsy-clear-ar') pts += 4;
      } else if (primaryEnv === 'mixed') {
        if (lens.id === 'spexsy-photochromic') pts += 5;
        if (lens.id === 'spexsy-screen-comfort') pts += 3;
      } else {
        if (lens.id === 'spexsy-polarised-sun') pts += 5;
        if (lens.id === 'spexsy-photochromic') pts += 4;
      }

      if (glareSensitivity === 'high') {
        pts += lens.characteristics.glareControl;
      } else if (glareSensitivity === 'low') {
        pts += lens.characteristics.indoorClarity;
      }

      if (pairPreference === 'one-pair' && lens.id === 'spexsy-photochromic') pts += 4;
      if (pairPreference === 'dedicated-sun' && lens.id === 'spexsy-polarised-sun') pts += 4;
      if (pairPreference === 'fashion-tint' && lens.id === 'spexsy-studio-tinted') pts += 5;

      return pts;
    };

    return [...VERIFIED_LENS_OPTIONS].sort((a, b) => score(b) - score(a));
  }, [primaryEnv, glareSensitivity, pairPreference]);

  const topMatch = rankedLenses[0];
  const comparedLenses = VERIFIED_LENS_OPTIONS.filter((l) =>
    compareIds.includes(l.id)
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id].slice(-3)
    );
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              DISCOVER · WHAT’S MY LENS? · GUIDED MATCHER
            </p>
          </div>
          <h1 className="font-display text-[clamp(2.2rem,4.3vw,3.7rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
            Match your everyday routine with SPEXSY-offered lenses.
          </h1>
          <p className="text-sm sm:text-base text-[#52524E] leading-relaxed">
            Adjust your daily environment and preference controls below to compare verified SPEXSY lens categories side by side before your in-store lens consultation.
          </p>
        </div>

        {/* Interactive Preference Selector */}
        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#151515] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#3448F5]" />
              1. Primary Light Environment
            </p>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  { id: 'screens', label: 'Mostly Indoors & Screens' },
                  { id: 'mixed', label: 'Indoor / Outdoor Transitions' },
                  { id: 'outdoor', label: 'Bright Roads & Outdoor Sun' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPrimaryEnv(opt.id)}
                  className={`px-4 py-2.5 rounded-xl text-left text-xs font-bold border cursor-pointer transition-colors ${
                    primaryEnv === opt.id
                      ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                      : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#151515]">
              2. Glare &amp; Reflection Sensitivity
            </p>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  { id: 'low', label: 'Mild — prioritise pure clear view' },
                  { id: 'medium', label: 'Moderate — screens & overhead lights' },
                  { id: 'high', label: 'High — strong daylight or road glare' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGlareSensitivity(opt.id)}
                  className={`px-4 py-2.5 rounded-xl text-left text-xs font-bold border cursor-pointer transition-colors ${
                    glareSensitivity === opt.id
                      ? 'bg-[#3448F5] text-white border-[#3448F5]'
                      : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-[#151515]">
              3. Eyewear Wearing Style
            </p>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  { id: 'one-pair', label: 'Prefer one all-day adaptive pair' },
                  { id: 'dedicated-sun', label: 'Happy carrying dedicated sunglasses' },
                  { id: 'fashion-tint', label: 'Love expressive tinted aesthetics' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPairPreference(opt.id)}
                  className={`px-4 py-2.5 rounded-xl text-left text-xs font-bold border cursor-pointer transition-colors ${
                    pairPreference === opt.id
                      ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                      : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Top Personalised Match Hero */}
        <motion.div
          key={topMatch.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#D7F542]">
              <Sparkles className="w-4 h-4" />
              TOP MATCH FOR YOUR PREFERENCES · {topMatch.category.toUpperCase()}
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold">
              {topMatch.name}
            </h2>
            <p className="text-sm text-white/80 leading-relaxed max-w-xl">
              {topMatch.idealWhen}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {topMatch.bestFor.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-lg bg-white/10 text-xs font-semibold text-[#F8F6EF]"
                >
                  {tag}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setBookingPrefill({ serviceId: 'lens-consultation' });
                  navigate('/book?service=lens-consultation');
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                Book a Lens Consultation
              </button>
              <Link
                to="/care?tab=simulators"
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-[#F8F6EF] text-xs font-bold"
              >
                Preview in Vision Lab Simulator
              </Link>
            </div>
          </div>

          {/* Interactive SVG Lens Optical Illustration */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-white/5 border border-white/10">
            <svg viewBox="0 0 260 150" className="w-full max-w-[260px]" aria-hidden="true">
              <defs>
                <linearGradient id="lensSheen" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={topMatch.accentHex} stopOpacity="0.65" />
                  <stop offset="50%" stopColor="#F8F6EF" stopOpacity="0.18" />
                  <stop offset="100%" stopColor={topMatch.accentHex} stopOpacity="0.4" />
                </linearGradient>
              </defs>
              <ellipse
                cx="130"
                cy="75"
                rx="105"
                ry="54"
                fill="url(#lensSheen)"
                stroke="#F8F6EF"
                strokeWidth="2.5"
              />
              <path
                d="M 55 58 Q 110 34 175 46"
                fill="none"
                stroke="#D7F542"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.85"
              />
              <text
                x="130"
                y="82"
                textAnchor="middle"
                fill="#F8F6EF"
                fontSize="11"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {topMatch.category.toUpperCase()}
              </text>
            </svg>
            <p className="text-[11px] text-white/60 text-center mt-2">
              Illustrative optical profile — exact lens index &amp; prescription are verified in-store.
            </p>
          </div>
        </motion.div>

        {/* All Verified SPEXSY Lens Options + Side-by-Side Comparison */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-[#151515]">
              Compare SPEXSY-Offered Lens Options
            </h2>
            <p className="text-xs text-[#52524E]">
              Select up to 3 lenses to compare characteristics below
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {rankedLenses.map((lens, idx) => {
              const inCompare = compareIds.includes(lens.id);
              return (
                <div
                  key={lens.id}
                  className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 transition-all ${
                    inCompare
                      ? 'bg-white border-[#151515] shadow-md'
                      : 'bg-white/75 border-[#E4E0D5]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-[#3448F5]">
                        #{idx + 1} RANKED
                      </span>
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: lens.accentHex }}
                      />
                    </div>
                    <h3 className="font-display text-base font-bold text-[#151515]">
                      {lens.name}
                    </h3>
                    <p className="text-xs text-[#52524E] leading-relaxed">
                      {lens.tagline}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCompare(lens.id)}
                    className={`w-full py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                      inCompare
                        ? 'bg-[#151515] text-[#D7F542]'
                        : 'bg-[#F8F6EF] text-[#151515] border border-[#E4E0D5]'
                    }`}
                  >
                    {inCompare && <Check className="w-3.5 h-3.5" />}
                    {inCompare ? 'Comparing' : 'Compare'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Side-by-Side Characteristic Comparison Matrix */}
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E0D5] text-[#52524E]">
                  <th className="py-3 pr-4">Optical Characteristic (Illustrative)</th>
                  {comparedLenses.map((l) => (
                    <th key={l.id} className="py-3 px-4 font-display text-sm text-[#151515]">
                      {l.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE7]">
                {(
                  [
                    { key: 'glareControl', label: 'Glare Control' },
                    { key: 'indoorClarity', label: 'Indoor Clarity' },
                    { key: 'outdoorAdaptability', label: 'Outdoor Adaptability' },
                    { key: 'uvProtection', label: 'UV Protection' },
                  ] as const
                ).map((row) => (
                  <tr key={row.key}>
                    <td className="py-3.5 pr-4 font-bold text-[#151515]">
                      {row.label}
                    </td>
                    {comparedLenses.map((l) => {
                      const val = l.characteristics[row.key];
                      return (
                        <td key={l.id} className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-[#ECE9DF] overflow-hidden max-w-[120px]">
                              <div
                                className="h-full bg-[#3448F5]"
                                style={{ width: `${(val / 5) * 100}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold tabular-nums">
                              {val}/5
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-xs text-[#52524E] flex items-center gap-2">
          <Info className="w-4 h-4 text-[#3448F5] shrink-0" />
          Educational guidance only. Final lens choice, refractive index, and coating recommendations are finalised during your in-store optometrist evaluation.
        </p>
      </div>
    </div>
  );
}
