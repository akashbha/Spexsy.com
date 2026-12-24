import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, Scale, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSpexsy } from '../context/SpexsyContext';

export function CompareBar() {
  const { compareIds, products, toggleCompare, clearCompare } = useSpexsy();
  const [collapsed, setCollapsed] = useState(false);
  const selected = products.filter((p) => compareIds.includes(p.id));

  return (
    <AnimatePresence>
      {selected.length > 0 && (
        <motion.aside
          aria-label="Frame comparison tray"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-[4.75rem] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 bg-[#151515] text-[#F8F6EF] border border-white/15 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 shadow-2xl sm:max-w-2xl"
        >
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D7F542] whitespace-nowrap min-h-[36px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded"
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compare ({selected.length}/3)</span>
              {collapsed ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            {!collapsed && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {selected.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 text-xs bg-white/10 px-2 py-1 rounded-md"
                  >
                    <span className="truncate max-w-[96px] sm:max-w-[120px]">{p.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleCompare(p.id)}
                      aria-label={`Remove ${p.name} from compare`}
                      className="hover:text-[#D7F542] cursor-pointer p-0.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542]"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={clearCompare}
                className="text-xs text-white/75 hover:text-white cursor-pointer px-2 py-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542]"
              >
                Clear
              </button>
              <Link
                to="/wishlist#compare"
                className="px-3 py-1.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-lg whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Compare
              </Link>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
