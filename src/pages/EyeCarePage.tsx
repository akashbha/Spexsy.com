import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, ChevronDown, Info } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { VISION_EDIT_ARTICLES } from '../data/catalogData';
import { usePageMeta } from '../hooks/usePageMeta';
import { EyeBreakTimer } from '../components/EyeBreakTimer';
import { SpexsyLogo } from '../components/SpexsyLogo';

export function EyeCarePage() {
  usePageMeta(
    'The Vision Edit — SPEXSY Eye Care Hub',
    'Educational optical guides on choosing eyewear, screen habits, lens maintenance, checkup timing, and an interactive 20-20-20 eye break timer.'
  );

  const [expandedId, setExpandedId] = useState<string>(VISION_EDIT_ARTICLES[0].id);

  return (
    <div className="bg-[#DCD2FF] min-h-screen py-12 lg:py-20">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="max-w-2xl mb-12">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              THE VISION EDIT · EDUCATIONAL HUB
            </p>
          </div>
          <h1 className="mt-2 font-display text-[clamp(2.2rem,4.5vw,3.8rem)] font-bold tracking-tight leading-[1.02] text-[#151515]">
            Everyday optical habits, explained clearly.
          </h1>
          <p className="mt-3 text-base text-[#151515]/80 leading-relaxed">
            Practical reading on frame geometry, screen ergonomics, cleaning routines, and lens basics—designed to help you ask sharper questions during your next studio exam.
          </p>
        </div>

        {/* Educational Medical Disclaimer Banner */}
        <div className="mb-10 bg-[#F8F6EF] border border-[#151515]/15 rounded-2xl p-5 flex items-start gap-3 text-xs sm:text-sm text-[#151515]">
          <Info className="w-5 h-5 text-[#3448F5] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Educational Notice:</strong> Articles and the 20-20-20 timer on The Vision Edit are purely educational. They do not diagnose vision conditions or replace a comprehensive eye examination by a qualified optometrist or ophthalmologist.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sticky 20-20-20 Timer + Book CTA */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            <EyeBreakTimer />

            <div className="bg-[#F8F6EF] border border-[#151515]/12 rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#151515]">
                Due for a proper checkup?
              </h2>
              <p className="text-xs text-[#52524E] leading-relaxed">
                Bring your current glasses and any comfort questions to an upcoming Bengaluru studio visit.
              </p>
              <Link
                to="/book"
                className="w-full py-3 px-4 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl inline-flex items-center justify-center gap-2"
              >
                <Calendar className="w-4 h-4" />
                Book Studio Eye Checkup
              </Link>
            </div>
          </div>

          {/* Right Expandable Educational Articles */}
          <div className="lg:col-span-8 space-y-4">
            {VISION_EDIT_ARTICLES.map((art) => {
              const open = expandedId === art.id;
              return (
                <article
                  key={art.id}
                  id={art.id}
                  className="bg-[#F8F6EF] border border-[#151515]/12 rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setExpandedId(open ? '' : art.id)}
                    className="w-full p-6 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <p className="font-mono text-xs text-[#3448F5] font-semibold">
                        {art.tag}
                      </p>
                      <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#151515]">
                        {art.title}
                      </h2>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-[#151515] transition-transform duration-200 ${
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
                        transition={{ duration: 0.22 }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-6 pt-2 border-t border-[#E4E0D5] space-y-4">
                          <p className="text-sm text-[#52524E] leading-relaxed">
                            {art.summary}
                          </p>
                          <ul className="space-y-2 text-xs sm:text-sm text-[#151515]">
                            {art.tips.map((tip) => (
                              <li key={tip} className="flex items-start gap-2.5">
                                <span className="font-mono text-[#3448F5] font-bold">•</span>
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
