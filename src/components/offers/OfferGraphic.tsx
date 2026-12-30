import { ArrowLeftRight, GraduationCap } from 'lucide-react';
import { OfferGraphicKind } from '../../data/promotionalOffers';

interface OfferGraphicProps {
  kind: OfferGraphicKind;
  accentColor: string;
  textColor: string;
}

/**
 * Restrained visual motif paired with each promotional offer card.
 */
export function OfferGraphic({ kind, accentColor, textColor }: OfferGraphicProps) {
  if (kind === 'one-plus-one') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold tracking-[0.12em] uppercase"
        style={{ backgroundColor: accentColor, color: textColor }}
        aria-hidden="true"
      >
        <span>1</span>
        <span className="text-[#D7F542]">+</span>
        <span>1</span>
      </span>
    );
  }

  if (kind === 'student-academic') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold tracking-[0.08em] uppercase border border-[#151515]/15"
        style={{ backgroundColor: accentColor, color: textColor }}
        aria-hidden="true"
      >
        <GraduationCap className="w-3 h-3" />
        <span>Campus</span>
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-bold tracking-[0.08em] uppercase"
      style={{ backgroundColor: accentColor, color: textColor }}
      aria-hidden="true"
    >
      <ArrowLeftRight className="w-3 h-3 text-[#D7F542]" />
      <span>Swap</span>
    </span>
  );
}
