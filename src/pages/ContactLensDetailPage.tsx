import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Info, Loader2, ShieldCheck, ShoppingBag } from 'lucide-react';
import type { ContactLensProduct } from '../../shared/contracts/contactLenses';
import { resolveContactLensProductImage } from '../data/imageRegistry';
import { ResilientImage } from '../components/ResilientImage';
import { cartApi } from '../services/cartApi';
import { contactLensApi } from '../services/contactLensApi';

export function ContactLensDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<ContactLensProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [leftPower, setLeftPower] = useState('');
  const [rightPower, setRightPower] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedEye, setSelectedEye] = useState<'both' | 'left' | 'right'>('both');
  const [quantity, setQuantity] = useState<number>(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    contactLensApi
      .getProductBySlug(slug)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        const firstAvailable =
          res.product.variants.find(
            (v) =>
              v.active !== false &&
              v.inventory.availability !== 'OUT_OF_STOCK' &&
              v.inventory.availability !== 'TEMPORARILY_UNAVAILABLE'
          ) ?? res.product.variants[0];
        if (firstAvailable) {
          setSelectedVariantId(firstAvailable.id);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Product not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const activeVariant = useMemo(() => {
    if (!product) return undefined;
    return product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  }, [product, selectedVariantId]);

  useEffect(() => {
    const pws = activeVariant?.supportedPowers;
    if (pws && pws.length > 0) {
      setLeftPower((prev) => (pws.includes(prev) ? prev : ''));
      setRightPower((prev) => (pws.includes(prev) ? prev : ''));
    } else {
      setLeftPower('');
      setRightPower('');
    }
  }, [activeVariant]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-[#3448F5]" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8">
        <div className="max-w-2xl mx-auto bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#151515]">Product Not Found</h1>
          <p className="text-sm text-[#52524E]">
            {error || 'This contact lens product is unavailable.'}
          </p>
          <Link
            to="/contact-lenses"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3448F5]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Contact Lenses
          </Link>
        </div>
      </div>
    );
  }

  const isLens = product.productType !== 'solution' && product.productType !== 'accessory';
  const powers = activeVariant?.supportedPowers;
  const sellingPaise = activeVariant?.sellingPricePaise ?? product.sellingPricePaise;
  const mrpPaise = activeVariant?.mrpPaise ?? product.mrpPaise;
  const hasDiscount = mrpPaise !== undefined && mrpPaise > sellingPaise;
  const priceLabel = `₹${Math.round(sellingPaise / 100).toLocaleString('en-IN')}`;
  const avail = activeVariant?.inventory.availability ?? 'TEMPORARILY_UNAVAILABLE';
  const maxOrderQty = Math.max(1, Math.min(12, activeVariant?.inventory.availableQuantity ?? 1));
  const isVariantUnavailable =
    !activeVariant ||
    activeVariant.active === false ||
    avail === 'OUT_OF_STOCK' ||
    avail === 'TEMPORARILY_UNAVAILABLE' ||
    avail === 'ARCHIVED';

  const specItems = [
    { label: 'Replacement Schedule', value: product.replacementSchedule },
    { label: 'Pack Size', value: activeVariant?.packSize || product.packSize },
    ...(product.material ? [{ label: 'Material', value: product.material }] : []),
    ...(activeVariant?.lensColour ? [{ label: 'Shade', value: activeVariant.lensColour }] : []),
    ...(activeVariant?.baseCurve ? [{ label: 'Base Curve', value: activeVariant.baseCurve }] : []),
    ...(activeVariant?.diameter ? [{ label: 'Diameter', value: activeVariant.diameter }] : []),
    ...(activeVariant?.spherePower ? [{ label: 'Sphere', value: activeVariant.spherePower }] : []),
    ...(activeVariant?.cylinderPower ? [{ label: 'Cylinder', value: activeVariant.cylinderPower }] : []),
    ...(activeVariant?.axis ? [{ label: 'Axis', value: activeVariant.axis }] : []),
    ...(activeVariant?.addPower ? [{ label: 'Add Power', value: activeVariant.addPower }] : []),
  ];

  const resolvedImg = resolveContactLensProductImage(product);

  return (
    <div className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8 pb-28">
      <div className="max-w-[1120px] mx-auto space-y-8">
        <Link
          to="/contact-lenses"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-bold text-[#3448F5]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Contact Lenses
        </Link>

        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="aspect-square rounded-2xl bg-[#F8F6EF] flex items-center justify-center p-6 sm:p-8 overflow-hidden">
            <ResilientImage
              src={resolvedImg.url}
              alt={resolvedImg.alt}
              fallbackTitle={product.name}
              fallbackVariant="contact-lens"
              priority
              width={640}
              height={640}
              className="w-full h-full object-contain rounded-xl"
            />
          </div>

          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase text-[#3448F5] font-semibold">
                  {product.replacementSchedule} · {activeVariant?.packSize || product.packSize}
                </p>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                    avail === 'IN_STOCK'
                      ? 'bg-[#D7F542]/55 text-[#151515]'
                      : avail === 'LOW_STOCK'
                        ? 'bg-[#FEF3C7] text-[#92400E]'
                        : 'bg-[#F2EFE7] text-[#52524E]'
                  }`}
                >
                  {avail === 'IN_STOCK'
                    ? 'Available'
                    : avail === 'LOW_STOCK'
                      ? `Low Stock (${activeVariant?.inventory.availableQuantity ?? 0} left)`
                      : avail === 'OUT_OF_STOCK'
                        ? 'Out of Stock'
                        : 'Unavailable'}
                </span>
              </div>
              <h1 className="font-display text-3xl font-bold text-[#151515]">{product.name}</h1>
              <div className="flex items-baseline gap-2 pt-1">
                <p className="font-display text-2xl font-bold text-[#151515]">{priceLabel}</p>
                {hasDiscount && mrpPaise && (
                  <p className="text-sm text-[#52524E] line-through">
                    ₹{Math.round(mrpPaise / 100).toLocaleString('en-IN')}
                  </p>
                )}
              </div>
            </div>

            <p className="text-sm text-[#52524E] leading-relaxed">{product.description}</p>

            {/* Published Specifications */}
            {specItems.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                {specItems.map((spec) => (
                  <div
                    key={spec.label}
                    className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] px-3 py-2"
                  >
                    <p className="text-[10px] font-mono uppercase text-[#52524E]">{spec.label}</p>
                    <p className="text-xs font-bold text-[#151515] mt-0.5">{spec.value}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Variant / SKU Selector */}
            {product.variants.length > 1 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[#151515]">Select Variant / SKU</p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const isSelected = activeVariant?.id === v.id;
                    const isUnavailable =
                      v.active === false ||
                      v.inventory.availability === 'OUT_OF_STOCK' ||
                      v.inventory.availability === 'TEMPORARILY_UNAVAILABLE';
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={isUnavailable}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                          isSelected
                            ? 'border-[#151515] bg-[#D7F542] text-[#151515]'
                            : 'border-[#E4E0D5] bg-[#F8F6EF] text-[#151515]'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {v.label} · ₹{Math.round(v.sellingPricePaise / 100)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Applicable Eye & Power Controls (Strictly Omitted on Solutions & Accessories) */}
            {isLens && (
              <div className="space-y-4 pt-2 border-t border-[#F2EFE7]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs font-semibold text-[#151515] block">
                    Eye Selection
                    <select
                      value={selectedEye}
                      onChange={(e) => setSelectedEye(e.target.value as 'both' | 'left' | 'right')}
                      className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
                    >
                      <option value="both">Both Eyes (OD &amp; OS)</option>
                      <option value="left">OS Only</option>
                      <option value="right">OD Only</option>
                    </select>
                  </label>

                  <label className="text-xs font-semibold text-[#151515] block">
                    Pack Quantity
                    <select
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-mono"
                    >
                      {Array.from({ length: maxOrderQty }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'pack' : 'packs'}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {powers && powers.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedEye !== 'right' && (
                      <label className="text-xs font-semibold text-[#151515]">
                        Left Eye (OS) Power
                        <select
                          value={leftPower}
                          onChange={(e) => {
                            setLeftPower(e.target.value);
                            setCartError(null);
                          }}
                          className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
                        >
                          <option value="">Select power</option>
                          {powers.map((pw) => (
                            <option key={pw} value={pw}>
                              {pw}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {selectedEye !== 'left' && (
                      <label className="text-xs font-semibold text-[#151515]">
                        Right Eye (OD) Power
                        <select
                          value={rightPower}
                          onChange={(e) => {
                            setRightPower(e.target.value);
                            setCartError(null);
                          }}
                          className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
                        >
                          <option value="">Select power</option>
                          {powers.map((pw) => (
                            <option key={pw} value={pw}>
                              {pw}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                )}

                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#3448F5]/8 text-xs text-[#151515]">
                  <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    Never convert spectacle frame numbers into contact lens powers automatically. If
                    you do not have a current contact lens fitting prescription, book an in-studio
                    consultation before ordering.
                  </p>
                </div>
              </div>
            )}

            {!isLens && (
              <div className="space-y-3 pt-2 border-t border-[#F2EFE7]">
                <label className="text-xs font-semibold text-[#151515] block sm:w-48">
                  Quantity
                  <select
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                    className="mt-1 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-mono"
                  >
                    {Array.from({ length: maxOrderQty }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="inline-flex items-center gap-1.5 text-xs text-[#52524E]">
                  <ShieldCheck className="w-4 h-4 text-[#065F46]" />
                  No optical prescription required for lens solutions &amp; cases.
                </p>
              </div>
            )}

            <div className="pt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={addingToCart || isVariantUnavailable}
                onClick={async () => {
                  if (!activeVariant || isVariantUnavailable) return;
                  if (isLens && powers && powers.length > 0) {
                    const needsLeft = selectedEye !== 'right' && !leftPower;
                    const needsRight = selectedEye !== 'left' && !rightPower;
                    if (needsLeft || needsRight) {
                      setCartError(
                        'Please select your verified eye power before adding contact lenses to cart.'
                      );
                      return;
                    }
                  }
                  setAddingToCart(true);
                  setCartFeedback(null);
                  setCartError(null);
                  try {
                    const summaryParts: string[] = [];
                    if (isLens && powers && powers.length > 0) {
                      if (selectedEye !== 'right' && leftPower) summaryParts.push(`OS ${leftPower}`);
                      if (selectedEye !== 'left' && rightPower) summaryParts.push(`OD ${rightPower}`);
                    }
                    await cartApi.addItem({
                      productId: product.id,
                      variantId: activeVariant.id,
                      eyeSelection: isLens ? selectedEye : 'none',
                      prescriptionSummary: summaryParts.length ? summaryParts.join(' / ') : undefined,
                      quantity,
                      idempotencyKey: crypto.randomUUID(),
                    });
                    setCartFeedback('Added to contact lens cart.');
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : '';
                    if (/auth|sign in|unauthorized/i.test(msg)) {
                      navigate(`/account?redirect=${encodeURIComponent(`/contact-lenses/product/${product.slug}`)}`);
                    } else {
                      setCartError(msg || 'Could not add item to cart.');
                    }
                  } finally {
                    setAddingToCart(false);
                  }
                }}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                {isVariantUnavailable
                  ? 'Currently Out of Stock'
                  : addingToCart
                    ? 'Adding...'
                    : 'Add to Cart'}
              </button>

              <Link
                to={`/contact-lenses?product=${encodeURIComponent(product.slug)}&sku=${encodeURIComponent(
                  activeVariant?.sku || ''
                )}&eye=${selectedEye}#request-lenses`}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center"
              >
                Request Contact Lenses
              </Link>

              <Link
                to="/book?service=contact-lens-consultation"
                className="min-h-[44px] px-5 py-3 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                Book Fitting / Assistance
              </Link>
            </div>

            {cartError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {cartError}
              </p>
            )}

            {cartFeedback && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-[#D7F542]/25 border border-[#151515]/15 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#065F46]"
              >
                <span>{cartFeedback}</span>
                <Link to="/cart" className="px-3 py-1.5 rounded-lg bg-[#151515] text-[#D7F542] font-bold">
                  View Cart &amp; Checkout
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
