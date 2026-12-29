import { FrameFinderWidget } from '../components/FrameFinderWidget';

export function FrameFinderPage() {

  return (
    <div className="bg-[#DCD2FF] min-h-screen spx-section">
      <div className="spx-shell">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-xs text-[#2837C4] font-semibold">
            SPEXSY / FRAME DISCOVERY
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
            Find Your Frame
          </h1>
          <p className="mt-3 text-base text-[#151515]/75">
            Answer five quick questions to shortlist silhouettes for your face shape and daily routine. No account needed — save your picks or bring them to a studio trial.
          </p>
        </div>

        <FrameFinderWidget />
      </div>
    </div>
  );
}
