import { FormEvent, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Eye,
  Plus,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CARE_COMPANION_GUIDES,
  COMMON_EYEWEAR_PROBLEMS,
} from '../data/platformData';
import { usePlatform } from '../context/PlatformContext';
import { EyeBreakTimer } from '../components/EyeBreakTimer';
import { VisionLabSimulator } from '../components/VisionLabSimulator';
import { usePageMeta } from '../hooks/usePageMeta';
import { SpexsyLogo } from '../components/SpexsyLogo';

type CareTab = 'companion' | 'tracker' | 'timer' | 'simulators';

const CARE_TABS: { id: CareTab; label: string; badge: string }[] = [
  { id: 'companion', label: 'Care Companion', badge: 'Guides' },
  { id: 'tracker', label: 'Frame Care Tracker', badge: 'Log' },
  { id: 'timer', label: '20-20-20 Timer', badge: 'Habit' },
  { id: 'simulators', label: 'SPEXSY Vision Lab', badge: 'Simulators' },
];

export function CareHubPage() {
  usePageMeta(
    'Eyewear Care Hub — Companion, Tracker, 20-20-20 Timer & Vision Lab | SPEXSY',
    'Maintain your frames, track care habits, run the 20-20-20 eye break timer, and explore SPEXSY Vision Lab glare simulators.'
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as CareTab | null;
  const activeTab: CareTab =
    rawTab && CARE_TABS.some((t) => t.id === rawTab) ? rawTab : 'companion';

  const setActiveTab = (tab: CareTab) => {
    setSearchParams({ tab });
  };

  // Feature 10 state
  const [activeGuideId, setActiveGuideId] = useState(CARE_COMPANION_GUIDES[0].id);
  const [openProblemIdx, setOpenProblemIdx] = useState<number | null>(0);

  // Feature 11 state
  const { careTasks, careLogs, toggleCareTask, logCareActivity } = usePlatform();
  const [newLogType, setNewLogType] = useState<
    'cleaning' | 'adjustment' | 'inspection' | 'storage'
  >('cleaning');
  const [newLogTitle, setNewLogTitle] = useState('');
  const [newLogNotes, setNewLogNotes] = useState('');

  const completedTasksCount = careTasks.filter((t) => t.completed).length;
  const trackerPct = careTasks.length
    ? Math.round((completedTasksCount / careTasks.length) * 100)
    : 0;
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - trackerPct / 100);

  const handleLogSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newLogTitle.trim()) return;
    logCareActivity(newLogType, newLogTitle, newLogNotes);
    setNewLogTitle('');
    setNewLogNotes('');
  };

  const activeGuide =
    CARE_COMPANION_GUIDES.find((g) => g.id === activeGuideId) ||
    CARE_COMPANION_GUIDES[0];

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                CARE · INTERACTIVE EYEWEAR &amp; WELLNESS HUB
              </p>
            </div>
            <h1 className="mt-2 font-display text-[clamp(2.1rem,4.2vw,3.6rem)] font-bold tracking-tight leading-[1.03] text-[#151515]">
              Keep your eyewear clear, balanced &amp; effortless.
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/challenges"
              className="px-4 py-2.5 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515]"
            >
              Weekly Eye-Care Challenge
            </Link>
            <Link
              to="/book?service=fitting-adjustment"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
            >
              <Wrench className="w-3.5 h-3.5" />
              Book Frame Adjustment
            </Link>
          </div>
        </div>

        {/* Animated Tab Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#E4E0D5]">
          {CARE_TABS.map((t) => {
            const active = t.id === activeTab;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative px-4 py-3 text-xs font-bold whitespace-nowrap shrink-0 rounded-t-xl cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#151515] text-[#D7F542]'
                    : 'bg-transparent text-[#52524E] hover:text-[#151515]'
                }`}
              >
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB CONTENT */}
        <AnimatePresence mode="wait">
          {/* FEATURE 10: CARE COMPANION */}
          {activeTab === 'companion' && (
            <motion.div
              key="tab-companion"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-10"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                <div className="lg:col-span-4 space-y-2.5">
                  {CARE_COMPANION_GUIDES.map((g) => {
                    const active = g.id === activeGuide.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveGuideId(g.id)}
                        className={`w-full text-left p-5 rounded-2xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                            : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                        }`}
                      >
                        <p className="font-mono text-[10px] text-[#3448F5] font-bold">
                          {g.stepCount} STEPS
                        </p>
                        <p className="font-display text-lg font-bold mt-0.5">
                          {g.title}
                        </p>
                        <p className="text-xs opacity-75 mt-1">{g.summary}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="lg:col-span-8 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-[#3448F5] font-bold">
                        STEP-BY-STEP MAINTENANCE GUIDE
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515] mt-1">
                        {activeGuide.title}
                      </h2>
                    </div>
                    <Sparkles className="w-6 h-6 text-[#FF794A]" />
                  </div>

                  <ol className="space-y-3">
                    {activeGuide.steps.map((stepText, idx) => (
                      <li
                        key={stepText}
                        className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-start gap-3.5"
                      >
                        <span className="w-7 h-7 rounded-lg bg-[#D7F542] text-[#151515] font-mono text-xs font-bold flex items-center justify-center shrink-0">
                          0{idx + 1}
                        </span>
                        <p className="text-sm text-[#151515] leading-relaxed">
                          {stepText}
                        </p>
                      </li>
                    ))}
                  </ol>

                  <div className="pt-4 border-t border-[#F2EFE7] flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#52524E]">
                      Need a hands-on alignment or ultrasonic clean in Bengaluru?
                    </p>
                    <Link
                      to="/book?service=eyewear-repair"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      Book a Studio Service
                    </Link>
                  </div>
                </div>
              </div>

              {/* Expandable Common Eyewear Problems */}
              <div className="space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#151515]">
                  Common Eyewear Problems &amp; Safe Fixes
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {COMMON_EYEWEAR_PROBLEMS.map((item, idx) => {
                    const open = openProblemIdx === idx;
                    return (
                      <div
                        key={item.problem}
                        className="bg-white border border-[#E4E0D5] rounded-2xl overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() => setOpenProblemIdx(open ? null : idx)}
                          className="w-full p-5 text-left flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <span className="font-display text-base font-bold text-[#151515]">
                            {item.problem}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              open ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {open && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="px-5 pb-5 pt-2 border-t border-[#F2EFE7] space-y-2 text-xs">
                                <p className="text-[#52524E]">
                                  <strong className="text-[#151515]">Why it happens:</strong>{' '}
                                  {item.cause}
                                </p>
                                <p className="text-[#52524E]">
                                  <strong className="text-[#3448F5]">Recommended action:</strong>{' '}
                                  {item.solution}
                                </p>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* FEATURE 11: FRAME CARE TRACKER */}
          {activeTab === 'tracker' && (
            <motion.div
              key="tab-tracker"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Left Progress Ring + Interactive Checklist */}
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-6">
                  <div className="relative flex items-center justify-center shrink-0">
                    <svg width="116" height="116" className="-rotate-90">
                      <circle
                        cx="58"
                        cy="58"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(248,246,239,0.15)"
                        strokeWidth="9"
                      />
                      <circle
                        cx="58"
                        cy="58"
                        r={ringRadius}
                        fill="none"
                        stroke="#D7F542"
                        strokeWidth="9"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-[stroke-dashoffset] duration-300"
                      />
                    </svg>
                    <span className="absolute font-mono text-xl font-bold">
                      {trackerPct}%
                    </span>
                  </div>
                  <div className="space-y-1.5 text-center sm:text-left">
                    <p className="font-mono text-xs text-[#D7F542]">
                      PERSONAL FRAME CARE TRACKER
                    </p>
                    <h2 className="font-display text-2xl font-bold">
                      {completedTasksCount} of {careTasks.length} self-set care tasks completed
                    </h2>
                    <p className="text-xs text-white/70">
                      Last logged activity: {careLogs[0]?.title || 'None yet'} ({careLogs[0]?.completedAt || '—'})
                    </p>
                  </div>
                </div>

                {/* Checklist */}
                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#151515] flex items-center gap-2">
                    <ClipboardCheck className="w-5 h-5 text-[#3448F5]" />
                    Upcoming Maintenance Checklist
                  </h3>
                  {careTasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => toggleCareTask(task.id)}
                      className={`w-full p-4 rounded-xl border text-left flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        task.completed
                          ? 'bg-[#D7F542]/25 border-[#151515]/25'
                          : 'bg-[#F8F6EF] border-[#E4E0D5] hover:border-[#151515]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <CheckCircle2
                          className={`w-5 h-5 shrink-0 mt-0.5 ${
                            task.completed ? 'text-[#151515]' : 'text-[#52524E]/35'
                          }`}
                        />
                        <div>
                          <p
                            className={`text-sm font-bold ${
                              task.completed
                                ? 'line-through text-[#52524E]'
                                : 'text-[#151515]'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-[11px] text-[#52524E]">
                            {task.cadenceLabel}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-[#3448F5] shrink-0">
                        {task.dueDateLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Log Activity Form + History */}
              <div className="lg:col-span-5 space-y-6">
                <form
                  onSubmit={handleLogSubmit}
                  className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
                >
                  <h3 className="font-display text-lg font-bold text-[#151515] flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[#3448F5]" />
                    Log a Care or Adjustment Activity
                  </h3>

                  <div>
                    <label htmlFor="care-type" className="block text-xs font-bold mb-1">
                      Activity Type
                    </label>
                    <select
                      id="care-type"
                      value={newLogType}
                      onChange={(e) =>
                        setNewLogType(
                          e.target.value as
                            | 'cleaning'
                            | 'adjustment'
                            | 'inspection'
                            | 'storage'
                        )
                      }
                      className="w-full px-3 py-2.5 text-xs bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    >
                      <option value="cleaning">Lens &amp; Frame Cleaning</option>
                      <option value="adjustment">Frame Adjustment / Fit Check</option>
                      <option value="inspection">Screw &amp; Hinge Inspection</option>
                      <option value="storage">Case &amp; Cloth Refresh</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="care-title" className="block text-xs font-bold mb-1">
                      Activity Description *
                    </label>
                    <input
                      id="care-title"
                      type="text"
                      required
                      value={newLogTitle}
                      onChange={(e) => setNewLogTitle(e.target.value)}
                      placeholder="e.g. Washed microfibre cloth & rinsed frames"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>

                  <div>
                    <label htmlFor="care-notes" className="block text-xs font-bold mb-1">
                      Optional Notes
                    </label>
                    <input
                      id="care-notes"
                      type="text"
                      value={newLogNotes}
                      onChange={(e) => setNewLogNotes(e.target.value)}
                      placeholder="e.g. Right temple feels slightly loose"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold cursor-pointer"
                  >
                    Add to Care History
                  </button>
                </form>

                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#151515] flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#FF794A]" />
                    Care Activity History ({careLogs.length})
                  </h3>
                  <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                    {careLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#151515]">{log.title}</span>
                          <span className="font-mono text-[10px] uppercase text-[#3448F5]">
                            {log.type}
                          </span>
                        </div>
                        {log.notes && <p className="text-[#52524E]">{log.notes}</p>}
                        <p className="text-[10px] font-mono text-[#52524E]">
                          {log.completedAt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* FEATURE 12: 20-20-20 TIMER */}
          {activeTab === 'timer' && (
            <motion.div
              key="tab-timer"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              <div className="lg:col-span-8">
                <EyeBreakTimer immersive />
              </div>
              <div className="lg:col-span-4 space-y-5">
                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
                  <p className="font-mono text-xs text-[#3448F5] font-bold flex items-center gap-1.5">
                    <Eye className="w-4 h-4" />
                    HOW TO PRACTICE 20-20-20
                  </p>
                  <ul className="space-y-2.5 text-xs text-[#52524E] leading-relaxed">
                    <li>
                      <strong className="text-[#151515]">20 Minutes:</strong> Work naturally at your laptop or study desk with balanced room lighting.
                    </li>
                    <li>
                      <strong className="text-[#151515]">20 Feet:</strong> Look out a window or across the room at a distant landmark (~6 metres away).
                    </li>
                    <li>
                      <strong className="text-[#151515]">20 Seconds:</strong> Hold a relaxed gaze, blink slowly a few times, and unclench your jaw.
                    </li>
                  </ul>
                </div>

                <div className="bg-[#DCD2FF] rounded-2xl p-6 space-y-3">
                  <h3 className="font-display text-lg font-bold text-[#151515]">
                    Make it a weekly habit
                  </h3>
                  <p className="text-xs text-[#151515]/80 leading-relaxed">
                    Check off your daily 20-20-20 breaks inside our Weekly Eye-Care Challenge.
                  </p>
                  <Link
                    to="/challenges"
                    className="inline-flex px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold"
                  >
                    Open Weekly Challenges →
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

          {/* FEATURE 13: SPEXSY VISION LAB SIMULATORS */}
          {activeTab === 'simulators' && (
            <motion.div
              key="tab-simulators"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <VisionLabSimulator />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
