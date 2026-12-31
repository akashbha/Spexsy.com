import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  MapPin,
  PackageCheck,
  Phone,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { DeliveryCheckerSection } from '../components/contactLenses/DeliveryCheckerSection';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { useSpexsy } from '../context/SpexsyContext';
import { TEMP_CONTACT_LENS_MEDIA } from '../data/imageRegistry';
import { deliveryApi } from '../services/deliveryApi';
import {
  formatDeliveryChargeLabel,
  type ReconciledDeliveryCheck,
} from '../utils/contactLensDelivery';

const DELIVERY_STEPS = [
  {
    step: '01',
    title: 'Check your location.',
    description:
      'Enter your 6-digit Bengaluru PIN code, choose a nearby landmark, or check once using your device GPS.',
    Icon: MapPin,
  },
  {
    step: '02',
    title: 'Choose your contact lenses.',
    description:
      'Pick daily, bi-weekly, monthly, coloured, toric, or care solutions verified from our published catalogue.',
    Icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Complete order for delivery or pickup.',
    description:
      'Proceed online for eligible doorstep delivery or free pickup at SPEXSY Kengeri and Mallathalli.',
    Icon: PackageCheck,
  },
] as const;

export function ContactLensHomeDeliveryPage() {
  const navigate = useNavigate();
  const {
    authStatus,
    deliveryStores,
    deliveryStoresLoading,
    deliveryStoresError,
    ensureDeliveryStoresLoaded,
    refreshDeliveryStores,
    deliveryPreference,
    updateDeliveryPreference,
  } = useSpexsy();
  const isAuthenticated = authStatus === 'authenticated';

  const [lastCheck, setLastCheck] = useState<ReconciledDeliveryCheck | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [specialNote, setSpecialNote] = useState<string | null>(null);

  useEffect(() => {
    ensureDeliveryStoresLoaded();
  }, [ensureDeliveryStoresLoaded]);

  const activeRadii = Array.from(
    new Set(
      deliveryStores
        .filter((s) => s.deliveryEnabled)
        .map((s) => s.radiusKm)
        .filter((r) => Number.isFinite(r) && r > 0)
    )
  );
  const radiusRangeLabel =
    activeRadii.length === 1
      ? `${activeRadii[0]} km`
      : activeRadii.length > 1
        ? `${Math.min(...activeRadii)}–${Math.max(...activeRadii)} km`
        : null;

  const faqs = [
    {
      q: 'Which Bengaluru areas qualify for local contact lens home delivery?',
      a: radiusRangeLabel
        ? `Local home delivery applies within the active configured ${radiusRangeLabel} radius around participating SPEXSY branches (Kengeri 560060 and Mallathalli 560056). Enter your PIN code or verify location above to check live eligibility.`
        : 'Local home delivery is governed by active store radius configurations around SPEXSY Kengeri (560060) and Mallathalli (560056). Enter your PIN code or use live location above to check coverage.',
    },
    {
      q: 'Are PIN code and landmark checks guaranteed?',
      a: 'PIN codes and locality landmarks estimate coordinates for convenience. Final eligibility, store assignment, and applicable delivery charge are always verified via our backend before checkout completes.',
    },
    {
      q: 'What if my location falls outside the delivery radius or I decline GPS?',
      a: 'You can always select free Store Pickup at SPEXSY Kengeri or Mallathalli, submit an Extended Special Delivery request when signed in, or call/WhatsApp either branch directly.',
    },
    {
      q: 'Can I pick up contact lenses directly in store?',
      a: 'Yes. Free Store Pickup is supported at both SPEXSY Kengeri (daily 11:00 AM – 9:30 PM) and SPEXSY Mallathalli (daily 10:30 AM – 9:00 PM) subject to pack stock confirmation.',
    },
  ];

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-24">
      {/* A. Delivery Hero */}
      <section className="bg-[#081426] text-[#F8F6EF] spx-section border-b border-white/10">
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyXMark variant="on-dark" size={26} />
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
                LOCAL CONTACT LENS FULFILMENT · BENGALURU
              </p>
            </div>
            <h1 className="font-display text-[clamp(2.2rem,4.6vw,3.9rem)] font-bold tracking-tight leading-[1.03]">
              Contact lenses delivered near you.
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed">
              Check real-time eligibility for local doorstep delivery around SPEXSY Kengeri and Mallathalli, review applicable charges, or choose free store pickup before ordering.
            </p>
            {radiusRangeLabel && (
              <p className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-mono font-semibold text-[#D7F542]">
                <Truck className="w-4 h-4 shrink-0" />
                Active backend coverage radius: {radiusRangeLabel} from configured branches
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#delivery-check"
                className="min-h-[46px] px-5 py-3 rounded-full bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <MapPin className="w-4 h-4" />
                <span>Check Availability</span>
              </a>
              <Link
                to="/contact-lenses"
                className="min-h-[46px] px-5 py-3 rounded-full border border-white/25 hover:border-white text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <span>Explore Contact Lenses</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-white border border-white/15 p-4 flex items-center justify-center">
              <ResilientImage
                src={TEMP_CONTACT_LENS_MEDIA.dailyPack}
                alt="Sterile contact lens boxes prepared for local Bengaluru delivery"
                fallbackTitle="SPEXSY Contact Lens Delivery"
                fallbackVariant="contact-lens"
                priority
                width={840}
                height={630}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="spx-shell mt-10 sm:mt-14 space-y-12 sm:space-y-16">
        {/* B & C. Delivery Availability Checker & Results */}
        <DeliveryCheckerSection
          stores={deliveryStores}
          storesLoading={deliveryStoresLoading}
          storesError={deliveryStoresError}
          onRetryStores={() => void refreshDeliveryStores()}
          isAuthenticated={isAuthenticated}
          initialPin={deliveryPreference.pincode || ''}
          continueToCatalogLabel="Continue to Contact Lenses"
          lastCheck={lastCheck}
          onCheckComplete={(checked) => {
            setLastCheck(checked);
            setSpecialNote(null);
            if (checked) {
              updateDeliveryPreference({
                selectedStoreId: checked.result.assignedStoreId || deliveryPreference.selectedStoreId,
                preferredMode: checked.result.eligibleForLocalDelivery ? 'local_delivery' : 'store_pickup',
                pincode: checked.pincode,
                locality: checked.locationLabel,
                lastEligibility: checked.result,
              });
            }
          }}
          onChooseHomeDelivery={(storeId, pin, areaLabel) => {
            updateDeliveryPreference({
              selectedStoreId: storeId,
              preferredMode: 'local_delivery',
              pincode: pin,
              locality: areaLabel,
            });
            navigate(`/contact-lenses?store=${encodeURIComponent(storeId)}#catalog-browse`);
          }}
          onChooseStorePickup={(storeId) => {
            updateDeliveryPreference({
              selectedStoreId: storeId,
              preferredMode: 'store_pickup',
            });
            navigate(`/contact-lenses?mode=pickup&store=${encodeURIComponent(storeId)}#catalog-browse`);
          }}
          onRequestSpecialDelivery={async (storeId, pin, areaLabel) => {
            updateDeliveryPreference({
              selectedStoreId: storeId,
              preferredMode: 'local_delivery',
              pincode: pin,
              locality: areaLabel,
            });
            if (!isAuthenticated) {
              navigate(`/account?redirect=${encodeURIComponent('/contact-lenses/home-delivery')}`);
              return;
            }
            if (areaLabel || pin) {
              try {
                const { request } = await deliveryApi.createSpecialRequest({
                  deliveryAddress: [areaLabel, pin].filter(Boolean).join(', '),
                  latitude: lastCheck?.latitude,
                  longitude: lastCheck?.longitude,
                  preferredStoreId: storeId,
                });
                setSpecialNote(`Extended Special Delivery Request submitted (${request.reference} · ${request.status}).`);
                return;
              } catch (err) {
                setSpecialNote(
                  err instanceof Error
                    ? `Special request could not be submitted (${err.message}). Continue below with full address details.`
                    : 'Unable to submit special request directly. Continue below with full address details.'
                );
              }
            }
            navigate(`/contact-lenses?store=${encodeURIComponent(storeId)}#request-lenses`);
          }}
        />

        {specialNote && (
          <div
            role="status"
            className="rounded-2xl bg-[#D7F542]/25 border border-[#151515]/20 p-4 text-xs sm:text-sm font-semibold text-[#151515]"
          >
            {specialNote}
          </div>
        )}

        {/* D. How It Works */}
        <section className="space-y-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
              HOW LOCAL FULFILMENT WORKS
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
              Three steps to order contact lenses in Bengaluru
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {DELIVERY_STEPS.map(({ step, title, description, Icon }) => (
              <div
                key={step}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-[#F8F6EF] border border-[#E4E0D5] text-[#3448F5]">
                    Step {step}
                  </span>
                  <Icon className="w-5 h-5 text-[#151515]" aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#151515]">{title}</h3>
                <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* E. Supported Stores */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
                LIVE BACKEND FULFILMENT BRANCHES
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Participating Bengaluru stores
              </h2>
            </div>
            <Link to="/stores" className="text-xs font-bold text-[#3448F5] hover:underline">
              Open Interactive Branch Map →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {deliveryStores.map((cfg) => (
              <article
                key={cfg.storeId}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#151515]">{cfg.storeName}</h3>
                  <span
                    className={`px-3 py-1 rounded-full font-mono text-[11px] font-bold ${
                      cfg.deliveryEnabled
                        ? 'bg-[#D7F542]/60 text-[#151515]'
                        : 'bg-[#F2EFE7] text-[#52524E]'
                    }`}
                  >
                    {cfg.deliveryEnabled ? `Radius: ${cfg.radiusKm} km` : 'Delivery Paused'}
                  </span>
                </div>

                <div className="space-y-2 text-xs sm:text-sm text-[#52524E]">
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
                    <span>{cfg.address}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#3448F5] shrink-0" />
                    <span>{cfg.openingHours}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#151515] shrink-0" />
                    <a href={`tel:${cfg.phone}`} className="underline text-[#151515] font-medium">
                      {cfg.phone}
                    </a>
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F2EFE7] flex flex-wrap gap-2 text-[11px] font-mono text-[#151515]">
                  <span className="px-2.5 py-1 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5]">
                    {formatDeliveryChargeLabel(cfg.deliveryChargePaise)}
                  </span>
                  {cfg.minOrderPaise > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5]">
                      Min order ₹{Math.round(cfg.minOrderPaise / 100)}
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5]">
                    <Store className="w-3 h-3 inline mr-1" />
                    {cfg.pickupEnabled ? 'Free pickup available' : 'Pickup paused'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* F. Delivery FAQs */}
        <section className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
              DELIVERY &amp; PICKUP FAQ
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#151515]">
              Questions about Bengaluru contact lens delivery
            </h2>
          </div>

          <div className="divide-y divide-[#E4E0D5] border-y border-[#E4E0D5]">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full min-h-[44px] flex items-center justify-between gap-4 text-left font-display text-sm sm:text-base font-bold text-[#151515] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-[#3448F5]' : 'text-[#52524E]'
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="pt-2 pr-6 text-xs sm:text-sm text-[#52524E] leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
