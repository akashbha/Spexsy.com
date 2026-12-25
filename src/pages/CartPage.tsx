import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartSummary } from '../../shared/contracts/cart';
import { cartApi } from '../services/cartApi';

export function CartPage() {
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await cartApi.getCart();
      setCart(res.cart);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please sign in to view your contact lens cart.');
      setCart(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#151515]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6EF] py-12 px-5 sm:px-8">
      <div className="max-w-[960px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/contact-lenses" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3448F5]">
              <ArrowLeft className="w-4 h-4" />
              Continue Shopping
            </Link>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#151515]">Contact Lens Cart</h1>
          </div>
          {cart && cart.items.length > 0 && (
            <span className="text-xs font-mono font-bold px-3 py-1.5 rounded-full bg-white border border-[#E4E0D5]">
              {cart.totalQuantity} pack(s)
            </span>
          )}
        </div>

        {error && (
          <div className="rounded-2xl bg-white border border-[#E4E0D5] p-6 space-y-3">
            <p className="text-sm text-[#991B1B] font-semibold">{error}</p>
            <Link
              to="/account"
              className="inline-flex px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
            >
              Sign In to Continue
            </Link>
          </div>
        )}

        {cart && cart.hasPriceChanges && (
          <div className="rounded-xl bg-[#FEF3C7] border border-[#FDE68A] px-4 py-3 text-xs text-[#92400E]">
            One or more item prices were updated to the latest catalog price.
          </div>
        )}

        {cart && cart.items.length === 0 && (
          <div className="bg-white border border-[#E4E0D5] rounded-3xl p-10 text-center space-y-4">
            <ShoppingBag className="w-10 h-10 mx-auto text-[#52524E]" />
            <h2 className="font-display text-xl font-bold text-[#151515]">Your contact lens cart is empty</h2>
            <p className="text-xs text-[#52524E]">
              Browse our unbranded daily, monthly, coloured, toric, and multifocal lenses or solutions.
            </p>
            <Link
              to="/contact-lenses"
              className="inline-flex px-5 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
            >
              Browse Contact Lenses
            </Link>
          </div>
        )}

        {cart && cart.items.length > 0 && (
          <div className="space-y-4">
            {cart.items.map((item) => (
              <div
                key={item.id}
                data-testid={`cart-item-${item.sku}`}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.primaryImageUrl}
                    alt={item.productName}
                    className="w-16 h-16 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] object-contain p-1.5"
                  />
                  <div>
                    <h3 className="font-display font-bold text-base text-[#151515]">{item.productName}</h3>
                    <p className="text-xs text-[#52524E]">
                      {item.variantLabel} · SKU: {item.sku} · {item.packSize}
                    </p>
                    {item.eyeSelection !== 'none' && (
                      <p className="text-[11px] font-mono text-[#3448F5] mt-0.5">
                        Eye: {item.eyeSelection.toUpperCase()}
                        {item.prescriptionSummary ? ` · ${item.prescriptionSummary}` : ''}
                      </p>
                    )}
                    {!item.isAvailable && item.unavailableReason && (
                      <p className="text-xs font-semibold text-[#991B1B] mt-1">{item.unavailableReason}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={busyId === item.id || item.quantity <= 1}
                      onClick={async () => {
                        setBusyId(item.id);
                        setError(null);
                        try {
                          const res = await cartApi.updateItem(item.id, item.quantity - 1);
                          setCart(res.cart);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to update quantity.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="p-1.5 rounded-lg border border-[#E4E0D5] disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-xs font-bold" data-testid={`cart-qty-${item.sku}`}>
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={busyId === item.id || item.quantity >= item.availableQuantity}
                      onClick={async () => {
                        setBusyId(item.id);
                        setError(null);
                        try {
                          const res = await cartApi.updateItem(item.id, item.quantity + 1);
                          setCart(res.cart);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to update quantity.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="p-1.5 rounded-lg border border-[#E4E0D5] disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right min-w-[90px]">
                    <p className="font-display font-bold text-sm text-[#151515]">
                      ₹{Math.round(item.lineSubtotalPaise / 100).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-[#52524E]">
                      ₹{Math.round(item.unitPricePaise / 100).toLocaleString('en-IN')} / pack
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Remove item"
                    disabled={busyId === item.id}
                    onClick={async () => {
                      setBusyId(item.id);
                      setError(null);
                      try {
                        const res = await cartApi.removeItem(item.id);
                        setCart(res.cart);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Failed to remove item.');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="p-2 rounded-lg border border-[#E4E0D5] text-[#991B1B]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}

            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#52524E]">Validated Cart Subtotal</p>
                <p className="font-display text-2xl font-bold text-[#151515]" data-testid="cart-subtotal">
                  ₹{Math.round(cart.subtotalPaise / 100).toLocaleString('en-IN')}
                </p>
              </div>
              <p className="text-xs text-[#52524E]">
                Checkout &amp; delivery eligibility will be enabled in the next phase.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
