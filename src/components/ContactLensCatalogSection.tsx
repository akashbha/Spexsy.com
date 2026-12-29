import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  ContactLensAvailability,
  ContactLensBrand,
  ContactLensCategory,
  ContactLensProduct,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';
import { cartApi } from '../services/cartApi';
import { contactLensApi } from '../services/contactLensApi';
import { resolveContactLensProductImage } from '../data/imageRegistry';
import { EmptyState } from './EmptyState';

function formatInr(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
}

function formatAvailabilityLabel(avail: ContactLensAvailability): string {
  switch (avail) {
    case 'IN_STOCK':
      return 'Available';
    case 'LOW_STOCK':
      return 'Low Stock';
    case 'OUT_OF_STOCK':
      return 'Out of Stock';
    case 'TEMPORARILY_UNAVAILABLE':
      return 'Temporarily Unavailable';
    case 'ARCHIVED':
      return 'Unavailable';
  }
}

function formatScheduleBadge(schedule: ReplacementSchedule): string {
  switch (schedule) {
    case 'daily':
      return 'Daily Disposable';
    case 'two-week':
      return 'Bi-Weekly';
    case 'monthly':
      return 'Monthly';
    case 'solution-accessory':
      return 'Care & Solution';
  }
}

function resolveProductAvailability(product: ContactLensProduct): ContactLensAvailability {
  if (product.status === 'ARCHIVED') return 'ARCHIVED';
  if (!product.variants.length) return 'TEMPORARILY_UNAVAILABLE';
  const activeVariants = product.variants.filter((v) => v.active !== false);
  const states = (activeVariants.length ? activeVariants : product.variants).map(
    (v) => v.inventory?.availability ?? 'TEMPORARILY_UNAVAILABLE'
  );
  if (states.includes('IN_STOCK')) return 'IN_STOCK';
  if (states.includes('LOW_STOCK')) return 'LOW_STOCK';
  if (states.includes('OUT_OF_STOCK')) return 'OUT_OF_STOCK';
  return 'TEMPORARILY_UNAVAILABLE';
}

