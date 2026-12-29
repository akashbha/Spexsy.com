import {useSearchParams} from 'react-router-dom'
import {SwipeTabs} from '../components/PageNavigation'
import { ContactLensCatalogSection } from '../components/ContactLensCatalogSection'
import { points } from '../seo/nearby';
import { StoreLinks } from '../seo/Locator';
import { track } from '../seo/analytics';
import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Eye,
  FileUp,
  Info,
  MapPin,
  Package,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import { CONTACT_LENS_CATEGORIES, CONTACT_LENS_MEDIA } from '../data/contactLensData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { deliveryAdapter, prescriptionAdapter } from '../services/spexsyPlatformAdapter';
import {
  ContactLensFulfilmentMode,
  ContactLensRequest,
  DeliveryEligibilityResult,
} from '../types/platform';
import { ResilientImage } from '../components/ResilientImage';

export function ContactLensesPage() {
  const navigate = useNavigate();

  const { studios, customer, setBookingPrefill } = useSpexsy();
  const { contactLensRequests, submitContactLensRequest } = usePlatform();

  const activeCategories = CONTACT_LENS_CATEGORIES.filter((c) => c.enabled);
  const [lensParams, setLensParams] = useSearchParams();
  const selectedCategoryId = lensParams.get('lens') || activeCategories[0].id;
  function setSelectedCategoryId(id: string) {
    const next = new URLSearchParams(lensParams);
    next.set('lens', id);
    setLensParams(next, { replace: true, state: { preserveScroll: true } });
  }

  const selectedCategory =
    activeCategories.find((c) => c.id === selectedCategoryId) || activeCategories[0];

  const [selectedOption, setSelectedOption] = useState(selectedCategory.options[0]);
  const [quantityBoxes, setQuantityBoxes] = useState(1);
  const [prescriptionDetails, setPrescriptionDetails] = useState('');
  const [rxFileName, setRxFileName] = useState<string | undefined>();
  const [rxPreviewUrl, setRxPreviewUrl] = useState<string | undefined>();
  const [rxError, setRxError] = useState<string | null>(null);

  const [fulfilmentMode, setFulfilmentMode] = useState<ContactLensFulfilmentMode>('store_pickup');
  const [pickupStoreId, setPickupStoreId] = useState(
    customer.preferredStoreId || studios[0]?.id || 'spexsy-kengeri',
  );

  const [addressLine, setAddressLine] = useState('');
  const [locality, setLocality] = useState('');
  const [pincode, setPincode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [eligibility, setEligibility] = useState<DeliveryEligibilityResult>({
    eligible: false,
    distanceKm: 0,
    radiusLimitKm: 0,
    nearestStoreId: studios[0]?.id,
    nearestStoreName: '',
    coordinates: { lat: 0, lng: 0 },
    message: 'Use your location or call to check delivery.',
  });
  // Customer Contact Info
  const [customerName, setCustomerName] = useState(customer.name || '');
  const [mobileNumber, setMobileNumber] = useState(customer.mobileNumber || '');
  const [email, setEmail] = useState(customer.email || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<ContactLensRequest | null>(null);

  useEffect(() => {
    setSelectedOption(selectedCategory.options[0]);
  }, [selectedCategory]);

  const [point, setPoint] = useState('');
  function checkPoint(lat: number, lng: number, label: string) {
    const result = deliveryAdapter.checkEligibility(lat, lng, studios);
    setEligibility(result);
    setGeoMessage(label + ' · ' + result.distanceKm.toFixed(2) + ' km from ');
    setPickupStoreId(result.nearestStoreId);
    if (!result.eligible) setFulfilmentMode('store_pickup');
  }

  const handleUseCurrentLocation = () => {
    track('delivery_area_check');
    setPoint('');
    setGeoMessage('Requesting browser location permission...');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage('Location unavailable. Call a branch to check.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint('');
        checkPoint(pos.coords.latitude, pos.coords.longitude, 'Current location');
      },
      () => {
        setGeoMessage('Location permission declined or unavailable. Call the nearest branch to check.');
      },
      { timeout: 6000 },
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
    setFormError(null);
    const trimmedName = customerName.trim();
    const digits = mobileNumber.replace(/\D/g, '');
    if (trimmedName.length < 2) {
      setFormError('Please enter your name (at least 2 characters).');
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    const isDelivery = fulfilmentMode === 'local_delivery' && eligibility.eligible;
    if (isDelivery && addressLine.trim().length < 5) {
      setFormError('Please enter a complete street address or landmark for local delivery.');
      return;
    }
    const chosenStore = isDelivery
      ? studios.find((s) => s.id === eligibility.nearestStoreId) || studios[0]
      : studios.find((s) => s.id === pickupStoreId) || studios[0];

    track('contact_lens_enquiry', true);
    const record = submitContactLensRequest({
      customerName: trimmedName,
      mobileNumber: mobileNumber.trim(),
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
            addressLine: addressLine.trim(),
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
      <section className="bg-[#111111] text-[#F8F6EF] spx-section border-b border-[#F8F6EF]/10">
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#D7F542] font-semibold">
              SPEXSY CONTACT LENSES · LOCAL DELIVERY &amp; STORE PICKUP
            </p>
            <h1 className="font-display text-[clamp(2.3rem,4.5vw,4rem)] font-bold tracking-tight leading-[1.02]">
              Contact Lens Delivery
            </h1>
            <p className="text-sm sm:text-base text-[#F8F6EF]/78 max-w-xl leading-relaxed">
              Explore daily disposable, bi-weekly, monthly, coloured, spherical, toric, and multifocal
              lenses plus hygiene solutions for local Bengaluru delivery or convenient store pickup. Call a branch to confirm your lens type, stock and delivery
              options.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('request-lenses')}
                className="min-h-[44px] px-6 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Package className="w-4 h-4" />
                Explore Contact Lenses
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('delivery-check')}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#D7F542]" />
                Check Delivery Area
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
            <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-white/15">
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

      <div className="spx-shell mt-12 sm:mt-16 space-y-12 sm:space-y-16">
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
              All prescription lens requests are verified by our optical team prior to preparation.
              General hygiene notes are informational and do not replace an optometrist consultation.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {activeCategories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId;
              return (
                <article
                  key={cat.id}
                  className={`rounded-2xl bg-white border overflow-hidden flex flex-col transition-colors ${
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
                    <h3 className="font-display text-lg font-bold text-[#151515]">{cat.name}</h3>
                    <p className="mt-1 font-mono text-[11px] text-[#3448F5] font-semibold">
                      {cat.replacementSchedule}
                    </p>
                    <p className="mt-2.5 text-xs text-[#52524E] leading-relaxed">{cat.summary}</p>

                    <div className="mt-3 pt-3 border-t border-[#F2EFE7] space-y-1.5 flex-1">
                      <p className="text-[11px] font-bold text-[#151515]">General Care Guidance:</p>
                      <ul className="text-[11px] text-[#52524E] space-y-1 list-disc pl-4">
                        {cat.careGuidance.slice(0, 2).map((tip) => (
                          <li key={tip}>{tip}</li>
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

        <section
          id="delivery-check"
          className="rounded-2xl bg-white border border-[#E4E0D5] p-5 sm:p-8 space-y-6"
        >
          <div className="space-y-2 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
              LOCAL DELIVERY &amp; STORE PICKUP · KENGERI &amp; MALLATHALLI
            </p>
            <h2 className="font-display text-3xl font-bold text-[#151515]">
              Is contact lens delivery available in my area?
            </h2>
            <p className="text-sm text-[#52524E] leading-relaxed">
              Local delivery covers nearby neighbourhoods around SPEXSY Kengeri (560060) and SPEXSY Mallathalli (560056), subject to branch confirmation and stock availability. Check your straight-line distance below—addresses within 5 km show initial eligibility, 5–6 km requires phone or WhatsApp confirmation, and checkout applies the active store delivery radius (default 4 km, with special delivery approval for extended requests). Free store pickup is available at both branches.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <button
              type="button"
              className="bg-[#3448F5] hover:bg-[#2334D6] text-white rounded-xl px-5 py-3.5 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
              onClick={handleUseCurrentLocation}
            >
              Use My Location
            </button>
            <Link
              to="/book?service=contact-lens-consultation"
              className="px-5 py-3.5 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-xs sm:text-sm font-bold text-[#151515]"
            >
              Book Contact Lens Fitting
            </Link>
          </div>
          <label htmlFor="cl-landmark-select" className="block text-sm font-semibold text-[#151515]">
            Or choose a nearby landmark for an estimate
            <select
              id="cl-landmark-select"
              name="landmark"
              className="block w-full max-w-lg border border-[#E4E0D5] rounded-xl p-3 mt-2 bg-[#F8F6EF] text-sm font-normal"
              value={point}
              onChange={(e) => {
                const value = e.target.value;
                if (!value) return;
                setPoint(value);
                const [name, lat, lng] = points[Number(value)];
                track('delivery_area_check');
                checkPoint(lat, lng, name);
              }}
            >
              <option disabled value="">
                Select a starting point
              </option>
              {points.map(([name], i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p role="status" className="text-sm font-medium text-[#151515]">
            {geoMessage} {eligibility.nearestStoreName} {eligibility.message}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#F2EFE7] text-xs text-[#52524E]">
            <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-1.5">
              <h3 className="font-display text-sm font-bold text-[#151515]">Prescription &amp; fitting check</h3>
              <p className="leading-relaxed">
                Powered daily, bi-weekly, monthly, toric (astigmatism), multifocal, and coloured lenses require valid prescription or optometrist verification before dispatch or pickup.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-1.5">
              <h3 className="font-display text-sm font-bold text-[#151515]">Availability &amp; enquiry process</h3>
              <p className="leading-relaxed">
                Call or WhatsApp your nearest SPEXSY branch to verify lens power and pack availability, or sign in to submit an order for store review and status tracking.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-1.5">
              <h3 className="font-display text-sm font-bold text-[#151515]">Pickup in Kengeri or Mallathalli</h3>
              <p className="leading-relaxed">
                Prefer to collect in person? Choose store pickup at{' '}
                <Link to="/stores/bengaluru-kengeri" className="underline font-semibold text-[#151515]">
                  SPEXSY Kengeri
                </Link>{' '}
                or{' '}
                <Link to="/stores/bengaluru-mallathalli" className="underline font-semibold text-[#151515]">
                  SPEXSY Mallathalli
                </Link>{' '}
                once confirmed ready.
              </p>
            </div>
          </div>
          <StoreLinks />
        </section>

        {/* Request Contact Lenses Form + Active Requests Tracker */}
        <section id="request-lenses" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Cols: Request Form */}
          <div className="lg:col-span-7 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3448F5] font-semibold">
                CONTACT LENS REQUEST PREVIEW
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Request Contact Lenses
              </h2>
              <p className="mt-1 text-xs text-[#52524E]">
                Use WhatsApp or call to enquire. The form below is a preview only. Please use sample
                details and leave prescription files out.
              </p>
            </div>

            <StoreLinks id={submittedRequest?.storeId || pickupStoreId} />
            {submittedRequest ? (
              <div className="p-6 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-mono text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  PREVIEW ONLY · {submittedRequest.referenceCode}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#151515]">
                  {submittedRequest.categoryName} Enquiry Preview Saved
                </h3>
                <p className="text-sm text-[#52524E] leading-relaxed">
                  <strong>{submittedRequest.optionLabel}</strong> (Qty: {submittedRequest.quantityBoxes})
                  selected for <strong>{submittedRequest.storeName}</strong> for{' '}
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
                    <span className="block text-xs font-bold mb-1.5">1. Contact Lens Category *</span>
                    <SwipeTabs label="lens category" items={activeCategories.map(c=>c.name)} index={activeCategories.indexOf(selectedCategory)} select={i=>setSelectedCategoryId(activeCategories[i].id)}/>
                  </div>

                  <div>
                    <label htmlFor="cl-quantity" className="block text-xs font-bold mb-1.5">
                      2. Quantity (Boxes / Packs) *
                    </label>
                    <input
                      id="cl-quantity"
                      name="quantityBoxes"
                      type="number"
                      required
                      min={1}
                      max={12}
                      value={quantityBoxes}
                      onChange={(e) => setQuantityBoxes(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="cl-option" className="block text-xs font-bold mb-1.5">3. Lens Option / Pack *</label>
                    <select
                      id="cl-option"
                      name="optionLabel"
                      required
                      value={selectedOption}
                      onChange={(e) => setSelectedOption(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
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
                  <label htmlFor="cl-rx-details" className="text-xs font-bold text-[#151515] inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-[#3448F5]" />
                    4. Prescription Details (Required for Powered Lenses)
                  </label>
                  <input
                    id="cl-rx-details"
                    name="prescriptionDetails"
                    type="text"
                    value={prescriptionDetails}
                    onChange={(e) => setPrescriptionDetails(e.target.value)}
                    placeholder="e.g., Right Eye (OD): -2.25 SPH · Left Eye (OS): -2.00 SPH · BC 8.6 (or Plano)"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                  />
                  <label htmlFor="cl-rx-file" className="flex items-center justify-between gap-2 text-xs font-semibold cursor-pointer">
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
                      id="cl-rx-file"
                      name="prescriptionFile"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={(e) => handlePrescriptionUpload(e.target.files?.[0])}
                    />
                  </label>
                  {rxError && <p className="text-xs font-semibold text-red-600">{rxError}</p>}
                </div>

                {/* Step 3: Fulfilment Option A (Local Delivery) vs Option B (Collect From Store) */}
                <div className="space-y-3">
                  <p className="text-xs font-bold text-[#151515]">5. Choose Fulfilment Option *</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      aria-pressed={fulfilmentMode === 'local_delivery'}
                      onClick={() => {
                        setFulfilmentMode('local_delivery');
                        if (!eligibility.eligible) scrollToSection('delivery-check');
                      }}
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
                          fulfilmentMode === 'local_delivery' ? 'text-[#F8F6EF]/75' : 'text-[#52524E]'
                        }`}
                      >
                        Check your location first
                      </p>
                    </button>

                    <button
                      type="button"
                      aria-pressed={fulfilmentMode === 'store_pickup'}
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
                          fulfilmentMode === 'store_pickup' ? 'text-[#F8F6EF]/75' : 'text-[#52524E]'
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
                          Estimated delivery area for {eligibility.nearestStoreName} (
                          {eligibility.distanceKm.toFixed(2)} km)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="sm:col-span-2">
                            <label htmlFor="cl-address" className="sr-only">
                              Street Address or Landmark *
                            </label>
                            <input
                              id="cl-address"
                              name="addressLine"
                              type="text"
                              autoComplete="street-address"
                              required
                              value={addressLine}
                              onChange={(e) => setAddressLine(e.target.value)}
                              placeholder="House / Flat No., Street, Landmark *"
                              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                            />
                          </div>
                          <div>
                            <label htmlFor="cl-locality" className="sr-only">
                              Locality
                            </label>
                            <input
                              id="cl-locality"
                              type="text"
                              value={locality}
                              onChange={(e) => setLocality(e.target.value)}
                              placeholder="Locality"
                              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                            />
                          </div>
                          <div>
                            <label htmlFor="cl-pincode" className="sr-only">
                              PIN Code
                            </label>
                            <input
                              id="cl-pincode"
                              name="pincode"
                              type="text"
                              inputMode="numeric"
                              autoComplete="postal-code"
                              maxLength={6}
                              value={pincode}
                              onChange={(e) => setPincode(e.target.value)}
                              placeholder="PIN Code"
                              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#E4E0D5] rounded-xl"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label htmlFor="cl-instructions" className="sr-only">
                              Delivery instructions
                            </label>
                            <input
                              id="cl-instructions"
                              type="text"
                              value={deliveryInstructions}
                              onChange={(e) => setDeliveryInstructions(e.target.value)}
                              placeholder="Delivery instructions (optional, e.g., call at gate)"
                              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-[#FFF5F0] border border-[#FF794A] space-y-2.5 text-xs">
                        <p className="font-bold text-[#151515]">{eligibility.message}</p>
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
                      <label htmlFor="cl-pickup-store" className="block text-xs font-bold text-[#151515]">
                        Select Preferred SPEXSY Pickup Studio
                      </label>
                      <select
                        id="cl-pickup-store"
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
                        Once staff marks your request <strong>Ready for Pickup</strong>, present your
                        request reference code at the front desk.
                      </p>
                    </div>
                  )}
                </div>

                {/* Step 4: Contact Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cl-name" className="block text-xs font-bold mb-1.5">Your Name *</label>
                    <input
                      id="cl-name"
                      name="customerName"
                      type="text"
                      required
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                  <div>
                    <label htmlFor="cl-mob" className="block text-xs font-bold mb-1.5">Mobile Number *</label>
                    <input
                      id="cl-mob"
                      name="mobileNumber"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cl-email" className="block text-xs font-bold mb-1.5">Email (Optional)</label>
                    <input
                      id="cl-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#3448F5]/8 text-xs text-[#151515]">
                  <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                  <p>
                    <strong>Optical Verification Notice:</strong> Powered contact lenses require valid
                    prescription verification by SPEXSY studio staff before delivery or pickup
                    preparation.
                  </p>
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={fulfilmentMode === 'local_delivery' && !eligibility.eligible}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] disabled:opacity-45 text-[#151515] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Save Contact Lens Enquiry Preview
                </button>
              </form>
            )}
          </div>

          {/* Right 5 Cols: Active Contact Lens Fulfilment Tracker */}
          <div className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#3448F5] font-semibold">
                REQUEST TRACKING · STAFF VERIFIED
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                Recent Contact Lens Requests
              </h3>
              <p className="mt-1 text-xs text-[#52524E]">
                Requests follow an in-studio verification workflow (Submitted → Reviewed → Confirmed → Preparing → Ready for Pickup / Delivery) coordinated directly by Kengeri or Mallathalli staff.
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
                      <p className="font-mono text-xs font-bold text-[#3448F5]">{req.referenceCode}</p>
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
                    <span>Rx: {req.prescriptionVerified ? 'Verified' : 'Pending Check'}</span>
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

        <ContactLensCatalogSection />
      </div>
    </div>
  );
}
