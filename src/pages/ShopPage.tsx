import { Panel, usePanel } from '../components/Panel';
import { SwipeTabs } from '../components/PageNavigation';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Calendar, Eye, Info, MapPin, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COLLECTIONS } from '../data/catalogData';
import {
  TemporaryShowcaseItem,
  getActiveShowcaseFallback,
} from '../data/temporaryEyewearShowcase';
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
const COLOR_FAMILIES = [
  'All',
  'Black',
  'Cobalt',
  'Navy',
  'Tortoiseshell',
  'Amber',
  'Gold',
  'Silver',
  'Mint',
  'Coral',
  'Pink',
  'Crystal',
] as const;
const FIT_SIZES = ['All', 'Narrow', 'Medium', 'Wide', 'Kids'] as const;

function normalizeLookbookQuery(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^(?:cooling|sun)[ -]?glass(?:es)?$/, 'sunglasses')
    .replace(/^(?:eye[ -]?glass(?:es)?|spectacles?|specs)$/, 'eyeglasses')
    .replace(/^computer glasses$/, 'computer')
    .replace(/^kids['’]? (?:glasses|spectacles|eyewear)$/, 'kids');
}

export function ShopPage() {
  const {
    products,
    productsLoading,
    productsError,
    ensureProductsLoaded,
    refreshProducts,
    openFrameRequestModal,
  } = useSpexsy();
  useEffect(() => {
    ensureProductsLoaded();
  }, [ensureProductsLoaded]);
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
  const [previewShowcaseItem, setPreviewShowcaseItem] = useState<TemporaryShowcaseItem | null>(null);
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

  const eligibleShowcaseFallback = getActiveShowcaseFallback(products, productsError);

  function results({
    category,
    collection,
    shape,
    material,
    colorFamily,
    fitSize,
    sortBy,
  }: typeof defaults) {
    const q = normalizeLookbookQuery(debouncedQuery);

    const matchedGenuine = products.filter((p) => {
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

    const sortedGenuine = [...matchedGenuine].sort((a, b) => {
      if (sortBy === 'weight-asc') return a.weightGrams - b.weightGrams;
      if (sortBy === 'weight-desc') return b.weightGrams - a.weightGrams;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
    });

    const matchedShowcase = eligibleShowcaseFallback.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (collection !== 'all' && item.collectionSlug !== collection) return false;
      if (shape !== 'All' && item.shape !== shape) return false;
      if (material !== 'All' && item.material !== material) return false;
      if (colorFamily !== 'All' && item.colorFamily !== colorFamily) return false;
      if (fitSize !== 'All' && item.fitSize !== fitSize) return false;
      if (
        q &&
        !(
          item.name.toLowerCase().includes(q) ||
          item.styleSummary.toLowerCase().includes(q) ||
          item.collectionLabel.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.shape.toLowerCase().includes(q) ||
          item.material.toLowerCase().includes(q) ||
          item.colorFamily.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });

    const sortedShowcase =
      sortBy === 'name'
        ? [...matchedShowcase].sort((a, b) => a.name.localeCompare(b.name))
        : matchedShowcase;

    return {
      genuine: sortedGenuine,
      showcase: sortedShowcase,
      totalMatched: sortedGenuine.length + sortedShowcase.length,
    };
  }
  const filtered = results({ ...defaults, ...params });
  const totalCatalogCount = products.length + eligibleShowcaseFallback.length;
  const count = panel === 'filters' ? results(draft).totalMatched : filtered.totalMatched;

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
          <div
            role="navigation"
            aria-label="Browse by collection"
            className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1"
          >
            <button
              type="button"
              aria-pressed={collection === 'all'}
              onClick={() => apply({ collection: 'all' })}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                collection === 'all'
                  ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                  : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]/50'
              }`}
            >
              All Collections
            </button>
            {COLLECTIONS.map((col) => {
              const isSelectedCol = collection === col.slug;
              return (
                <button
                  key={col.slug}
                  type="button"
                  aria-pressed={isSelectedCol}
                  onClick={() => apply({ collection: col.slug })}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                    isSelectedCol
                      ? 'bg-[#3448F5] text-white border-[#3448F5]'
                      : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]/50'
                  }`}
                >
                  {col.title}
                </button>
              );
            })}
          </div>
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
                Showing {filtered.totalMatched} of {totalCatalogCount} studio frames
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

            {productsLoading && totalCatalogCount === 0 ? (
              <div
                role="status"
                aria-label="Loading studio frames"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6"
              >
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#E4E0D5] bg-white p-4 space-y-3 animate-pulse"
                  >
                    <div className="aspect-[4/3] w-full rounded-xl bg-[#EAE6DC]" />
                    <div className="h-4 w-2/3 rounded bg-[#EAE6DC]" />
                    <div className="h-3 w-1/2 rounded bg-[#F1EDE4]" />
                  </div>
                ))}
              </div>
            ) : totalCatalogCount === 0 ? (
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
            ) : filtered.totalMatched === 0 ? (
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
              <div className="space-y-8">
                {filtered.genuine.length > 0 && (
                  <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    <AnimatePresence mode="popLayout">
                      {filtered.genuine.map((product, index) => (
                        <ProductCard key={product.id} product={product} priority={index < 2} />
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}

                {filtered.showcase.length > 0 && (
                  <div className="space-y-5">
                    <div
                      role="note"
                      className="rounded-xl bg-white border border-[#E4E0D5] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52524E]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Info className="w-4 h-4 text-[#3448F5] shrink-0" aria-hidden="true" />
                        <span>
                          <strong className="text-[#151515]">Style Preview:</strong> Representative
                          silhouettes on showcase. Actual designs, finishes, and availability may
                          vary in our Bengaluru studios. Only catalog frames with a Save button can be added to your shortlist. For previews, enquire about the style instead.
                        </span>
                      </span>
                      <div className="flex flex-wrap items-center gap-3 font-semibold text-[#151515]">
                        <Link to="/stores" className="hover:text-[#3448F5] underline underline-offset-2">
                          Find a Store
                        </Link>
                        <Link
                          to="/book?service=eye-checkup"
                          className="hover:text-[#3448F5] underline underline-offset-2"
                        >
                          Book Eye Checkup
                        </Link>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                      {filtered.showcase.map((item) => (
                        <article
                          key={item.id}
                          className="group h-full bg-white border border-[#E4E0D5] hover:border-[#151515]/30 rounded-2xl overflow-hidden flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_12px_28px_-16px_rgba(21,21,21,0.16)]"
                        >
                          <div>
                            <button
                              type="button"
                              onClick={() => setPreviewShowcaseItem(item)}
                              aria-label={`Preview ${item.name}`}
                              className="relative block w-full aspect-[4/3] bg-[#F8F6EF] p-3 overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3448F5]"
                            >
                              <ResilientImage
                                src={item.image}
                                alt={item.alt}
                                fallbackTitle={item.name}
                                width={840}
                                height={630}
                                className="w-full h-full object-contain transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                              />
                              <span className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#E4E0D5] font-mono text-[10px] font-semibold text-[#52524E]">
                                Style Preview
                              </span>
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-white/90 border border-[#E4E0D5] text-[#151515] flex items-center justify-center opacity-85 group-hover:opacity-100"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </span>
                            </button>

                            <div className="p-4 pb-2 space-y-1.5">
                              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#3448F5]">
                                {item.collectionLabel}
                              </p>
                              <h2 className="font-display text-sm sm:text-base font-bold text-[#151515] leading-snug">
                                <button
                                  type="button"
                                  onClick={() => setPreviewShowcaseItem(item)}
                                  className="text-left hover:text-[#3448F5] transition-colors cursor-pointer"
                                >
                                  {item.name}
                                </button>
                              </h2>
                              <p className="text-xs text-[#52524E] leading-relaxed line-clamp-2">
                                {item.styleSummary}
                              </p>
                            </div>
                          </div>

                          <div className="p-4 pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                openFrameRequestModal({
                                  frameName: item.name,
                                  category: item.category,
                                  preferredShape: item.shape,
                                  preferredColour: item.colorFamily,
                                  preferredMaterial: item.material,
                                  previewImageUrl: item.image,
                                })
                              }
                              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#F8F6EF] hover:bg-[#151515] hover:text-[#D7F542] border border-[#E4E0D5] text-xs font-bold text-[#151515] transition-colors cursor-pointer"
                            >
                              Enquire About This Style
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <AnimatePresence>
            {previewShowcaseItem && (
              <Panel title="Style Preview" close={() => setPreviewShowcaseItem(null)}>
                <div className="bg-[#F8F6EF] p-5 flex items-center justify-center">
                  <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white p-3">
                    <ResilientImage
                      src={previewShowcaseItem.image}
                      alt={previewShowcaseItem.alt}
                      fallbackTitle={previewShowcaseItem.name}
                      priority
                      width={840}
                      height={630}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                <div className="py-5 space-y-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F8F6EF] border border-[#E4E0D5] font-mono text-[10px] font-bold text-[#151515]">
                        Style Preview
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#3448F5]">
                        {previewShowcaseItem.collectionLabel}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#151515]">
                      {previewShowcaseItem.name}
                    </h3>
                    <p className="text-sm text-[#52524E] leading-relaxed">
                      {previewShowcaseItem.styleSummary}
                    </p>
                  </div>

                  <p className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] p-3.5 text-xs text-[#52524E] leading-relaxed">
                    Actual designs, finishes, and studio stock may vary across branches. Connect with
                    our optometry team or visit our Bengaluru stores for in-person frame trials.
                  </p>

                  <div className="space-y-2.5 pt-2 border-t border-[#E4E0D5]">
                    <button
                      type="button"
                      onClick={() => {
                        const chosen = previewShowcaseItem;
                        setPreviewShowcaseItem(null);
                        openFrameRequestModal({
                          frameName: chosen.name,
                          category: chosen.category,
                          preferredShape: chosen.shape,
                          preferredColour: chosen.colorFamily,
                          preferredMaterial: chosen.material,
                          previewImageUrl: chosen.image,
                        });
                      }}
                      className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      Enquire About This Style
                    </button>

                    <div className="grid grid-cols-2 gap-2.5">
                      <Link
                        to="/stores"
                        onClick={() => setPreviewShowcaseItem(null)}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#D7F542]" />
                        Find a Store
                      </Link>
                      <Link
                        to="/book?service=eye-checkup"
                        onClick={() => setPreviewShowcaseItem(null)}
                        className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#F8F6EF] hover:bg-white border border-[#E4E0D5] text-[#151515] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#3448F5]" />
                        Book Eye Checkup
                      </Link>
                    </div>
                  </div>
                </div>
              </Panel>
            )}
          </AnimatePresence>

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
