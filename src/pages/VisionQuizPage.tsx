import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  Compass,
  Info,
  Laptop,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { directionalStepVariants, SPEXSY_TRANSITIONS } from '../config/motion';
import { useSpexsy } from '../context/SpexsyContext';
import { journeyService, type VisionQuizProgressState } from '../services/journeyService';
import { QuizResumeCard } from '../components/ContinueJourney';
import { SpexsyLogo } from '../components/SpexsyLogo';

interface QuizOption {
  value: string;
  label: string;
  detail: string;
  accent: string;
}

interface QuizStep {
  id: string;
  title: string;
  subtitle: string;
  options: QuizOption[];
}

const QUIZ_STEPS: QuizStep[] = [
  {
    id: 'screens',
    title: 'How many hours a day do you spend on screens?',
    subtitle: 'Include laptops, phones, tablets, and studio monitors.',
    options: [
      { value: 'light', label: 'Under 3 hours', detail: 'Mostly offline, reading, or active routines', accent: '#D7F542' },
      { value: 'moderate', label: '3 – 6 hours', detail: 'Balanced mix of screen work and offline time', accent: '#DCD2FF' },
      { value: 'heavy', label: '6 – 10+ hours', detail: 'Extended desk, coding, study, or creative sessions', accent: '#3448F5' },
    ],
  },
  {
    id: 'outdoors',
    title: 'How is your time split between indoors and outdoors?',
    subtitle: 'Helps highlight UV protection and adaptive tint considerations.',
    options: [
      { value: 'mostly-indoor', label: 'Mostly Indoors', detail: 'Office, home studio, classrooms, cafes', accent: '#DCD2FF' },
      { value: 'hybrid', label: 'Indoor & Outdoor Mix', detail: 'Frequent transitions between rooms and daylight', accent: '#D7F542' },
      { value: 'mostly-outdoor', label: 'Frequently Outdoors', detail: 'Fieldwork, campus walks, sunny travel', accent: '#FF794A' },
    ],
  },
  {
    id: 'driving',
    title: 'What best describes your daily commute or driving?',
    subtitle: 'Glare and reflections behave differently across daytime and evening roads.',
    options: [
      { value: 'minimal', label: 'Rarely Drive / Ride', detail: 'Mostly metro, walking, or passenger commutes', accent: '#DCD2FF' },
      { value: 'day-commute', label: 'Bright Daytime Commutes', detail: 'Sunny roads, reflective traffic, outdoor parking', accent: '#D7F542' },
      { value: 'night-commute', label: 'Evening & Night Driving', detail: 'Headlights, streetlamps, wet road reflections', accent: '#3448F5' },
    ],
  },
  {
    id: 'work',
    title: 'What is your primary work or study environment?',
    subtitle: 'Overhead lighting and posture shape daily visual comfort.',
    options: [
      { value: 'office-studio', label: 'Bright Office / Studio', detail: 'LED panels, glass partitions, video meetings', accent: '#3448F5' },
      { value: 'home-study', label: 'Home Desk / Campus', detail: 'Mixed daylight windows and evening lamps', accent: '#D7F542' },
      { value: 'mobile', label: 'Always On The Move', detail: 'Client visits, site rounds, dynamic lighting', accent: '#FF794A' },
    ],
  },
  {
    id: 'lifestyle',
    title: 'Which eyewear aesthetic feels most like you?',
    subtitle: 'Style comfort matters just as much as optical clarity.',
    options: [
      { value: 'featherlight', label: 'Featherlight & Minimal', detail: 'Barely-there titanium or slim architectural rims', accent: '#DCD2FF' },
      { value: 'expressive', label: 'Bold & Sculptural', detail: 'Rich bio-acetate silhouettes and statement colours', accent: '#FF794A' },
      { value: 'versatile', label: 'One-Pair Versatile', detail: 'Clean studio classic suited to every occasion', accent: '#D7F542' },
    ],
  },
  {
    id: 'usage',
    title: 'How do you currently use eyewear?',
    subtitle: 'Helps our studio team tailor your upcoming visit.',
    options: [
      { value: 'everyday-rx', label: 'Full-Time Prescription', detail: 'Wear glasses from morning to night', accent: '#3448F5' },
      { value: 'task-specific', label: 'Reading / Screen / Driving', detail: 'Put them on for specific tasks or commutes', accent: '#D7F542' },
      { value: 'first-time', label: 'Exploring First Pair / Upgrade', detail: 'Ready for a fresh checkup and frame guidance', accent: '#FF794A' },
    ],
  },
];

