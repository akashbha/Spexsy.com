import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { PromotionalOfferConfig } from '../../data/promotionalOffers';
import { OfferGraphic } from './OfferGraphic';

interface OfferCardProps {
  offer: PromotionalOfferConfig;
  index: number;
  selected?: boolean;
  onSelect: (offer: PromotionalOfferConfig) => void;
}

/**
 * Optical-ticket promotional offer card.
 * Desktop (`lg:`): vertical 3-column alignment with image top & CTA footer.
 * Mobile/Tablet (`< lg`): compact horizontal row with left thumbnail & right copy/CTA.
 */
export function OfferCard({ offer, index, selected = false, onSelect }: OfferCardProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.article
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReduced
          ? { duration: 0 }
          : { duration: 0.24, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }
      }
      data-testid={`offer-card-${offer.offerId}`}
      className={`group relative rounded-2xl bg-white border transition-colors flex flex-row lg:flex-col overflow-hidden ${
        selected
          ? 'border-[#3448F5] ring-2 ring-[#3448F5]/20'
          : 'border-[#E4E0D5] hover:border-[#151515]/45'
      }`}
    >
      {/* Product Visual (4:3 locked on both mobile horizontal cards and desktop grid cards) */}
      <div className="relative w-[124px] sm:w-[144px] my-2.5 ml-2.5 rounded-xl lg:my-0 lg:ml-0 lg:rounded-none lg:w-full aspect-[4/3] self-center shrink-0 bg-[#F8F6EF] overflow-hidden">
        <img
          src={offer.image}
          alt={offer.imageAlt}
          width={800}
          height={600}
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] lg:group-hover:scale-[1.03] motion-reduce:transform-none"
        />
        {/* Subtle bottom hairline accent bar inspired by SPEXSY ticket design */}
        <span
          aria-hidden="true"
          className="hidden lg:block absolute bottom-0 inset-x-0 h-[3px]"
          style={{ backgroundColor: offer.accentColor }}
        />
      </div>

      {/* Optical ticket dashed seam on desktop */}
      <div
        aria-hidden="true"
        className="hidden lg:flex items-center justify-between relative h-0 border-t border-dashed border-[#D8D3C5]"
      >
        <span className="w-3 h-3 rounded-full bg-[#F8F6EF] border-r border-[#E4E0D5] -ml-1.5" />
        <span className="w-3 h-3 rounded-full bg-[#F8F6EF] border-l border-[#E4E0D5] -mr-1.5" />
      </div>

      {/* Details & Action */}
      <div className="flex-1 min-w-0 p-3 sm:p-4 lg:p-5 flex flex-col justify-between gap-2.5 lg:gap-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#52524E]">
              {offer.title}
            </span>
            <OfferGraphic
              kind={offer.graphicKind}
              accentColor={offer.accentColor}
              textColor={offer.textColor}
            />
          </div>

          <h3 className="font-display text-base sm:text-lg lg:text-xl font-bold text-[#151515] leading-snug">
            {offer.headline}
          </h3>

          <p className="text-xs text-[#52524E] leading-relaxed line-clamp-2 lg:line-clamp-none">
            {offer.description}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelect(offer)}
          style={{ backgroundColor: offer.accentColor, color: offer.textColor }}
          className="w-full min-h-[40px] lg:min-h-[42px] px-3.5 py-2 lg:py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 hover:opacity-95 active:scale-[0.985] cursor-pointer"
        >
          <span>{offer.ctaLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      </div>
    </motion.article>
  );
}
