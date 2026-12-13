import { useMemo } from 'react';

interface SpexsyQrCodeProps {
  /** Opaque identifier token only — never pass raw customer PII */
  opaqueValue: string;
  size?: number;
  label?: string;
  darkColor?: string;
  lightColor?: string;
  className?: string;
}

/**
 * Deterministic lightweight SVG QR-style matrix for opaque SPEXSY tokens.
 * Renders crisp 21x21 finder + data modules without external QR APIs or network calls.
 */
export function SpexsyQrCode({
  opaqueValue,
  size = 112,
  label = 'SPEXSY opaque verification code',
  darkColor = '#151515',
  lightColor = '#FFFFFF',
  className = '',
}: SpexsyQrCodeProps) {
  const modules = useMemo(() => {
    const dim = 21;
    const grid: boolean[][] = Array.from({ length: dim }, () =>
      Array.from({ length: dim }, () => false)
    );

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 7; c += 1) {
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isOuter || isInner;
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    // Timing patterns
    for (let i = 8; i < dim - 8; i += 1) {
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    // Deterministic FNV-1a seeded PRNG from opaqueValue
    let hash = 2166136261;
    for (let i = 0; i < opaqueValue.length; i += 1) {
      hash ^= opaqueValue.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    const inFinderZone = (r: number, c: number) =>
      (r < 8 && c < 8) ||
      (r < 8 && c >= dim - 8) ||
      (r >= dim - 8 && c < 8) ||
      r === 6 ||
      c === 6;

    for (let r = 0; r < dim; r += 1) {
      for (let c = 0; c < dim; c += 1) {
        if (inFinderZone(r, c)) continue;
        hash ^= (r * 31 + c * 17 + 7) & 0xff;
        hash = Math.imul(hash, 16777619);
        grid[r][c] = ((hash >>> 16) & 1) === 1;
      }
    }

    return grid;
  }, [opaqueValue]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 25 25"
      role="img"
      aria-label={label}
      className={className}
    >
      <rect width="25" height="25" rx="2" fill={lightColor} />
      {modules.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect
              key={`${r}-${c}`}
              x={c + 2}
              y={r + 2}
              width="1"
              height="1"
              fill={darkColor}
            />
          ) : null
        )
      )}
    </svg>
  );
}
