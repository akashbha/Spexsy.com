import { memo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, Scale } from 'lucide-react';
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
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setQuickPreviewProduct(product)}
            aria-label={`Quick preview ${product.name}`}
            className="w-9 h-9 rounded-lg bg-[#F8F6EF]/92 hover:bg-white text-[#151515] border border-[#E4E0D5] flex items-center justify-center transition-colors cursor-pointer"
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
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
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
            <span aria-hidden="true">·</span> In-Store Collection
          </p>

          <div className="mt-1 flex items-baseline justify-between gap-2">
            <Link
              to={`/product/${product.slug}`}
              className="font-display text-base sm:text-lg font-bold text-[#151515] hover:text-[#3448F5] transition-colors truncate"
            >
              {product.name}
            </Link>
            <span className="font-mono text-xs font-semibold text-[#52524E] tabular-nums shrink-0">
              {product.weightGrams}g · {product.fitSize}
            </span>
          </div>

          <p className="mt-0.5 text-xs text-[#52524E] truncate">
            {product.material} <span aria-hidden="true">·</span>{' '}
            {product.dimensions.lensMm}-{product.dimensions.bridgeMm}-{product.dimensions.templeMm}mm
          </p>
        </div>

        {/* Colour Swatches + Compare Toggle */}
        <div className="pt-3 border-t border-[#F2EFE7] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {product.variants.map((v, idx) => (
              <button
                key={v.id}
                type="button"
                title={v.name}
                aria-label={`Select colour ${v.name}`}
                onClick={() => setVariantIdx(idx)}
                className={`w-5 h-5 rounded-full shrink-0 transition-transform cursor-pointer ${
                  idx === variantIdx
                    ? 'ring-2 ring-offset-2 ring-[#151515] scale-105'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: v.hex }}
              />
            ))}
            <span className="text-[11px] text-[#52524E] truncate">{activeVariant.name}</span>
          </div>

          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompared
                ? 'bg-[#3448F5] text-white'
                : 'bg-[#F8F6EF] text-[#151515] hover:bg-[#E4E0D5]'
            }`}
          >
            <Scale className="w-3 h-3" />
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
          className="w-full py-2.5 px-3 rounded-lg bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] hover:text-white text-xs font-bold transition-colors cursor-pointer"
        >
          Request This Frame
        </button>
      </div>
    </article>
  );
});
