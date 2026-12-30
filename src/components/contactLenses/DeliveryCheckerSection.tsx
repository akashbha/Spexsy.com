import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Store,
  Truck,
} from 'lucide-react';
import type { StoreDeliveryConfig } from '../../../shared/contracts/delivery';
import { BENGALURU_PIN_LOCALITIES, findBengaluruPinLocality } from '../../data/bengaluruDeliveryPins';
import { points } from '../../seo/nearby';
import { StoreLinks } from '../../seo/Locator';
import { track } from '../../seo/analytics';
import { deliveryApi } from '../../services/deliveryApi';
import {
  evaluateEligibilityFromStoreConfigs,
  formatDeliveryChargeLabel,
  type DeliveryLookupSource,
  type ReconciledDeliveryCheck,
} from '../../utils/contactLensDelivery';

interface DeliveryCheckerSectionProps {
  compact?: boolean;
  initialPin?: string;
  continueToCatalogLabel?: string;
  stores: StoreDeliveryConfig[];
  storesLoading: boolean;
  storesError: string | null;
  onRetryStores: () => void;
  isAuthenticated: boolean;
  lastCheck: ReconciledDeliveryCheck | null;
  onCheckComplete: (check: ReconciledDeliveryCheck | null) => void;
  onChooseHomeDelivery: (storeId: 'kengeri' | 'mallathalli', pincode?: string, locality?: string) => void;
  onChooseStorePickup: (storeId: 'kengeri' | 'mallathalli') => void;
  onRequestSpecialDelivery: (storeId: 'kengeri' | 'mallathalli', pincode?: string, locality?: string) => void;
}

const FEATURED_PINS = ['560060', '560056', '560098', '560072', '560040', '560001'] as const;

