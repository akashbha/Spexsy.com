import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, MapPin, Minus, Plus, ShoppingBag, Store, Trash2, Truck } from 'lucide-react';
import type { CartSummary } from '../../shared/contracts/cart';
import type {
  DeliveryEligibilityResult,
  FulfilmentMethod,
  SpecialDeliveryRequest,
  StoreDeliveryConfig,
} from '../../shared/contracts/delivery';
import { findBengaluruPinLocality } from '../data/bengaluruDeliveryPins';
import { resolveContactLensImageUrl } from '../data/imageRegistry';
import { useSpexsy } from '../context/SpexsyContext';
import { cartApi } from '../services/cartApi';
import { deliveryApi } from '../services/deliveryApi';

export function CartPage() {
  const { deliveryPreference, updateDeliveryPreference } = useSpexsy();
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [stores, setStores] = useState<StoreDeliveryConfig[]>([]);
  const [fulfilment, setFulfilment] = useState<FulfilmentMethod>(
    deliveryPreference.preferredMode === 'local_delivery' ? 'LOCAL_DELIVERY' : 'STORE_PICKUP'
  );
  const [pickupStoreId, setPickupStoreId] = useState<'kengeri' | 'mallathalli'>(
    deliveryPreference.selectedStoreId || 'kengeri'
  );
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [houseFlat, setHouseFlat] = useState('');
  const [streetLocality, setStreetLocality] = useState(deliveryPreference.locality || '');
  const [landmark, setLandmark] = useState('');
  const [deliveryCity, setDeliveryCity] = useState('Bengaluru');
  const [deliveryState, setDeliveryState] = useState('Karnataka');
  const [deliveryPincode, setDeliveryPincode] = useState(deliveryPreference.pincode || '');
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [eligibility, setEligibility] = useState<DeliveryEligibilityResult | null>(null);
  const [specialReq, setSpecialReq] = useState<SpecialDeliveryRequest | null>(null);
  const [approved, setApproved] = useState<SpecialDeliveryRequest[]>([]);
  const [checkingDelivery, setCheckingDelivery] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, storeRes] = await Promise.all([cartApi.getCart(), deliveryApi.listPublicStores()]);
      setCart(res.cart);
      setStores(storeRes.stores);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please sign in to view your contact lens cart.');
      setCart(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    void deliveryApi.listMySpecialRequests().then(({requests}) =>
      setApproved(requests.filter(r => r.status === 'APPROVED'))
    ).catch(() => setError('Could not load special delivery approvals.'));
  }, [load]);

  const selected = fulfilment === 'SPECIAL_DELIVERY' ? specialReq : null;
  const charge = selected?.customDeliveryChargePaise ??
    (fulfilment === 'LOCAL_DELIVERY' && eligibility?.eligibleForLocalDelivery ? eligibility.deliveryChargePaise : 0);
  const activeDeliveryRadii = Array.from(
    new Set(stores.filter((s) => s.deliveryEnabled).map((s) => s.radiusKm).filter((r) => r > 0))
  );
  const radiusLabel =
    activeDeliveryRadii.length === 1
      ? `${activeDeliveryRadii[0]} km`
      : activeDeliveryRadii.length > 1
        ? `${Math.min(...activeDeliveryRadii)}–${Math.max(...activeDeliveryRadii)} km`
        : null;
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F6EF] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#151515]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8 pb-28">
      <div className="max-w-[1040px] mx-auto space-y-6">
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
            Prices changed. Remove and re-add the affected items before checkout.
          </div>
        )}

        {cart && cart.items.length === 0 && (
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-10 text-center space-y-4">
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
                    src={resolveContactLensImageUrl(item.primaryImageUrl, {
                      productId: item.productId,
                      sku: item.sku,
                    })}
                    alt={item.productName}
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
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
                      <Minus className="w-4 h-4" />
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
                      <Plus className="w-4 h-4" />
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

            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#151515]">Fulfilment Method</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFulfilment('STORE_PICKUP');
                    updateDeliveryPreference({ preferredMode: 'store_pickup' });
                  }}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                    fulfilment === 'STORE_PICKUP'
                      ? 'bg-[#D7F542] border-[#151515] text-[#151515]'
                      : 'bg-[#F8F6EF] border-[#E4E0D5] text-[#151515]'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  Store Pickup (Free)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFulfilment('LOCAL_DELIVERY');
                    updateDeliveryPreference({ preferredMode: 'local_delivery' });
                  }}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                    fulfilment === 'LOCAL_DELIVERY'
                      ? 'bg-[#D7F542] border-[#151515] text-[#151515]'
                      : 'bg-[#F8F6EF] border-[#E4E0D5] text-[#151515]'
                  }`}
                >
                  <Truck className="w-4 h-4" />
                  {radiusLabel ? `Local Delivery (${radiusLabel} Radius)` : 'Local Delivery'}
                </button>
              </div>

              {approved.map(r => (
                <button key={r.id} type="button" className="block p-3 border rounded-xl text-sm"
                  aria-pressed={fulfilment === 'SPECIAL_DELIVERY' && specialReq?.id === r.id}
                  onClick={() => { setFulfilment('SPECIAL_DELIVERY'); setSpecialReq(r); }}>
                  Use approved delivery to {r.deliveryAddress} · ₹{(r.customDeliveryChargePaise ?? 0) / 100}
                </button>
              ))}
              {fulfilment === 'STORE_PICKUP' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {stores.map((s) => (
                    <button
                      key={s.storeId}
                      type="button"
                      onClick={() => {
                        setPickupStoreId(s.storeId);
                        updateDeliveryPreference({ selectedStoreId: s.storeId });
                      }}
                      aria-pressed={pickupStoreId === s.storeId}
                      className={`text-left p-3.5 rounded-xl border ${
                        pickupStoreId === s.storeId
                          ? 'border-[#151515] bg-[#FAFAF6]'
                          : 'border-[#E4E0D5] bg-white'
                      }`}
                    >
                      <p className="font-display font-bold text-sm text-[#151515]">{s.storeName}</p>
                      <p className="text-xs text-[#52524E] mt-0.5">{s.address}</p>
                      <p className="text-[11px] text-[#52524E] mt-1">{s.openingHours} · {s.phone}</p>
                    </button>
                  ))}
                </div>
              )}

              {fulfilment === 'LOCAL_DELIVERY' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="recipientName"
                      autoComplete="name"
                      aria-label="Recipient full name"
                      placeholder="Recipient full name *"
                      value={recipientName}
                      onChange={(e) => {
                        const v = e.target.value;
                        setRecipientName(v);
                        setDeliveryAddress([v, deliveryPhone, houseFlat, streetLocality, landmark, deliveryCity, deliveryState, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="tel"
                      name="deliveryPhone"
                      inputMode="tel"
                      autoComplete="tel"
                      aria-label="Delivery contact number"
                      placeholder="10-digit delivery contact number *"
                      value={deliveryPhone}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDeliveryPhone(v);
                        setDeliveryAddress([recipientName, v, houseFlat, streetLocality, landmark, deliveryCity, deliveryState, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      name="houseFlat"
                      autoComplete="address-line2"
                      aria-label="House or flat number"
                      placeholder="House / Flat / Building No. *"
                      value={houseFlat}
                      onChange={(e) => {
                        const v = e.target.value;
                        setHouseFlat(v);
                        setDeliveryAddress([recipientName, deliveryPhone, v, streetLocality, landmark, deliveryCity, deliveryState, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      name="streetLocality"
                      autoComplete="address-line1"
                      aria-label="Street and locality"
                      placeholder="Street & Locality *"
                      value={streetLocality}
                      onChange={(e) => {
                        const v = e.target.value;
                        setStreetLocality(v);
                        setDeliveryAddress([recipientName, deliveryPhone, houseFlat, v, landmark, deliveryCity, deliveryState, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      name="landmark"
                      aria-label="Landmark (optional)"
                      placeholder="Landmark (optional)"
                      value={landmark}
                      onChange={(e) => {
                        const v = e.target.value;
                        setLandmark(v);
                        setDeliveryAddress([recipientName, deliveryPhone, houseFlat, streetLocality, v, deliveryCity, deliveryState, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      name="postalCode"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      aria-label="6-digit PIN code"
                      placeholder="6-digit PIN code *"
                      maxLength={6}
                      value={deliveryPincode}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setDeliveryPincode(v);
                        setDeliveryAddress([recipientName, deliveryPhone, houseFlat, streetLocality, landmark, deliveryCity, deliveryState, v].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      name="city"
                      autoComplete="address-level2"
                      aria-label="City"
                      placeholder="City *"
                      value={deliveryCity}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDeliveryCity(v);
                        setDeliveryAddress([recipientName, deliveryPhone, houseFlat, streetLocality, landmark, v, deliveryState, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      name="state"
                      autoComplete="address-level1"
                      aria-label="State"
                      placeholder="State *"
                      value={deliveryState}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDeliveryState(v);
                        setDeliveryAddress([recipientName, deliveryPhone, houseFlat, streetLocality, landmark, deliveryCity, v, deliveryPincode].filter(Boolean).join(', '));
                        setEligibility(null);
                      }}
                      className="spexsy-input w-full min-h-[44px] px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={checkingDelivery}
                      onClick={async () => {
                        const match = findBengaluruPinLocality(deliveryPincode);
                        if (!match) {
                          setError('Enter a supported 6-digit Bengaluru PIN (e.g. 560060 or 560056) or verify with GPS location.');
                          return;
                        }
                        setCheckingDelivery(true);
                        setError(null);
                        setLatInput(String(match.latitude));
                        setLngInput(String(match.longitude));
                        try {
                          const res = await deliveryApi.checkEligibility(
                            match.latitude,
                            match.longitude,
                            cart.subtotalPaise
                          );
                          setEligibility(res.eligibility);
                          updateDeliveryPreference({
                            pincode: match.pincode,
                            locality: match.locality,
                            selectedStoreId:
                              res.eligibility.assignedStoreId || pickupStoreId,
                            preferredMode: res.eligibility.eligibleForLocalDelivery
                              ? 'local_delivery'
                              : 'store_pickup',
                            lastEligibility: res.eligibility,
                          });
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'PIN eligibility check failed.');
                        } finally {
                          setCheckingDelivery(false);
                        }
                      }}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4" />
                      {checkingDelivery ? 'Checking...' : 'Check Entered PIN'}
                    </button>
                    <button
                      type="button"
                      disabled={checkingDelivery}
                      onClick={() => {
                        if (!navigator.geolocation) {
                          setError('Location services are unavailable in this browser. Please request special delivery or choose Studio Pickup.');
                          return;
                        }
                        setCheckingDelivery(true);
                        setError(null);
                        navigator.geolocation.getCurrentPosition(
                          async (pos) => {
                            const lat = String(pos.coords.latitude);
                            const lng = String(pos.coords.longitude);
                            setLatInput(lat);
                            setLngInput(lng);
                            try {
                              const res = await deliveryApi.checkEligibility(
                                pos.coords.latitude,
                                pos.coords.longitude,
                                cart.subtotalPaise
                              );
                              setEligibility(res.eligibility);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Eligibility check failed.');
                            } finally {
                              setCheckingDelivery(false);
                            }
                          },
                          () => {
                            setCheckingDelivery(false);
                            setEligibility({
                              eligibleForLocalDelivery: false,
                              reason: 'Location permission denied. You can request staff-assisted Special Delivery below or choose Studio Pickup (Pay at Store).',
                            } as DeliveryEligibilityResult);
                            setError('Location permission denied. You can request staff-assisted Special Delivery or choose Studio Pickup (Pay at Store).');
                          },
                          { timeout: 10000 }
                        );
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#151515] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MapPin className="w-4 h-4" />
                      {checkingDelivery
                        ? 'Checking...'
                        : radiusLabel
                          ? `Verify Delivery Location (${radiusLabel} Radius)`
                          : 'Verify Delivery Location'}
                    </button>
                  </div>
                  {eligibility && (
                    <div className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] p-3 text-xs space-y-2">
                      <p className="font-semibold text-[#151515]">{eligibility.reason}</p>
                      {!eligibility.eligibleForLocalDelivery && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (
                              recipientName.trim().length < 2 ||
                              !/^[6-9]\d{9}$/.test(deliveryPhone.trim()) ||
                              houseFlat.trim().length < 1 ||
                              streetLocality.trim().length < 3 ||
                              deliveryCity.trim().length < 2 ||
                              deliveryState.trim().length < 2 ||
                              !/^\d{6}$/.test(deliveryPincode.trim())
                            ) {
                              setError('Please complete all required delivery address fields before requesting Special Delivery.');
                              return;
                            }
                            const res = await deliveryApi.createSpecialRequest({
                              deliveryAddress: deliveryAddress.trim(),
                              latitude: Number(latInput) || undefined,
                              longitude: Number(lngInput) || undefined,
                              preferredStoreId: pickupStoreId,
                            }).catch(() => setError('Could not submit special delivery request.'));
                            if (res) setSpecialReq(res.request);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-bold"
                        >
                          Submit Special Delivery Request
                        </button>
                      )}
                      {specialReq && (
                        <p className="font-bold text-[#065F46]">
                          Special Delivery Request submitted: {specialReq.reference} ({specialReq.status})
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#52524E]">
                  Subtotal: ₹{Math.round(cart.subtotalPaise / 100).toLocaleString('en-IN')} · Delivery:{' '}
                  ₹{charge / 100}
                </p>
                <p className="font-display text-2xl font-bold text-[#151515]" data-testid="cart-subtotal">
                  ₹
                  {Math.round(
                    (cart.subtotalPaise + charge) /
                      100
                  ).toLocaleString('en-IN')}
                </p>
              </div>
              <Link
                to="/checkout"
                onClick={(event) => {
                  if (cart.hasUnavailableItems || cart.hasPriceChanges) {
                    event.preventDefault();
                    setError('Review unavailable items and price changes before checkout.');
                    return;
                  }
                  if (fulfilment === 'LOCAL_DELIVERY') {
                    if (
                      recipientName.trim().length < 2 ||
                      !/^[6-9]\d{9}$/.test(deliveryPhone.trim()) ||
                      houseFlat.trim().length < 1 ||
                      streetLocality.trim().length < 3 ||
                      deliveryCity.trim().length < 2 ||
                      deliveryState.trim().length < 2 ||
                      !/^\d{6}$/.test(deliveryPincode.trim())
                    ) {
                      event.preventDefault();
                      setError('Please complete all required delivery address fields (recipient name, 10-digit mobile, house/flat, street/locality, city, state, and 6-digit PIN).');
                      return;
                    }
                    if (!eligibility?.eligibleForLocalDelivery) {
                      event.preventDefault();
                      setError('Confirm local delivery eligibility, or choose pickup.');
                      return;
                    }
                  }
                  sessionStorage.setItem(
                    'spexsy_checkout_fulfilment',
                    JSON.stringify({
                      fulfilmentMethod: fulfilment,
                      specialDeliveryRequestId: selected?.id,
                      assignedStoreId: selected ? selected.assignedStoreId ?? selected.preferredStoreId :
                        fulfilment === 'LOCAL_DELIVERY' && eligibility?.assignedStoreId
                          ? eligibility.assignedStoreId
                          : pickupStoreId,
                      deliveryAddress: selected ? selected.deliveryAddress : fulfilment === 'LOCAL_DELIVERY' ? deliveryAddress.trim() : undefined,
                      deliveryAddressDetails: fulfilment === 'LOCAL_DELIVERY' ? {
                        recipientName: recipientName.trim(),
                        deliveryPhone: deliveryPhone.trim(),
                        houseFlat: houseFlat.trim(),
                        streetLocality: streetLocality.trim(),
                        landmark: landmark.trim() || undefined,
                        city: deliveryCity.trim(),
                        state: deliveryState.trim(),
                        pincode: deliveryPincode.trim(),
                      } : undefined,
                      latitude: Number(latInput) || undefined,
                      longitude: Number(lngInput) || undefined,
                      deliveryChargePaise: charge,

                    })
                  );
                }}
                className="px-5 py-3 rounded-xl bg-[#151515] text-white text-xs font-bold"
              >
                Proceed to Checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
