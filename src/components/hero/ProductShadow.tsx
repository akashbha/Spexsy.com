interface ProductShadowProps {
  shadowRgba: string;
}

/**
 * Layer 3: Lightweight static radial-gradient studio shadow synchronised
 * with the floating eyewear motion via transform + opacity only.
 */
export function ProductShadow({ shadowRgba }: ProductShadowProps) {
  return (
    <div
      aria-hidden="true"
      className="spx-hero-shadow-active pointer-events-none mx-auto w-[78%] sm:w-[74%] h-7 sm:h-9 rounded-full transition-colors duration-500"
      style={{
        backgroundImage: `radial-gradient(ellipse at center, ${shadowRgba} 0%, transparent 70%)`,
      }}
    />
  );
}
