import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Eye,
  Heart,
  Info,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import { Panel } from '../components/Panel';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { useSpexsy } from '../context/SpexsyContext';
import { ASSETS } from '../data/catalogData';
import {
  getActiveShowcaseFallback,
  type TemporaryShowcaseItem,
} from '../data/temporaryEyewearShowcase';
import { ContextualCTA } from '../components/EditorialOffer';
import { track } from '../seo/analytics';
import { StoreLinks } from '../seo/Locator';
import { topics } from '../seo/content';
import type { ProductCategory } from '../types/spexsy';

type CategoryRoutePath =
  | '/eyeglasses'
  | '/sunglasses'
  | '/computer-glasses'
  | '/kids-eyewear';

const ROUTE_CONFIG: Record<
  CategoryRoutePath,
  {
    category: ProductCategory;
    eyebrow: string;
    context: 'eyeglasses' | 'sunglasses' | 'computer' | 'kids';
    lookbookUrl: string;
    bannerBg: string;
  }
> = {
  '/eyeglasses': {
    category: 'Eyeglasses',
    eyebrow: 'PRESCRIPTION SPECTACLES · IN-STORE TRIAL',
    context: 'eyeglasses',
    lookbookUrl: '/shop?category=Eyeglasses',
    bannerBg: 'bg-[#151515] text-[#F8F6EF]',
  },
  '/sunglasses': {
    category: 'Sunglasses',
    eyebrow: 'COOLING GLASSES & SUNWEAR · IN-STORE TRIAL',
    context: 'sunglasses',
    lookbookUrl: '/shop?category=Sunglasses',
    bannerBg: 'bg-[#1E150F] text-[#F8F6EF]',
  },
  '/computer-glasses': {
    category: 'Computer',
    eyebrow: 'SCREEN & STUDY EYEWEAR · IN-STORE FITTING',
    context: 'computer',
    lookbookUrl: '/shop?category=Computer',
    bannerBg: 'bg-[#081426] text-[#F8F6EF]',
  },
  '/kids-eyewear': {
    category: 'Kids',
    eyebrow: 'CHILDREN’S FRAMES · FLEXIBLE FIT',
    context: 'kids',
    lookbookUrl: '/shop?category=Kids',
    bannerBg: 'bg-[#151515] text-[#F8F6EF]',
  },
};

