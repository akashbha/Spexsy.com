import { memo } from 'react';

interface SpexsyXMarkProps {
  className?: string;
  size?: number;
  variant?: 'default' | 'on-dark';
}

/**
 * Lightweight geometric signature accent inspired by SPEXSY's cobalt X intersect
 * and focal lime diamond node ("Beyond Vision"). Pure static vector graphics (<1 KB).
 */
export const SpexsyXMark = memo(function SpexsyXMark({
  className = '',
  size = 28,
  variant = 'default',
}: SpexsyXMarkProps) {
  const strokeColor = variant === 'on-dark' ? '#FFFFFF' : '#3448F5';
  const ringColor = variant === 'on-dark' ? 'rgba(255,255,255,0.22)' : 'rgba(21,21,21,0.12)';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="18" cy="18" r="16.5" stroke={ringColor} strokeWidth="1.2" />
      <path
        d="M11 11 L25 25 M25 11 L11 25"
        stroke={strokeColor}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <rect
        x="18"
        y="12.8"
        width="7.35"
        height="7.35"
        rx="1.2"
        transform="rotate(45 18 12.8)"
        fill="#D7F542"
        stroke="#151515"
        strokeWidth="1.15"
      />
    </svg>
  );
});
