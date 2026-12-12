import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Layers,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { LEARN_MODULES, LearnModule } from '../data/platformData';
import { usePageMeta } from '../hooks/usePageMeta';
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { ResilientImage } from '../components/ResilientImage';

const CATEGORIES = [
  'All',
  'Lens Types',
  'Lens Coatings',
  'Eyewear Maintenance',
  'Cleaning & Hygiene',
] as const;

const COATING_LAYERS = [
  {
    name: 'Hydrophobic & Oleophobic Top Shield',
    color: '#D7F542',
    detail: 'Repels water droplets and skin oils for easier daily microfibre cleaning.',
  },
  {
    name: 'Multi-Layer Anti-Reflective Stack',
    color: '#3448F5',
    detail: 'Minimises distracting mirror reflections on video calls and evening drives.',
  },
  {
    name: 'Hard-Coat Scratch Barrier',
    color: '#FF794A',
    detail: 'Reinforces everyday durability against light airborne dust.',
  },
  {
    name: 'Precision Optical Lens Core',
    color: '#DCD2FF',
    detail: 'Crafted to your verified prescription or plano comfort profile.',
  },
];

export function LearnPage() {
  usePageMeta(
    'Lens Knowledge Centre — SPEXSY Optical Education',
    'Visual, interactive optical guides covering lens types, coatings, eyewear maintenance, and scratch-free lens cleaning.'
  );

  const [activeCategory, setActiveCategory] =
    useState<(typeof CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 150);
  const [expandedId, setExpandedId] = useState<string>(LEARN_MODULES[0].id);
  const [activeLayerIdx, setActiveLayerIdx] = useState<number>(0);
  const [videoModalModule, setVideoModalModule] = useState<LearnModule | null>(
    null
  );

  const filteredModules = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return LEARN_MODULES.filter((mod) => {
      const catMatch =
        activeCategory === 'All' || mod.category === activeCategory;
      const queryMatch =
        !q ||
        mod.title.toLowerCase().includes(q) ||
        mod.summary.toLowerCase().includes(q) ||
        mod.keyTakeaways.some((t) => t.toLowerCase().includes(q));
      return catMatch && queryMatch;
    });
  }, [activeCategory, debouncedQuery]);

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-12">
        {/* Editorial Hero Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              DISCOVER · LENS KNOWLEDGE CENTRE
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.9rem)] font-bold tracking-tight leading-[1.01] text-[#151515]">
              Optical clarity, decoded visually.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#52524E] max-w-2xl leading-relaxed">
              Explore lens architectures, multi-layer coatings, and scratch-free maintenance through visual guides—so you walk into your Bengaluru studio appointment informed and confident.
            </p>
          </div>

          {/* Search Bar */}
          <div className="lg:col-span-5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#52524E] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search coatings, polarised, cleaning, progressive..."
                aria-label="Search optical knowledge guides"
                className="w-full pl-11 pr-4 py-3.5 text-sm bg-white border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
              />
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                to="/quiz"
                className="font-bold text-[#3448F5] hover:underline inline-flex items-center gap-1"
              >
                Take Vision Profile Quiz
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <span className="text-[#E4E0D5]">|</span>
              <Link
                to="/lens-finder"
                className="font-bold text-[#151515] hover:text-[#3448F5] inline-flex items-center gap-1"
              >
                Try What’s My Lens?
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Interactive Visual Lens Coating Stack Explorer */}
        <section className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <p className="font-mono text-xs text-[#D7F542] inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              INTERACTIVE VISUAL GUIDE · LENS ANATOMY
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
              Inside a modern multi-coated SPEXSY lens.
            </h2>
            <p className="text-xs sm:text-sm text-white/70 leading-relaxed">
              Click any optical layer to inspect how surface treatments work together for visual clarity and cleaning ease.
            </p>

            <div className="p-4 rounded-xl bg-white/8 border border-white/15 space-y-1.5">
              <p className="font-mono text-[11px] text-[#D7F542]">
                LAYER {activeLayerIdx + 1} OF {COATING_LAYERS.length}
              </p>
              <p className="font-display text-lg font-bold">
                {COATING_LAYERS[activeLayerIdx].name}
              </p>
              <p className="text-xs text-white/80 leading-relaxed">
                {COATING_LAYERS[activeLayerIdx].detail}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-3">
            {COATING_LAYERS.map((layer, idx) => {
              const selected = idx === activeLayerIdx;
              return (
                <motion.button
                  key={layer.name}
                  type="button"
                  onClick={() => setActiveLayerIdx(idx)}
                  whileHover={{ x: 6 }}
                  className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                    selected
                      ? 'bg-white text-[#151515] border-white'
                      : 'bg-white/5 text-[#F8F6EF] border-white/15 hover:border-white/40'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: layer.color }}
                    />
                    <span className="font-display font-bold text-sm sm:text-base">
                      {layer.name}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] opacity-65 shrink-0">
                    0{idx + 1}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2.5 text-xs font-bold rounded-xl whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeCategory === cat
                  ? 'bg-[#151515] text-[#D7F542]'
                  : 'bg-white text-[#151515] border border-[#E4E0D5] hover:border-[#151515]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Visual Editorial Module Grid */}
        {filteredModules.length === 0 ? (
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-10 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-[#52524E] mx-auto" />
            <p className="font-display text-lg font-bold">
              No guides matched “{query}”
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveCategory('All');
              }}
              className="px-4 py-2 text-xs font-bold bg-[#D7F542] rounded-lg cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredModules.map((mod) => {
              const isOpen = expandedId === mod.id;
              return (
                <article
                  key={mod.id}
                  className="bg-white border border-[#E4E0D5] rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative aspect-[16/9] bg-[#ECE9DF] overflow-hidden">
                      <ResilientImage
                        src={mod.image}
                        alt={mod.title}
                        fallbackTitle={mod.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-[#151515]/85 text-[#F8F6EF] font-mono text-[10px] font-semibold">
                          {mod.category}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVideoModalModule(mod)}
                        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] text-[11px] font-bold shadow cursor-pointer hover:bg-[#c8e733]"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        {mod.videoPreview.duration}
                      </button>
                    </div>

                    <div className="p-6 space-y-3">
                      <p className="font-mono text-[11px] text-[#3448F5] font-semibold">
                        {mod.kicker}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#151515] leading-snug">
                        {mod.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">
                        {mod.summary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setExpandedId(isOpen ? '' : mod.id)}
                      className="w-full py-2.5 px-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-between text-xs font-bold text-[#151515] cursor-pointer hover:border-[#151515]"
                    >
                      <span>{isOpen ? 'Hide Guide Breakdown' : 'Read Key Optical Takeaways'}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden"
                        >
                          <div className="pt-4 space-y-3">
                            <ul className="space-y-2 text-xs text-[#151515] leading-relaxed">
                              {mod.keyTakeaways.map((tip) => (
                                <li key={tip} className="flex items-start gap-2">
                                  <span className="text-[#3448F5] font-bold">•</span>
                                  <span>{tip}</span>
                                </li>
                              ))}
                            </ul>
                            <div className="p-3.5 rounded-xl bg-[#DCD2FF]/40 text-xs text-[#151515] flex items-start gap-2">
                              <Sparkles className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                              <span>
                                <strong>Studio Tip:</strong> {mod.studioTip}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom Cross-Navigation Banner */}
        <div className="bg-[#D7F542] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div>
            <p className="font-mono text-xs font-bold text-[#151515]">
              NEXT STEP IN YOUR VISION JOURNEY
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
              Want a lens shortlist matched to your daily routine?
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/lens-finder"
              className="px-5 py-3 rounded-xl bg-[#151515] text-[#F8F6EF] text-xs font-bold inline-flex items-center gap-1.5"
            >
              Open What’s My Lens?
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/book?service=lens-consultation"
              className="px-5 py-3 rounded-xl bg-white text-[#151515] border border-[#151515]/20 text-xs font-bold"
            >
              Book Lens Consultation
            </Link>
          </div>
        </div>
      </div>

      {/* Interactive Video Storyboard Modal */}
      <AnimatePresence>
        {videoModalModule && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#151515]/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setVideoModalModule(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#F8F6EF] border border-[#E4E0D5] rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl"
            >
              <div className="relative aspect-video bg-[#151515]">
                <ResilientImage
                  src={videoModalModule.image}
                  alt={videoModalModule.title}
                  fallbackTitle={videoModalModule.title}
                  className="w-full h-full object-cover opacity-70"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#151515] via-transparent to-transparent flex flex-col justify-end p-5 text-[#F8F6EF]">
                  <span className="font-mono text-[11px] text-[#D7F542]">
                    EDUCATIONAL WALKTHROUGH PREVIEW · {videoModalModule.videoPreview.duration}
                  </span>
                  <h3 className="font-display text-xl font-bold mt-1">
                    {videoModalModule.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setVideoModalModule(null)}
                  aria-label="Close walkthrough modal"
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#151515]/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-xs font-bold text-[#151515]">
                  Covered Chapters (Illustrative Studio Guide):
                </p>
                <ol className="space-y-2 text-xs text-[#52524E]">
                  {videoModalModule.videoPreview.chapters.map((ch, idx) => (
                    <li
                      key={ch}
                      className="p-3 rounded-xl bg-white border border-[#E4E0D5] flex items-center gap-3"
                    >
                      <span className="font-mono font-bold text-[#3448F5]">
                        0{idx + 1}
                      </span>
                      <span className="font-semibold text-[#151515]">{ch}</span>
                    </li>
                  ))}
                </ol>
                <p className="text-[11px] text-[#52524E]">
                  Note: Hosted optical explainer video streams will mount here once connected to SPEXSY’s media bucket.
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
