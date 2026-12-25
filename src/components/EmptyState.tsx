import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export type EmptyStateVariant =
  | 'spectacles'
  | 'wishlist'
  | 'search'
  | 'compare'
  | 'appointments'
  | 'rewards'
  | 'filter'
  | 'error'
  | 'not-found'
  | 'locked';

export interface EmptyStateAction {
  label: string;
  to?: string;
  onClick?: () => void;
  icon?: ReactNode;
}

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  eyebrow?: string;
  title: string;
  headingAs?: 'h1' | 'h2' | 'h3';
  description: string;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  tertiaryAction?: EmptyStateAction;
  children?: ReactNode;
  tone?: 'white' | 'ivory' | 'dark';
  compact?: boolean;
  statusRole?: 'status' | 'alert' | 'none';
  className?: string;
}

function GeometricIllustration({
  variant,
  isDark,
}: {
  variant: EmptyStateVariant;
  isDark: boolean;
}) {
  const stroke = isDark ? '#F8F6EF' : '#151515';
  const mutedStroke = isDark ? 'rgba(248,246,239,0.28)' : '#D5D0C3';
  const cobalt = '#3448F5';
  const lime = '#D7F542';
  const tangerine = '#FF794A';

  return (
    <div className="spexsy-empty-illustration inline-flex items-center justify-center mb-4">
      <svg
        width={variant === 'not-found' ? 148 : 112}
        height={variant === 'not-found' ? 68 : 56}
        viewBox="0 0 148 68"
        fill="none"
        aria-hidden="true"
      >
        {/* Subtle calibration orbit */}
        <rect
          x="10"
          y="10"
          width="128"
          height="48"
          rx="24"
          stroke={mutedStroke}
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Left SPEXSY architectural lens */}
        <path
          d={
            variant === 'not-found'
              ? 'M 26 22 L 58 22 L 64 28 L 56 48 L 28 48 L 20 30 Z'
              : 'M 28 21 L 58 21 L 64 28 L 56 47 L 30 47 L 22 29 Z'
          }
          fill={variant === 'rewards' ? lime : isDark ? 'rgba(52,72,245,0.18)' : '#EEF1FF'}
          stroke={variant === 'error' ? tangerine : stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Right SPEXSY architectural lens */}
        <path
          d={
            variant === 'not-found'
              ? 'M 122 22 L 90 22 L 84 28 L 92 48 L 120 48 L 128 30 Z'
              : 'M 120 21 L 90 21 L 84 28 L 92 47 L 118 47 L 126 29 Z'
          }
          fill={
            variant === 'compare'
              ? '#DCD2FF'
              : variant === 'wishlist'
                ? '#FFF0E8'
                : isDark
                  ? 'rgba(215,245,66,0.14)'
                  : '#F8F6EF'
          }
          stroke={variant === 'compare' ? cobalt : stroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Bridge X / Connection */}
        <path
          d="M 64 28 L 84 40 M 84 28 L 64 40"
          stroke={cobalt}
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Signature SPEXSY Electric Lime Diamond */}
        <path
          d="M 74 26 L 81 34 L 74 42 L 67 34 Z"
          fill={variant === 'error' ? tangerine : lime}
          stroke={stroke}
          strokeWidth="1.6"
        />

        {/* Variant-specific subtle motif */}
        {variant === 'wishlist' && (
          <path
            d="M 105 30 C 105 27.8 107.8 26.5 109.5 28.4 C 111.2 26.5 114 27.8 114 30 C 114 33 109.5 36.2 109.5 36.2 C 109.5 36.2 105 33 105 30 Z"
            fill={tangerine}
          />
        )}
        {variant === 'search' && (
          <circle
            cx="105"
            cy="34"
            r="6"
            stroke={cobalt}
            strokeWidth="2.2"
          />
        )}
        {variant === 'appointments' && (
          <circle cx="43" cy="34" r="4.5" fill={cobalt} />
        )}
        {variant === 'not-found' && (
          <path
            d="M 38 30 L 46 38 M 46 30 L 38 38 M 102 30 L 110 38 M 110 30 L 102 38"
            stroke={cobalt}
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
      </svg>
    </div>
  );
}

