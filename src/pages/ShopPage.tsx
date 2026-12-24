import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigationType, useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COLLECTIONS } from '../data/catalogData';
import {
  CollectionSlug,
  FrameMaterial,
  FrameShape,
  ProductCategory,
} from '../types/spexsy';
import { useSpexsy } from '../context/SpexsyContext';
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { ProductCard } from '../components/ProductCard';

type SortOption = 'featured' | 'weight-asc' | 'weight-desc' | 'name';

const CATEGORIES: ('All' | ProductCategory)[] = [
  'All',
  'Eyeglasses',
  'Sunglasses',
  'Computer',
  'Kids',
];
const SHAPES: ('All' | FrameShape)[] = [
  'All',
  'Geometric',
  'Round',
  'Cat-Eye',
  'Square',
  'Oversized',
  'Rectangle',
];
const MATERIALS: ('All' | FrameMaterial)[] = [
  'All',
  'Bio-Acetate',
  'Beta-Titanium',
  'Mixed Acetate & Metal',
  'Flexible TR-90',
];
const COLOR_FAMILIES = ['All', 'Cobalt', 'Amber', 'Coral', 'Mint', 'Gold'] as const;
const FIT_SIZES = ['All', 'Narrow', 'Medium', 'Wide', 'Kids'] as const;

