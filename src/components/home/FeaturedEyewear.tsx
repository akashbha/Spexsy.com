import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useSpexsy } from '../../context/SpexsyContext';
import { ProductCard } from '../ProductCard';

export function FeaturedEyewear() {
  const { products } = useSpexsy();
  const galleryScrollRef = useRef<HTMLDivElement>(null);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured),
    [products]
  );

  const scrollGallery = (dir: -1 | 1) => {
    galleryScrollRef.current?.scrollBy({
      left: dir * 360,
      behavior: 'smooth',
    });
  };

  return (
    <section className="py-16 lg:py-24 bg-[#EFECE3] border-y border-[#E4E0D5]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-xs text-[#52524E] font-semibold uppercase tracking-[0.16em]">
              Featured Studio Lookbook
            </p>
            <h2 className="mt-2 font-display text-[clamp(1.9rem,3.5vw,3rem)] font-bold tracking-tight text-[#151515]">
              Switch colours live. Shortlist for store trial.
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/shop"
              className="px-4 min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors whitespace-nowrap"
            >
              View All Eyewear
              <ArrowRight className="w-3.5 h-3.5 text-[#D7F542]" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={() => scrollGallery(-1)}
              aria-label="Scroll featured eyewear left"
              className="w-11 h-11 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollGallery(1)}
              aria-label="Scroll featured eyewear right"
              className="w-11 h-11 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={galleryScrollRef}
          className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory no-scrollbar"
        >
          {featuredProducts.map((product) => (
            <div
              key={product.id}
              className="w-[min(82vw,300px)] sm:w-[330px] shrink-0 snap-start"
            >
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
