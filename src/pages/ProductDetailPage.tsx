import {SwipeTabs,useBack} from '../components/PageNavigation'
import { useEffect, useState } from 'react';
import { Link, useSearchParams, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  Heart,
  Ruler,
  Scale,
} from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { ResilientImage } from '../components/ResilientImage';
import { ProductCard } from '../components/ProductCard';
import { EmptyState } from '../components/EmptyState';
import { ProductCarousel } from '../components/ProductCarousel';
import { ContextualCTA } from '../components/EditorialOffer';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const back=useBack()
  const [params,setParams]=useSearchParams()
  const info=params.get('info')==='lenses'?1:0
  const navigate = useNavigate();
  const location = useLocation();
  const stateVariantIndex =
    typeof (location.state as { variantIndex?: unknown } | null)?.variantIndex === 'number'
      ? ((location.state as { variantIndex: number }).variantIndex)
      : 0;
  const {
    products,
    productsLoading,
    ensureProductsLoaded,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    recentlyViewedIds,
    markViewed,
    setBookingPrefill,
    openFrameRequestModal,
  } = useSpexsy();

  useEffect(() => {
    ensureProductsLoaded();
  }, [ensureProductsLoaded]);

  const product = products.find((p) => p.slug === slug);
  const [variantIdx, setVariantIdx] = useState(stateVariantIndex);

  useEffect(() => {
    setVariantIdx(
      product && stateVariantIndex >= 0 && stateVariantIndex < product.variants.length
        ? stateVariantIndex
        : 0
    );
    if (product) markViewed(product.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, product?.id]);

  if (!product && productsLoading) {
    return (
      <div className="max-w-4xl mx-auto px-5 py-20" role="status" aria-live="polite">
        <div className="h-8 w-48 rounded-lg bg-[#EAE5D8] mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="aspect-[4/3] rounded-2xl bg-[#EAE5D8]" />
          <div className="space-y-4">
            <div className="h-10 w-3/4 rounded-xl bg-[#EAE5D8]" />
            <div className="h-5 w-1/2 rounded-lg bg-[#EAE5D8]" />
            <div className="h-24 w-full rounded-xl bg-[#EAE5D8]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-20">
        <EmptyState
          variant="not-found"
          headingAs="h1"
          eyebrow="FRAME UNAVAILABLE"
          title="We couldn't find that frame."
          description="This studio eyewear silhouette may have moved or been updated. Explore all SPEXSY styles or find a nearby store."
          primaryAction={{ label: 'Explore Eyewear', to: '/shop' }}
          secondaryAction={{ label: 'Find a Store', to: '/stores' }}
        />
      </div>
    );
  }

  const activeVariant = product.variants[variantIdx] || product.variants[0];
  const isSaved = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const sameCategory = products.filter((p) => p.id !== product.id && p.category === product.category);
  const otherCategory = products.filter((p) => p.id !== product.id && p.category !== product.category);
  const related = [...sameCategory, ...otherCategory].slice(0, 6);
  const recentlyViewed = recentlyViewedIds
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="bg-[#F8F6EF] spx-section">
      <div className="spx-shell">
        <Link
          to="/shop" onClick={e=>{if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();back()}}}
          className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-[#52524E] hover:text-[#151515] mb-6 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back
        </Link>

        {/* Sticky Gallery Left + Contiguous Info & Booking Module Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-[#E4E0D5]">
              <ResilientImage
                src={activeVariant.image}
                alt={product.name+" in "+activeVariant.name+", "+product.shape+" "+product.material+" frame"}
                fallbackTitle={product.name}
                priority
                className="w-full h-full object-contain"
              />
            </div>

            {product.variants.length > 1 && (
              <div className="grid grid-cols-3 gap-3">
                {product.variants.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    aria-label={`View ${product.name} in ${v.name}`}
                    aria-pressed={idx === variantIdx}
                    onClick={() => setVariantIdx(idx)}
                    className={`aspect-[4/3] min-h-[44px] rounded-xl overflow-hidden border transition-all cursor-pointer ${
                      idx === variantIdx
                        ? 'border-[#151515] ring-2 ring-[#3448F5]'
                        : 'border-[#E4E0D5] opacity-80 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage
                      src={v.image}
                      alt={product.name+" · "+v.name+" "+product.shape+" frame"}
                      fallbackTitle={v.name}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Product Module */}
          <div className="lg:col-span-5 min-w-0 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                SPEXSY STUDIO LOOKBOOK · {product.category.toUpperCase()}
              </p>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#151515]">
                  {product.name}
                </h1>
                <span className="font-mono text-xs font-semibold text-[#3448F5] bg-[#3448F5]/8 px-2.5 py-1 rounded-md tabular-nums shrink-0">
                  {product.isSampleProduct?"Sample design":"In-store trial"} · {product.weightGrams}g
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-[#52524E]">{product.subtitle}</p>
              <p className="mt-3 text-sm text-[#52524E] leading-relaxed">
                {product.description}
              </p>
            </div>

            {/* Available Colours */}
            <div className="pt-4 border-t border-[#F2EFE7]">
              <p className="text-xs font-bold text-[#151515] mb-2.5">
                Selected Finish:{' '}
                <span className="font-normal text-[#52524E]">{activeVariant.name}</span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {product.variants.map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVariantIdx(idx)}
                    aria-label={v.name}
                    aria-pressed={idx === variantIdx}
                    className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer hover:bg-[#F2EFE7]/70 transition-colors"
                  >
                    <span
                      className={`w-7 h-7 rounded-full transition-transform ${
                        idx === variantIdx
                          ? 'ring-2 ring-offset-2 ring-[#151515] scale-105'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: v.hex }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <SwipeTabs label="product information" items={['Measurements','Lens options']} index={info} select={i=>{
 const next=new URLSearchParams(params)
 if(i)next.set('info','lenses');else next.delete('info')
 setParams(next,{replace:true,state:{...location.state,preserveScroll:true}})
 }}/>
 <div hidden={info!==0} className="pt-4 border-t border-[#F2EFE7]">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#151515] mb-3">
                <Ruler className="w-4 h-4 text-[#3448F5]" aria-hidden="true" />
                Frame Measurements &amp; Material
              </p>
              <div className="grid grid-cols-3 gap-2.5 text-left">
                {[
                  { label: 'Lens Width', val: `${product.dimensions.lensMm} mm` },
                  { label: 'Bridge', val: `${product.dimensions.bridgeMm} mm` },
                  { label: 'Temple', val: `${product.dimensions.templeMm} mm` },
                ].map((m) => (
                  <div key={m.label} className="bg-[#F8F6EF] rounded-xl p-3 border border-[#E4E0D5]">
                    <p className="font-mono text-sm font-bold text-[#151515] tabular-nums">
                      {m.val}
                    </p>
                    <p className="text-[11px] text-[#52524E] mt-0.5">{m.label}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-[#52524E]">
                Material: <strong className="text-[#151515]">{product.material}</strong> · Approx. weight:{' '}
                <strong className="text-[#151515] tabular-nums">{product.weightGrams}g</strong> · Fit:{' '}
                <strong className="text-[#151515]">{product.fitSize}</strong>
              </p>
            </div>

            <div hidden={info!==1} className="pt-4 border-t border-[#F2EFE7]">
              <p className="text-xs font-bold text-[#151515] mb-2.5">Lens Compatibility</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#151515]">
                {product.lensCompatibility.map((lc) => (
                  <li key={lc} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#3448F5] shrink-0" aria-hidden="true" />
                    <span>{lc}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-[#52524E]">{product.careNote}</p>
            </div>

            {/* Primary Request This Frame + Try In-Store + Save Style */}
            <div className="pt-4 border-t border-[#E4E0D5] space-y-3">
              <button
                type="button"
                onClick={() =>
                  openFrameRequestModal({
                    productId: product.id,
                    frameName: product.name,
                    category: product.category,
                    preferredShape: product.shape,
                    preferredColour: activeVariant.name,
                    preferredMaterial: product.material,
                    previewImageUrl: activeVariant.image,
                  })
                }
                className="sx-product-request w-full min-h-[46px] py-3.5 px-5 text-sm font-bold text-white bg-[#3448F5] hover:bg-[#2334D6] rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
              >
                Request This Frame <span className="hidden md:inline">(Check With Store)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBookingPrefill({
                    serviceId: 'frame-trial',
                    trialFrameIds: [product.id],
                    preferredShape: product.shape,
                    notes: `Requesting studio frame trial for ${product.name} (${activeVariant.name}).`,
                  });
                  navigate('/book');
                }}
                className="w-full min-h-[44px] py-3 px-5 text-xs font-bold text-[#151515] bg-[#F8F6EF] border border-[#151515]/20 hover:border-[#151515] hover:bg-white rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#3448F5]" />
                Try In-Store (Book Studio Visit)
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  aria-pressed={isSaved}
                  onClick={() => toggleWishlist(product.id)}
                  className={`min-h-[44px] py-3 px-4 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    isSaved
                      ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                      : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? 'Saved Style' : 'Save This Style'}
                </button>
                <button
                  type="button"
                  aria-pressed={isCompared}
                  onClick={() => toggleCompare(product.id)}
                  className={`min-h-[44px] py-3 px-4 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                    isCompared
                      ? 'bg-[#3448F5] text-white border-[#3448F5]'
                      : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                  }`}
                >
                  <Scale className="w-4 h-4" />
                  {isCompared ? 'In Comparison' : 'Compare Frame'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Contextual In-Store Frame Trial Prompt */}
        <div className="mt-16">
          <ContextualCTA
            context="product"
            productId={product.id}
            productName={product.name}
            productShape={product.shape}
          />
        </div>

        {/* Related Sample Frames Carousel (Law of Closure) */}
        {related.length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#E4E0D5]">
            <ProductCarousel
              items={related}
              getKey={(item) => item.id}
              ariaLabel={`Related frames in ${product.category}`}
              eyebrow="RELATED SILHOUETTES"
              title={`More in ${product.category} & matching shapes`}
              viewAllTo={`/shop?category=${encodeURIComponent(product.category)}`}
              viewAllLabel={`View All ${product.category}`}
              renderItem={(item) => <ProductCard product={item} />}
            />
          </div>
        )}

        {/* Recently Viewed Frames Carousel */}
        {recentlyViewed.length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#E4E0D5]">
            <ProductCarousel
              items={recentlyViewed}
              getKey={(item) => item.id}
              ariaLabel="Recently viewed frames"
              eyebrow="RECENTLY VIEWED"
              title="Frames you explored recently"
              density={recentlyViewed.length <= 4 ? 'editorial' : 'standard'}
              viewAllTo="/wishlist"
              viewAllLabel="View Saved Frames"
              renderItem={(item) => <ProductCard product={item} compact />}
            />
          </div>
        )}
      </div>
    </div>
  );
}
