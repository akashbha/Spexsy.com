import { useMemo } from 'react';
import QRCode from 'qrcode';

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
 * Standards-compliant ISO/IEC 18004 QR code rendered as crisp SVG modules
 * with a 4-module quiet zone for reliable mobile & scanner decoding.
 */
export function SpexsyQrCode({
  opaqueValue,
  size = 112,
  label = 'SPEXSY opaque verification code',
  darkColor = '#151515',
  lightColor = '#FFFFFF',
  className = '',
}: SpexsyQrCodeProps) {
  const { dim, cells } = useMemo(() => {
    const qr = QRCode.create(opaqueValue || 'SPX500', { errorCorrectionLevel: 'M' });
    const moduleCount = qr.modules.size;
    const list: Array<{ r: number; c: number }> = [];
    for (let r = 0; r < moduleCount; r += 1) {
      for (let c = 0; c < moduleCount; c += 1) {
        if (qr.modules.get(r, c)) {
          list.push({ r, c });
        }
      }
    }
    return { dim: moduleCount, cells: list };
  }, [opaqueValue]);

  const quiet = 4;
  const total = dim + quiet * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect x={0} y={0} width={total} height={total} fill={lightColor} />
      {cells.map(({ r, c }) => (
        <rect
          key={`${r}-${c}`}
          x={c + quiet}
          y={r + quiet}
          width={1}
          height={1}
          fill={darkColor}
        />
      ))}
    </svg>
  );
}