const SCHEDULE_OPTIONS: Array<{ value: '' | ReplacementSchedule; label: string }> = [
  { value: '', label: 'All Schedules' },
  { value: 'daily', label: 'Daily Disposable' },
  { value: 'two-week', label: 'Bi-Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'solution-accessory', label: 'Solutions & Care' },
];

const LENS_DESIGN_OPTIONS: Array<{ value: '' | ContactLensType; label: string }> = [
  { value: '', label: 'All Designs' },
  { value: 'clear', label: 'Spherical Clear' },
  { value: 'toric', label: 'Toric (Astigmatism)' },
  { value: 'multifocal', label: 'Multifocal' },
  { value: 'coloured', label: 'Coloured' },
  { value: 'solution', label: 'Solutions' },
  { value: 'accessory', label: 'Accessories' },
];

export interface ContactLensCatalogSectionProps {
  selectedCategoryId?: string;
  onSelectedCategoryChange?: (categoryId: string) => void;
  selectedSchedule?: '' | ReplacementSchedule;
  onSelectedScheduleChange?: (schedule: '' | ReplacementSchedule) => void;
  selectedLensType?: '' | ContactLensType;
  onSelectedLensTypeChange?: (lensType: '' | ContactLensType) => void;
  onSelectForRequest?: (product: ContactLensProduct) => void;
}

export function ContactLensCatalogSection({
  selectedCategoryId,
  onSelectedCategoryChange,
  selectedSchedule,
  onSelectedScheduleChange,
  selectedLensType,
  onSelectedLensTypeChange,
  onSelectForRequest,
}: ContactLensCatalogSectionProps) {
  const navigate = useNavigate();

  const [categories, setCategories] = useState<ContactLensCategory[]>([]);
  const [brands, setBrands] = useState<ContactLensBrand[]>([]);
  const [products, setProducts] = useState<ContactLensProduct[]>([]);

  const [internalCategory, setInternalCategory] = useState<string>('');
  const [internalSchedule, setInternalSchedule] = useState<'' | ReplacementSchedule>('');
  const [internalLensType, setInternalLensType] = useState<'' | ContactLensType>('');
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [sort, setSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const [addingProductId, setAddingProductId] = useState<string | null>(null);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  const activeCategory = selectedCategoryId !== undefined ? selectedCategoryId : internalCategory;
  const setActiveCategory = (id: string) => {
    if (onSelectedCategoryChange) onSelectedCategoryChange(id);
    else setInternalCategory(id);
  };

  const activeSchedule = selectedSchedule !== undefined ? selectedSchedule : internalSchedule;
  const setActiveSchedule = (val: '' | ReplacementSchedule) => {
    if (onSelectedScheduleChange) onSelectedScheduleChange(val);
    else setInternalSchedule(val);
  };

  const activeLensType = selectedLensType !== undefined ? selectedLensType : internalLensType;
  const setActiveLensType = (type: '' | ContactLensType) => {
    if (onSelectedLensTypeChange) onSelectedLensTypeChange(type);
    else setInternalLensType(type);
  };

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, brandRes, prodRes] = await Promise.all([
        contactLensApi.listCategories(),
        contactLensApi.listBrands().catch(() => ({ brands: [] as ContactLensBrand[] })),
        contactLensApi.listProducts({
          q: search.trim() || undefined,
          category: activeCategory || undefined,
          schedule: activeSchedule || undefined,
          lensType: activeLensType || undefined,
          sort,
        }),
      ]);
      setCategories(catRes.categories);
      setBrands(brandRes.brands);
      setProducts(prodRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load contact lens catalog.');
    } finally {
      setLoading(false);
    }
  }, [activeCategory, activeLensType, activeSchedule, search, sort]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const brandById = useMemo(
    () => new Map(brands.map((b) => [b.id, b.name])),
    [brands]
  );

  const availableMaterials = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.material && p.material.trim()) set.add(p.material.trim());
    }
    return Array.from(set);
  }, [products]);

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedBrandId && p.brandId !== selectedBrandId) return false;
      if (selectedMaterial && p.material?.trim() !== selectedMaterial) return false;
      return true;
    });
  }, [products, selectedBrandId, selectedMaterial]);

  const hasDemoItems = useMemo(() => products.some((p) => p.isDemoRecord), [products]);
  const activeFilterCount =
    (activeCategory ? 1 : 0) +
    (activeSchedule ? 1 : 0) +
    (activeLensType ? 1 : 0) +
    (selectedBrandId ? 1 : 0) +
    (selectedMaterial ? 1 : 0);
  const hasFilters = Boolean(search.trim() || activeFilterCount > 0);
  const selectedCategoryObj = categories.find((c) => c.id === activeCategory);

  const clearAllFilters = () => {
    setActiveCategory('');
    setActiveSchedule('');
    setActiveLensType('');
    setSelectedBrandId('');
    setSelectedMaterial('');
    setSearch('');
  };

  const handleQuickAddNoRx = async (product: ContactLensProduct) => {
    const variant = product.variants.find((v) => v.active !== false) ?? product.variants[0];
    if (!variant || addingProductId) return;
    setAddingProductId(product.id);
    try {
      await cartApi.addItem({
        productId: product.id,
        variantId: variant.id,
        eyeSelection: 'none',
        quantity: 1,
        idempotencyKey: crypto.randomUUID(),
      });
      setAddedProductId(product.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/auth|sign in|unauthorized/i.test(msg)) {
        navigate('/account?redirect=/contact-lenses');
      } else {
        navigate(`/contact-lenses/product/${product.slug}`);
      }
    } finally {
      setAddingProductId(null);
    }
  };

  return (
    <section
      id="catalog-browse"
      aria-label="Contact Lens Catalog"
      className="py-10 sm:py-12 border-t border-[#E4E0D5]"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
            {hasDemoItems
              ? 'VERIFIED STUDIO CATALOG · ILLUSTRATIVE DEMO PRICING'
              : 'PUBLISHED SPEXSY CONTACT LENS CATALOG'}
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
            Browse Contact Lenses &amp; Care Solutions
          </h2>
          <p className="mt-1.5 text-xs text-[#52524E] max-w-2xl">
            Live availability, pack sizes, and prices from SPEXSY Bengaluru studio inventory.
            Powered lenses require parameter selection &amp; verification before dispatch or pickup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-[#52524E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search contact lenses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lenses or solutions..."
              className="pl-9 pr-3 py-2.5 min-h-[44px] rounded-xl border border-[#E4E0D5] bg-white text-xs text-[#151515] w-full sm:min-w-[220px]"
            />
          </div>

          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden min-h-[44px] px-3.5 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs font-bold text-[#151515] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#3448F5]" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>

          <select
            aria-label="Sort contact lenses"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3 py-2.5 min-h-[44px] rounded-xl border border-[#E4E0D5] bg-white text-xs font-semibold text-[#151515]"
          >
            <option value="featured">Featured Products</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name">Product Name</option>
          </select>
        </div>
      </div>

      {/* Category & Independent Schedule / Design / Brand / Material Filters */}
      <div className="space-y-3 mb-7">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button
            type="button"
            onClick={() => setActiveCategory('')}
            aria-pressed={activeCategory === ''}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              activeCategory === ''
                ? 'bg-[#151515] text-white border-[#151515]'
                : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]/50'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCategory(c.id)}
              aria-pressed={activeCategory === c.id}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                activeCategory === c.id
                  ? 'bg-[#151515] text-white border-[#151515]'
                  : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]/50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Desktop Separate Filter Rows (Schedule, Lens Design, Material & Brand when present) */}
        <div className="hidden lg:flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by replacement schedule">
            <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#52524E] mr-1">
              Schedule:
            </span>
            {SCHEDULE_OPTIONS.map((opt) => (
              <button
                key={opt.value || 'all-schedules'}
                type="button"
                onClick={() => setActiveSchedule(opt.value)}
                aria-pressed={activeSchedule === opt.value}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  activeSchedule === opt.value
                    ? 'bg-[#3448F5] text-white border-[#3448F5]'
                    : 'bg-white text-[#52524E] border-[#E4E0D5] hover:text-[#151515]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by lens design">
            <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#52524E] mr-1">
              Design:
            </span>
            {LENS_DESIGN_OPTIONS.map((opt) => (
              <button
                key={opt.value || 'all-designs'}
                type="button"
                onClick={() => setActiveLensType(opt.value)}
                aria-pressed={activeLensType === opt.value}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  activeLensType === opt.value
                    ? 'bg-[#D7F542] text-[#151515] border-[#151515]'
                    : 'bg-[#F8F6EF] text-[#52524E] border-[#E4E0D5] hover:text-[#151515]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {brands.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by brand">
              <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#52524E] mr-1">
                Brand:
              </span>
              <button
                type="button"
                onClick={() => setSelectedBrandId('')}
                aria-pressed={selectedBrandId === ''}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  selectedBrandId === ''
                    ? 'bg-[#151515] text-white border-[#151515]'
                    : 'bg-white text-[#52524E] border-[#E4E0D5]'
                }`}
              >
                All
              </button>
              {brands.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBrandId(b.id)}
                  aria-pressed={selectedBrandId === b.id}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    selectedBrandId === b.id
                      ? 'bg-[#151515] text-white border-[#151515]'
                      : 'bg-white text-[#52524E] border-[#E4E0D5]'
                  }`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          )}

          {availableMaterials.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by lens material">
              <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#52524E] mr-1">
                Material:
              </span>
              <button
                type="button"
                onClick={() => setSelectedMaterial('')}
                aria-pressed={selectedMaterial === ''}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  selectedMaterial === ''
                    ? 'bg-[#151515] text-white border-[#151515]'
                    : 'bg-white text-[#52524E] border-[#E4E0D5]'
                }`}
              >
                All
              </button>
              {availableMaterials.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  onClick={() => setSelectedMaterial(mat)}
                  aria-pressed={selectedMaterial === mat}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                    selectedMaterial === mat
                      ? 'bg-[#151515] text-white border-[#151515]'
                      : 'bg-white text-[#52524E] border-[#E4E0D5]'
                  }`}
                >
                  {mat}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lightweight Mobile Bottom-Sheet Filter Drawer */}
      {mobileFilterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter contact lenses"
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-[#151515]/50 backdrop-blur-[2px]"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="bg-[#F8F6EF] rounded-t-3xl border-t border-[#E4E0D5] p-5 pb-8 max-h-[82vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#151515]">Filter Contact Lenses</h3>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => setMobileFilterOpen(false)}
                className="w-10 h-10 rounded-full bg-white border border-[#E4E0D5] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#151515]">Replacement Schedule</p>
              <div className="flex flex-wrap gap-2">
                {SCHEDULE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value || 'm-all-sched'}
                    type="button"
                    onClick={() => setActiveSchedule(opt.value)}
                    aria-pressed={activeSchedule === opt.value}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      activeSchedule === opt.value
                        ? 'bg-[#3448F5] text-white border-[#3448F5]'
                        : 'bg-white text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#151515]">Lens Design</p>
              <div className="flex flex-wrap gap-2">
                {LENS_DESIGN_OPTIONS.map((opt) => (
                  <button
                    key={opt.value || 'm-all-des'}
                    type="button"
                    onClick={() => setActiveLensType(opt.value)}
                    aria-pressed={activeLensType === opt.value}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      activeLensType === opt.value
                        ? 'bg-[#D7F542] text-[#151515] border-[#151515]'
                        : 'bg-white text-[#151515] border-[#E4E0D5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  setMobileFilterOpen(false);
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#E4E0D5] text-xs font-bold cursor-pointer"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
              >
                Show {visibleProducts.length} Result{visibleProducts.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}

      {error ? (
        <EmptyState
          variant="error"
          tone="white"
          statusRole="alert"
          eyebrow="CATALOG UNAVAILABLE"
          title="Something interrupted your connection."
          description={`${error} You can retry loading the published contact lens catalog or contact SPEXSY Kengeri or Mallathalli directly.`}
          primaryAction={{
            label: 'Try Again',
            onClick: () => void loadCatalog(),
            icon: <RefreshCw className="w-4 h-4" />,
          }}
          secondaryAction={{
            label: 'Find a Store',
            to: '/stores',
          }}
        />
      ) : loading ? (
        <div
          role="status"
          className="p-10 rounded-2xl bg-white border border-[#E4E0D5] flex items-center justify-center gap-2 text-xs text-[#52524E]"
        >
          <Loader2 className="w-4 h-4 animate-spin text-[#3448F5]" />
          Loading contact lens catalog...
        </div>
      ) : visibleProducts.length === 0 ? (
        hasFilters ? (
          <EmptyState
            variant="filter"
            tone="white"
            eyebrow="ZERO CATALOG MATCHES"
            title="No contact lenses match these filters."
            description={
              selectedCategoryObj
                ? `No published products matched your selection in ${selectedCategoryObj.name}. Clear filters or request a studio enquiry for custom availability.`
                : 'Try clearing your search term or switching schedule and lens design filters.'
            }
            primaryAction={{
              label: 'Clear All Filters',
              onClick: clearAllFilters,
            }}
            secondaryAction={{
              label: 'Book Lens Consultation',
              to: '/book?service=contact-lens-consultation',
            }}
          />
        ) : (
          <EmptyState
            variant="spectacles"
            tone="white"
            eyebrow="CATALOG AVAILABILITY"
            title="No published contact lenses are currently listed online."
            description="Online contact lens stock is temporarily empty. Request an in-studio availability check or book a contact lens fitting with our Bengaluru optometry team."
            primaryAction={{
              label: 'Book Contact Lens Consultation',
              to: '/book?service=contact-lens-consultation',
            }}
            secondaryAction={{
              label: 'Find Kengeri or Mallathalli Store',
              to: '/stores',
            }}
          />
        )
      ) : (
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {visibleProducts.map((product) => {
            const avail = resolveProductAvailability(product);
            const isOutOfStock =
              avail === 'OUT_OF_STOCK' ||
              avail === 'TEMPORARILY_UNAVAILABLE' ||
              avail === 'ARCHIVED';
            const isRxRequired =
              product.productType !== 'solution' && product.productType !== 'accessory';
            const canDirectAdd =
              !isRxRequired &&
              !isOutOfStock &&
              product.variants.filter((v) => v.active !== false).length <= 1;

            const resolvedImg = resolveContactLensProductImage(product);
            const defaultVariant = product.variants[0];
            const brandLabel = product.brandId ? brandById.get(product.brandId) : undefined;
            const hasDiscount =
              product.mrpPaise !== undefined && product.mrpPaise > product.sellingPricePaise;
            const discountPct =
              hasDiscount && product.mrpPaise
                ? Math.round(((product.mrpPaise - product.sellingPricePaise) / product.mrpPaise) * 100)
                : 0;

            return (
              <article
                key={product.id}
                data-testid={`cl-card-${product.slug}`}
                className="bg-white border border-[#E4E0D5] hover:border-[#151515]/50 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors"
              >
                <div className="space-y-2.5">
                  <Link
                    to={`/contact-lenses/product/${product.slug}`}
                    className="block aspect-[4/3] rounded-xl bg-[#F8F6EF] flex items-center justify-center p-3 overflow-hidden group"
                  >
                    <img
                      src={resolvedImg.url}
                      alt={resolvedImg.alt}
                      width={420}
                      height={315}
                      loading="lazy"
                      decoding="async"
                      className="max-h-full max-w-full object-contain transition-transform duration-200 motion-reduce:transition-none group-hover:scale-105"
                    />
                  </Link>

                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-mono">
                    <span className="text-[#52524E]">
                      {formatScheduleBadge(product.replacementSchedule)} · {product.packSize}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        avail === 'IN_STOCK'
                          ? 'bg-[#D7F542]/55 text-[#151515]'
                          : avail === 'LOW_STOCK'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#F2EFE7] text-[#52524E]'
                      }`}
                    >
                      {formatAvailabilityLabel(avail)}
                    </span>
                  </div>

                  {brandLabel && (
                    <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#3448F5] font-semibold">
                      {brandLabel}
                    </p>
                  )}

                  <h3 className="font-display text-sm sm:text-base font-bold text-[#151515] leading-snug">
                    <Link
                      to={`/contact-lenses/product/${product.slug}`}
                      className="hover:text-[#3448F5] transition-colors"
                    >
                      {product.name}
                    </Link>
                  </h3>

                  {isRxRequired ? (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[#3448F5] font-medium">
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {product.productType.charAt(0).toUpperCase() + product.productType.slice(1)} · Rx needed
                      </span>
                    </p>
                  ) : (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[#52524E] font-medium">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#065F46]" />
                      Care &amp; hygiene · Ready to order
                    </p>
                  )}

                  {defaultVariant?.lensColour && (
                    <p className="text-[11px] text-[#52524E]">
                      Shade: <strong className="text-[#151515]">{defaultVariant.lensColour}</strong>
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E4E0D5] space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-display text-base sm:text-lg font-bold text-[#151515]">
                        {formatInr(product.sellingPricePaise)}
                      </span>
                      {hasDiscount && product.mrpPaise && (
                        <>
                          <span className="text-[11px] text-[#52524E] line-through">
                            {formatInr(product.mrpPaise)}
                          </span>
                          <span className="text-[10px] font-bold text-[#065F46]">
                            {discountPct}% off
                          </span>
                        </>
                      )}
                    </div>

                    <Link
                      to={`/contact-lenses/product/${product.slug}`}
                      className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#3448F5] hover:underline min-h-[32px]"
                    >
                      View Details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {canDirectAdd ? (
                    addedProductId === product.id ? (
                      <Link
                        to="/cart"
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Added · View Cart
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={addingProductId === product.id}
                        onClick={() => void handleQuickAddNoRx(product)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {addingProductId === product.id ? 'Adding...' : 'Add to Cart'}
                      </button>
                    )
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      <Link
                        to={`/contact-lenses/product/${product.slug}`}
                        className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                          isOutOfStock
                            ? 'bg-[#F2EFE7] text-[#52524E]'
                            : 'bg-[#151515] hover:bg-[#3448F5] text-white'
                        }`}
                      >
                        {isOutOfStock ? 'Check Availability' : 'Select Options'}
                      </Link>
                      {onSelectForRequest && !isOutOfStock && (
                        <button
                          type="button"
                          onClick={() => onSelectForRequest(product)}
                          className="w-full min-h-[34px] px-2 py-1 rounded-lg bg-[#F8F6EF] hover:bg-[#D7F542] border border-[#E4E0D5] text-[#151515] text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Quick Studio Enquiry
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
