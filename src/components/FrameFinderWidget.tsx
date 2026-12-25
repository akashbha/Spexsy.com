import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Heart,
  RotateCcw,
  Scale,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { directionalStepVariants, SPEXSY_TRANSITIONS } from '../config/motion';
import { Product, StylePersonality, UsageType } from '../types/spexsy';
import { useSpexsy } from '../context/SpexsyContext';
import { journeyService, type FrameQuizProgressState } from '../services/journeyService';
import { QuizResumeCard } from './ContinueJourney';
import { ResilientImage } from './ResilientImage';

type FaceOrShapeChoice = 'Round' | 'Oval' | 'Square' | 'Heart';
type ColorPref = 'Cobalt' | 'Amber' | 'Coral' | 'Mint' | 'Gold';
type WeightFeelPref = 'featherlight' | 'balanced' | 'sculptural' | 'any';

interface QuizAnswers {
  faceShape: FaceOrShapeChoice;
  style: StylePersonality;
  color: ColorPref;
  usage: UsageType;
  weightFeel: WeightFeelPref;
}

const TOTAL_STEPS = 5;

export function FrameFinderWidget() {
  const { products, wishlistIds, toggleWishlist, compareIds, toggleCompare, setBookingPrefill } =
    useSpexsy();
  const navigate = useNavigate();

  const [step, setStep] = useState(0); // 0..4 questions, 5 = results
  const [direction, setDirection] = useState(1);
  const goToStep = (next: number) => {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };
  const [answers, setAnswers] = useState<QuizAnswers>({
    faceShape: 'Round',
    style: 'Bold Editorial',
    color: 'Cobalt',
    usage: 'Daily Optical',
    weightFeel: 'any',
  });
  const [savedQuiz, setSavedQuiz] = useState<FrameQuizProgressState | null>(null);

  useEffect(() => {
    const store = journeyService.load();
    if (journeyService.isFrameQuizActive(store) && store.frameQuiz) {
      setSavedQuiz(store.frameQuiz);
    }
  }, []);

  useEffect(() => {
    if (step >= 1 && step < TOTAL_STEPS) {
      journeyService.saveFrameQuiz({ step, answers });
      setSavedQuiz(null);
    } else if (step >= TOTAL_STEPS) {
      journeyService.clearFrameQuiz();
    }
  }, [step, answers]);

  // Deterministic matching engine across all 5 dimensions
  const recommendations = useMemo(() => {
    const scored = products.map((product) => {
      let score = 0;
      const reasons: string[] = [];

      if (product.faceShapes.includes(answers.faceShape)) {
        score += 3;
        reasons.push(`Balances ${answers.faceShape.toLowerCase()} contours`);
      }
      if (product.styleTags.includes(answers.style)) {
        score += 3;
        reasons.push(`${answers.style} silhouette`);
      }
      if (product.usageTags.includes(answers.usage)) {
        score += 4;
        reasons.push(`Suited for ${answers.usage.toLowerCase()}`);
      }
      if (product.variants.some((v) => v.colorFamily === answers.color)) {
        score += 2;
        reasons.push(`Available in ${answers.color}`);
      }

      const matchesWeight =
        answers.weightFeel === 'any' ||
        (answers.weightFeel === 'featherlight' && product.weightGrams <= 16) ||
        (answers.weightFeel === 'balanced' &&
          product.weightGrams > 16 &&
          product.weightGrams <= 22) ||
        (answers.weightFeel === 'sculptural' && product.weightGrams > 22);
      if (matchesWeight) {
        score += 2;
      }

      return { product, score, reasons };
    });

    return scored
      .sort((a, b) => b.score - a.score || a.product.weightGrams - b.product.weightGrams)
      .slice(0, 3);
  }, [products, answers]);

  const handleBookTrialAll = (matchedProducts: Product[]) => {
    setBookingPrefill({
      serviceId: 'frame-trial',
      trialFrameIds: matchedProducts.map((p) => p.id),
    });
    navigate('/book');
  };

  const progressPct = step >= TOTAL_STEPS ? 100 : ((step + 1) / TOTAL_STEPS) * 100;

  return (
    <div className="bg-white border border-[#151515]/12 rounded-2xl p-4 sm:p-8 lg:p-10">
      {/* Top Progress Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#E4E0D5]">
        <div>
          <p className="font-mono text-xs text-[#3448F5] font-semibold">
            {step < TOTAL_STEPS
              ? `STEP 0${step + 1} / 0${TOTAL_STEPS}`
              : 'YOUR PERSONALIZED MATCHES'}
          </p>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
            {step === 0 && 'Which face shape feels closest to yours?'}
            {step === 1 && 'What eyewear personality fits your wardrobe?'}
            {step === 2 && 'Pick your preferred colour direction'}
            {step === 3 && 'How will you wear these frames most?'}
            {step === 4 && 'What frame weight & build feels best on you?'}
            {step === 5 && 'Curated SPEXSY frames matched to your inputs'}
          </h3>
        </div>

        {step > 0 && (
          <button
            type="button"
            onClick={() => {
              journeyService.clearFrameQuiz();
              setSavedQuiz(null);
              goToStep(0);
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-semibold text-[#52524E] hover:text-[#151515] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart Quiz
          </button>
        )}
      </div>

      {step === 0 && savedQuiz && (
        <div className="mt-5">
          <QuizResumeCard
            title="Find your perfect frame"
            completedCount={savedQuiz.step}
            totalCount={TOTAL_STEPS}
            onContinue={() => {
              setAnswers(savedQuiz.answers);
              goToStep(savedQuiz.step);
              setSavedQuiz(null);
            }}
            onRestart={() => {
              journeyService.clearFrameQuiz();
              setSavedQuiz(null);
            }}
            onDismiss={() => {
              journeyService.dismissFrameQuiz();
              setSavedQuiz(null);
            }}
          />
        </div>
      )}

      {/* Animated Progress Bar */}
      <div className="h-1.5 bg-[#ECE9DF] rounded-full overflow-hidden mt-5 mb-8">
        <motion.div
          className="h-full bg-[#3448F5]"
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>

      {/* Quiz Steps */}
      <AnimatePresence mode="wait" custom={direction}>
        {step === 0 && (
          <motion.div
            key="q0"
            custom={direction}
            variants={directionalStepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPEXSY_TRANSITIONS.panel}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
          >
            {(
              [
                { id: 'Round', note: 'Soft curved cheeks, balanced width & length', path: 'M 40 12 C 62 12 72 28 72 48 C 72 68 60 80 40 80 C 20 80 8 68 8 48 C 8 28 18 12 40 12 Z' },
                { id: 'Oval', note: 'Gently tapered chin, evenly balanced proportions', path: 'M 40 8 C 58 8 68 26 68 48 C 68 70 56 84 40 84 C 24 84 12 70 12 48 C 12 26 22 8 40 8 Z' },
                { id: 'Square', note: 'Defined jawline with broad forehead & cheekbones', path: 'M 40 12 C 62 12 70 22 70 46 L 68 70 C 66 78 56 82 40 82 C 24 82 14 78 12 70 L 10 46 C 10 22 18 12 40 12 Z' },
                { id: 'Heart', note: 'Broader browline narrowing gracefully toward chin', path: 'M 40 12 C 64 12 72 26 68 46 C 64 64 50 78 40 84 C 30 78 16 64 12 46 C 8 26 16 12 40 12 Z' },
              ] as const
            ).map((opt) => {
              const selected = answers.faceShape === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setAnswers((a) => ({ ...a, faceShape: opt.id }));
                    goToStep(1);
                  }}
                  className={`p-4 sm:p-5 rounded-2xl border text-left transition-all cursor-pointer flex sm:flex-col items-center sm:items-start gap-3.5 sm:gap-3 ${
                    selected
                      ? 'bg-[#DCD2FF]/45 border-[#3448F5]'
                      : 'bg-[#F8F6EF] border-[#E4E0D5] hover:border-[#151515]'
                  }`}
                >
                  <svg viewBox="0 0 80 92" className="w-14 h-16" aria-hidden="true">
                    <path
                      d={opt.path}
                      fill="#FFFFFF"
                      stroke="#151515"
                      strokeWidth="2.5"
                    />
                    <rect x="17" y="34" width="19" height="13" rx="4" fill="#3448F5" fillOpacity="0.2" stroke="#3448F5" strokeWidth="2" />
                    <rect x="44" y="34" width="19" height="13" rx="4" fill="#3448F5" fillOpacity="0.2" stroke="#3448F5" strokeWidth="2" />
                    <line x1="36" y1="40" x2="44" y2="40" stroke="#3448F5" strokeWidth="2" />
                  </svg>
                  <div>
                    <p className="font-display text-lg font-bold text-[#151515]">{opt.id}</p>
                    <p className="text-xs text-[#52524E] mt-1">{opt.note}</p>
                  </div>
                </button>
              );
            })}
          </motion.div>
        )}

        {step === 1 && (
          <motion.div
            key="q1"
            custom={direction}
            variants={directionalStepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPEXSY_TRANSITIONS.panel}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {(
              [
                { id: 'Minimal', desc: 'Featherweight titanium, thin rims, understated precision', accent: '#ECE9DF' },
                { id: 'Bold Editorial', desc: 'Sculpted bevels, statement thickness, fashion-forward lines', accent: '#FF794A' },
                { id: 'Classic Studio', desc: 'Timeless silhouettes elevated with warm tortoise & gold', accent: '#DCD2FF' },
                { id: 'Playful Colour', desc: 'Translucent cobalt, frosted mint, and electric lime energy', accent: '#D7F542' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAnswers((a) => ({ ...a, style: opt.id }));
                  goToStep(2);
                }}
                className={`p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                  answers.style === opt.id
                    ? 'border-[#151515] bg-[#151515] text-[#F8F6EF]'
                    : 'border-[#E4E0D5] bg-[#F8F6EF] hover:border-[#151515]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block w-8 h-8 rounded-lg mb-4 border border-black/10"
                  style={{ backgroundColor: opt.accent }}
                />
                <p className="font-display text-lg font-bold">{opt.id}</p>
                <p className="text-xs opacity-75 mt-1.5 leading-relaxed">{opt.desc}</p>
              </button>
            ))}
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="q2"
            custom={direction}
            variants={directionalStepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPEXSY_TRANSITIONS.panel}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4"
          >
            {(
              [
                { id: 'Cobalt', label: 'Electric Cobalt', hex: '#3448F5' },
                { id: 'Amber', label: 'Warm Tortoise', hex: '#C47B2B' },
                { id: 'Coral', label: 'Coral Vermilion', hex: '#FF4D3D' },
                { id: 'Mint', label: 'Frosted Mint', hex: '#4FB89D' },
                { id: 'Gold', label: 'Champagne Gold', hex: '#C5A875' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAnswers((a) => ({ ...a, color: opt.id }));
                  goToStep(3);
                }}
                className={`p-5 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center gap-3 ${
                  answers.color === opt.id
                    ? 'border-[#151515] bg-[#F8F6EF] ring-2 ring-[#3448F5]'
                    : 'border-[#E4E0D5] bg-[#F8F6EF] hover:border-[#151515]'
                }`}
              >
                <span
                  className="w-12 h-12 rounded-full border border-black/10"
                  style={{ backgroundColor: opt.hex }}
                />
                <span className="font-display text-sm font-bold text-[#151515]">
                  {opt.label}
                </span>
              </button>
            ))}
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="q3"
            custom={direction}
            variants={directionalStepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPEXSY_TRANSITIONS.panel}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {(
              [
                { id: 'Daily Optical', desc: 'All-day prescription comfort from commute to evening' },
                { id: 'Screen & Study', desc: 'Laptops, design studios, coding, and college lectures' },
                { id: 'Outdoor Sun', desc: 'Bright sun protection and editorial statement sunglasses' },
                { id: 'Kids & Active', desc: 'Flexible TR-90 frames scaled for children and juniors' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAnswers((a) => ({ ...a, usage: opt.id }));
                  goToStep(4);
                }}
                className={`p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                  answers.usage === opt.id
                    ? 'border-[#3448F5] bg-[#3448F5] text-white'
                    : 'border-[#E4E0D5] bg-[#F8F6EF] hover:border-[#151515]'
                }`}
              >
                <p className="font-display text-lg font-bold">{opt.id}</p>
                <p className="text-xs opacity-80 mt-1.5 leading-relaxed">{opt.desc}</p>
              </button>
            ))}
          </motion.div>
        )}

        {step === 4 && (
          <motion.div
            key="q4"
            custom={direction}
            variants={directionalStepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPEXSY_TRANSITIONS.panel}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            {(
              [
                {
                  id: 'featherlight',
                  label: 'Featherlight (≤ 16g)',
                  desc: 'Beta-titanium & flexible TR-90 for barely-there all-day wear',
                },
                {
                  id: 'balanced',
                  label: 'Balanced Everyday (17–22g)',
                  desc: 'Refined bio-acetate & mixed metal with steady poise',
                },
                {
                  id: 'sculptural',
                  label: 'Bold Sculptural (23g+)',
                  desc: 'Architectural bevels & statement sun silhouettes',
                },
                {
                  id: 'any',
                  label: 'Show Best Style Match',
                  desc: 'Prioritise face shape, colour, and optical silhouette',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setAnswers((a) => ({ ...a, weightFeel: opt.id }));
                  goToStep(5);
                }}
                className="p-5 rounded-2xl border border-[#E4E0D5] bg-[#F8F6EF] hover:border-[#151515] hover:bg-[#D7F542]/40 text-left transition-all cursor-pointer"
              >
                <p className="font-display text-lg font-bold text-[#151515] tabular-nums">
                  {opt.label}
                </p>
                <p className="text-xs text-[#52524E] mt-1.5">{opt.desc}</p>
              </button>
            ))}
          </motion.div>
        )}

        {step === 5 && (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl p-4">
              <p className="text-xs sm:text-sm text-[#151515]">
                Profile: <strong>{answers.faceShape} face</strong> · <strong>{answers.style}</strong> ·{' '}
                <strong>{answers.color}</strong> · <strong>{answers.usage}</strong>
              </p>
              <button
                type="button"
                onClick={() => handleBookTrialAll(recommendations.map((r) => r.product))}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                Book In-Store Trial for All 3 Matches
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {recommendations.map(({ product, reasons }, idx) => {
                const isSaved = wishlistIds.includes(product.id);
                const isCompared = compareIds.includes(product.id);
                return (
                  <div
                    key={product.id}
                    className="bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-white overflow-hidden">
                        <ResilientImage
                          src={product.variants[0].image}
                          alt={product.name}
                          fallbackTitle={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5">
                        <p className="font-mono text-[11px] font-semibold text-[#3448F5]">
                          MATCH 0{idx + 1} · IN-STORE TRIAL
                        </p>
                        <div className="mt-1 flex items-baseline justify-between gap-2">
                          <h4 className="font-display text-lg font-bold text-[#151515]">
                            {product.name}
                          </h4>
                          <span className="font-mono text-xs font-semibold text-[#52524E] tabular-nums shrink-0">
                            {product.weightGrams}g · {product.fitSize}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-[#52524E] leading-relaxed">
                          {reasons.slice(0, 2).join(' · ') || product.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => toggleWishlist(product.id)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            isSaved
                              ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                              : 'bg-white border-[#E4E0D5] text-[#151515]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(product.id)}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            isCompared
                              ? 'bg-[#3448F5] text-white border-[#3448F5]'
                              : 'bg-white border-[#E4E0D5] text-[#151515]'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                          {isCompared ? 'Added' : 'Compare'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/product/${product.slug}`)}
                        className="w-full py-2.5 text-xs font-bold text-[#151515] bg-white hover:bg-[#151515] hover:text-[#F8F6EF] border border-[#E4E0D5] rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Inspect Frame
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step Footer Navigation */}
      {step < TOTAL_STEPS && (
        <div className="mt-8 pt-5 border-t border-[#E4E0D5] flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => goToStep(Math.max(0, step - 1))}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#52524E] hover:text-[#151515] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed rounded-lg active:scale-[0.98] transition-transform"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Previous Step
          </button>

          <button
            type="button"
            onClick={() => goToStep(Math.min(TOTAL_STEPS, step + 1))}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-lg transition-colors cursor-pointer active:scale-[0.98]"
          >
            {step === TOTAL_STEPS - 1 ? 'See My Recommendations' : 'Skip / Next'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
