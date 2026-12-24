import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart } from 'lucide-react';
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

  const activeVariant = product.variants[variantIdx] || product.variants[0];
  const isSaved = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  return (
    <article className="group bg-white border border-[#E4E0D5] rounded-xl overflow-hidden flex flex-col justify-between transition-transform duration-200 ease-out hover:-translate-y-1">
      {/* Image Canvas with Live Color Variant Switching */}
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
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
          {activeVariant.tintOverlay && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ backgroundColor: activeVariant.tintOverlay }}
            />
          )}
        </Link>

        {/* Action controls top-right */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setQuickPreviewProduct(product)}
            aria-label={`Quick preview ${product.name}`}
            className="w-11 h-11 rounded-lg bg-[#F8F6EF]/95 hover:bg-white text-[#151515] border border-[#E4E0D5] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={
              isSaved
                ? `Remove ${product.name} from saved styles`
                : `Save ${product.name} style`
            }
            className={`w-11 h-11 rounded-lg border flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
              isSaved
                ? 'bg-[#151515] text-[#D7F542] border-[#151515]'
                : 'bg-[#F8F6EF]/92 hover:bg-white text-[#151515] border-[#E4E0D5]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metadata & Swatch Controls */}
      <div className={`${compact ? 'p-4' : 'p-5'} flex flex-col flex-1 justify-between gap-3.5`}>
        <div>
          <p className="text-xs text-[#52524E]">
            {product.category} <span aria-hidden="true">·</span> {product.shape}{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className="font-mono font-semibold tabular-nums">
              {product.weightGrams}g · {product.fitSize}
            </span>
          </p>

          <div className="mt-1">
            <Link
              to={`/product/${product.slug}`}
              state={{ variantIndex: variantIdx }}
              className="font-display text-base sm:text-lg font-bold text-[#151515] hover:text-[#3448F5] transition-colors block leading-snug"
            >
              {product.name}
            </Link>
          </div>

          <p className="mt-0.5 text-xs text-[#52524E]">
            {product.material} <span aria-hidden="true">·</span>{' '}
            {product.dimensions.lensMm}-{product.dimensions.bridgeMm}-{product.dimensions.templeMm}mm
          </p>
        </div>

        {/* Colour Swatches + Compare Toggle */}
        <div className="pt-3 border-t border-[#F2EFE7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5 min-w-0">
            {product.variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                title={v.name}
                aria-label={`Select colour ${v.name}`}
                onClick={() => setVariantIdx(idx)}
                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer hover:bg-[#F2EFE7]/70 transition-colors"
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
            <span className="ml-1 text-[11px] text-[#52524E] truncate">{activeVariant.name}</span>
          </div>

          <button
            type="button"
            aria-pressed={isCompared} onClick={() => toggleCompare(product.id)}
            className={`min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompared
                ? 'bg-[#3448F5] text-white'
                : 'bg-[#F8F6EF] text-[#151515] hover:bg-[#E4E0D5]'
            }`}
          >
            <svg aria-hidden="true" width="18" height="15" viewBox="0 0 18 15" fill="none" stroke="currentColor" strokeWidth="1.5" className="sx-pair"><rect x="1" y="4" width="7" height="7" rx="3"/><rect x="10" y="4" width="7" height="7" rx="3"/></svg>
            {isCompared ? 'Added' : 'Compare'}
          </button>
        </div>

        {/* Offline Store Discovery CTA — Request This Frame */}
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
          className="w-full min-h-[44px] py-2.5 px-3 rounded-lg bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] hover:text-white text-xs font-bold transition-colors cursor-pointer"
        >
          Request This Frame
        </button>
      </div>
    </article>
  );
});
