import images from '../seo/images.json'
import { useEffect, useState } from 'react';
import { Disc, Glasses } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  accentHex?: string;
  fallbackVariant?: 'eyewear' | 'contact-lens';
  priority?: boolean;
  width?: number;
  height?: number;
  sizes?: string;
}

function getWebpSibling(src: string): string | null {
  if (src.startsWith('/src/assets/images/') && src.endsWith('.jpg')) {
    return `${src.slice(0, -4)}.webp`;
  }
  return null;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  accentHex = '#2541FF',
  fallbackVariant = 'eyewear',
  priority = false,
  width,
  height,
  sizes,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    const FallbackIcon = fallbackVariant === 'contact-lens' ? Disc : Glasses;
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2F3F8] text-[#11131C] p-6 select-none ${className}`}
        style={{
          backgroundColor: `${accentHex}14`,
        }}
        role="img"
        aria-label={alt}
      >
        <FallbackIcon className="w-10 h-10 mb-3 opacity-70" style={{ color: accentHex }} />
        <span className="font-display text-sm font-semibold tracking-tight text-center">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  const webpSrc = getWebpSibling(src);

  const info=images[src as keyof typeof images]
  const imgEl = (
    <img
      src={src}
      alt={alt}
      width={info?.width??width}
      height={info?.height??height}
      sizes={sizes}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );

  if (webpSrc) {
    return (
      <picture className="block w-full h-full">
        {info&&<source type="image/avif" sizes={sizes || (priority?"(max-width: 768px) 100vw, 50vw":"(max-width: 640px) 100vw, 33vw")} srcSet={info.sizes.map(w=>info.name+"-"+w+".avif "+w+"w").join(", ")} />}
        <source srcSet={webpSrc} type="image/webp" />
        {imgEl}
      </picture>
    );
  }

  return imgEl;
}