export function VisionQuizPage() {

  const [stepIdx, setStepIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [finished, setFinished] = useState(false);
  const [savedQuiz, setSavedQuiz] = useState<VisionQuizProgressState | null>(null);

  useEffect(() => {
    const store = journeyService.load();
    if (journeyService.isVisionQuizActive(store) && store.visionQuiz) {
      setSavedQuiz(store.visionQuiz);
    }
  }, []);

  const { setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  useEffect(() => {
    if (finished) {
      journeyService.clearVisionQuiz();
      setSavedQuiz(null);
    } else if (Object.keys(answers).length > 0) {
      journeyService.saveVisionQuiz({ stepIdx, answers });
      setSavedQuiz(null);
    }
  }, [stepIdx, answers, finished]);

  const currentStep = QUIZ_STEPS[stepIdx];
  const progressPct = finished
    ? 100
    : Math.round(((stepIdx + 1) / QUIZ_STEPS.length) * 100);

  const handleSelect = (val: string) => {
    const next = { ...answers, [currentStep.id]: val };
    setAnswers(next);
    setDirection(1);
    if (stepIdx < QUIZ_STEPS.length - 1) {
      window.setTimeout(() => setStepIdx((s) => s + 1), 160);
    } else {
      window.setTimeout(() => setFinished(true), 180);
    }
  };

  // Non-clinical lifestyle profile summary builder
  const profileSummary = (() => {
    const heavyScreens = answers.screens === 'heavy';
    const outdoor = answers.outdoors === 'mostly-outdoor' || answers.outdoors === 'hybrid';
    const nightDrive = answers.driving === 'night-commute';

    const title = heavyScreens && outdoor
      ? 'Hybrid Digital & Daylight Explorer'
      : heavyScreens
        ? 'High-Screen Studio Focus Profile'
        : outdoor
          ? 'Active Daylight & Commute Profile'
          : 'Balanced Everyday Visual Routine';

    const highlights: string[] = [];
    if (heavyScreens) {
      highlights.push(
        'Long daily screen hours make anti-reflective clarity and regular 20-20-20 focus breaks especially helpful to discuss with your optician.'
      );
    } else {
      highlights.push(
        'Your balanced screen load pairs well with crisp everyday clear anti-reflective lenses.'
      );
    }

    if (outdoor) {
      highlights.push(
        'Frequent indoor-to-outdoor transitions point toward exploring Photochromic adaptive lenses or a dedicated Polarised sun pair.'
      );
    }
    if (nightDrive) {
      highlights.push(
        'Evening and night road glare is a great topic to bring up during your in-store lens consultation—ask about multi-layer AR options.'
      );
    } else if (answers.driving === 'day-commute') {
      highlights.push(
        'Daytime glare control via polarised sun lenses can make bright afternoon commutes noticeably calmer.'
      );
    }

    return { title, highlights };
  })();

  return (
    <div className="bg-[#DCD2FF] min-h-screen spx-section">
      <div className="max-w-[1040px] mx-auto px-4 sm:px-8 space-y-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
            <p className="font-mono text-xs font-bold text-[#3448F5]">
              DISCOVER · VISION PROFILE QUIZ · NON-CLINICAL
            </p>
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3.4rem)] font-bold tracking-tight leading-[1.03] text-[#151515]">
            Map your daily light &amp; lifestyle habits.
          </h1>
        </div>

        {/* Non-Clinical Notice */}
        <div className="bg-[#F8F6EF] border border-[#151515]/15 rounded-2xl p-4 flex items-start gap-3 text-xs text-[#151515]">
          <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Non-Clinical Lifestyle Guide:</strong> This questionnaire summarises everyday lighting, screen, and commute habits to prepare helpful talking points for your studio visit. It does <strong>not</strong> test eyesight or diagnose vision conditions.
          </p>
        </div>

        <div className="bg-[#F8F6EF] border border-[#151515]/15 rounded-2xl p-6 sm:p-9 shadow-sm">
          {!finished && Object.keys(answers).length === 0 && savedQuiz && (
            <div className="mb-6">
              <QuizResumeCard
                title="Continue your vision profile"
                completedCount={Object.keys(savedQuiz.answers).length}
                totalCount={QUIZ_STEPS.length}
                onContinue={() => {
                  setAnswers(savedQuiz.answers);
                  setStepIdx(Math.min(QUIZ_STEPS.length - 1, savedQuiz.stepIdx));
                  setSavedQuiz(null);
                }}
                onRestart={() => {
                  journeyService.clearVisionQuiz();
                  setSavedQuiz(null);
                }}
                onDismiss={() => {
                  journeyService.dismissVisionQuiz();
                  setSavedQuiz(null);
                }}
              />
            </div>
          )}
          {/* Progress Header */}
          <div className="flex items-center justify-between gap-4 mb-3 text-xs font-mono font-bold text-[#151515]">
            <span>
              {finished
                ? 'PROFILE READY'
                : `QUESTION 0${stepIdx + 1} / 0${QUIZ_STEPS.length}`}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#E4E0D5] overflow-hidden mb-8">
            <motion.div
              className="h-full bg-[#3448F5]"
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>

          <AnimatePresence mode="wait" custom={direction}>
            {!finished ? (
              <motion.div
                key={currentStep.id}
                custom={direction}
                variants={directionalStepVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SPEXSY_TRANSITIONS.panel}
                className="space-y-6"
              >
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                    {currentStep.title}
                  </h2>
                  <p className="text-sm text-[#52524E] mt-1">
                    {currentStep.subtitle}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {currentStep.options.map((opt, idx) => {
                    const chosen = answers[currentStep.id] === opt.value;
                    const Icon =
                      stepIdx === 0
                        ? Laptop
                        : stepIdx === 1
                          ? Sun
                          : stepIdx === 2
                            ? Car
                            : stepIdx === 3
                              ? Compass
                              : Sparkles;
                    return (
                      <motion.button
                        key={opt.value}
                        type="button"
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleSelect(opt.value)}
                        className={`text-left p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                          chosen
                            ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                            : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#151515]"
                            style={{ backgroundColor: opt.accent }}
                          >
                            <Icon className="w-5 h-5" />
                          </span>
                          <span className="font-mono text-[11px] opacity-55">
                            0{idx + 1}
                          </span>
                        </div>
                        <div>
                          <p className="font-display text-lg font-bold">
                            {opt.label}
                          </p>
                          <p className="text-xs opacity-75 mt-1 leading-relaxed">
                            {opt.detail}
                          </p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-[#E4E0D5] flex items-center justify-between">
                  <button
                    type="button"
                    disabled={stepIdx === 0}
                    onClick={() => {
                      setDirection(-1);
                      setStepIdx((s) => Math.max(0, s - 1));
                    }}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#151515] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed rounded-lg active:scale-[0.98] transition-transform"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Previous
                  </button>
                  <span className="text-xs text-[#52524E]">
                    Select a card to advance
                  </span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="quiz-result"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 sm:p-8 space-y-3">
                  <SpexsyLogo variant="full" theme="dark" size="xs" />
                  <p className="font-mono text-xs text-[#D7F542]">
                    YOUR PERSONALISED LIFESTYLE SUMMARY
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold">
                    {profileSummary.title}
                  </h2>
                  <ul className="space-y-2.5 pt-2 text-xs sm:text-sm text-white/85">
                    {profileSummary.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2.5">
                        <span aria-hidden="true" className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#D7F542] shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPrefill({ serviceId: 'eye-checkup' });
                      navigate('/book');
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                    Book an In-Store Eye Checkup
                  </button>

                  <Link
                    to="/lens-finder"
                    className="inline-flex items-center gap-1.5 px-5 py-3.5 rounded-xl bg-[#151515] text-[#F8F6EF] text-xs font-bold"
                  >
                    Match Lenses in What’s My Lens?
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      journeyService.clearVisionQuiz();
                      setAnswers({});
                      setStepIdx(0);
                      setFinished(false);
                    }}
                    className="ml-auto inline-flex items-center gap-1.5 text-xs font-bold text-[#52524E] hover:text-[#151515] cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Retake Quiz
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
