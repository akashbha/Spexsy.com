import { usePageMeta } from '../hooks/usePageMeta';
import { FrameFinderWidget } from '../components/FrameFinderWidget';

export function FrameFinderPage() {
  usePageMeta(
    'Find Your Frame — Interactive Style Quiz',
    'Answer five quick questions about face contour, style, colour, usage, and INR budget to discover matching SPEXSY frames.'
  );

  return (
    <div className="bg-[#DCD2FF] min-h-screen py-14 lg:py-20">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        <div className="max-w-2xl mb-10">
          <p className="font-mono text-xs text-[#3448F5] font-semibold">
            SPEXSY / FIND YOUR FRAME
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
            Discover silhouettes matched to your face &amp; rhythm.
          </h1>
          <p className="mt-3 text-base text-[#151515]/75">
            Complete our five-step matching quiz—no account required. Save your top picks or bring them straight into a studio trial.
          </p>
        </div>

        <FrameFinderWidget />
      </div>
    </div>
  );
}
