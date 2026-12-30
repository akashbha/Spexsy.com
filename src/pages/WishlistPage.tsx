import {SwipeTabs} from '../components/PageNavigation'
import {useLocation} from 'react-router-dom'
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, Scale, Trash2 } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { EmptyState, EmptyWishlist } from '../components/EmptyState';
import { ProductCarousel } from '../components/ProductCarousel';

export function WishlistPage() {

  const {
    products,
    ensureProductsLoaded,
    wishlistIds,
    compareIds,
    toggleCompare,
    clearCompare,
    recentlyViewedIds,
    setBookingPrefill,
  } = useSpexsy();

  useEffect(() => {
    if (wishlistIds.length > 0 || compareIds.length > 0 || recentlyViewedIds.length > 0) {
      ensureProductsLoaded();
    }
  }, [compareIds.length, ensureProductsLoaded, recentlyViewedIds.length, wishlistIds.length]);
  const navigate = useNavigate();
  const comparing=useLocation().hash==='#compare'

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
  const comparedProducts = products.filter((p) => compareIds.includes(p.id));
  const recentProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const [selectedForTrial, setSelectedForTrial] = useState<string[]>(wishlistIds);

  const toggleSelectTrial = (id: string) => {
    setSelectedForTrial((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBookTrial = () => {
    const chosen = selectedForTrial.filter((id) => wishlistIds.includes(id));
    setBookingPrefill({
      serviceId: 'frame-trial',
      trialFrameIds: chosen.length > 0 ? chosen : wishlistIds.slice(0, 3),
    });
    navigate('/book');
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell space-y-16">
        {/* Saved Wishlist Section */}
        <section>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E4E0D5]">
            <div>
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                SAVED LOCALLY · NO ACCOUNT NEEDED
              </p>
              <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-bold tracking-tight text-[#151515]">
                Your Saved Frames ({savedProducts.length})
              </h1>
              <p className="mt-2 text-sm text-[#52524E]">
                Shortlist your favourite SPEXSY silhouettes online and carry them straight into a Bengaluru studio frame trial.
              </p>
            </div>

            {savedProducts.length > 0 && (
              <button
                type="button"
                onClick={handleBookTrial}
                className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 text-xs sm:text-sm font-bold text-white bg-[#3448F5] hover:bg-[#2334D6] rounded-xl cursor-pointer transition-colors sm:whitespace-nowrap"
              >
                <Calendar className="w-4 h-4" />
                Book In-Store Trial for Saved Frames
              </button>
            )}
          </div>

          <div className="mt-6"><SwipeTabs label="shortlist" items={['Saved','Compare']} index={comparing?1:0} select={i=>navigate(i?'/wishlist#compare':'/wishlist',{replace:true,state:{preserveScroll:true}})}/></div>
          {!comparing&&(savedProducts.length === 0 ? (
            <div className="mt-8">
              <EmptyWishlist />
            </div>
          ) : (
            <div className="mt-8 space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#52524E]">
                <span className="font-semibold text-[#151515]">Select for studio trial:</span>
                {savedProducts.map((p) => {
                  const active = selectedForTrial.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleSelectTrial(p.id)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-lg border font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                          : 'bg-white border-[#E4E0D5] text-[#151515]'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {savedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Side-by-Side Comparison Matrix */}
        <section hidden={!comparing} id="compare" className="pt-10 border-t border-[#E4E0D5]">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2.5">
              <Scale className="w-5 h-5 text-[#3448F5]" />
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Frame Comparison ({comparedProducts.length}/3)
              </h2>
            </div>
            {comparedProducts.length > 0 && (
              <button
                type="button"
                onClick={clearCompare}
                className="min-h-[44px] px-3 text-xs font-semibold text-[#52524E] hover:text-[#DC2626] cursor-pointer rounded-xl"
              >
                Clear Comparison
              </button>
            )}
          </div>

          {comparedProducts.length === 0 ? (
            <EmptyState
              variant="compare"
              eyebrow="SIDE-BY-SIDE COMPARISON"
              title="Find the difference."
              description="Select two or more frames to compare their shape, material and fit."
              primaryAction={{ label: 'Choose Frames', to: '/shop' }}
            />
          ) : (
            <div className="space-y-4">
              {comparedProducts.length === 1 && (
                <div className="rounded-xl bg-[#EEF1FF] border border-[#3448F5]/25 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#151515]">
                  <span>
                    <strong>Choose one more frame to compare.</strong> You have 1 frame selected — add a second to compare specs side by side.
                  </span>
                  <Link
                    to="/shop"
                    className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-lg bg-[#3448F5] text-white font-bold"
                  >
                    Add Another Frame
                  </Link>
                </div>
              )}
            <div className="overflow-x-auto bg-white border border-[#E4E0D5] rounded-2xl">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="border-b border-[#E4E0D5]">
                    <th className="p-4 text-xs font-semibold text-[#52524E] w-44">Specification</th>
                    {comparedProducts.map((p) => (
                      <th key={p.id} className="p-4 align-top">
                        <div className="aspect-[16/10] w-44 rounded-lg overflow-hidden bg-[#F2EFE7] mb-3">
                          <ResilientImage
                            src={p.variants[0].image}
                            alt={p.name}
                            fallbackTitle={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/product/${p.slug}`}
                            className="font-display text-base font-bold text-[#151515] hover:text-[#3448F5]"
                          >
                            {p.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            aria-label={`Remove ${p.name}`}
                            className="w-11 h-11 -mr-2 inline-flex items-center justify-center rounded-xl text-[#52524E] hover:text-[#DC2626] hover:bg-[#F8F6EF] cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE7] text-xs">
                  <tr>
                    <td className="p-4 font-semibold text-[#52524E]">Studio Trial</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 font-mono text-[11px] font-semibold text-[#3448F5]">
                        Kengeri &amp; Mallathalli
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-[#52524E]">Shape &amp; Fit</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4">
                        {p.shape} · {p.fitSize}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-[#52524E]">Material</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4">{p.material}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-[#52524E]">Measurements</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4 font-mono tabular-nums">
                        {p.dimensions.lensMm}-{p.dimensions.bridgeMm}-{p.dimensions.templeMm}mm · {p.weightGrams}g
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-4 font-semibold text-[#52524E]">Lens Options</td>
                    {comparedProducts.map((p) => (
                      <td key={p.id} className="p-4">{p.lensCompatibility.join(', ')}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            </div>
          )}
        </section>

        {/* Recently Viewed */}
        {recentProducts.length > 0 && (
          <section className="pt-10 border-t border-[#E4E0D5]">
            <ProductCarousel
              items={recentProducts}
              getKey={(item) => item.id}
              ariaLabel="Recently viewed frames"
              eyebrow="RECENTLY VIEWED"
              title="Pick up where you left off"
              density={recentProducts.length <= 4 ? 'editorial' : 'standard'}
              viewAllTo="/shop"
              viewAllLabel="Explore All Frames"
              renderItem={(product) => <ProductCard product={product} compact />}
            />
          </section>
        )}
      </div>
    </div>
  );
}
