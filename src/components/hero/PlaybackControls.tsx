import { Pause, Play } from 'lucide-react';
import { CampaignProgress } from './CampaignProgress';

interface PlaybackControlsProps {
  activeIndex: number;
  cycleKey: number;
  durationMs: number;
  isUserPaused: boolean;
  isAutoPlaying: boolean;
  isReduced: boolean;
  introSettled: boolean;
  hasSwitched: boolean;
  onTogglePause: () => void;
}

/**
 * Bottom-right campaign media bar: thin scaleX progress line + circular
 * Play / Pause toggle with 44px accessible touch target.
 */
export function PlaybackControls({
  activeIndex,
  cycleKey,
  durationMs,
  isUserPaused,
  isAutoPlaying,
  isReduced,
  introSettled,
  hasSwitched,
  onTogglePause,
}: PlaybackControlsProps) {
  const animClass =
    isReduced || hasSwitched || introSettled ? '' : 'spx-cine-intro-controls';

  return (
    <div className={`flex items-center gap-3.5 sm:gap-4 shrink-0 ${animClass}`}>
      <CampaignProgress
        activeIndex={activeIndex}
        cycleKey={cycleKey}
        durationMs={durationMs}
        isAutoPlaying={isAutoPlaying}
        isReduced={isReduced}
      />

      <button
        type="button"
        onClick={onTogglePause}
        aria-pressed={isUserPaused}
        aria-label={
          isUserPaused
            ? 'Play automatic campaign rotation'
            : 'Pause automatic campaign rotation'
        }
        className="w-11 h-11 rounded-full border border-[#FFFFFF]/55 hover:border-[#FFFFFF] bg-[#071328]/35 hover:bg-[#FFFFFF]/15 text-[#FFFFFF] flex items-center justify-center transition-[background-color,border-color,transform] duration-200 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071328]"
      >
        {isUserPaused ? (
          <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
        ) : (
          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
