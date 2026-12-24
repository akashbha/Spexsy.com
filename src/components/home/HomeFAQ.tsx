import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FAQ_ITEMS } from '../../data/catalogData';

export function HomeFAQ() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <>
      <section className="py-14 lg:py-16 bg-[#F8F6EF] border-b border-[#E4E0D5]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7">
            <p className="font-mono text-xs text-[#52524E] font-semibold uppercase tracking-[0.16em]">
              Share Your Studio Experience
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
              How did your visit go?
            </h2>
            <p className="mt-2 text-sm text-[#52524E] max-w-2xl leading-relaxed">
              Visited Kengeri or Mallathalli recently? Share how your frames fit
              and help our opticians improve your next visit.
            </p>
          </div>
          <div className="lg:col-span-5 flex lg:justify-end">
            <Link
              to="/feedback"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-3 text-xs font-bold text-[#151515] bg-white border border-[#151515] hover:bg-[#D7F542] rounded-xl transition-colors"
            >
              Share Visit Feedback
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-[#F8F6EF]">
        <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
          <p className="font-mono text-xs text-[#3448F5] font-semibold uppercase tracking-[0.16em]">
            Frequently Asked Questions
          </p>
          <h2 className="mt-2 font-display text-[clamp(1.9rem,3.5vw,3rem)] font-bold tracking-tight text-[#151515] mb-10">
            Clear answers before your visit
          </h2>

          <div className="divide-y divide-[#E4E0D5] border-y border-[#E4E0D5]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.question} className="py-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3448F5] rounded-lg py-1"
                  >
                    <span className="font-display text-base sm:text-lg font-bold text-[#151515]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 text-[#52524E] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#3448F5]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pt-3 pr-8 text-sm text-[#52524E] leading-relaxed">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
