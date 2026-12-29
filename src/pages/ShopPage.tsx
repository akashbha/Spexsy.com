import { Panel, usePanel } from '../components/Panel';
import { SwipeTabs } from '../components/PageNavigation';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COLLECTIONS } from '../data/catalogData';
import { ResilientImage } from '../components/ResilientImage';
import { CollectionSlug, FrameMaterial, FrameShape, ProductCategory } from '../types/spexsy';
import { useSpexsy } from '../context/SpexsyContext';
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { ProductCard } from '../components/ProductCard';
import { EmptyState } from '../components/EmptyState';
import { ContinueJourney } from '../components/ContinueJourney';
import { ContextualCTA } from '../components/EditorialOffer';

const CATEGORIES: ('All' | ProductCategory)[] = ['All', 'Eyeglasses', 'Sunglasses', 'Computer', 'Kids'];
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
  const { products, productsLoading, productsError, refreshProducts, openFrameRequestModal } = useSpexsy();
  const [searchParams, setSearchParams] = useSearchParams();
  const { panel, open, close } = usePanel();
  const defaults = {
    category: 'All',
    collection: 'all',
    shape: 'All',
    material: 'All',
    colorFamily: 'All',
    fitSize: 'All',
    sortBy: 'featured',
  };
  const params = Object.fromEntries(searchParams);
  const [draft, setDraft] = useState({ ...defaults, ...params });
  useLayoutEffect(() => {
    setDraft({ ...defaults, ...Object.fromEntries(searchParams) });
  }, [searchParams, panel]);
  const { category, collection, shape, material, colorFamily, fitSize, sortBy } =
    panel === 'filters' || panel === 'sort' ? draft : { ...defaults, ...params };
  const [query, setQuery] = useState(searchParams.get('q') || '');
  useEffect(() => setQuery(searchParams.get('q') || ''), [searchParams]);
  const debouncedQuery = useDebouncedValue(query, 150);
  function apply(values: Record<string, string>, clear = false) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(values)) {
      if (!value || value === defaults[key as keyof typeof defaults]) next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true, state: { preserveScroll: !clear } });
  }
  const activeFilterCount =
    (category !== 'All' ? 1 : 0) +
    (collection !== 'all' ? 1 : 0) +
    (shape !== 'All' ? 1 : 0) +
    (material !== 'All' ? 1 : 0) +
    (colorFamily !== 'All' ? 1 : 0) +
    (fitSize !== 'All' ? 1 : 0);

  function results({
    category,
    collection,
    shape,
    material,
    colorFamily,
    fitSize,
    sortBy,
  }: typeof defaults) {
    const q = debouncedQuery
      .trim()
      .toLowerCase()
      .replace(/^(?:cooling|sun)[ -]?glass(?:es)?$/, 'sunglasses')
      .replace(/^(?:eye[ -]?glass(?:es)?|spectacles?|specs)$/, 'eyeglasses')
      .replace(/^computer glasses$/, 'computer')
      .replace(/^kids['’]? (?:glasses|spectacles|eyewear)$/, 'kids');
    const list = products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (collection !== 'all' && !p.collections.includes(collection as CollectionSlug)) return false;
      if (shape !== 'All' && p.shape !== shape) return false;
      if (material !== 'All' && p.material !== material) return false;
      if (colorFamily !== 'All' && !p.variants.some((v) => v.colorFamily === colorFamily)) return false;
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
  }
  const filtered = results({ ...defaults, ...params });
  const count = panel === 'filters' ? results(draft).length : filtered.length;

  const resetAll = () => {
    setQuery('');
    apply({ ...defaults, q: '' });
  };
  const activeCollectionMeta = COLLECTIONS.find((c) => c.slug === collection);

  const activeFiltersList: Array<{ key: string; label: string; clear: () => void }> = [
    ...(query.trim()
      ? [{ key: 'q', label: `Search: "${query.trim()}"`, clear: () => { setQuery(''); apply({ q: '' }); } }]
      : []),
    ...(category !== 'All' ? [{ key: 'category', label: `Category: ${category}`, clear: () => apply({ category: 'All' }) }] : []),
    ...(collection !== 'all'
      ? [{ key: 'collection', label: `Collection: ${activeCollectionMeta?.title || collection}`, clear: () => apply({ collection: 'all' }) }]
      : []),
    ...(shape !== 'All' ? [{ key: 'shape', label: `Shape: ${shape}`, clear: () => apply({ shape: 'All' }) }] : []),
    ...(material !== 'All' ? [{ key: 'material', label: `Material: ${material}`, clear: () => apply({ material: 'All' }) }] : []),
    ...(colorFamily !== 'All' ? [{ key: 'colorFamily', label: `Colour: ${colorFamily}`, clear: () => apply({ colorFamily: 'All' }) }] : []),
    ...(fitSize !== 'All' ? [{ key: 'fitSize', label: `Fit: ${fitSize}`, clear: () => apply({ fitSize: 'All' }) }] : []),
  ];
  const lastActiveFilter = activeFiltersList[activeFiltersList.length - 1];

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 sm:gap-6 sm:pb-8 border-b border-[#E4E0D5]">
          <div>
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              SPEXSY STUDIO LOOKBOOK · IN-STORE TRIAL
            </p>
            <h1 className="mt-2 font-display leading-tight text-[clamp(1.65rem,3.6vw,3.25rem)] font-bold tracking-tight text-[#151515]">
              {activeCollectionMeta
                ? activeCollectionMeta.title
                : category === 'All'
                  ? 'Explore SPEXSY Lookbook'
                  : 'Explore ' +
                    (category === 'Computer'
                      ? 'Computer Glasses'
                      : category === 'Kids'
                        ? 'Kids’ Eyewear'
                        : category)}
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
                onChange={(e) => {
                  setQuery(e.target.value);
                  apply({ q: e.target.value });
                }}
                placeholder="Filter by name or finish..."
                aria-label="Filter lookbook by keyword"
                className="spexsy-input w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm"
              />
            </div>

            <button type="button" className="sx-chip" onClick={() => open('sort')}>
              Sort ·{' '}
              {sortBy === 'featured'
                ? 'Featured'
                : sortBy === 'name'
                  ? 'Name'
                  : sortBy === 'weight-asc'
                    ? 'Lightest'
                    : 'Boldest'}
            </button>
            <button type="button" className="sx-chip" onClick={() => open('filters')}>
              <SlidersHorizontal size={16} aria-hidden="true" />
              Filters {activeFilterCount || ''}
            </button>
          </div>
        </div>
        <div className="mt-4 sm:mt-6 space-y-6">
          <SwipeTabs
            label="category"
            items={CATEGORIES}
            index={Math.max(0, CATEGORIES.indexOf(category as ProductCategory))}
            select={(i) => apply({ category: CATEGORIES[i] })}
          />
          {(panel === 'filters' || panel === 'sort') && (
            <Panel
              title={panel === 'sort' ? 'Sort frames' : 'Filters'}
              close={close}
              footer={
                <button className="sx-cta" onClick={() => apply(draft, true)}>
                  {panel === 'sort' ? 'Apply sorting' : 'Apply filters'} · {count}{' '}
                  {count === 1 ? 'frame' : 'frames'}
                </button>
              }
            >
              {panel === 'sort' ? (
                <select
                  value={sortBy}
                  onChange={(e) => setDraft({ ...draft, sortBy: e.target.value })}
                  aria-label="Sort eyewear silhouettes"
                  className="px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#E4E0D5] rounded-xl cursor-pointer"
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="weight-asc">Weight: Lightest First</option>
                  <option value="weight-desc">Weight: Boldest First</option>
                  <option value="name">Name: A – Z</option>
                </select>
              ) : (
                <div className="sx-filters space-y-6">
                  <button onClick={() => setDraft(defaults)}>
                    <RotateCcw size={14} /> Clear all
                  </button>
                  {/* Category */}
                  <div>
                    <p className="text-xs font-bold text-[#151515] mb-2">Category</p>
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          aria-pressed={category === cat}
                          type="button"
                          onClick={() => setDraft({ ...draft, category: cat })}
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
                    <label
                      htmlFor="collection-select"
                      className="block text-xs font-bold text-[#151515] mb-2"
                    >
                      Collection
                    </label>
                    <select
                      id="collection-select"
                      value={collection}
                      onChange={(e) => setDraft({ ...draft, collection: e.target.value })}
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
                          aria-pressed={shape === s}
                          type="button"
                          onClick={() => setDraft({ ...draft, shape: s })}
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
                    <label
                      htmlFor="material-select"
                      className="block text-xs font-bold text-[#151515] mb-2"
                    >
                      Frame Material
                    </label>
                    <select
                      id="material-select"
                      value={material}
                      onChange={(e) => setDraft({ ...draft, material: e.target.value })}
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
                          aria-pressed={colorFamily === cf}
                          type="button"
                          onClick={() => setDraft({ ...draft, colorFamily: cf })}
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
                          aria-pressed={fitSize === fs}
                          type="button"
                          onClick={() => setDraft({ ...draft, fitSize: fs })}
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
                </div>
              )}
            </Panel>
          )}

          {/* Contextual Journey Nudge (Max 1, non-intrusive) */}
          <ContinueJourney exclude={['booking', 'profile']} />

          {/* Product Grid */}
          <div className="sx-grid" key={category}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <p className="text-xs font-mono text-[#52524E] tabular-nums">
                Showing {filtered.length} of {products.length} studio frames
              </p>
              {activeFiltersList.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeFiltersList.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={f.clear}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-[#E4E0D5] hover:border-[#151515] text-[11px] font-semibold text-[#151515] cursor-pointer transition-colors"
                    >
                      <span>{f.label}</span>
                      <X className="w-4 h-4 text-[#52524E]" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {productsLoading && products.length === 0 ? (
              <div role="status" className="py-16 text-center text-sm text-[#52524E]">
                Loading studio frames...
              </div>
            ) : products.length === 0 ? (
              <div className="space-y-8">
                <EmptyState
                  variant="filter"
                  eyebrow="CATALOGUE AVAILABILITY"
                  title={
                    productsError
                      ? 'Unable to load studio frames right now.'
                      : 'No studio frames are currently published online.'
                  }
                  description={
                    productsError ||
                    'Contact our Kengeri or Mallathalli branches directly or submit a frame enquiry for in-person availability.'
                  }
                  primaryAction={{ label: 'Retry Loading', onClick: () => void refreshProducts() }}
                  secondaryAction={{ label: 'Request a Frame', onClick: () => openFrameRequestModal() }}
                  tertiaryAction={{ label: 'Contact Bengaluru Stores', to: '/stores' }}
                />

                <div className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
                      IN-STORE COLLECTIONS · KENGERI &amp; MALLATHALLI
                    </p>
                    <p className="text-xs text-[#52524E]">
                      Select any collection to request a frame trial or check in-studio availability.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {COLLECTIONS.map((col, idx) => {
                      const isPortrait = idx < 2;
                      const isSquareShot = col.image.includes('square-duo-bicolour');
                      return (
                        <button
                          key={col.slug}
                          type="button"
                          onClick={() => openFrameRequestModal()}
                          className="group text-left bg-white border border-[#E4E0D5] hover:border-[#3448F5]/50 rounded-2xl overflow-hidden flex flex-col justify-between transition-[transform,border-color] duration-200 hover:-translate-y-0.5 cursor-pointer"
                        >
                          <div className="aspect-[4/3] w-full overflow-hidden bg-[#F4F1E8] flex items-center justify-center">
                            <ResilientImage
                              src={col.image}
                              alt={col.title}
                              fallbackTitle={col.title}
                              width={840}
                              height={630}
                              className={
                                isPortrait
                                  ? 'w-full h-full object-cover object-[50%_20%] transition-transform duration-300 group-hover:scale-[1.03]'
                                  : isSquareShot
                                    ? 'w-full h-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]'
                                    : 'w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]'
                              }
                            />
                          </div>
                          <div className="p-4 space-y-1.5">
                            <p className="font-mono text-[10px] text-[#3448F5] font-semibold uppercase tracking-[0.08em]">
                              {col.kicker}
                            </p>
                            <h3 className="font-display text-lg font-bold text-[#151515]">
                              {col.title}
                            </h3>
                            <p className="text-xs text-[#52524E] leading-relaxed">{col.description}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <EmptyState
                variant="filter"
                eyebrow="FILTERED LOOKBOOK"
                title="No frames match these filters."
                description="Your current combination of filters has no matching frames. Remove a filter below or reset to explore the full collection."
                primaryAction={{ label: 'Clear All Filters', onClick: resetAll }}
                secondaryAction={
                  lastActiveFilter
                    ? { label: 'Remove Last Filter', onClick: lastActiveFilter.clear }
                    : undefined
                }
                tertiaryAction={{ label: 'Explore All Frames', onClick: resetAll }}
              >
                {activeFiltersList.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {activeFiltersList.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={f.clear}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#F8F6EF] border border-[#151515]/20 hover:border-[#151515] text-xs font-semibold text-[#151515] cursor-pointer transition-colors"
                      >
                        <span>{f.label}</span>
                        <X className="w-4 h-4 text-[#52524E]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}
              </EmptyState>
            ) : (
              <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                <AnimatePresence mode="popLayout">
                  {filtered.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>

          {/* Contextual Promotion / Optical Service Guidance */}
          {category !== 'All' && (
            <ContextualCTA
              context={
                category === 'Computer'
                  ? 'computer'
                  : category === 'Kids'
                    ? 'kids'
                    : category === 'Sunglasses'
                      ? 'sunglasses'
                      : 'eyeglasses'
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}
