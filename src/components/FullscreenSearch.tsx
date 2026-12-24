import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COLLECTIONS } from '../data/catalogData';
import { useSpexsy } from '../context/SpexsyContext';
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { ResilientImage } from './ResilientImage';

export function FullscreenSearch() {
  const { searchOpen, setSearchOpen, products, recentSearches, recordSearch } = useSpexsy();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 140);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!searchOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shape.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.variants.some((v) => v.name.toLowerCase().includes(q))
    );
  }, [debouncedQuery, products]);

  const handleSelectProduct = (slug: string) => {
    if (query.trim()) recordSearch(query);
    setSearchOpen(false);
    navigate(`/product/${slug}`);
  };

  const handleSubmitSearch = (term: string) => {
    const clean = term.trim();
    if (clean) recordSearch(clean);
    setSearchOpen(false);
    navigate(`/shop?q=${encodeURIComponent(clean)}`);
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="Search SPEXSY eyewear"
          className="fixed inset-0 z-50 bg-[#151515]/96 text-[#F8F6EF] overflow-y-auto overscroll-contain"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 sm:py-12">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/15">
              <span className="font-display text-lg font-bold tracking-tight">
                Search SPEXSY
              </span>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="w-10 h-10 rounded-lg border border-white/20 flex items-center justify-center hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitSearch(query);
              }}
              className="mt-8 relative"
            >
              <Search className="w-5 h-5 sm:w-6 sm:h-6 text-white/50 absolute left-0 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search frames, shapes, materials..."
                className="w-full bg-transparent pl-8 sm:pl-10 pr-24 py-3.5 sm:py-4 font-display text-lg sm:text-3xl md:text-4xl font-semibold text-[#F8F6EF] placeholder:text-white/30 border-b border-white/25 focus:outline-none focus:border-[#D7F542]"
              />
              {query.trim() && (
                <button
                  type="submit"
                  className="absolute right-0 top-1/2 -translate-y-1/2 px-4 py-2 text-xs font-bold text-[#151515] bg-[#D7F542] rounded-lg cursor-pointer"
                >
                  View All
                </button>
              )}
            </form>

            {/* Recent Searches & Suggested Collections */}
            <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-8">
              <div className="md:col-span-4 space-y-6">
                {recentSearches.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-white/55 mb-3">
                      Recent Searches
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => setQuery(term)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F8F6EF] border border-white/20 hover:border-[#D7F542] rounded-lg transition-colors cursor-pointer"
                        >
                          <Clock className="w-3 h-3 text-white/50" />
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-xs font-semibold text-white/55 mb-3">
                    Suggested Collections
                  </p>
                  <ul className="space-y-2">
                    {COLLECTIONS.map((col) => (
                      <li key={col.slug}>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(`/shop?collection=${col.slug}`);
                          }}
                          className="inline-flex items-center gap-2 text-sm text-white/85 hover:text-[#D7F542] transition-colors cursor-pointer"
                        >
                          <span>{col.title}</span>
                          <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Live Results */}
              <div className="md:col-span-8">
                <p className="text-xs font-semibold text-white/55 mb-4">
                  {query.trim()
                    ? `${results.length} matching studio frames`
                    : 'Featured Studio Frames'}
                </p>

                {results.length === 0 ? (
                  <p className="text-sm text-white/65 py-8">
                    No frames matched “{query}”. Try searching for Geometric, Titanium, Sunglasses, or Kids.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {results.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectProduct(item.slug)}
                        className="group flex items-center gap-4 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left transition-colors cursor-pointer"
                      >
                        <div className="w-20 h-16 rounded-lg overflow-hidden bg-white/10 shrink-0">
                          <ResilientImage
                            src={item.variants[0].image}
                            alt={item.name}
                            fallbackTitle={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#F8F6EF] group-hover:text-[#D7F542] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-white/60 truncate">
                            {item.shape} · {item.material}
                          </p>
                          <p className="mt-1 font-mono text-xs text-[#D7F542] tabular-nums">
                            {item.weightGrams}g · {item.fitSize} Fit · In-Store Trial
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
