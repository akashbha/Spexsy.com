import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  level?: 'h1' | 'h2' | 'h3';
  size?: 'page' | 'section' | 'sub';
  tone?: 'light' | 'dark' | 'lavender';
  action?: {
    label: string;
    to?: string;
    onClick?: () => void;
    variant?: 'primary' | 'secondary' | 'tertiary';
  };
  rightSlot?: ReactNode;
  className?: string;
}

const SIZE_CLASSES = {
  page: 'text-[clamp(2rem,4.4vw,4.25rem)] leading-[1.02] tracking-[-0.03em]',
  section: 'text-[clamp(1.65rem,3.4vw,3.15rem)] leading-[1.04] tracking-[-0.025em]',
  sub: 'text-[clamp(1.35rem,2.4vw,2rem)] leading-[1.1] tracking-[-0.02em]',
} as const;

export function SectionHeading({
  eyebrow,
  title,
  description,
  level = 'h2',
  size = 'section',
  tone = 'light',
  action,
  rightSlot,
  className = '',
}: SectionHeadingProps) {
  const Tag = level;
  const isDark = tone === 'dark';

  const eyebrowColor = isDark
    ? 'text-[#D7F542]'
    : tone === 'lavender'
      ? 'text-[#2837C4]'
      : 'text-[#3448F5]';
  const titleColor = isDark ? 'text-[#F8F6EF]' : 'text-[#151515]';
  const descColor = isDark ? 'text-[#F8F6EF]/78' : 'text-[#52524E]';

  const renderAction = () => {
    if (!action) return null;
    const variant = action.variant || 'tertiary';
    const cls =
      variant === 'primary'
        ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-sm font-bold transition-colors whitespace-nowrap group'
        : variant === 'secondary'
          ? `inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 rounded-xl border text-sm font-bold transition-colors whitespace-nowrap group ${
              isDark
                ? 'border-white/25 text-[#F8F6EF] hover:border-[#D7F542] hover:text-[#D7F542]'
                : 'border-[#151515]/25 bg-[#F8F6EF] text-[#151515] hover:border-[#151515] hover:bg-white'
            }`
          : `inline-flex items-center gap-2 min-h-[44px] text-sm font-bold underline-offset-4 hover:underline transition-colors whitespace-nowrap group ${
              isDark
                ? 'text-[#D7F542] hover:text-white'
                : 'text-[#151515] hover:text-[#3448F5]'
            }`;

    const content = (
      <>
        <span>{action.label}</span>
        <ArrowRight className="w-4 h-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
      </>
    );

    if (action.to) {
      return (
        <Link to={action.to} className={cls}>
          {content}
        </Link>
      );
    }
    return (
      <button type="button" onClick={action.onClick} className={`${cls} cursor-pointer`}>
        {content}
      </button>
    );
  };

  return (
    <div className={`flex flex-col md:flex-row md:items-end justify-between gap-5 ${className}`}>
      <div className="max-w-2xl">
        {eyebrow && (
          <p className={`font-mono text-xs sm:text-[13px] font-semibold tracking-[0.08em] uppercase ${eyebrowColor}`}>
            {eyebrow}
          </p>
        )}
        <Tag
          className={`mt-2 font-display font-bold text-balance ${SIZE_CLASSES[size]} ${titleColor}`}
        >
          {title}
        </Tag>
        {description && (
          <p className={`mt-3 text-base sm:text-[17px] leading-relaxed max-w-2xl ${descColor}`}>
            {description}
          </p>
        )}
      </div>

      {(action || rightSlot) && (
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {rightSlot}
          {renderAction()}
        </div>
      )}
    </div>
  );
}
