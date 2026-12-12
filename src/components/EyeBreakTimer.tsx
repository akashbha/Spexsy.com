import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Eye,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';

const FOCUS_SECONDS = 20 * 60; // 20 minutes
const BREAK_SECONDS = 20; // 20 seconds

interface EyeBreakTimerProps {
  immersive?: boolean;
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.62);
  } catch {
    // Ignore audio context restrictions
  }
}

export function EyeBreakTimer({ immersive = false }: EyeBreakTimerProps) {
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [running, setRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [notifyEnabled, setNotifyEnabled] = useState(false);

  // Wall-clock deadline ref ensures accurate countdown even in background browser tabs
  const endTimeRef = useRef<number | null>(null);
  const phaseRef = useRef<'focus' | 'break'>(phase);
  phaseRef.current = phase;

  const triggerAlerts = useCallback(
    (nextPhase: 'focus' | 'break') => {
      if (soundEnabled) playGentleChime();
      if (
        notifyEnabled &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification(
          nextPhase === 'break'
            ? 'SPEXSY 20-20-20 Break'
            : 'SPEXSY Break Complete',
          {
            body:
              nextPhase === 'break'
                ? 'Look roughly 20 feet away for 20 seconds and blink gently.'
                : 'Your 20-second eye break is complete. Starting next focus interval.',
          }
        );
      }
    },
    [notifyEnabled, soundEnabled]
  );

  const syncRemaining = useCallback(() => {
    if (!endTimeRef.current) return;
    const diffSecs = Math.ceil((endTimeRef.current - Date.now()) / 1000);
    if (diffSecs <= 0) {
      if (phaseRef.current === 'focus') {
        setPhase('break');
        setSecondsLeft(BREAK_SECONDS);
        endTimeRef.current = Date.now() + BREAK_SECONDS * 1000;
        triggerAlerts('break');
      } else {
        setCompletedSessions((c) => c + 1);
        setPhase('focus');
        setSecondsLeft(FOCUS_SECONDS);
        endTimeRef.current = Date.now() + FOCUS_SECONDS * 1000;
        triggerAlerts('focus');
      }
    } else {
      setSecondsLeft(diffSecs);
    }
  }, [triggerAlerts]);

  useEffect(() => {
    if (!running) {
      endTimeRef.current = null;
      return;
    }
    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
    }

    const id = window.setInterval(syncRemaining, 500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncRemaining();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, syncRemaining]);

  const handleToggleRunning = () => {
    if (running) {
      syncRemaining();
      endTimeRef.current = null;
      setRunning(false);
    } else {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
      setRunning(true);
    }
  };

  const handleReset = () => {
    setRunning(false);
    endTimeRef.current = null;
    setPhase('focus');
    setSecondsLeft(FOCUS_SECONDS);
  };

  const handleTestBreak = () => {
    setPhase('break');
    setSecondsLeft(BREAK_SECONDS);
    endTimeRef.current = Date.now() + BREAK_SECONDS * 1000;
    setRunning(true);
  };

  const handleToggleNotification = async () => {
    if (typeof Notification === 'undefined') return;
    if (notifyEnabled) {
      setNotifyEnabled(false);
      return;
    }
    if (Notification.permission === 'granted') {
      setNotifyEnabled(true);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') setNotifyEnabled(true);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalForPhase = phase === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
  const progress = Math.max(
    0,
    Math.min(1, (totalForPhase - secondsLeft) / totalForPhase)
  );

  const radius = immersive ? 88 : 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div
      className={`relative overflow-hidden bg-[#151515] text-[#F8F6EF] rounded-2xl flex flex-col justify-between gap-6 ${
        immersive ? 'p-7 sm:p-10' : 'p-6 sm:p-7'
      }`}
    >
      {/* Lightweight radial ambient focus glow (no GPU blur-3xl pass) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full transition-opacity duration-500"
        style={{
          opacity: phase === 'break' ? 0.3 : 0.2,
          backgroundImage: `radial-gradient(circle, ${
            phase === 'break' ? '#D7F542' : '#3448F5'
          } 0%, transparent 68%)`,
        }}
      />

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-[#D7F542]">
            20-20-20 WELLNESS HABIT TIMER
          </p>
          <h3 className={`mt-1 font-display font-bold ${immersive ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>
            {phase === 'focus'
              ? 'Screen Focus Interval'
              : 'Look ~20 Feet Away Now'}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute chime' : 'Enable chime'}
            title={soundEnabled ? 'Sound chime on' : 'Sound chime off'}
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#D7F542]" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/50" />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleNotification}
            aria-label={
              notifyEnabled
                ? 'Disable browser notifications'
                : 'Enable browser notifications'
            }
            title={
              notifyEnabled
                ? 'Browser notifications enabled'
                : 'Enable browser notification alert'
            }
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            {notifyEnabled ? (
              <Bell className="w-4 h-4 text-[#D7F542]" />
            ) : (
              <BellOff className="w-4 h-4 text-white/50" />
            )}
          </button>
        </div>
      </div>

      {/* Circular Animated Countdown */}
      <div
        className={`relative z-10 flex flex-col ${
          immersive ? 'md:flex-row items-center gap-8 py-4' : 'items-center gap-4 py-1'
        }`}
      >
        <div className="relative flex items-center justify-center shrink-0">
          <svg
            width={immersive ? 210 : 136}
            height={immersive ? 210 : 136}
            className="-rotate-90"
          >
            <circle
              cx={immersive ? 105 : 68}
              cy={immersive ? 105 : 68}
              r={radius}
              fill="none"
              stroke="rgba(248,246,239,0.12)"
              strokeWidth={immersive ? 10 : 8}
            />
            <circle
              cx={immersive ? 105 : 68}
              cy={immersive ? 105 : 68}
              r={radius}
              fill="none"
              stroke={phase === 'break' ? '#D7F542' : '#3448F5'}
              strokeWidth={immersive ? 10 : 8}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className={`font-mono font-bold tabular-nums tracking-tight ${
                immersive ? 'text-4xl sm:text-5xl' : 'text-2xl'
              }`}
            >
              {mins}:{secs}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-white/60 mt-1">
              {phase === 'focus' ? 'Focus' : '20s Break'}
            </span>
          </div>
        </div>

        <div className={`space-y-3 ${immersive ? 'text-left' : 'text-center'}`}>
          <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
            {phase === 'focus'
              ? 'Every 20 minutes of close screen work, shift your gaze to an object roughly 20 feet away for 20 seconds. Timing stays accurate even if you switch browser tabs.'
              : 'Soften your focus onto a distant window, tree, or wall ~20 feet away. Blink naturally and drop your shoulders.'}
          </p>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/8 text-xs font-mono">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#D7F542]" />
            <span>Completed breaks today: {completedSessions}</span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="relative z-10 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleToggleRunning}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer"
        >
          {running ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              {secondsLeft < totalForPhase ? 'Resume' : 'Start Timer'}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleTestBreak}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#F8F6EF] bg-white/10 hover:bg-white/15 rounded-xl cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          Start 20s Break Now
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset 20-20-20 timer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white/75 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      <p className="relative z-10 text-[11px] text-white/50 border-t border-white/10 pt-3">
        General wellness habit tool only — not a medical treatment or clinical diagnosis.
      </p>
    </div>
  );
}
