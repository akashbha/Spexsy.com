import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Heart, Scale, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSpexsy } from '../context/SpexsyContext';
import { ResilientImage } from './ResilientImage';

export function QuickPreviewModal() {
  const {
    quickPreviewProduct,
    setQuickPreviewProduct,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    setBookingPrefill,
    openFrameRequestModal,
  } = useSpexsy();
  const [variantIdx, setVariantIdx] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    setVariantIdx(0);
  }, [quickPreviewProduct]);

  useEffect(() => {
    if (!quickPreviewProduct) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickPreviewProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [quickPreviewProduct, setQuickPreviewProduct]);

  const activeVariant = quickPreviewProduct
    ? quickPreviewProduct.variants[variantIdx] || quickPreviewProduct.variants[0]
    : null;

  return (
    <AnimatePresence>
      {quickPreviewProduct && activeVariant && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-preview-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setQuickPreviewProduct(null)}
            className="absolute inset-0 bg-[#151515]/55 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-3xl bg-[#F8F6EF] border border-[#E4E0D5] rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 max-h-[90dvh] overflow-y-auto overscroll-contain"
          >
            <button
              type="button"
              onClick={() => setQuickPreviewProduct(null)}
              aria-label="Close quick preview"
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-lg bg-[#F8F6EF]/90 border border-[#E4E0D5] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="md:col-span-6 bg-[#ECE9DF] p-5 flex items-center justify-center">
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-white">
                <ResilientImage
                  src={activeVariant.image}
                  alt={`${quickPreviewProduct.name} in ${activeVariant.name}`}
                  fallbackTitle={quickPreviewProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="md:col-span-6 p-6 flex flex-col justify-between gap-5">
              <div>
                <p className="text-xs font-medium text-[#52524E]">
                  Editorial Studio Piece · {quickPreviewProduct.category}
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <h3
                    id="quick-preview-title"
                    className="font-display text-2xl font-bold text-[#151515]"
                  >
                    {quickPreviewProduct.name}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#3448F5] tabular-nums shrink-0">
                    {quickPreviewProduct.fitSize} Fit · {quickPreviewProduct.weightGrams}g
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#52524E] leading-relaxed">
                  {quickPreviewProduct.description}
                </p>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-[#151515] mb-2">
                    Finish: <span className="font-normal text-[#52524E]">{activeVariant.name}</span>
                  </p>
                  <div className="flex items-center gap-2.5">
                    {quickPreviewProduct.variants.map((v, idx) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVariantIdx(idx)}
                        aria-label={v.name}
                        className={`w-6 h-6 rounded-full cursor-pointer ${
                          idx === variantIdx ? 'ring-2 ring-offset-2 ring-[#151515]' : ''
                        }`}
                        style={{ backgroundColor: v.hex }}
                      />
                    ))}
                  </div>
                </div>

                <p className="mt-4 font-mono text-xs text-[#52524E] tabular-nums">
                  {quickPreviewProduct.dimensions.lensMm}-{quickPreviewProduct.dimensions.bridgeMm}-
                  {quickPreviewProduct.dimensions.templeMm}mm · {quickPreviewProduct.weightGrams}g ·{' '}
                  {quickPreviewProduct.material}
                </p>
              </div>

              <div className="space-y-2.5 pt-4 border-t border-[#E4E0D5]">
                <button
                  type="button"
                  onClick={() => {
                    const target = quickPreviewProduct;
                    const variant = activeVariant;
                    setQuickPreviewProduct(null);
                    openFrameRequestModal({
                      productId: target.id,
                      frameName: target.name,
                      category: target.category,
                      preferredShape: target.shape,
                      preferredColour: variant.name,
                      preferredMaterial: target.material,
                      previewImageUrl: variant.image,
                    });
                  }}
                  className="w-full py-3 px-4 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  Request This Frame
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBookingPrefill({
                      serviceId: 'frame-trial',
                      trialFrameIds: [quickPreviewProduct.id],
                      preferredShape: quickPreviewProduct.shape,
                      notes: `Interested in trying ${quickPreviewProduct.name} (${activeVariant.name}) in-store.`,
                    });
                    setQuickPreviewProduct(null);
                    navigate('/book');
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 text-xs font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Calendar className="w-4 h-4 text-[#D7F542]" />
                  Try In-Store
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleWishlist(quickPreviewProduct.id)}
                    className="py-2.5 px-2 text-xs font-semibold bg-white border border-[#E4E0D5] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        wishlistIds.includes(quickPreviewProduct.id) ? 'fill-[#151515]' : ''
                      }`}
                    />
                    {wishlistIds.includes(quickPreviewProduct.id) ? 'Saved' : 'Save Style'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleCompare(quickPreviewProduct.id)}
                    className="py-2.5 px-2 text-xs font-semibold bg-white border border-[#E4E0D5] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    {compareIds.includes(quickPreviewProduct.id) ? 'Comparing' : 'Compare'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const slug = quickPreviewProduct.slug;
                      setQuickPreviewProduct(null);
                      navigate(`/product/${slug}`, { state: { variantIndex: variantIdx } });
                    }}
                    className="col-span-2 sm:col-span-1 py-2.5 px-2 text-xs font-semibold bg-[#151515] text-[#F8F6EF] rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    Details
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
