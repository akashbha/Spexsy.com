import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import type { CartSummary } from '../../shared/contracts/cart';
import type { FulfilmentMethod } from '../../shared/contracts/delivery';
import type { ContactLensOrder, PaymentMethod } from '../../shared/contracts/orders';
import { useSpexsy } from '../context/SpexsyContext';
import { cartApi } from '../services/cartApi';
import { orderApi } from '../services/orderApi';

interface SavedFulfilment {
  fulfilmentMethod: FulfilmentMethod;
  assignedStoreId: 'kengeri' | 'mallathalli';
  deliveryAddress?: string;
  deliveryAddressDetails?: {
    recipientName: string;
    deliveryPhone: string;
    houseFlat: string;
    streetLocality: string;
    landmark?: string;
    city: string;
    state: string;
    pincode: string;
  };
  latitude?: number;
  longitude?: number;
  deliveryChargePaise?: number;
  specialDeliveryRequestId?: string;
}

export function CheckoutPage() {
  const { deliveryPreference } = useSpexsy();
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedFulfilment] = useState<SavedFulfilment>(() => {
    try {
      const raw = sessionStorage.getItem('spexsy_checkout_fulfilment');
      if (raw) return JSON.parse(raw) as SavedFulfilment;
    } catch {
      // ignore
    }
    return {
      fulfilmentMethod:
        deliveryPreference.preferredMode === 'local_delivery'
          ? 'LOCAL_DELIVERY'
          : 'STORE_PICKUP',
      assignedStoreId: deliveryPreference.selectedStoreId || 'kengeri',
      deliveryChargePaise: 0,
    };
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    savedFulfilment.fulfilmentMethod === 'STORE_PICKUP' ? 'PAY_AT_STORE' : 'COD'
  );
  const [storeId, setStoreId] = useState<'kengeri' | 'mallathalli'>(savedFulfilment.assignedStoreId);
  const [checkoutKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<ContactLensOrder | null>(null);

  useEffect(() => {
    let active = true;
    cartApi
      .validateCart()
      .then((res) => {
        if (active) setCart(res.cart);
      })
      .catch(async (err) => {
        if (!active) return;
        try {
          const fallback = await cartApi.getCart();
          if (active) setCart(fallback.cart);
        } catch {
          setError(
            err instanceof Error
              ? err.message
              : 'Your session expired or you are signed out. Sign in to complete checkout.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#151515]" />
      </div>
    );
  }

  if (placedOrder) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8">
        <div className="max-w-[720px] mx-auto bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-4">
          <CheckCircle2 className="w-10 h-10 text-[#065F46]" />
          <h1 className="font-display text-2xl font-bold text-[#151515]">
            Order Placed: {placedOrder.reference}
          </h1>
          <p className="text-xs text-[#52524E]">
            Status: <strong>{placedOrder.orderStatus}</strong> · Payment:{' '}
            <strong>{placedOrder.paymentStatus}</strong> · Total: ₹
            {Math.round(placedOrder.totalPayablePaise / 100).toLocaleString('en-IN')}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/account?tab=appointments"
              className="px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
            >
              View in Account
            </Link>
            <Link
              to="/contact-lenses"
              className="px-4 py-2 rounded-xl border border-[#E4E0D5] text-xs font-semibold"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const deliveryChargePaise = savedFulfilment.deliveryChargePaise ?? 0;
  const totalPayablePaise = (cart?.subtotalPaise ?? 0) + deliveryChargePaise;

  return (
    <div className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8">
      <div className="max-w-[880px] mx-auto space-y-6">
        <Link to="/cart" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3448F5]">
          <ArrowLeft className="w-4 h-4" />
          Back to Cart
        </Link>
        <h1 className="font-display text-3xl font-bold text-[#151515]">Contact Lens Checkout</h1>

        {error && (
          <div role="alert" className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {/auth|sign in|expired|unauthorized/i.test(error) && (
              <Link
                to="/account?redirect=/checkout"
                className="px-3 py-1.5 rounded-lg bg-[#151515] text-white font-bold"
              >
                Sign In to Resume
              </Link>
            )}
          </div>
        )}

        {cart && (
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
            {cart.items.length > 0 && (
              <div className="space-y-2 border-b border-[#F2EFE7] pb-4">
                <p className="text-xs font-bold text-[#151515]">Order Summary ({cart.totalQuantity} item{cart.totalQuantity === 1 ? '' : 's'})</p>
                {cart.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#52524E]">
                      {item.productName} ({item.variantLabel} · {item.packSize}) × {item.quantity}
                    </span>
                    <span className="font-mono font-bold text-[#151515]">
                      ₹{Math.round(item.lineSubtotalPaise / 100).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] p-4 text-xs space-y-1">
              <p className="font-bold text-[#151515]">
                Fulfilment: {savedFulfilment.fulfilmentMethod.replace(/_/g, ' ')}
              </p>
              {savedFulfilment.deliveryAddress && (
                <p className="text-[#52524E]">Address: {savedFulfilment.deliveryAddress}</p>
              )}
            </div>

            {savedFulfilment.fulfilmentMethod === 'STORE_PICKUP' && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#151515]">Pickup Studio</p>
                <select
                  aria-label="Pickup studio"
                  name="storeId"
                  value={storeId}
                  onChange={(e) => setStoreId(e.target.value as 'kengeri' | 'mallathalli')}
                  className="spexsy-input w-full sm:w-64 px-3 py-2 text-xs"
                >
                  <option value="kengeri">SPEXSY Kengeri</option>
                  <option value="mallathalli">SPEXSY Mallathalli</option>
                </select>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#151515]">Payment Method</p>
              <div className="flex flex-wrap gap-2">
                {savedFulfilment.fulfilmentMethod === 'STORE_PICKUP' ? (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('PAY_AT_STORE')}
                    aria-pressed={paymentMethod === 'PAY_AT_STORE'}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold bg-[#D7F542] border-[#151515] text-[#151515]"
                  >
                    Pay at Store
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    aria-pressed={paymentMethod === 'COD'}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold bg-[#D7F542] border-[#151515] text-[#151515]"
                  >
                    Cash on Delivery
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#52524E]">
                Online card/UPI gateway checkout is currently paused; orders settle via Pay at
                Store or Cash on Delivery after backend inventory confirmation.
              </p>
            </div>

            <div className="border-t border-[#E4E0D5] pt-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-[#52524E]">
                  Subtotal: ₹{Math.round(cart.subtotalPaise / 100).toLocaleString('en-IN')} · Delivery: ₹
                  {Math.round(deliveryChargePaise / 100).toLocaleString('en-IN')}
                </p>
                <p className="font-display text-2xl font-bold text-[#151515]">
                  ₹{Math.round(totalPayablePaise / 100).toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting || cart.items.length === 0 || cart.hasUnavailableItems || cart.hasPriceChanges}
                onClick={async () => {
                  setSubmitting(true);
                  setError(null);
                  try {
                    const res = await orderApi.placeOrder({
                      fulfilmentMethod: savedFulfilment.fulfilmentMethod,
                      assignedStoreId: storeId,
                      deliveryAddress: savedFulfilment.deliveryAddress,
                      deliveryAddressDetails: savedFulfilment.deliveryAddressDetails,
                      latitude: savedFulfilment.latitude,
                      longitude: savedFulfilment.longitude,
                      specialDeliveryRequestId: savedFulfilment.specialDeliveryRequestId,
                      paymentMethod,
                      idempotencyKey: checkoutKey,
                    });
                    sessionStorage.removeItem('spexsy_checkout_fulfilment');
                    setPlacedOrder(res.order);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Order placement failed.');
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="min-h-[44px] px-6 py-3 rounded-xl bg-[#151515] text-white text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors hover:bg-[#3448F5] active:scale-[0.98]"
              >
                {submitting ? 'Placing Order...' : 'Place Order'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