export function ShopPage() {

  const { products } = useSpexsy();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigationType = useNavigationType();
  const skipNextSyncRef = useRef(true);

  const restoredFilters = useMemo(() => {
    if (navigationType !== 'POP' || typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem('spexsy:shop-filters');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [navigationType]);

  const [query, setQuery] = useState(
    searchParams.get('q') ?? restoredFilters?.query ?? ''
  );
  const debouncedQuery = useDebouncedValue(query, 150);
  const [category, setCategory] = useState<'All' | ProductCategory>(
    (searchParams.get('category') as ProductCategory) ||
      restoredFilters?.category ||
      'All'
  );
  const [collection, setCollection] = useState<'all' | CollectionSlug>(
    (searchParams.get('collection') as CollectionSlug) ||
      restoredFilters?.collection ||
      'all'
  );
  const [shape, setShape] = useState<'All' | FrameShape>(
    restoredFilters?.shape || 'All'
  );
  const [material, setMaterial] = useState<'All' | FrameMaterial>(
    restoredFilters?.material || 'All'
  );
  const [colorFamily, setColorFamily] = useState<string>(
    restoredFilters?.colorFamily || 'All'
  );
  const [fitSize, setFitSize] = useState<string>(
    restoredFilters?.fitSize || 'All'
  );
  const [sortBy, setSortBy] = useState<SortOption>(
    restoredFilters?.sortBy || 'featured'
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (category !== 'All' ? 1 : 0) +
    (collection !== 'all' ? 1 : 0) +
    (shape !== 'All' ? 1 : 0) +
    (material !== 'All' ? 1 : 0) +
    (colorFamily !== 'All' ? 1 : 0) +
    (fitSize !== 'All' ? 1 : 0);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const catParam = searchParams.get('category') as ProductCategory | null;
    const colParam = searchParams.get('collection') as CollectionSlug | null;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      if (navigationType === 'POP' && restoredFilters) return;
    }
    if (qParam !== null) setQuery(qParam);
    if (catParam) setCategory(catParam);
    else if (!colParam) setCategory('All');
    if (colParam) setCollection(colParam);
    else setCollection('all');
  }, [searchParams, navigationType, restoredFilters]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(
        'spexsy:shop-filters',
        JSON.stringify({ query, category, collection, shape, material, colorFamily, fitSize, sortBy })
      );
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }, [query, category, collection, shape, material, colorFamily, fitSize, sortBy]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase()
      .replace(/^(?:cooling|sun)[ -]?glass(?:es)?$/, 'sunglasses')
      .replace(/^(?:eye[ -]?glass(?:es)?|spectacles?|specs)$/, 'eyeglasses')
      .replace(/^computer glasses$/, 'computer')
      .replace(/^kids['’]? (?:glasses|spectacles|eyewear)$/, 'kids');
    const list = products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (collection !== 'all' && !p.collections.includes(collection)) return false;
      if (shape !== 'All' && p.shape !== shape) return false;
      if (material !== 'All' && p.material !== material) return false;
      if (colorFamily !== 'All' && !p.variants.some((v) => v.colorFamily === colorFamily))
        return false;
      if (fitSize !== 'All' && p.fitSize !== fitSize) return false;
      if (
        q &&
        !(
          p.category.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.shape.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q) ||
          p.variants.some((v) => v.name.toLowerCase().includes(q))
        )
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'weight-asc') return a.weightGrams - b.weightGrams;
      if (sortBy === 'weight-desc') return b.weightGrams - a.weightGrams;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });
  }, [products, debouncedQuery, category, collection, shape, material, colorFamily, fitSize, sortBy]);

  const resetAll = () => {
    setQuery('');
    setCategory('All');
    setCollection('all');
    setShape('All');
    setMaterial('All');
    setColorFamily('All');
    setFitSize('All');
    setSortBy('featured');
    try {
      window.sessionStorage.removeItem('spexsy:shop-filters');
    } catch {
      // ignore
    }
    setSearchParams({});
  };

  const activeCollectionMeta = COLLECTIONS.find((c) => c.slug === collection);

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E4E0D5]">
          <div>
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              SPEXSY STUDIO LOOKBOOK · IN-STORE TRIAL
            </p>
            <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.5rem)] font-bold tracking-tight text-[#151515]">
              {activeCollectionMeta ? activeCollectionMeta.title : 'Explore SPEXSY Lookbook'}
            </h1>
            <p className="mt-2 text-sm text-[#52524E] max-w-2xl">
              {activeCollectionMeta
                ? activeCollectionMeta.description
                : 'Explore architectural silhouettes across eyeglasses, sunglasses, computer eyewear, and kids’ frames. Shortlist your favourites and try them in natural light at our Bengaluru studios.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#52524E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="shop-search"
                name="q"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by name or finish..."
                aria-label="Filter lookbook by keyword"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
              />
            </div>

            <select
              id="shop-sort"
              name="sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort eyewear silhouettes"
              className="px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#E4E0D5] rounded-xl cursor-pointer focus:outline-none focus:border-[#3448F5]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="weight-asc">Weight: Lightest First</option>
              <option value="weight-desc">Weight: Boldest First</option>
              <option value="name">Name: A – Z</option>
            </select>
          </div>
        </div>

        {/* Main Filter + Grid Layout */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Mobile & Tablet Filter Accordion Toggle */}
          <div className="lg:hidden flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold bg-white border border-[#E4E0D5] hover:border-[#151515] rounded-xl cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#3448F5]" />
              {filtersOpen ? 'Hide Filters' : 'Filters & Fit'}
              {activeFilterCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded-full bg-[#3448F5] text-white tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#52524E] hover:text-[#151515] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          {/* Left Filter Sidebar */}
          <aside
            className={`${
              filtersOpen ? 'block' : 'hidden'
            } lg:block lg:col-span-3 lg:sticky lg:top-24 bg-white border border-[#E4E0D5] rounded-2xl p-5 space-y-6`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE7]">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#151515]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#3448F5]" />
                Filters
              </span>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#52524E] hover:text-[#151515] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            {/* Category */}
            <div>
              <p className="text-xs font-bold text-[#151515] mb-2">Category</p>
              <div className="flex flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                      category === cat
                        ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                        : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Collection */}
            <div>
              <label htmlFor="collection-select" className="block text-xs font-bold text-[#151515] mb-2">
                Collection
              </label>
              <select
                id="collection-select"
                name="collection"
                value={collection}
                onChange={(e) => setCollection(e.target.value as 'all' | CollectionSlug)}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#F8F6EF] border border-[#E4E0D5] rounded-lg cursor-pointer"
              >
                <option value="all">All Collections</option>
                {COLLECTIONS.map((col) => (
                  <option key={col.slug} value={col.slug}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Frame Shape */}
            <div>
              <p className="text-xs font-bold text-[#151515] mb-2">Frame Shape</p>
              <div className="flex flex-wrap gap-1.5">
                {SHAPES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShape(s)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      shape === s
                        ? 'bg-[#3448F5] text-white border-[#3448F5]'
                        : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Material */}
            <div>
              <label htmlFor="material-select" className="block text-xs font-bold text-[#151515] mb-2">
                Frame Material
              </label>
              <select
                id="material-select"
                name="material"
                value={material}
                onChange={(e) => setMaterial(e.target.value as 'All' | FrameMaterial)}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#F8F6EF] border border-[#E4E0D5] rounded-lg cursor-pointer"
              >
                {MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Colour Family */}
            <div>
              <p className="text-xs font-bold text-[#151515] mb-2">Colour Family</p>
              <div className="flex flex-wrap gap-1.5">
                {COLOR_FAMILIES.map((cf) => (
                  <button
                    key={cf}
                    type="button"
                    onClick={() => setColorFamily(cf)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      colorFamily === cf
                        ? 'bg-[#D7F542] text-[#151515] border-[#151515]'
                        : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {cf}
                  </button>
                ))}
              </div>
            </div>

            {/* Bridge & Fit Size */}
            <div>
              <p className="text-xs font-bold text-[#151515] mb-2">Bridge &amp; Fit Size</p>
              <div className="flex flex-wrap gap-1.5">
                {FIT_SIZES.map((fs) => (
                  <button
                    key={fs}
                    type="button"
                    onClick={() => setFitSize(fs)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      fitSize === fs
                        ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                        : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {fs}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            <p className="text-xs font-mono text-[#52524E] mb-4 tabular-nums">
              Showing {filtered.length} of {products.length} studio frames
            </p>

            {filtered.length === 0 ? (
              <div className="bg-white border border-[#E4E0D5] rounded-2xl p-12 text-center">
                <p className="font-display text-xl font-bold text-[#151515]">
                  No studio frames matched these filters
                </p>
                <p className="mt-1.5 text-sm text-[#52524E]">
                  Try broadening your bridge fit size or resetting shape and material filters.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="mt-5 px-5 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] rounded-xl cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <motion.div
                layout
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6"
              >
                <AnimatePresence mode="popLayout">
                  {filtered.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
