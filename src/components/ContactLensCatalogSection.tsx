import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, Loader2, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import type {
  ContactLensAvailability,
  ContactLensCategory,
  ContactLensProduct,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';
import { contactLensApi } from '../services/contactLensApi';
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
      return 'Two-Week';
    case 'monthly':
      return 'Monthly';
    case 'solution-accessory':
      return 'Care & Solution';
  }
}

function resolveProductAvailability(product: ContactLensProduct): ContactLensAvailability {
  if (product.status === 'ARCHIVED') return 'ARCHIVED';
  if (!product.variants.length) return 'TEMPORARILY_UNAVAILABLE';
  const states = product.variants.map((v) => v.inventory?.availability ?? 'TEMPORARILY_UNAVAILABLE');
  if (states.includes('IN_STOCK')) return 'IN_STOCK';
  if (states.includes('LOW_STOCK')) return 'LOW_STOCK';
  if (states.includes('OUT_OF_STOCK')) return 'OUT_OF_STOCK';
  return 'TEMPORARILY_UNAVAILABLE';
}

const LENS_TYPE_OPTIONS: Array<{ value: '' | ContactLensType; label: string }> = [
  { value: '', label: 'All Types' },
  { value: 'clear', label: 'Clear Spherical' },
  { value: 'toric', label: 'Toric (Astigmatism)' },
  { value: 'multifocal', label: 'Multifocal' },
  { value: 'coloured', label: 'Coloured' },
  { value: 'solution', label: 'Solutions' },
  { value: 'accessory', label: 'Accessories' },
];

export interface ContactLensCatalogSectionProps {
  selectedCategoryId?: string;
  onSelectedCategoryChange?: (categoryId: string) => void;
  selectedLensType?: '' | ContactLensType;
  onSelectedLensTypeChange?: (lensType: '' | ContactLensType) => void;
  onSelectForRequest?: (product: ContactLensProduct) => void;
}

export function ContactLensCatalogSection({
  selectedCategoryId,
  onSelectedCategoryChange,
  selectedLensType,
  onSelectedLensTypeChange,
  onSelectForRequest,
}: ContactLensCatalogSectionProps) {
  const [categories, setCategories] = useState<ContactLensCategory[]>([]);
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [internalCategory, setInternalCategory] = useState<string>('');
  const [internalLensType, setInternalLensType] = useState<'' | ContactLensType>('');
  const [search, setSearch] = useState<string>('');
  const [sort, setSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const activeCategory = selectedCategoryId !== undefined ? selectedCategoryId : internalCategory;
  const setActiveCategory = (id: string) => {
    if (onSelectedCategoryChange) onSelectedCategoryChange(id);
    else setInternalCategory(id);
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
      const [catRes, prodRes] = await Promise.all([
        contactLensApi.listCategories(),
        contactLensApi.listProducts({
          q: search.trim() || undefined,
          category: activeCategory || undefined,
          lensType: activeLensType || undefined,
          sort,
        }),
      ]);
      setCategories(catRes.categories);
      setProducts(prodRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load contact lens catalog.');
    } finally {
      setLoading(false);
    }
  }, [activeCategory, activeLensType, search, sort]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const hasDemoItems = useMemo(() => products.some((p) => p.isDemoRecord), [products]);
  const hasFilters = Boolean(search.trim() || activeCategory || activeLensType);
  const selectedCategoryObj = categories.find((c) => c.id === activeCategory);

  const clearAllFilters = () => {
    setActiveCategory('');
    setActiveLensType('');
    setSearch('');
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
            Live availability, pack sizes, and variants from SPEXSY studio inventory. Powered
            lenses require prescription verification before dispatch or store pickup.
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

      {/* Category Filter Pills */}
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

        {/* Lens Design / Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by lens type">
          <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#52524E] mr-1">
            Lens Type:
          </span>
          {LENS_TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value || 'all-types'}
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
      </div>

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
      ) : products.length === 0 ? (
        hasFilters ? (
          <EmptyState
            variant="filter"
            tone="white"
            eyebrow="ZERO CATALOG MATCHES"
            title="No contact lenses match these filters."
            description={
              selectedCategoryObj
                ? `No published products matched your selection in ${selectedCategoryObj.name}. Clear filters or request a studio enquiry for custom availability.`
                : 'Try clearing your search term or switching lens category and type filters.'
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {products.map((product) => {
            const avail = resolveProductAvailability(product);
            const isOutOfStock =
              avail === 'OUT_OF_STOCK' ||
              avail === 'TEMPORARILY_UNAVAILABLE' ||
              avail === 'ARCHIVED';
            const isRxRequired =
              product.productType !== 'solution' && product.productType !== 'accessory';
            const primaryImg =
              product.images.find((i) => i.isPrimary) ?? product.images[0];
            const defaultVariant = product.variants[0];
            const hasStrikeMrp =
              product.mrpPaise !== undefined && product.mrpPaise > product.sellingPricePaise;

            return (
              <article
                key={product.id}
                data-testid={`cl-card-${product.slug}`}
                className="bg-white border border-[#E4E0D5] hover:border-[#151515]/50 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-3">
                  <Link
                    to={`/contact-lenses/product/${product.slug}`}
                    className="block aspect-[4/3] rounded-xl bg-[#F8F6EF] flex items-center justify-center p-4 overflow-hidden group"
                  >
                    <img
                      src={primaryImg?.url || '/images/contact-lenses/neutral-placeholder.svg'}
                      alt={primaryImg?.altText || product.name}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </Link>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono">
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

                  <div>
                    <h3 className="font-display text-base font-bold text-[#151515] leading-snug">
                      {product.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#52524E] line-clamp-2">{product.description}</p>
                  </div>

                  {isRxRequired ? (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[#3448F5] font-medium">
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      Rx verification required · {product.variants.length} variant
                      {product.variants.length === 1 ? '' : 's'}
                    </p>
                  ) : (
                    <p className="inline-flex items-center gap-1 text-[11px] text-[#52524E] font-medium">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#065F46]" />
                      Hygiene / solution care · No Rx required
                    </p>
                  )}

                  {defaultVariant?.lensColour && (
                    <p className="text-[11px] text-[#52524E]">
                      Shade: <strong className="text-[#151515]">{defaultVariant.lensColour}</strong>
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#E4E0D5] space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-lg font-bold text-[#151515]">
                        {formatInr(product.sellingPricePaise)}
                      </span>
                      {hasStrikeMrp && product.mrpPaise && (
                        <span className="text-xs text-[#52524E] line-through">
                          {formatInr(product.mrpPaise)}
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/contact-lenses/product/${product.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#3448F5] hover:underline min-h-[36px]"
                    >
                      View Details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {onSelectForRequest && !isOutOfStock && (
                    <button
                      type="button"
                      onClick={() => onSelectForRequest(product)}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F8F6EF] hover:bg-[#D7F542] border border-[#E4E0D5] text-[#151515] text-xs font-bold transition-colors cursor-pointer"
                    >
                      Request This Pack
                    </button>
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
