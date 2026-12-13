import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Compass,
  Eye,
  FileUp,
  Info,
  MapPin,
  Navigation,
  Package,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import {
  BENGALURU_LOCALITY_PRESETS,
  CONTACT_LENS_CATEGORIES,
  CONTACT_LENS_MEDIA,
} from '../data/contactLensData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { usePageMeta } from '../hooks/usePageMeta';
import {
  deliveryAdapter,
  prescriptionAdapter,
} from '../services/spexsyPlatformAdapter';
import {
  ContactLensFulfilmentMode,
  ContactLensRequest,
  DeliveryEligibilityResult,
} from '../types/platform';
import { ResilientImage } from '../components/ResilientImage';

export function ContactLensesPage() {
  usePageMeta(
    'SPEXSY Contact Lenses — Local Delivery & Store Pickup',
    'Explore daily disposable, bi-weekly, monthly, coloured, spherical, toric, and multifocal contact lenses plus care solutions. Check 3 km local Bengaluru delivery or request store pickup.'
  );

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { studios, customer, setBookingPrefill } = useSpexsy();
  const { contactLensRequests, submitContactLensRequest } = usePlatform();

  const activeCategories = CONTACT_LENS_CATEGORIES.filter((c) => c.enabled);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    activeCategories[0].id
  );
  const selectedCategory =
    activeCategories.find((c) => c.id === selectedCategoryId) ||
    activeCategories[0];

  const [selectedOption, setSelectedOption] = useState(
    selectedCategory.options[0]
  );
  const [quantityBoxes, setQuantityBoxes] = useState(1);
  const [prescriptionDetails, setPrescriptionDetails] = useState('');
  const [rxFileName, setRxFileName] = useState<string | undefined>();
  const [rxPreviewUrl, setRxPreviewUrl] = useState<string | undefined>();
  const [rxError, setRxError] = useState<string | null>(null);

  const [fulfilmentMode, setFulfilmentMode] =
    useState<ContactLensFulfilmentMode>(
      searchParams.get('mode') === 'pickup' ? 'store_pickup' : 'local_delivery'
    );
  const [pickupStoreId, setPickupStoreId] = useState(
    customer.preferredStoreId || studios[0]?.id || 'spexsy-kengeri'
  );

  // Delivery Eligibility State (Default to Kengeri Satellite Town preset so user sees live calculation)
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    BENGALURU_LOCALITY_PRESETS[0].id
  );
  const [addressLine, setAddressLine] = useState('');
  const [locality, setLocality] = useState(BENGALURU_LOCALITY_PRESETS[0].label);
  const [pincode, setPincode] = useState(BENGALURU_LOCALITY_PRESETS[0].pincode);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [eligibility, setEligibility] = useState<DeliveryEligibilityResult>(() =>
    deliveryAdapter.checkEligibility(
      BENGALURU_LOCALITY_PRESETS[0].lat,
      BENGALURU_LOCALITY_PRESETS[0].lng,
      studios
    )
  );

  // Customer Contact Info
  const [customerName, setCustomerName] = useState(customer.name || '');
  const [mobileNumber, setMobileNumber] = useState(customer.mobileNumber || '');
  const [email, setEmail] = useState(customer.email || '');
  const [submittedRequest, setSubmittedRequest] =
    useState<ContactLensRequest | null>(null);

  useEffect(() => {
    setSelectedOption(selectedCategory.options[0]);
  }, [selectedCategory]);

  const handleSelectPreset = (presetId: string) => {
    const preset = BENGALURU_LOCALITY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setLocality(preset.label);
    setPincode(preset.pincode);
    setGeoMessage(null);
    const result = deliveryAdapter.checkEligibility(
      preset.lat,
      preset.lng,
      studios
    );
    setEligibility(result);
    if (!result.eligible) {
      setFulfilmentMode('store_pickup');
      setPickupStoreId(result.nearestStoreId);
    }
  };

  const handleUseCurrentLocation = () => {
    setGeoMessage('Requesting browser location permission...');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage(
        'Browser geolocation is unavailable. Please select a Bengaluru locality pin below.'
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const result = deliveryAdapter.checkEligibility(
          latitude,
          longitude,
          studios
        );
        setEligibility(result);
        setSelectedPresetId('gps-custom');
        setLocality(
          `GPS Pin (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
        );
        setGeoMessage(
          `Location checked against SPEXSY Kengeri & Mallathalli (${result.distanceKm.toFixed(2)} km to nearest studio).`
        );
        if (!result.eligible) {
          setFulfilmentMode('store_pickup');
          setPickupStoreId(result.nearestStoreId);
        }
      },
      () => {
        setGeoMessage(
          'Location permission declined or unavailable. Select a locality pin below to test our 3 km radius.'
        );
      },
      { timeout: 6000 }
    );
  };

  const handlePrescriptionUpload = (file?: File) => {
    setRxError(null);
    if (!file) return;
    const check = prescriptionAdapter.validateFile(file);
    if (!check.valid) {
      setRxError(check.error || 'Unsupported file');
      return;
    }
    setRxFileName(file.name);
    if (file.type.startsWith('image/')) {
      setRxPreviewUrl(URL.createObjectURL(file));
    } else {
      setRxPreviewUrl(undefined);
    }
  };

  const handleSubmitRequest = (e: FormEvent) => {
    e.preventDefault();
    const isDelivery = fulfilmentMode === 'local_delivery' && eligibility.eligible;
    const chosenStore = isDelivery
      ? studios.find((s) => s.id === eligibility.nearestStoreId) || studios[0]
      : studios.find((s) => s.id === pickupStoreId) || studios[0];

    const record = submitContactLensRequest({
      customerName: customerName.trim() || 'SPEXSY Guest',
      mobileNumber: mobileNumber.trim() || 'Pending mobile',
      email: email.trim() || undefined,
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name,
      optionLabel: selectedOption,
      quantityBoxes,
      prescriptionDetails: prescriptionDetails.trim() || undefined,
      prescriptionFileName: rxFileName,
      prescriptionPreviewUrl: rxPreviewUrl,
      fulfilmentMode: isDelivery ? 'local_delivery' : 'store_pickup',
      storeId: chosenStore.id,
      storeName: chosenStore.name,
      deliveryAddress: isDelivery
        ? {
            addressLine:
              addressLine.trim() || `${locality} (Demo street address)`,
            locality,
            pincode: pincode.trim() || '560060',
            instructions: deliveryInstructions.trim() || undefined,
            distanceKm: eligibility.distanceKm,
            coordinates: eligibility.coordinates,
          }
        : undefined,
    });
    setSubmittedRequest(record);
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-20">
      {/* Editorial Hero Section */}
      <section className="bg-[#111111] text-[#F8F6EF] py-14 lg:py-20 border-b border-[#F8F6EF]/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#D7F542] font-semibold">
              SPEXSY CONTACT LENSES · LOCAL DELIVERY &amp; STORE PICKUP
            </p>
            <h1 className="font-display text-[clamp(2.3rem,4.5vw,4rem)] font-bold tracking-tight leading-[1.02]">
              COMFORT THAT COMES TO YOU.
            </h1>
            <p className="text-sm sm:text-base text-[#F8F6EF]/78 max-w-xl leading-relaxed">
              Explore daily disposable, bi-weekly, monthly, coloured, spherical,
              toric, and multifocal lenses plus hygiene solutions. Request local
              home delivery within <strong>3 km</strong> of SPEXSY Kengeri or
              Mallathalli, or collect effortlessly in store.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('request-lenses')}
                className="px-6 py-3.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#111111] text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Package className="w-4 h-4" />
                Request Contact Lenses
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('delivery-check')}
                className="px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#D7F542]" />
                Check 3 km Delivery Eligibility
              </button>
              <button
                type="button"
                onClick={() => {
                  setBookingPrefill({ serviceId: 'contact-lens-consultation' });
                  navigate('/book');
                }}
                className="px-5 py-3.5 rounded-xl border border-white/20 hover:border-[#D7F542] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                Book Contact Lens Consultation
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/10] rounded-3xl overflow-hidden border border-white/15 shadow-2xl">
              <ResilientImage
                src={CONTACT_LENS_MEDIA.hero}
                alt="Minimalist optical macro photography of a crystal-clear contact lens"
                fallbackTitle="SPEXSY Contact Lenses"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 mt-14 space-y-16">
        {/* 8 Contact Lens Categories Showcase */}
        <section>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
                OPTICAL RANGE &amp; HYGIENE ESSENTIALS
              </p>
              <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#151515]">
                Explore Contact Lens Categories
              </h2>
            </div>
            <p className="text-xs text-[#52524E] max-w-md">
              All prescription lens requests are verified by our optical team
              prior to preparation. General hygiene notes are informational and
              do not replace an optometrist consultation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {activeCategories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId;
              return (
                <article
                  key={cat.id}
                  className={`rounded-3xl bg-white border overflow-hidden flex flex-col transition-all ${
                    isSelected
                      ? 'border-[#151515] ring-2 ring-[#3448F5]/35 shadow-md'
                      : 'border-[#E4E0D5] hover:border-[#151515]/50'
                  }`}
                >
                  <div className="aspect-[4/3] bg-[#F2EFE7] overflow-hidden relative">
                    <ResilientImage
                      src={cat.image}
                      alt={cat.name}
                      fallbackTitle={cat.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#151515]/85 text-[#D7F542] font-mono text-[10px] font-bold">
                      {cat.shortTag}
                    </span>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <h3 className="font-display text-lg font-bold text-[#151515]">
                      {cat.name}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-[#3448F5] font-semibold">
                      {cat.replacementSchedule}
                    </p>
                    <p className="mt-2.5 text-xs text-[#52524E] leading-relaxed">
                      {cat.summary}
                    </p>

                    <div className="mt-3 pt-3 border-t border-[#F2EFE7] space-y-1.5 flex-1">
                      <p className="text-[11px] font-bold text-[#151515]">
                        General Care Guidance:
                      </p>
                      <ul className="text-[11px] text-[#52524E] space-y-1">
                        {cat.careGuidance.slice(0, 2).map((tip) => (
                          <li key={tip}>• {tip}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#F2EFE7] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategoryId(cat.id);
                          scrollToSection('request-lenses');
                        }}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors cursor-pointer"
                      >
                        Request Lenses
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingPrefill({
                            serviceId: 'contact-lens-consultation',
                            notes: `Interested in ${cat.name} contact lens fitting.`,
                          });
                          navigate('/book');
                        }}
                        className="py-2.5 px-3 rounded-xl bg-[#F8F6EF] hover:bg-[#D7F542] text-[#151515] border border-[#E4E0D5] text-xs font-bold transition-colors cursor-pointer"
                        title="Book Contact Lens Consultation"
                      >
                        Consult
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Interactive 3 km Delivery Eligibility Checker */}
        <section
          id="delivery-check"
          className="rounded-3xl bg-white border border-[#E4E0D5] p-6 sm:p-8 lg:p-10 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
                3 KM LOCAL DELIVERY RADIUS CHECKER · BENGALURU
              </p>
              <h2 className="mt-1.5 font-display text-3xl font-bold text-[#151515]">
                Check Your Local Delivery Eligibility
              </h2>
              <p className="mt-1 text-sm text-[#52524E] max-w-2xl">
                Select a Bengaluru locality pin or share your browser location to
                verify distance against SPEXSY Studio — Kengeri and SPEXSY Studio
                — Mallathalli (provisional coordinates; 3 km radius).
              </p>
            </div>

            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2739d9] text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Navigation className="w-4 h-4" />
              Use My Current Location
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Illustrative Bengaluru Studio Radius Map */}
            <div className="lg:col-span-7 rounded-2xl bg-[#111111] text-white p-5 relative overflow-hidden min-h-[300px] border border-[#151515]">
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'radial-gradient(#D7F542 1px, transparent 1px)',
                  backgroundSize: '20px 20px',
                }}
              />
              <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-white/70 mb-4">
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#D7F542]" />
                  WEST &amp; SOUTHWEST BENGALURU · 3 KM ZONES (PROVISIONAL PINS)
                </span>
                <span>Haversine Distance Active</span>
              </div>

              <div className="relative h-[230px] rounded-xl bg-[#181B24] border border-white/10 overflow-hidden">
                {/* Kengeri Studio 3 km zone */}
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-dashed border-[#D7F542]/70 bg-[#D7F542]/12"
                  style={{ left: '28%', top: '68%' }}
                />
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded bg-[#D7F542] text-[#111111] font-mono text-[10px] font-bold shadow"
                  style={{ left: '28%', top: '68%' }}
                >
                  SPEXSY Kengeri
                </div>

                {/* Mallathalli Studio 3 km zone */}
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-dashed border-[#3448F5] bg-[#3448F5]/20"
                  style={{ left: '54%', top: '38%' }}
                />
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 rounded bg-[#3448F5] text-white font-mono text-[10px] font-bold shadow"
                  style={{ left: '54%', top: '38%' }}
                >
                  SPEXSY Mallathalli
                </div>

                {/* Clickable Bengaluru Locality Pins */}
                {BENGALURU_LOCALITY_PRESETS.map((loc) => {
                  const active = selectedPresetId === loc.id;
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => handleSelectPreset(loc.id)}
                      style={{ left: `${loc.xPct}%`, top: `${loc.yPct}%` }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-transform cursor-pointer ${
                        active
                          ? 'bg-white text-[#111111] ring-2 ring-[#D7F542] scale-105 z-20'
                          : 'bg-black/75 text-white/85 border border-white/25 hover:bg-white hover:text-[#111111] z-10'
                      }`}
                    >
                      {loc.label.split(' ')[0]}
                    </button>
                  );
                })}
              </div>

              <div className="relative z-10 mt-4 flex flex-wrap gap-2">
                {BENGALURU_LOCALITY_PRESETS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => handleSelectPreset(loc.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      selectedPresetId === loc.id
                        ? 'bg-[#D7F542] text-[#111111] border-[#D7F542]'
                        : 'bg-white/8 text-white/85 border-white/15 hover:bg-white/15'
                    }`}
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Distance Result Card */}
            <div className="lg:col-span-5 space-y-4">
              <div
                className={`rounded-2xl p-6 border ${
                  eligibility.eligible
                    ? 'bg-[#D7F542]/18 border-[#151515]'
                    : 'bg-[#FFF5F0] border-[#FF794A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-1 rounded font-mono text-[11px] font-bold uppercase ${
                      eligibility.eligible
                        ? 'bg-[#151515] text-[#D7F542]'
                        : 'bg-[#FF5A36] text-white'
                    }`}
                  >
                    {eligibility.eligible
                      ? 'LOCAL DELIVERY ELIGIBLE'
                      : 'OUTSIDE 3 KM DELIVERY ZONE'}
                  </span>
                  <span className="font-mono text-xs font-bold text-[#151515] tabular-nums">
                    {eligibility.distanceKm.toFixed(2)} km away
                  </span>
                </div>

                <p className="mt-3 text-sm font-bold text-[#151515] leading-relaxed">
                  {eligibility.message}
                </p>

                <div className="mt-4 pt-3 border-t border-black/10 text-xs text-[#52524E] space-y-1">
                  <p>
                    <strong>Checked Area:</strong> {locality}
                  </p>
                  <p>
                    <strong>Nearest SPEXSY Studio:</strong>{' '}
                    {eligibility.nearestStoreName}
                  </p>
                  <p>
                    <strong>Delivery Radius Limit:</strong>{' '}
                    {eligibility.radiusLimitKm} km (server-verified in production)
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {eligibility.eligible ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFulfilmentMode('local_delivery');
                        scrollToSection('request-lenses');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      Continue with Local Delivery
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setFulfilmentMode('store_pickup');
                        setPickupStoreId(eligibility.nearestStoreId);
                        scrollToSection('request-lenses');
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Store className="w-3.5 h-3.5" />
                      Switch to Store Pickup ({eligibility.nearestStoreName.split('—')[1]?.trim()})
                    </button>
                  )}
                </div>
              </div>

              {geoMessage && (
                <p className="text-xs font-mono text-[#3448F5] bg-[#3448F5]/8 px-3.5 py-2.5 rounded-xl">
                  {geoMessage}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Request Contact Lenses Form + Active Requests Tracker */}
        <section
          id="request-lenses"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Left 7 Cols: Request Form */}
          <div className="lg:col-span-7 bg-white border border-[#E4E0D5] rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
                VERIFIED CONTACT LENS FULFILMENT REQUEST
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Request Contact Lenses
              </h2>
              <p className="mt-1 text-xs text-[#52524E]">
                No online payment or checkout required here. Our optical team
                verifies your lens details and prescription before preparing
                local delivery or store collection.
              </p>
            </div>

            {submittedRequest ? (
              <div className="p-6 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-mono text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  REQUEST SUBMITTED · {submittedRequest.referenceCode}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#151515]">
                  {submittedRequest.categoryName} Request Logged (Demo)
                </h3>
                <p className="text-sm text-[#52524E] leading-relaxed">
                  <strong>{submittedRequest.optionLabel}</strong> (Qty:{' '}
                  {submittedRequest.quantityBoxes}) routed to{' '}
                  <strong>{submittedRequest.storeName}</strong> for{' '}
                  <strong>
                    {submittedRequest.fulfilmentMode === 'local_delivery'
                      ? `Local Delivery (${submittedRequest.deliveryAddress?.distanceKm} km)`
                      : 'Collect From Store'}
                  </strong>
                  .
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubmittedRequest(null)}
                    className="px-4 py-2.5 rounded-xl bg-[#151515] text-[#F8F6EF] text-xs font-bold cursor-pointer"
                  >
                    Submit Another Request
                  </button>
                  <Link
                    to="/account"
                    className="px-4 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
                  >
                    Track in My Account
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequest} className="space-y-5">
                {/* Step 1: Category & Option */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1.5">
                      1. Contact Lens Category *
                    </label>
                    <select
                      value={selectedCategoryId}
                      onChange={(e) => setSelectedCategoryId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    >
                      {activeCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1.5">
                      2. Quantity (Boxes / Packs) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={quantityBoxes}
                      onChange={(e) =>
                        setQuantityBoxes(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1.5">
                      3. Lens Option / Pack *
                    </label>
                    <select
                      value={selectedOption}
                      onChange={(e) => setSelectedOption(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    >
                      {selectedCategory.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Step 2: Prescription Details / Upload */}
                <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
                  <p className="text-xs font-bold text-[#151515] inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-[#3448F5]" />
                    4. Prescription Details (Required for Powered Lenses)
                  </p>
                  <input
                    type="text"
                    value={prescriptionDetails}
                    onChange={(e) => setPrescriptionDetails(e.target.value)}
                    placeholder="e.g., Right Eye (OD): -2.25 SPH · Left Eye (OS): -2.00 SPH · BC 8.6 (or Plano)"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                  />
                  <label className="flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer">
                    <span className="inline-flex items-center gap-2 text-[#52524E]">
                      <FileUp className="w-4 h-4 text-[#3448F5]" />
                      {rxFileName
                        ? `Attached: ${rxFileName}`
                        : 'Upload prescription copy (JPG, PNG, WebP, or PDF — max 10 MB)'}
                    </span>
                    <span className="px-3 py-1.5 rounded-lg bg-white border border-[#E4E0D5] text-[#151515] font-bold">
                      Upload Rx
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={(e) =>
                        handlePrescriptionUpload(e.target.files?.[0])
                      }
                    />
                  </label>
                  {rxError && (
                    <p className="text-xs font-semibold text-red-600">
                      {rxError}
                    </p>
                  )}
                </div>

                {/* Step 3: Fulfilment Option A (Local Delivery 3 km) vs Option B (Collect From Store) */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#151515]">
                    5. Choose Fulfilment Option *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFulfilmentMode('local_delivery')}
                      className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                        fulfilmentMode === 'local_delivery'
                          ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                          : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                      }`}
                    >
                      <p className="inline-flex items-center gap-2 text-xs font-bold">
                        <Truck className="w-4 h-4 text-[#D7F542]" />
                        Option A — Local Home Delivery
                      </p>
                      <p
                        className={`text-[11px] mt-1 ${
                          fulfilmentMode === 'local_delivery'
                            ? 'text-[#F8F6EF]/75'
                            : 'text-[#52524E]'
                        }`}
                      >
                        Within 3 km of SPEXSY Kengeri or Mallathalli
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFulfilmentMode('store_pickup')}
                      className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                        fulfilmentMode === 'store_pickup'
                          ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                          : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                      }`}
                    >
                      <p className="inline-flex items-center gap-2 text-xs font-bold">
                        <Store className="w-4 h-4 text-[#D7F542]" />
                        Option B — Collect From Store
                      </p>
                      <p
                        className={`text-[11px] mt-1 ${
                          fulfilmentMode === 'store_pickup'
                            ? 'text-[#F8F6EF]/75'
                            : 'text-[#52524E]'
                        }`}
                      >
                        Available for all customers at Kengeri or Mallathalli
                      </p>
                    </button>
                  </div>

                  {fulfilmentMode === 'local_delivery' ? (
                    eligibility.eligible ? (
                      <div className="p-4 rounded-2xl bg-[#D7F542]/15 border border-[#151515]/20 space-y-3">
                        <p className="text-xs font-bold text-[#151515]">
                          Eligible for Local Delivery from{' '}
                          {eligibility.nearestStoreName} (
                          {eligibility.distanceKm.toFixed(2)} km)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="sm:col-span-2">
                            <input
                              type="text"
                              required
                              value={addressLine}
                              onChange={(e) => setAddressLine(e.target.value)}
                              placeholder="House / Flat No., Street, Landmark *"
                              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                            />
                          </div>
                          <input
                            type="text"
                            value={locality}
                            onChange={(e) => setLocality(e.target.value)}
                            placeholder="Locality"
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                          />
                          <input
                            type="text"
                            value={pincode}
                            onChange={(e) => setPincode(e.target.value)}
                            placeholder="PIN Code"
                            className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#E4E0D5] rounded-xl"
                          />
                          <div className="sm:col-span-2">
                            <input
                              type="text"
                              value={deliveryInstructions}
                              onChange={(e) =>
                                setDeliveryInstructions(e.target.value)
                              }
                              placeholder="Delivery instructions (optional, e.g., call at gate)"
                              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-[#FFF5F0] border border-[#FF794A] space-y-2.5 text-xs">
                        <p className="font-bold text-[#151515]">
                          {deliveryAdapter.outsideAreaMessage}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setFulfilmentMode('store_pickup');
                            setPickupStoreId(eligibility.nearestStoreId);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#151515] text-[#D7F542] font-bold cursor-pointer"
                        >
                          Switch to Collect From Store
                        </button>
                      </div>
                    )
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
                      <label className="block text-xs font-bold text-[#151515]">
                        Select Preferred SPEXSY Pickup Studio
                      </label>
                      <select
                        value={pickupStoreId}
                        onChange={(e) => setPickupStoreId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      >
                        {studios.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.locality})
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-[#52524E]">
                        Once staff marks your request{' '}
                        <strong>Ready for Pickup</strong>, present your request
                        reference code at the front desk.
                      </p>
                    </div>
                  )}
                </div>

                {/* Step 4: Contact Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold mb-1.5">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1.5">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold mb-1.5">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#3448F5]/8 text-xs text-[#151515]">
                  <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                  <p>
                    <strong>Optical Verification Notice:</strong> Powered contact
                    lenses require valid prescription verification by SPEXSY
                    studio staff before delivery or pickup preparation.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={
                    fulfilmentMode === 'local_delivery' && !eligibility.eligible
                  }
                  className="w-full py-3.5 px-5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] disabled:opacity-45 text-[#151515] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Submit Contact Lens Request (Demo Preview)
                </button>
              </form>
            )}
          </div>

          {/* Right 5 Cols: Active Contact Lens Fulfilment Tracker */}
          <div className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-3xl p-6 space-y-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#3448F5] font-semibold">
                LIVE REQUEST LIFECYCLE
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                Recent Contact Lens Requests
              </h3>
              <p className="mt-1 text-xs text-[#52524E]">
                Staff updates fulfilment stages (Submitted → Under Review →
                Confirmed → Preparing → Ready for Pickup / Out for Delivery →
                Completed) in Store Operations.
              </p>
            </div>

            <div className="space-y-4">
              {contactLensRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#3448F5]">
                        {req.referenceCode}
                      </p>
                      <p className="text-sm font-bold text-[#151515]">
                        {req.categoryName} · {req.quantityBoxes} Box(es)
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#52524E]">{req.optionLabel}</p>
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono text-[#52524E]">
                    <span>
                      {req.fulfilmentMode === 'local_delivery'
                        ? `Delivery (${req.deliveryAddress?.distanceKm} km)`
                        : 'Store Pickup'}
                    </span>
                    <span>·</span>
                    <span>{req.storeName}</span>
                    <span>·</span>
                    <span>
                      Rx: {req.prescriptionVerified ? 'Verified' : 'Pending Check'}
                    </span>
                  </div>
                  {req.staffNote && (
                    <p className="text-xs bg-white p-2.5 rounded-xl border border-[#E4E0D5] text-[#151515]">
                      <strong>Studio Note:</strong> {req.staffNote}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <Link
              to="/account"
              className="block text-center py-3 rounded-xl bg-[#151515] text-[#F8F6EF] hover:bg-[#3448F5] text-xs font-bold transition-colors"
            >
              View All Requests in My Account
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
