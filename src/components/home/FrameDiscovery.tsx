import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Eye, Sparkles } from 'lucide-react';
import { FindYourShape } from '../FindYourShape';

const DISCOVERY_TOOLS = [
  {
    to: '/frame-finder',
    icon: Compass,
    tag: 'Face Shape Guide',
    title: 'Frame Finder',
    desc: 'Match silhouettes to your face proportions, bridge comfort, and everyday style.',
    cta: 'Open Frame Finder',
  },
  {
    to: '/lens-lab',
    icon: Eye,
    tag: 'Interactive Optics',
    title: 'SPEXSY Lens Lab',
    desc: 'Compare polarised, tinted, anti-reflective, and photochromic lenses across light settings.',
    cta: 'Open Lens Lab',
  },
  {
    to: '/quiz',
    icon: Sparkles,
    tag: 'Guided Profile',
    title: 'Vision Profile Quiz',
    desc: 'Answer a few routine questions to build a personalised shortlist for your studio visit.',
    cta: 'Take Vision Quiz',
  },
] as const;

export function FrameDiscovery() {
  return (
    <>
      <FindYourShape />

      <section className="py-16 lg:py-20 bg-[#DCD2FF] border-b border-[#151515]/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="max-w-2xl mb-10">
            <p className="font-mono text-xs text-[#2837C4] font-semibold uppercase tracking-[0.16em]">
              Interactive Optical Tools · No Account Required
            </p>
            <h2 className="mt-2 font-display text-[clamp(1.9rem,3.6vw,3rem)] font-bold tracking-tight leading-[1.05] text-[#151515] text-balance">
              Find the right frame shape and lens finish before you visit.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {DISCOVERY_TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.to}
                  to={tool.to}
                  className="group bg-[#F8F6EF] border border-[#151515]/12 hover:border-[#151515] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#3448F5] uppercase tracking-wider">
                        {tool.tag}
                      </span>
                      <span className="w-9 h-9 rounded-xl bg-[#DCD2FF] text-[#151515] flex items-center justify-center">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#151515]">
                      {tool.title}
                    </h3>
                    <p className="text-sm text-[#52524E] leading-relaxed">
                      {tool.desc}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151515] group-hover:text-[#3448F5]">
                    {tool.cta}
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
