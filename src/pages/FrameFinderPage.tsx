import { Suspense, lazy, useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { FrameFinderWidget } from '../components/FrameFinderWidget';
import { useSpexsy } from '../context/SpexsyContext';

const FindYourShape = lazy(() =>
  import('../components/FindYourShape').then((mod) => ({
    default: mod.FindYourShape,
  }))
);

type FinderMode = 'quiz' | 'shapes';

export function FrameFinderPage() {
  const { ensureProductsLoaded } = useSpexsy();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<FinderMode>(() =>
    location.hash === '#find-your-shape' || searchParams.has('shape') ? 'shapes' : 'quiz'
  );

  useEffect(() => {
    ensureProductsLoaded();
  }, [ensureProductsLoaded]);

  useEffect(() => {
    if (location.hash === '#find-your-shape' || searchParams.has('shape')) {
      setMode('shapes');
    }
  }, [location.hash, searchParams]);

  return (
    <div className="bg-[#DCD2FF] min-h-screen spx-section">
      <div id="find-your-shape" className="spx-shell scroll-mt-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="font-mono text-xs text-[#2837C4] font-semibold">
              SPEXSY / FRAME DISCOVERY
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
              Find Your Frame
            </h1>
            <p className="mt-3 text-base text-[#151515]/75">
              Answer five quick questions or match silhouettes to your face shape. Shortlist picks to try on in natural light at our Kengeri or Mallathalli optical studios.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Frame discovery mode"
            className="inline-flex flex-wrap items-center gap-1.5 bg-white border border-[#151515]/10 rounded-xl p-1 self-start lg:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              onClick={() => setMode('quiz')}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'quiz' ? 'bg-[#151515] text-[#D7F542]' : 'text-[#151515] hover:bg-[#F8F6EF]'
              }`}
            >
              5-Step Frame Quiz
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'shapes'}
              onClick={() => setMode('shapes')}
              className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'shapes' ? 'bg-[#151515] text-[#D7F542]' : 'text-[#151515] hover:bg-[#F8F6EF]'
              }`}
            >
              Browse by Face Shape
            </button>
          </div>
        </div>

        {mode === 'quiz' ? (
          <FrameFinderWidget />
        ) : (
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="min-h-[420px] w-full rounded-2xl bg-white/40 border border-[#151515]/10"
              />
            }
          >
            <FindYourShape />
          </Suspense>
        )}
      </div>
    </div>
  );
}
