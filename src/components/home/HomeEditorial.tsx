import { ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { VISION_EDIT_ARTICLES } from '../../data/catalogData';

const EyeBreakTimer = lazy(() =>
  import('../EyeBreakTimer').then((mod) => ({
    default: mod.EyeBreakTimer,
  }))
);

function OnApproach({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref}>{ready ? <Suspense fallback={fallback}>{children}</Suspense> : fallback}</div>;
}

export function HomeEditorial() {
  return (
    <section className="py-16 lg:py-24 bg-[#DCD2FF]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="font-mono text-xs text-[#2837C4] font-semibold uppercase tracking-[0.16em]">
              The Vision Edit · Eye Care Guides
            </p>
            <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.2rem)] font-bold tracking-tight leading-[1.04] text-[#151515]">
              Practical optical habits for sharper days.
            </h2>
          </div>
          <Link
            to="/eye-care"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#151515] hover:text-[#3448F5] whitespace-nowrap"
          >
            Read All Optical Guides
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <OnApproach
              fallback={
                <div
                  aria-hidden="true"
                  className="min-h-[420px] w-full rounded-2xl bg-black/5 animate-pulse"
                />
              }
            >
              <EyeBreakTimer />
            </OnApproach>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {VISION_EDIT_ARTICLES.slice(0, 4).map((art) => (
              <Link
                key={art.id}
                to={`/eye-care#${art.id}`}
                className="bg-[#F8F6EF] border border-[#151515]/10 hover:border-[#151515] rounded-2xl p-6 flex flex-col justify-between transition-colors"
              >
                <div>
                  <p className="font-mono text-[11px] text-[#3448F5] font-semibold">
                    {art.tag}
                  </p>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[#151515]">
                    {art.title}
                  </h3>
                  <p className="mt-2 text-xs text-[#52524E] leading-relaxed line-clamp-3">
                    {art.summary}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#151515]">
                  Read Guide
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