export function DeliveryCheckerSection({
  compact = false,
  initialPin = '',
  continueToCatalogLabel,
  stores,
  storesLoading,
  storesError,
  onRetryStores,
  isAuthenticated,
  lastCheck,
  onCheckComplete,
  onChooseHomeDelivery,
  onChooseStorePickup,
  onRequestSpecialDelivery,
}: DeliveryCheckerSectionProps) {
  const [pinInput, setPinInput] = useState(initialPin);
  const [selectedLandmarkIdx, setSelectedLandmarkIdx] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [unmappedPinNotice, setUnmappedPinNotice] = useState<string | null>(null);

  const runCoordinateCheck = async (
    lat: number,
    lng: number,
    source: DeliveryLookupSource,
    locationLabel: string,
    pincode?: string
  ) => {
    setCheckError(null);
    setUnmappedPinNotice(null);
    if (!stores.length) {
      setCheckError('Store delivery settings could not be loaded yet. Please retry or call a studio directly.');
      onCheckComplete(null);
      return;
    }

    setChecking(true);
    try {
      if (isAuthenticated) {
        const res = await deliveryApi.checkEligibility(lat, lng);
        onCheckComplete({
          source,
          locationLabel,
          pincode,
          latitude: lat,
          longitude: lng,
          authoritativeBackendCheck: true,
          result: res.eligibility,
        });
      } else {
        const provisional = evaluateEligibilityFromStoreConfigs(lat, lng, stores);
        onCheckComplete({
          source,
          locationLabel,
          pincode,
          latitude: lat,
          longitude: lng,
          authoritativeBackendCheck: false,
          result: provisional,
        });
      }
    } catch (err) {
      setCheckError(
        err instanceof Error
          ? err.message
          : 'Delivery eligibility service is temporarily unavailable.'
      );
      onCheckComplete(null);
    } finally {
      setChecking(false);
    }
  };

  const handlePinLookup = async (rawPin: string) => {
    track('delivery_area_check');
    const cleanPin = rawPin.replace(/\D/g, '').slice(0, 6);
    setPinInput(cleanPin);
    setCheckError(null);
    setUnmappedPinNotice(null);

    if (cleanPin.length !== 6) {
      onCheckComplete(null);
      setCheckError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    const match = findBengaluruPinLocality(cleanPin);
    if (!match) {
      onCheckComplete(null);
      setUnmappedPinNotice(
        cleanPin.startsWith('560')
          ? `PIN ${cleanPin} is not in our pre-mapped West Bengaluru neighbourhood table. Use your device location above to measure exact distance from Kengeri (560060) and Mallathalli (560056), choose free Store Pickup, or contact a branch.`
          : `PIN ${cleanPin} appears outside Bengaluru local delivery coverage (SPEXSY Kengeri 560060 and Mallathalli 560056). You can collect in store or contact our studio team.`
      );
      return;
    }

    setSelectedLandmarkIdx('');
    await runCoordinateCheck(
      match.latitude,
      match.longitude,
      'pincode',
      `${match.locality} (${match.pincode})`,
      match.pincode
    );
  };

  const handlePinSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handlePinLookup(pinInput);
  };

  const handleLandmarkChange = (value: string) => {
    setSelectedLandmarkIdx(value);
    if (!value) return;
    const entry = points[Number(value)];
    if (!entry) return;
    track('delivery_area_check');
    const [name, lat, lng] = entry;
    void runCoordinateCheck(lat, lng, 'landmark', name);
  };

  const handleUseCurrentLocation = () => {
    track('delivery_area_check');
    setSelectedLandmarkIdx('');
    setCheckError(null);
    setUnmappedPinNotice(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCheckError('Browser location services are unavailable. Try checking by PIN code or choose Store Pickup.');
      return;
    }

    setChecking(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void runCoordinateCheck(
          pos.coords.latitude,
          pos.coords.longitude,
          'gps',
          'Your current device location'
        );
      },
      () => {
        setChecking(false);
        setCheckError(
          'Location permission was declined or timed out. Check using a Bengaluru PIN code or landmark, or choose Store Pickup.'
        );
      },
      { timeout: 8000 }
    );
  };

  const assignedStoreId: 'kengeri' | 'mallathalli' =
    lastCheck?.result.assignedStoreId ?? 'kengeri';
  const assignedStoreConfig = stores.find((s) => s.storeId === assignedStoreId);

  return (
    <section
      id="delivery-check"
      aria-label="Bengaluru Delivery Area Checker"
      className={`scroll-mt-24 rounded-2xl bg-white border border-[#E4E0D5] ${
        compact ? 'p-5 sm:p-6 space-y-5' : 'p-5 sm:p-8 space-y-6'
      }`}
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3448F5] font-semibold">
            {compact
              ? 'CONTACT LENS DELIVERY · BENGALURU'
              : 'BENGALURU DELIVERY AREA & BRANCH CHECKER'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
            {compact
              ? 'Check delivery in your area'
              : 'Is contact lens delivery available in my area?'}
          </h2>
          <p className="text-sm text-[#52524E] leading-relaxed">
            Check live local delivery eligibility around <strong>SPEXSY Kengeri (560060)</strong> and{' '}
            <strong>SPEXSY Mallathalli (560056)</strong> using active branch delivery settings.
            Free store pickup is open at both studios.
          </p>
        </div>

        <Link
          to={compact ? '/contact-lenses' : '/book?service=contact-lens-consultation'}
          className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold text-[#151515] inline-flex items-center justify-center shrink-0 transition-colors"
        >
          {compact ? 'Shop Contact Lenses' : 'Book Contact Lens Fitting'}
        </Link>
      </div>

      {/* Authoritative Backend Store Coverage Overview */}
      {storesError ? (
        <div
          role="alert"
          className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991B1B]"
        >
          <div>
            <p className="font-bold">Unable to load live Bengaluru store delivery settings.</p>
            <p className="mt-0.5 text-[#7F1D1D]">{storesError}</p>
          </div>
          <button
            type="button"
            onClick={onRetryStores}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#151515] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      ) : storesLoading ? (
        <div
          role="status"
          className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] p-4 flex items-center gap-2 text-xs text-[#52524E]"
        >
          <Loader2 className="w-4 h-4 animate-spin text-[#3448F5]" />
          Loading live studio delivery coverage from backend...
        </div>
      ) : !compact ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stores.map((store) => (
            <div
              key={store.storeId}
              className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] p-4 space-y-1.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-sm font-bold text-[#151515]">{store.storeName}</p>
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#E4E0D5] font-mono text-[11px] font-bold text-[#151515]">
                  {store.deliveryEnabled
                    ? `Local delivery: ${store.radiusKm} km radius`
                    : 'Local delivery paused'}
                </span>
              </div>
              <p className="text-[#52524E]">{store.address}</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-[#151515] font-medium">
                <span>{formatDeliveryChargeLabel(store.deliveryChargePaise)}</span>
                {store.minOrderPaise > 0 && (
                  <span>· Min order ₹{Math.round(store.minOrderPaise / 100)}</span>
                )}
                <span>· {store.pickupEnabled ? 'Free store pickup open' : 'Pickup paused'}</span>
                {store.specialDeliveryEnabled && <span>· Extended request supported</span>}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Three Checker Methods: PIN, Landmark, GPS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        <form onSubmit={handlePinSubmit} className="lg:col-span-5 space-y-2">
          <label htmlFor="cl-delivery-pin" className="block text-xs font-bold text-[#151515]">
            Check by 6-digit Bengaluru PIN code
          </label>
          <div className="flex gap-2">
            <input
              id="cl-delivery-pin"
              name="deliveryPin"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                setCheckError(null);
              }}
              placeholder="e.g., 560060 or 560056"
              className="flex-1 min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
            />
            <button
              type="submit"
              disabled={checking || storesLoading}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              {checking ? 'Checking...' : 'Check PIN'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {FEATURED_PINS.map((pin) => {
              const info = BENGALURU_PIN_LOCALITIES.find((p) => p.pincode === pin);
              if (!info) return null;
              return (
                <button
                  key={pin}
                  type="button"
                  onClick={() => void handlePinLookup(pin)}
                  className="px-2.5 py-1 rounded-lg bg-[#F8F6EF] hover:bg-[#D7F542] border border-[#E4E0D5] text-[11px] font-mono text-[#151515] transition-colors cursor-pointer"
                >
                  {pin} · {info.locality.split('&')[0].trim()}
                </button>
              );
            })}
          </div>
        </form>

        <div className="lg:col-span-4 space-y-2">
          <label htmlFor="cl-landmark-select" className="block text-xs font-bold text-[#151515]">
            Or choose a Bengaluru landmark
          </label>
          <select
            id="cl-landmark-select"
            name="landmark"
            value={selectedLandmarkIdx}
            disabled={checking || storesLoading}
            onChange={(e) => handleLandmarkChange(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
          >
            <option value="">Select a Bengaluru locality / metro</option>
            {points.map(([name], idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3 flex flex-col gap-2">
          <span className="text-xs font-bold text-[#151515]">Or use live GPS</span>
          <button
            type="button"
            disabled={checking || storesLoading}
            onClick={handleUseCurrentLocation}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Navigation className="w-4 h-4" />
            Use My Location
          </button>
        </div>
      </div>

      {/* Delivery Check Outcome States */}
      {checkError && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Delivery area check could not complete</p>
              <p className="mt-0.5">{checkError}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChooseStorePickup('kengeri')}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#151515] text-white text-xs font-bold cursor-pointer"
            >
              Choose Store Pickup
            </button>
            <Link
              to="/stores"
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[#151515]/20 text-[#151515] text-xs font-bold inline-flex items-center"
            >
              Find Nearest Store
            </Link>
          </div>
        </div>
      )}

      {unmappedPinNotice && (
        <div
          role="status"
          className="rounded-2xl bg-[#FFF5F0] border border-[#FF794A] p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start gap-2.5 text-xs text-[#151515]">
            <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
            <p className="leading-relaxed">{unmappedPinNotice}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#3448F5] text-white text-xs font-bold cursor-pointer"
            >
              Use Current GPS Location
            </button>
            <button
              type="button"
              onClick={() => onChooseStorePickup('kengeri')}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
            >
              Switch to Free Store Pickup
            </button>
          </div>
        </div>
      )}

      {lastCheck && (
        <div
          role="status"
          data-testid="delivery-check-result"
          className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
            lastCheck.result.eligibleForLocalDelivery
              ? 'bg-[#D7F542]/20 border-[#151515]/25'
              : 'bg-[#FFF5F0] border-[#FF794A]'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#151515]">
                {lastCheck.result.eligibleForLocalDelivery ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#065F46]" />
                    <span>Home Delivery Available · {lastCheck.locationLabel}</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-[#C2410C]" />
                    <span>Outside Standard Delivery Radius · {lastCheck.locationLabel}</span>
                  </>
                )}
              </div>
              <p className="text-xs sm:text-sm text-[#151515] leading-relaxed">
                {lastCheck.result.reason}
              </p>
              <p className="text-[11px] font-mono text-[#52524E]">
                {lastCheck.authoritativeBackendCheck
                  ? 'Verified live via SPEXSY delivery API'
                  : 'Calculated using live SPEXSY studio delivery configuration; re-verified at checkout upon sign-in.'}
              </p>
            </div>

            {lastCheck.result.eligibleForLocalDelivery && (
              <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                <span className="px-3 py-1 rounded-full bg-[#151515] text-[#D7F542] font-mono text-[11px] font-bold">
                  {formatDeliveryChargeLabel(lastCheck.result.deliveryChargePaise)}
                </span>
                {lastCheck.result.minOrderPaise > 0 && (
                  <span className="px-3 py-1 rounded-full bg-white border border-[#E4E0D5] font-mono text-[11px] font-bold text-[#151515]">
                    Min order ₹{Math.round(lastCheck.result.minOrderPaise / 100).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Store distance comparison */}
          {lastCheck.result.storeDistances.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {lastCheck.result.storeDistances.map((sd) => (
                <div
                  key={sd.storeId}
                  className="px-3 py-2 rounded-xl bg-white/85 border border-[#E4E0D5] flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-[#151515]">{sd.storeName}</span>
                  <span className="font-mono text-[#52524E]">
                    {sd.distanceKm} km · {sd.withinRadius ? 'In delivery zone' : 'Pickup ready'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {lastCheck.result.eligibleForLocalDelivery ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChooseHomeDelivery(
                      assignedStoreId,
                      lastCheck.pincode,
                      lastCheck.locationLabel
                    )
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Truck className="w-4 h-4 text-[#D7F542]" />
                  {continueToCatalogLabel ||
                    `Use ${assignedStoreConfig?.storeName ?? 'Studio'} for Home Delivery`}
                </button>
                <button
                  type="button"
                  onClick={() => onChooseStorePickup(assignedStoreId)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4 text-[#3448F5]" />
                  Free Store Pickup
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onChooseStorePickup('kengeri')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  Kengeri Store Pickup
                </button>
                <button
                  type="button"
                  onClick={() => onChooseStorePickup('mallathalli')}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Store className="w-4 h-4" />
                  Mallathalli Store Pickup
                </button>
                {assignedStoreConfig?.specialDeliveryEnabled && (
                  <button
                    type="button"
                    onClick={() =>
                      onRequestSpecialDelivery(
                        assignedStoreId,
                        lastCheck.pincode,
                        lastCheck.locationLabel
                      )
                    }
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#151515]/25 hover:border-[#151515] text-[#151515] text-xs font-bold cursor-pointer"
                  >
                    Request Special Delivery
                  </button>
                )}
                <Link
                  to="/stores"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold inline-flex items-center"
                >
                  Contact Store
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      {!compact && (
        <div className="pt-2 border-t border-[#F2EFE7]">
          <StoreLinks />
        </div>
      )}
    </section>
  );
}
