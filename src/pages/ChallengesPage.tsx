import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Flame,
  Info,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { usePlatform } from '../context/PlatformContext';
import { usePageMeta } from '../hooks/usePageMeta';

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  color: ['#D7F542', '#3448F5', '#FF794A', '#DCD2FF'][i % 4],
  leftPct: 5 + ((i * 5.2) % 90),
  delay: (i % 6) * 0.06,
}));

export function ChallengesPage() {
  usePageMeta(
    'Weekly Eye-Care Challenge — SPEXSY Habit Builder',
    'Build everyday eyewear and screen-comfort habits with SPEXSY’s playful weekly checklist, progress ring, and streak celebration.'
  );

  const {
    challengeTasks,
    challengeStreakWeeks,
    toggleChallengeTask,
    resetWeeklyChallenge,
  } = usePlatform();

  const [celebrating, setCelebrating] = useState(false);

  const completedCount = challengeTasks.filter((t) => t.completed).length;
  const pct = challengeTasks.length
    ? Math.round((completedCount / challengeTasks.length) * 100)
    : 0;
  const allComplete =
    challengeTasks.length > 0 && completedCount === challengeTasks.length;

  useEffect(() => {
    if (allComplete) {
      setCelebrating(true);
      const id = window.setTimeout(() => setCelebrating(false), 3200);
      return () => window.clearTimeout(id);
    }
  }, [allComplete]);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  return (
    <div className="bg-[#DCD2FF] min-h-screen py-12 lg:py-16 relative overflow-hidden">
      {/* Lightweight Motion Confetti Burst on Weekly Completion */}
      <AnimatePresence>
        {celebrating && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
          >
            {CONFETTI_PIECES.map((piece) => (
              <motion.span
                key={piece.id}
                initial={{ y: -20, opacity: 1, rotate: 0 }}
                animate={{ y: '105vh', opacity: 0, rotate: 360 }}
                transition={{
                  duration: 2.4,
                  delay: piece.delay,
                  ease: 'easeOut',
                }}
                style={{
                  left: `${piece.leftPct}%`,
                  backgroundColor: piece.color,
                }}
                className="absolute top-0 w-3 h-5 rounded-sm"
              />
            ))}
          </div>
        )}
      </AnimatePresence>

      <div className="max-w-[1220px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold text-[#3448F5]">
              RETURN · WEEKLY EYE-CARE CHALLENGE
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.1rem,4.2vw,3.6rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
              Small daily habits that protect comfort &amp; eyewear longevity.
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/care?tab=timer"
              className="px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold"
            >
              Open 20-20-20 Timer
            </Link>
            <button
              type="button"
              onClick={resetWeeklyChallenge}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#151515]/15 text-xs font-bold text-[#151515] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Week
            </button>
          </div>
        </div>

        {/* Weekly Overview & Streak Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative flex items-center justify-center shrink-0">
              <svg width="142" height="142" className="-rotate-90">
                <circle
                  cx="71"
                  cy="71"
                  r={radius}
                  fill="none"
                  stroke="rgba(248,246,239,0.14)"
                  strokeWidth="10"
                />
                <circle
                  cx="71"
                  cy="71"
                  r={radius}
                  fill="none"
                  stroke="#D7F542"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-2xl font-bold">{pct}%</span>
                <span className="font-mono text-[10px] text-white/60">
                  {completedCount}/{challengeTasks.length} DAYS
                </span>
              </div>
            </div>

            <div className="space-y-2 text-center sm:text-left">
              <p className="font-mono text-xs text-[#D7F542] font-bold">
                {allComplete ? 'WEEKLY CHALLENGE COMPLETE!' : 'WEEKLY PROGRESS RING'}
              </p>
              <h2 className="font-display text-2xl font-bold">
                {allComplete
                  ? 'Every eye-care habit checked off this week.'
                  : `${challengeTasks.length - completedCount} habit${challengeTasks.length - completedCount === 1 ? '' : 's'} left for this week’s badge`}
              </h2>
              <p className="text-xs text-white/75 leading-relaxed">
                Non-medical habit checklist for everyday screen comfort and scratch-free eyewear care.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#F8F6EF] border border-[#151515]/15 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-[#FF794A] inline-flex items-center gap-1.5">
                <Flame className="w-4 h-4 fill-current" />
                CONSISTENCY STREAK
              </span>
              <Trophy className="w-6 h-6 text-[#3448F5]" />
            </div>

            <motion.div
              key={challengeStreakWeeks}
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="py-2"
            >
              <p className="font-display text-5xl font-extrabold text-[#151515]">
                {challengeStreakWeeks}{' '}
                <span className="text-xl font-bold text-[#52524E]">Weeks</span>
              </p>
              <p className="text-xs text-[#52524E] mt-1">
                Complete all 7 daily habits below to extend your streak badge.
              </p>
            </motion.div>

            <div className="flex items-center gap-1.5">
              {challengeTasks.map((t) => (
                <span
                  key={t.id}
                  title={t.dayLabel}
                  className={`flex-1 h-2.5 rounded-full transition-colors ${
                    t.completed ? 'bg-[#3448F5]' : 'bg-[#E4E0D5]'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Daily Habit Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {challengeTasks.map((task) => (
            <motion.button
              key={task.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => toggleChallengeTask(task.id)}
              className={`text-left p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                task.completed
                  ? 'bg-[#D7F542] text-[#151515] border-[#151515]'
                  : 'bg-[#F8F6EF] text-[#151515] border-[#151515]/15 hover:border-[#151515]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-[#151515] text-[#F8F6EF]">
                  {task.dayLabel}
                </span>
                <CheckCircle2
                  className={`w-5 h-5 ${
                    task.completed ? 'text-[#151515]' : 'text-[#52524E]/30'
                  }`}
                />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold leading-snug">
                  {task.title}
                </h3>
                <p className="text-xs opacity-80 mt-1 leading-relaxed">
                  {task.habitDetail}
                </p>
              </div>
              <span className="font-mono text-[11px] font-bold inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                {task.completed ? 'Completed' : 'Tap to complete'}
              </span>
            </motion.button>
          ))}
        </div>

        <p className="text-xs text-[#151515]/75 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          Engagement habit tracker only — carries no financial rewards or clinical claims.
        </p>
      </div>
    </div>
  );
}
