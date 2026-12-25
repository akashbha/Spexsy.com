import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ChevronDown, Eye, Heart } from 'lucide-react';
import { SPEXSY_TRANSITIONS } from '../config/motion';
import { Product } from '../types/spexsy';
import { useSpexsy } from '../context/SpexsyContext';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export const ProductCard = memo(function ProductCard({
  product,
  compact = false,
}: ProductCardProps) {
  const {
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    setQuickPreviewProduct,
    openFrameRequestModal,
  } = useSpexsy();
  const [variantIdx, setVariantIdx] = useState(0);
  const [specsOpen, setSpecsOpen] = useState(false);

  const activeVariant = product.variants[variantIdx] || product.variants[0];
  const isSaved = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  return (
    <article className="group bg-white border border-[#E4E0D5] hover:border-[#151515]/30 rounded-2xl overflow-hidden flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:shadow-[0_12px_28px_-16px_rgba(21,21,21,0.18)]">
      {/* 1. Product Photograph */}
      <div className="relative aspect-[4/3] bg-[#F2EFE7] overflow-hidden">
        <Link
          to={`/product/${product.slug}`}
          state={{ variantIndex: variantIdx }}
          className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3448F5]"
          aria-label={`View ${product.name}`}
        >
          <ResilientImage
            src={activeVariant.image}
            alt={`${product.name} in ${activeVariant.name}`}
            fallbackTitle={product.name}
            accentHex={activeVariant.hex}
            width={640}
            height={480}
            className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.025]"
          />
          {activeVariant.tintOverlay && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: activeVariant.tintOverlay }}
            />
          )}
        </Link>

        {/* Quick Preview & Wishlist Controls (44px accessible targets) */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setQuickPreviewProduct(product)}
            aria-label={`Quick preview ${product.name}`}
            className="w-11 h-11 rounded-xl bg-[#F8F6EF]/95 hover:bg-white text-[#151515] border border-[#E4E0D5] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-pressed={isSaved}
            aria-label={
              isSaved
                ? `Remove ${product.name} from saved styles`
                : `Save ${product.name} style`
            }
            className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-[transform,background-color,color] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90 cursor-pointer ${
              isSaved
                ? 'bg-[#151515] text-[#D7F542] border-[#151515] scale-[1.04]'
                : 'bg-[#F8F6EF]/95 hover:bg-white text-[#151515] border-[#E4E0D5]'
            }`}
          >
            <motion.span
              key={isSaved ? 'saved' : 'unsaved'}
              initial={false}
              animate={isSaved ? { scale: [0.85, 1.22, 1] } : { scale: 1 }}
              transition={SPEXSY_TRANSITIONS.button}
              className="inline-flex items-center justify-center"
            >
              <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            </motion.span>
          </button>
        </div>
      </div>

      {/* Clear Visual Hierarchy: Category/Shape -> Name -> Swatches -> Fit/Material -> Primary CTA */}
      <div className={`${compact ? 'p-4' : 'p-5'} flex flex-col flex-1 justify-between gap-3.5`}>
        <div>
          {/* 3. Category or Frame Shape */}
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#3448F5]">
              {product.category} · {product.shape}
            </p>
            <span className="font-mono text-[11px] font-semibold text-[#52524E] tabular-nums shrink-0">
              {product.fitSize} · {product.weightGrams}g
            </span>
          </div>

          {/* 2. Product Name */}
          <h3 className="mt-1.5">
            <Link
              to={`/product/${product.slug}`}
              state={{ variantIndex: variantIdx }}
              className="font-display text-[1.125rem] sm:text-[1.25rem] font-bold text-[#151515] hover:text-[#3448F5] transition-colors block leading-snug"
            >
              {product.name}
            </Link>
          </h3>

          {/* 5. Fit & Material Information + Progressive Disclosure */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="text-xs sm:text-[13px] text-[#52524E] truncate">
              {product.material}
            </p>
            <button
              type="button"
              aria-expanded={specsOpen}
              onClick={() => setSpecsOpen((v) => !v)}
              className="min-h-[38px] inline-flex items-center gap-1 px-2 -my-1.5 text-[11px] font-semibold text-[#52524E] hover:text-[#151515] shrink-0 cursor-pointer rounded-lg"
            >
              <span>Specs</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-200 ${specsOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {specsOpen && (
            <div className="mt-2 p-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-[11px] text-[#52524E] space-y-1">
              <p className="font-mono text-[#151515] font-semibold tabular-nums">
                {product.dimensions.lensMm}–{product.dimensions.bridgeMm}–{product.dimensions.templeMm} mm
              </p>
              <p>Lenses: {product.lensCompatibility.slice(0, 3).join(', ')}</p>
            </div>
          )}
        </div>

        {/* 4. Colour Options + Compare Toggle */}
        <div className="pt-3 border-t border-[#F2EFE7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 min-w-0">
            {product.variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                title={v.name}
                aria-label={`Select colour ${v.name}`}
                aria-pressed={idx === variantIdx}
                onClick={() => setVariantIdx(idx)}
                className="w-11 h-11 -mx-1 rounded-full flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#F2EFE7]/70 transition-colors"
              >
                <span
                  className={`w-5 h-5 rounded-full transition-transform ${
                    idx === variantIdx
                      ? 'ring-2 ring-offset-2 ring-[#151515] scale-105'
                      : ''
                  }`}
                  style={{ backgroundColor: v.hex }}
                />
              </button>
            ))}
            <span className="ml-1 text-xs text-[#52524E] truncate">{activeVariant.name}</span>
          </div>

          <button
            type="button"
            aria-pressed={isCompared}
            onClick={() => toggleCompare(product.id)}
            className={`min-h-[44px] inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompared
                ? 'bg-[#151515] text-[#D7F542]'
                : 'bg-[#F8F6EF] text-[#151515] hover:bg-[#E4E0D5]'
            }`}
          >
            <svg
              aria-hidden="true"
              width="18"
              height="15"
              viewBox="0 0 18 15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="sx-pair"
            >
              <rect x="1" y="4" width="7" height="7" rx="3" />
              <rect x="10" y="4" width="7" height="7" rx="3" />
            </svg>
            {isCompared ? 'Added' : 'Compare'}
          </button>
        </div>

        {/* 6. Primary Customer Action */}
        <div className="flex items-center gap-2">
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
            className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-[colors,transform] duration-150 active:scale-[0.98] cursor-pointer group/btn"
          >
            <span>Request Frame</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-1" />
          </button>
          <Link
            to={`/product/${product.slug}`}
            state={{ variantIndex: variantIdx }}
            aria-label={`Inspect ${product.name} details`}
            className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold inline-flex items-center justify-center transition-[colors,transform] duration-150 active:scale-[0.98] shrink-0"
          >
            Details
          </Link>
        </div>
      </div>
    </article>
  );
});
