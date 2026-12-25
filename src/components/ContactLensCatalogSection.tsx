import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, RefreshCw, Search } from 'lucide-react';
import type {
  ContactLensAvailability,
  ContactLensCategory,
  ContactLensProduct,
} from '../../shared/contracts/contactLenses';
import { contactLensApi } from '../services/contactLensApi';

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

function resolveProductAvailability(product: ContactLensProduct): ContactLensAvailability {
  if (product.status === 'ARCHIVED') return 'ARCHIVED';
  if (!product.variants.length) return 'TEMPORARILY_UNAVAILABLE';
  const states = product.variants.map((v) => v.inventory?.availability ?? 'TEMPORARILY_UNAVAILABLE');
  if (states.includes('IN_STOCK')) return 'IN_STOCK';
  if (states.includes('LOW_STOCK')) return 'LOW_STOCK';
  if (states.includes('OUT_OF_STOCK')) return 'OUT_OF_STOCK';
  return 'TEMPORARILY_UNAVAILABLE';
}

export function ContactLensCatalogSection() {
  const [categories, setCategories] = useState<ContactLensCategory[]>([]);
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [sort, setSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, prodRes] = await Promise.all([
        contactLensApi.listCategories(),
        contactLensApi.listProducts({
          q: search.trim() || undefined,
          category: selectedCategory || undefined,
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
  }, [search, selectedCategory, sort]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  return (
    <section aria-label="Contact Lens Catalog" className="py-12 border-t border-[#E4E0D5]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
            CONTACT LENS CATALOG · DEMO PRICING
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
            Browse Contact Lenses &amp; Care Solutions
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#52524E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search contact lenses"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lenses or solutions..."
              className="pl-9 pr-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs text-[#151515] min-w-[210px]"
            />
          </div>
          <select
            aria-label="Sort contact lenses"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs font-semibold text-[#151515]"
          >
            <option value="featured">Featured Products</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name">Product Name</option>
          </select>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2 mb-8">
        <button
          type="button"
          onClick={() => setSelectedCategory('')}
          className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
            selectedCategory === ''
              ? 'bg-[#151515] text-white border-[#151515]'
              : 'bg-white text-[#151515] border-[#E4E0D5]'
          }`}
        >
          All Products
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedCategory(c.id)}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
              selectedCategory === c.id
                ? 'bg-[#151515] text-white border-[#151515]'
                : 'bg-white text-[#151515] border-[#E4E0D5]'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {error ? (
        <div className="p-6 rounded-2xl bg-[#FF794A]/15 border border-[#FF794A]/40 flex items-center justify-between gap-4">
          <p className="text-xs text-[#151515]">{error}</p>
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="px-3 py-1.5 rounded-lg bg-[#151515] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="p-10 rounded-2xl bg-white border border-[#E4E0D5] flex items-center justify-center gap-2 text-xs text-[#52524E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading contact lens catalog...
        </div>
      ) : products.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-[#E4E0D5] text-center space-y-3">
          <p className="text-sm font-semibold text-[#151515]">No contact lens products match your filters.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('');
              setSearch('');
            }}
            className="px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {products.map((product) => {
            const avail = resolveProductAvailability(product);
            return (
              <article
                key={product.id}
                data-testid={`cl-card-${product.slug}`}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="aspect-[4/3] rounded-xl bg-[#F8F6EF] flex items-center justify-center p-4 overflow-hidden">
                    <img
                      src={
                        (product.images.find((i) => i.isPrimary) ?? product.images[0])?.url ||
                        '/images/contact-lenses/neutral-placeholder.svg'
                      }
                      alt={
                        (product.images.find((i) => i.isPrimary) ?? product.images[0])?.altText ||
                        product.name
                      }
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-[#52524E]">{product.packSize}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#D7F542]/45 text-[#151515] font-bold">
                      {formatAvailabilityLabel(avail)}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#151515] leading-snug">
                    {product.name}
                  </h3>
                  <p className="text-xs text-[#52524E] line-clamp-2">{product.description}</p>
                </div>

                <div className="pt-3 border-t border-[#E4E0D5] flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-bold text-[#151515]">
                    {formatInr(product.sellingPricePaise)}
                  </span>
                  <Link
                    to={`/contact-lenses/product/${product.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#3448F5] hover:underline"
                  >
                    View Details
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