export function EyewearShowcasePage() {
  const { pathname } = useLocation();
  const routeKey = (pathname in ROUTE_CONFIG ? pathname : '/eyeglasses') as CategoryRoutePath;
  const cfg = ROUTE_CONFIG[routeKey];
  const topic = topics[routeKey];

  const {
    products,
    productsLoading,
    productsError,
    ensureProductsLoaded,
    wishlistIds,
    toggleWishlist,
    openFrameRequestModal,
  } = useSpexsy();

  useEffect(() => {
    ensureProductsLoaded();
  }, [ensureProductsLoaded]);

  const [selectedShape, setSelectedShape] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'name'>('featured');
  const [previewItem, setPreviewItem] = useState<TemporaryShowcaseItem | null>(null);

  const liveMatches = useMemo(
    () =>
      products.filter(
        (p) =>
          p.category === cfg.category &&
          (selectedShape === 'All' || p.shape === selectedShape)
      ),
    [cfg.category, products, selectedShape]
  );

  const activeShowcase = useMemo(() => {
    if (productsError) return [];
    return getActiveShowcaseFallback(products, productsError).filter(
      (item) =>
        item.category === cfg.category &&
        (selectedShape === 'All' || item.shape === selectedShape)
    );
  }, [cfg.category, products, productsError, selectedShape]);

  const sortedLive = useMemo(() => {
    if (sortBy === 'name') return [...liveMatches].sort((a, b) => a.name.localeCompare(b.name));
    return liveMatches;
  }, [liveMatches, sortBy]);

  const sortedShowcase = useMemo(() => {
    if (sortBy === 'name') return [...activeShowcase].sort((a, b) => a.name.localeCompare(b.name));
    return activeShowcase;
  }, [activeShowcase, sortBy]);

  const availableShapes = useMemo(() => {
    const shapes = new Set<string>();
    products
      .filter((p) => p.category === cfg.category)
      .forEach((p) => shapes.add(p.shape));
    getActiveShowcaseFallback(products, productsError)
      .filter((i) => i.category === cfg.category)
      .forEach((i) => shapes.add(i.shape));
    return ['All', ...Array.from(shapes)];
  }, [cfg.category, products, productsError]);

  const waHref = `https://wa.me/918553336722?text=${encodeURIComponent(
    `Hello SPEXSY Bengaluru, I would like to enquire about ${cfg.category} frames for an in-store trial.`
  )}`;

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-20">
      {/* Category Banner */}
      <section className={`${cfg.bannerBg} spx-section border-b border-white/10`}>
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyXMark variant="on-dark" size={26} />
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
                {cfg.eyebrow}
              </p>
            </div>
            <h1 className="font-display text-[clamp(2.1rem,4.5vw,3.7rem)] font-bold tracking-tight leading-[1.03]">
              {topic.title}
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">
              {topic.summary}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  openFrameRequestModal({
                    category: cfg.category,
                    frameName: `${cfg.category} Trial Enquiry`,
                  })
                }
                className="min-h-[46px] px-5 py-3 rounded-full bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                <span>Request Frame Trial</span>
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('whatsapp_click')}
                className="min-h-[46px] px-5 py-3 rounded-full border border-white/25 hover:border-white text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D7F542]" />
                <span>Enquire on WhatsApp</span>
              </a>
              <Link
                to="/stores"
                className="min-h-[46px] px-4 py-3 text-xs sm:text-sm font-bold text-[#D7F542] hover:underline inline-flex items-center gap-1.5"
              >
                <MapPin className="w-4 h-4" />
                <span>Visit Store</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-white/15 bg-white/5">
              <ResilientImage
                src={ASSETS[topic.image]}
                alt={topic.title}
                fallbackTitle={topic.title}
                priority
                width={840}
                height={630}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="spx-shell mt-10 sm:mt-14 space-y-14">
        {/* Product Gallery & Controls */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by frame shape">
              {availableShapes.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  onClick={() => setSelectedShape(shape)}
                  aria-pressed={selectedShape === shape}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                    selectedShape === shape
                      ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                      : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]/50'
                  }`}
                >
                  {shape}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto">
              <select
                aria-label="Sort category styles"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'featured' | 'name')}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#E4E0D5] text-xs font-semibold text-[#151515]"
              >
                <option value="featured">Featured Order</option>
                <option value="name">Style Name: A – Z</option>
              </select>
              <Link
                to={cfg.lookbookUrl}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515] inline-flex items-center gap-1.5"
              >
                <span>Open Full Lookbook</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Genuine Published Backend Products */}
          {!productsLoading && sortedLive.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
              {sortedLive.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {/* Style Preview Gallery when Category has no published live SKU */}
          {sortedShowcase.length > 0 && (
            <div className="space-y-4">
              <div
                role="note"
                className="rounded-xl bg-white border border-[#E4E0D5] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52524E]"
              >
                <span className="inline-flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#3448F5] shrink-0" />
                  <span>
                    <strong className="text-[#151515]">Style Preview:</strong> Representative studio silhouettes to inspire your fitting. Visit Kengeri or Mallathalli for current in-store stock and pricing.
                  </span>
                </span>
                <Link to="/wishlist" className="font-bold text-[#3448F5] hover:underline inline-flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" />
                  Saved Frames ({wishlistIds.length})
                </Link>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
                {sortedShowcase.map((item) => {
                  const isSaved = wishlistIds.includes(item.id);
                  return (
                    <article
                      key={item.id}
                      className="group h-full bg-white border border-[#E4E0D5] hover:border-[#151515]/35 rounded-2xl overflow-hidden flex flex-col justify-between transition-[transform,border-color] duration-200 hover:-translate-y-0.5"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          aria-label={`Preview ${item.name}`}
                          className="relative block w-full aspect-[4/3] bg-[#FFFFFF] p-3 overflow-hidden cursor-pointer border-b border-[#F2EFE7]"
                        >
                          <ResilientImage
                            src={item.image}
                            alt={item.alt}
                            fallbackTitle={item.name}
                            width={840}
                            height={630}
                            className="w-full h-full object-contain transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                          />
                          <span className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-[#F8F6EF] border border-[#E4E0D5] font-mono text-[10px] font-semibold text-[#52524E]">
                            Style Preview
                          </span>
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2.5 right-2.5 w-8 h-8 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] text-[#151515] flex items-center justify-center"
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
                              onClick={() => setPreviewItem(item)}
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

                      <div className="p-4 pt-2 flex items-center gap-2">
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
                          className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F8F6EF] hover:bg-[#151515] hover:text-[#D7F542] border border-[#E4E0D5] text-xs font-bold text-[#151515] transition-colors cursor-pointer"
                        >
                          Try In Store
                        </button>
                        <button
                          type="button"
                          aria-label={isSaved ? `Remove ${item.name} highlight` : `Save ${item.name} interest`}
                          onClick={() => toggleWishlist(item.id)}
                          className={`min-h-[38px] w-9 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                            isSaved
                              ? 'bg-[#D7F542] border-[#151515] text-[#151515]'
                              : 'bg-white border-[#E4E0D5] text-[#52524E] hover:border-[#151515]'
                          }`}
                        >
                          <Heart className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Optical Fitting Advice & Store Context */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4 border-t border-[#E4E0D5]">
          <div className="lg:col-span-7 space-y-6">
            {topic.sections.map(([heading, body]) => (
              <div key={heading} className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-2">
                <h2 className="font-display text-xl font-bold text-[#151515]">{heading}</h2>
                <p className="text-sm text-[#52524E] leading-relaxed">{body}</p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <ContextualCTA context={cfg.context} />
            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
                VISIT BENGALURU STUDIOS
              </p>
              <StoreLinks />
            </div>
          </div>
        </section>
      </div>

      {previewItem && (
        <Panel title="Style Preview" close={() => setPreviewItem(null)}>
          <div className="bg-[#F8F6EF] p-5 flex items-center justify-center">
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white p-3">
              <ResilientImage
                src={previewItem.image}
                alt={previewItem.alt}
                fallbackTitle={previewItem.name}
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
                  {previewItem.collectionLabel}
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-[#151515]">
                {previewItem.name}
              </h3>
              <p className="text-sm text-[#52524E] leading-relaxed">{previewItem.styleSummary}</p>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#E4E0D5]">
              <button
                type="button"
                onClick={() => {
                  const chosen = previewItem;
                  setPreviewItem(null);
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
                Request Frame Trial
              </button>

              <a
                href={`https://wa.me/918553336722?text=${encodeURIComponent(
                  `Hello SPEXSY, I saw "${previewItem.name}" (${previewItem.collectionLabel}) on spexsy.in and would like to enquire.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('whatsapp_click')}
                className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D7F542]" />
                Enquire on WhatsApp
              </a>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/stores"
                  onClick={() => setPreviewItem(null)}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515] inline-flex items-center justify-center gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#3448F5]" />
                  Visit Store
                </Link>
                <Link
                  to="/book?service=eye-checkup"
                  onClick={() => setPreviewItem(null)}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515] inline-flex items-center justify-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#3448F5]" />
                  Eye Checkup
                </Link>
              </div>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
