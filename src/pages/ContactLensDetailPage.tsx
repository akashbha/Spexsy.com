import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, ShoppingBag } from 'lucide-react';
import type { ContactLensProduct } from '../../shared/contracts/contactLenses';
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
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);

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
        const powers = res.product.variants[0]?.supportedPowers;
        if (powers?.length) {
          setLeftPower(powers[0]);
          setRightPower(powers[0]);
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
          <p className="text-sm text-[#52524E]">{error || 'This contact lens product is unavailable.'}</p>
          <Link to="/contact-lenses" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3448F5]">
            <ArrowLeft className="w-4 h-4" />
            Back to Contact Lenses
          </Link>
        </div>
      </div>
    );
  }

  const variant = product.variants[0];
  const powers = variant?.supportedPowers;
  const priceLabel = `₹${Math.round(product.sellingPricePaise / 100).toLocaleString('en-IN')}`;

  return (
    <div className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8">
      <div className="max-w-[1120px] mx-auto space-y-8">
        <Link to="/contact-lenses" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3448F5]">
          <ArrowLeft className="w-4 h-4" />
          Back to Contact Lenses
        </Link>

        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="aspect-square rounded-2xl bg-[#F8F6EF] flex items-center justify-center p-8">
            <img
              src={
                (product.images.find((i) => i.isPrimary) ?? product.images[0])?.url ||
                '/images/contact-lenses/neutral-placeholder.svg'
              }
              alt={
                (product.images.find((i) => i.isPrimary) ?? product.images[0])?.altText ||
                product.name
              }
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <div className="space-y-5">
            <div>
              <p className="font-mono text-xs uppercase text-[#3448F5] font-semibold">
                {product.replacementSchedule} · {product.packSize}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-[#151515]">{product.name}</h1>
              <p className="mt-2 font-display text-2xl font-bold text-[#151515]">{priceLabel}</p>
            </div>

            <p className="text-sm text-[#52524E] leading-relaxed">{product.description}</p>

            {product.variants.length > 1 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[#151515]">Select Variant / SKU</p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const isSelected = (selectedVariantId || product.variants[0]?.id) === v.id;
                    const isUnavailable =
                      v.active === false ||
                      v.inventory.availability === 'OUT_OF_STOCK' ||
                      v.inventory.availability === 'TEMPORARILY_UNAVAILABLE';
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={isUnavailable}
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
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

            {product.productType !== 'solution' && product.productType !== 'accessory' && (
              <div className="pt-2">
                <label className="text-xs font-semibold text-[#151515] block">
                  Eye Selection
                  <select
                    value={selectedEye}
                    onChange={(e) => setSelectedEye(e.target.value as 'both' | 'left' | 'right')}
                    className="mt-1 w-full sm:w-64 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
                  >
                    <option value="both">Both Eyes (OD &amp; OS)</option>
                    <option value="left">OS Only</option>
                    <option value="right">OD Only</option>
                  </select>
                </label>
              </div>
            )}

            {powers && powers.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <label className="text-xs font-semibold text-[#151515]">
                  Left Eye (OS) Power
                  <select
                    value={leftPower}
                    onChange={(e) => setLeftPower(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
                  >
                    {powers.map((pw) => (
                      <option key={pw} value={pw}>
                        {pw}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-[#151515]">
                  Right Eye (OD) Power
                  <select
                    value={rightPower}
                    onChange={(e) => setRightPower(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
                  >
                    {powers.map((pw) => (
                      <option key={pw} value={pw}>
                        {pw}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="pt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={addingToCart}
                onClick={async () => {
                  const activeVariant =
                    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
                  if (!activeVariant) return;
                  setAddingToCart(true);
                  setCartFeedback(null);
                  try {
                    const isLens = product.productType !== 'solution' && product.productType !== 'accessory';
                    await cartApi.addItem({
                      productId: product.id,
                      variantId: activeVariant.id,
                      eyeSelection: isLens ? selectedEye : 'none',
                      prescriptionSummary:
                        isLens && leftPower ? `OS ${leftPower} / OD ${rightPower}` : undefined,
                      quantity: 1,
                      idempotencyKey: crypto.randomUUID(),
                    });
                    setCartFeedback('Added to contact lens cart.');
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : '';
                    if (/auth|sign in|unauthorized/i.test(msg)) {
                      navigate('/account');
                    } else {
                      setCartFeedback(msg || 'Could not add to cart.');
                    }
                  } finally {
                    setAddingToCart(false);
                  }
                }}
                className="px-5 py-3 rounded-xl bg-[#151515] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <ShoppingBag className="w-4 h-4" />
                {addingToCart ? 'Adding...' : 'Add to Cart'}
              </button>
              <Link
                to={`/contact-lenses?product=${encodeURIComponent(product.slug)}&sku=${encodeURIComponent(
                  (product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0])?.sku || ''
                )}&eye=${selectedEye}`}
                className="px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
              >
                Request Contact Lenses
              </Link>
              <Link
                to="/book?service=contact-lens-fitting"
                className="px-5 py-3 rounded-xl border border-[#E4E0D5] text-[#151515] text-xs font-semibold"
              >
                Book Fitting / Assistance
              </Link>
            </div>
            {cartFeedback && (
              <p className="text-xs font-semibold text-[#065F46]">
                {cartFeedback}{' '}
                <Link to="/cart" className="underline text-[#3448F5]">
                  View Cart
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