function ActionButton({
  action,
  kind,
  isDark,
}: {
  action: EmptyStateAction;
  kind: 'primary' | 'secondary' | 'tertiary';
  isDark: boolean;
}) {
  const base =
    kind === 'primary'
      ? 'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer group'
      : kind === 'secondary'
        ? `inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer group ${
            isDark
              ? 'border-white/25 bg-white/5 text-[#F8F6EF] hover:border-[#D7F542] hover:text-[#D7F542]'
              : 'border-[#151515]/20 bg-[#F8F6EF] text-[#151515] hover:border-[#151515] hover:bg-white'
          }`
        : `inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-bold underline-offset-4 hover:underline transition-colors cursor-pointer group ${
            isDark ? 'text-[#D7F542]' : 'text-[#3448F5]'
          }`;

  const inner = (
    <>
      {action.icon}
      <span>{action.label}</span>
      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1" />
    </>
  );

  if (action.to) {
    return (
      <Link to={action.to} className={base}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={action.onClick} className={base}>
      {inner}
    </button>
  );
}

export function EmptyState({
  variant = 'spectacles',
  eyebrow,
  title,
  headingAs = 'h3',
  description,
  primaryAction,
  secondaryAction,
  tertiaryAction,
  children,
  tone = 'white',
  compact = false,
  statusRole = 'status',
  className = '',
}: EmptyStateProps) {
  const HeadingTag = headingAs;
  const isDark = tone === 'dark';
  const surfaceClass = isDark
    ? 'bg-[#151515] text-[#F8F6EF] border-white/15'
    : tone === 'ivory'
      ? 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
      : 'bg-white text-[#151515] border-[#E4E0D5]';

  return (
    <div
      role={statusRole === 'none' ? undefined : statusRole}
      aria-live={statusRole === 'alert' ? 'assertive' : statusRole === 'status' ? 'polite' : undefined}
      className={`rounded-2xl border text-center ${
        compact ? 'p-6 sm:p-8' : 'p-8 sm:p-12'
      } ${surfaceClass} ${className}`}
    >
      <GeometricIllustration variant={variant} isDark={isDark} />

      {eyebrow && (
        <p
          className={`font-mono text-[11px] font-bold uppercase tracking-[0.16em] mb-2 ${
            isDark ? 'text-[#D7F542]' : 'text-[#3448F5]'
          }`}
        >
          {eyebrow}
        </p>
      )}

      <HeadingTag
        className={`font-display font-bold tracking-tight text-balance mx-auto max-w-lg ${
          compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
        } ${isDark ? 'text-white' : 'text-[#151515]'}`}
      >
        {title}
      </HeadingTag>

      <p
        className={`mt-2.5 text-sm sm:text-base leading-relaxed mx-auto max-w-md ${
          isDark ? 'text-white/75' : 'text-[#52524E]'
        }`}
      >
        {description}
      </p>

      {children && <div className="mt-5">{children}</div>}

      {(primaryAction || secondaryAction || tertiaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {primaryAction && (
            <ActionButton action={primaryAction} kind="primary" isDark={isDark} />
          )}
          {secondaryAction && (
            <ActionButton action={secondaryAction} kind="secondary" isDark={isDark} />
          )}
          {tertiaryAction && (
            <ActionButton action={tertiaryAction} kind="tertiary" isDark={isDark} />
          )}
        </div>
      )}
    </div>
  );
}

export function EmptyWishlist({ compact = false }: { compact?: boolean }) {
  return (
    <EmptyState
      variant="wishlist"
      eyebrow="SAVED FRAMES"
      title="Your next favourite frame starts here."
      description="Save the styles you love and try them at a SPEXSY store."
      primaryAction={{ label: 'Explore Frames', to: '/shop' }}
      secondaryAction={{ label: 'Find My Frame', to: '/frame-finder' }}
      compact={compact}
    />
  );
}

export function SearchSuggestions({
  onSelectTerm,
  suggestions,
  compact = false,
}: {
  onSelectTerm: (term: string) => void;
  suggestions: string[];
  compact?: boolean;
}) {
  if (!suggestions.length) return null;
  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#52524E]">
        Browse popular shapes &amp; collections
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {suggestions.map((term) => (
          <button
            key={term}
            type="button"
            onClick={() => onSelectTerm(term)}
            className="min-h-[40px] px-3.5 py-2 rounded-full bg-[#F8F6EF] hover:bg-[#D7F542] border border-[#E4E0D5] hover:border-[#151515] text-xs font-semibold text-[#151515] transition-colors cursor-pointer"
          >
            {term}
          </button>
        ))}
      </div>
    </div>
  );
}
