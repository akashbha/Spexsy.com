import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileUp,
  Info,
  Loader2,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from 'lucide-react';
import type { CustomerPrescription } from '../../shared/contracts/care';
import type {
  ContactLensCategory,
  ContactLensProduct,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';
import type {
  SpecialDeliveryRequest,
  StoreDeliveryConfig,
} from '../../shared/contracts/delivery';
import type { ContactLensOrder } from '../../shared/contracts/orders';
import { ContactLensCatalogSection } from '../components/ContactLensCatalogSection';
import {
  ContactLensFaqSection,
  ContactLensTypeGuide,
  LensCareGuidanceSection,
} from '../components/contactLenses/ContactLensGuideAndFaq';
import { DeliveryCheckerSection } from '../components/contactLenses/DeliveryCheckerSection';
import { EmptyState } from '../components/EmptyState';
import { ResilientImage } from '../components/ResilientImage';
import { usePlatform } from '../context/PlatformContext';
import { useSpexsy } from '../context/SpexsyContext';
import { CONTACT_LENS_MEDIA } from '../data/contactLensData';
import { track } from '../seo/analytics';
import { careApi } from '../services/careApi';
import { contactLensApi } from '../services/contactLensApi';
import { deliveryApi } from '../services/deliveryApi';
import { orderApi } from '../services/orderApi';
import { prescriptionAdapter } from '../services/spexsyPlatformAdapter';
import type { ContactLensFulfilmentMode, ContactLensRequest } from '../types/platform';
import type { ReconciledDeliveryCheck } from '../utils/contactLensDelivery';

export function ContactLensesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const { studios, customer, authStatus, setBookingPrefill } = useSpexsy();
  const { contactLensRequests, submitContactLensRequest } = usePlatform();
  const isAuthenticated = authStatus === 'authenticated';

  // Live backend catalog & store configs
  const [liveCategories, setLiveCategories] = useState<ContactLensCategory[]>([]);
  const [liveProducts, setLiveProducts] = useState<ContactLensProduct[]>([]);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('');
  const [catalogScheduleFilter, setCatalogScheduleFilter] = useState<'' | ReplacementSchedule>('');
  const [catalogTypeFilter, setCatalogTypeFilter] = useState<'' | ContactLensType>('');

  const [storeConfigs, setStoreConfigs] = useState<StoreDeliveryConfig[]>([]);
  const [storesLoading, setStoresLoading] = useState<boolean>(true);
  const [storesError, setStoresError] = useState<string | null>(null);

  // Selected product / SKU from query (?product=&sku=&eye=) or catalog click
  const [selectedCatalogProduct, setSelectedCatalogProduct] = useState<ContactLensProduct | null>(
    null
  );
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [selectedEye, setSelectedEye] = useState<'both' | 'left' | 'right'>('both');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [quantityBoxes, setQuantityBoxes] = useState<number>(1);

  // Delivery vs pickup state
  const [lastDeliveryCheck, setLastDeliveryCheck] = useState<ReconciledDeliveryCheck | null>(null);
  const [fulfilmentMode, setFulfilmentMode] = useState<ContactLensFulfilmentMode>(() =>
    searchParams.get('mode') === 'pickup' ? 'store_pickup' : 'store_pickup'
  );
  const [pickupStoreId, setPickupStoreId] = useState<'kengeri' | 'mallathalli'>(() =>
    customer.preferredStoreId === 'spexsy-mallathalli' ? 'mallathalli' : 'kengeri'
  );
  const [addressLine, setAddressLine] = useState('');
  const [locality, setLocality] = useState('');
  const [pincode, setPincode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  // Special Delivery backend submission state
  const [specialRequestMode, setSpecialRequestMode] = useState(false);
  const [specialSubmitting, setSpecialSubmitting] = useState(false);
  const [specialDeliverySuccess, setSpecialDeliverySuccess] =
    useState<SpecialDeliveryRequest | null>(null);
  const [specialDeliveryError, setSpecialDeliveryError] = useState<string | null>(null);

  // Prescription structured input & local file validation (NEVER persisted in local/sessionStorage)
  const [prescriptionNotes, setPrescriptionNotes] = useState('');
  const [showStructuredRx, setShowStructuredRx] = useState(false);
  const [odSphere, setOdSphere] = useState('');
  const [odCylinder, setOdCylinder] = useState('');
  const [odAxis, setOdAxis] = useState('');
  const [odAdd, setOdAdd] = useState('');
  const [osSphere, setOsSphere] = useState('');
  const [osCylinder, setOsCylinder] = useState('');
  const [osAxis, setOsAxis] = useState('');
  const [osAdd, setOsAdd] = useState('');
  const [practitionerName, setPractitionerName] = useState('');
  const [prescribedDate, setPrescribedDate] = useState('');
  const [rxUploadProgress, setRxUploadProgress] = useState<number>(0);
  const [rxSaving, setRxSaving] = useState(false);
  const [rxSaveError, setRxSaveError] = useState<string | null>(null);
  const [savedBackendRx, setSavedBackendRx] = useState<CustomerPrescription | null>(null);

  const [checkedFileInfo, setCheckedFileInfo] = useState<{
    name: string;
    sizeKb: number;
  } | null>(null);
  const [rxFileError, setRxFileError] = useState<string | null>(null);

  // Contact form state
  const [customerName, setCustomerName] = useState(customer.name || '');
  const [mobileNumber, setMobileNumber] = useState(customer.mobileNumber || '');
  const [email, setEmail] = useState(customer.email || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const submittingLockRef = useRef(false);
  const [submittedRequest, setSubmittedRequest] = useState<ContactLensRequest | null>(null);

  // Authenticated tracking history
  const [backendOrders, setBackendOrders] = useState<ContactLensOrder[]>([]);
  const [backendSpecialRequests, setBackendSpecialRequests] = useState<SpecialDeliveryRequest[]>([]);
  const [backendPrescriptions, setBackendPrescriptions] = useState<CustomerPrescription[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadStoreConfigs = useCallback(async () => {
    setStoresLoading(true);
    setStoresError(null);
    try {
      const res = await deliveryApi.listPublicStores();
      setStoreConfigs(res.stores);
    } catch (err) {
      setStoresError(
        err instanceof Error ? err.message : 'Could not fetch Bengaluru branch delivery configs.'
      );
    } finally {
      setStoresLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStoreConfigs();
    void Promise.all([
      contactLensApi.listCategories().catch(() => ({ categories: [] as ContactLensCategory[] })),
      contactLensApi.listProducts({ sort: 'featured' }).catch(() => ({
        items: [] as ContactLensProduct[],
      })),
    ]).then(([catRes, prodRes]) => {
      setLiveCategories(catRes.categories);
      setLiveProducts(prodRes.items);
      if (catRes.categories.length > 0) {
        setSelectedCategoryId((prev) => prev || catRes.categories[0].id);
      }
    });
  }, [loadStoreConfigs]);

  // Load authenticated history & clear sensitive Rx state on sign-out
  useEffect(() => {
    if (!isAuthenticated) {
      setBackendOrders([]);
      setBackendSpecialRequests([]);
      setBackendPrescriptions([]);
      setSavedBackendRx(null);
      setPrescriptionNotes('');
      setOdSphere('');
      setOdCylinder('');
      setOdAxis('');
      setOdAdd('');
      setOsSphere('');
      setOsCylinder('');
      setOsAxis('');
      setOsAdd('');
      setPractitionerName('');
      setPrescribedDate('');
      setCheckedFileInfo(null);
      return;
    }

    setCustomerName((prev) => prev || customer.name || '');
    setMobileNumber((prev) => prev || customer.mobileNumber || '');
    setEmail((prev) => prev || customer.email || '');

    let active = true;
    setHistoryLoading(true);
    Promise.allSettled([
      orderApi.listCustomerOrders(),
      deliveryApi.listMySpecialRequests(),
      careApi.listPrescriptions(),
    ])
      .then(([ordRes, specRes, rxRes]) => {
        if (!active) return;
        if (ordRes.status === 'fulfilled') setBackendOrders(ordRes.value.orders);
        if (specRes.status === 'fulfilled') setBackendSpecialRequests(specRes.value.requests);
        if (rxRes.status === 'fulfilled') setBackendPrescriptions(rxRes.value.prescriptions);
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customer.email, customer.mobileNumber, customer.name, isAuthenticated]);

  // Handle query params: ?product=&sku=&eye=, ?mode=pickup, ?category=, and URL hashes
  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'pickup') {
      setFulfilmentMode('store_pickup');
      setSpecialRequestMode(false);
    }

    const catParam = searchParams.get('category');
    if (catParam) {
      setCatalogCategoryFilter(catParam);
      setSelectedCategoryId(catParam);
    }

    const prodSlug = searchParams.get('product');
    const skuParam = searchParams.get('sku') || '';
    const eyeParam = searchParams.get('eye');
    if (eyeParam === 'left' || eyeParam === 'right' || eyeParam === 'both') {
      setSelectedEye(eyeParam);
    }

    if (prodSlug) {
      let active = true;
      contactLensApi
        .getProductBySlug(prodSlug)
        .then(({ product }) => {
          if (!active) return;
          setSelectedCatalogProduct(product);
          setSelectedCategoryId(product.categoryId);
          const matchedVar =
            product.variants.find((v) => v.sku === skuParam) ?? product.variants[0];
          setSelectedSku(matchedVar?.sku || skuParam);
        })
        .catch(() => {
          // Product slug missing or unavailable; fall back cleanly without faking product
        });
      return () => {
        active = false;
      };
    }
  }, [searchParams]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace(/^#/, '');
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const activeCategoryObj = useMemo(
    () => liveCategories.find((c) => c.id === selectedCategoryId) ?? liveCategories[0],
    [liveCategories, selectedCategoryId]
  );

  const productsInSelectedCategory = useMemo(() => {
    if (!selectedCategoryId) return liveProducts;
    return liveProducts.filter(
      (p) => p.categoryId === selectedCategoryId || p.categoryIds.includes(selectedCategoryId)
    );
  }, [liveProducts, selectedCategoryId]);

  const activeProduct = useMemo(() => {
    if (
      selectedCatalogProduct &&
      (!selectedCategoryId ||
        selectedCatalogProduct.categoryId === selectedCategoryId ||
        selectedCatalogProduct.categoryIds.includes(selectedCategoryId))
    ) {
      return selectedCatalogProduct;
    }
    return productsInSelectedCategory[0] ?? null;
  }, [productsInSelectedCategory, selectedCatalogProduct, selectedCategoryId]);

  const activeVariant = useMemo(() => {
    if (!activeProduct) return null;
    return (
      activeProduct.variants.find((v) => v.sku === selectedSku) ?? activeProduct.variants[0] ?? null
    );
  }, [activeProduct, selectedSku]);

  const handleSelectProductForRequest = (product: ContactLensProduct) => {
    setSelectedCatalogProduct(product);
    setSelectedCategoryId(product.categoryId);
    setSelectedSku(product.variants[0]?.sku || '');
    setSubmittedRequest(null);
    const next = new URLSearchParams(searchParams);
    next.set('product', product.slug);
    if (product.variants[0]?.sku) next.set('sku', product.variants[0].sku);
    setSearchParams(next, { replace: true });
    scrollToSection('request-lenses');
  };

  // Client-side file check only (honest: no HTTP prescription file upload endpoint exists yet)
  const handleFileCandidate = (file?: File) => {
    setRxFileError(null);
    if (!file) return;
    const validation = prescriptionAdapter.validateFile(file);
    if (!validation.valid) {
      setCheckedFileInfo(null);
      setRxFileError(validation.error || 'Unsupported file.');
      return;
    }
    setCheckedFileInfo({
      name: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
    });
  };

  // Save structured optical prescription directly via careApi.createPrescription
  const handleSaveStructuredRx = async () => {
    if (rxSaving) return;
    setRxSaveError(null);

    if (!isAuthenticated) {
      setRxSaveError('Sign in to your SPEXSY account to save your prescription on the server.');
      return;
    }

    const hasAnyValue =
      odSphere.trim() || osSphere.trim() || odCylinder.trim() || osCylinder.trim();
    if (!hasAnyValue) {
      setRxSaveError('Enter at least Right Eye (OD) or Left Eye (OS) sphere power before saving.');
      return;
    }

    const validateAxis = (cyl: string, axis: string, eye: string) => {
      if (cyl.trim() && axis.trim()) {
        const num = Number(axis.trim());
        if (!Number.isInteger(num) || num < 1 || num > 180) {
          return `${eye} Axis must be an integer between 1 and 180.`;
        }
      }
      return null;
    };

    const axisErr =
      validateAxis(odCylinder, odAxis, 'Right Eye (OD)') ||
      validateAxis(osCylinder, osAxis, 'Left Eye (OS)');
    if (axisErr) {
      setRxSaveError(axisErr);
      return;
    }

    setRxSaving(true);
    setRxUploadProgress(25);
    try {
      const progressTimer = window.setTimeout(() => setRxUploadProgress(65), 150);
      const { prescription } = await careApi.createPrescription({
        odSphere: odSphere.trim() || undefined,
        odCylinder: odCylinder.trim() || undefined,
        odAxis: odAxis.trim() || undefined,
        odAdd: odAdd.trim() || undefined,
        osSphere: osSphere.trim() || undefined,
        osCylinder: osCylinder.trim() || undefined,
        osAxis: osAxis.trim() || undefined,
        osAdd: osAdd.trim() || undefined,
        practitionerName: practitionerName.trim() || undefined,
        prescribedDate: prescribedDate.trim() || undefined,
      });
      window.clearTimeout(progressTimer);
      setRxUploadProgress(100);
      setSavedBackendRx(prescription);
      setBackendPrescriptions((prev) => [prescription, ...prev]);
    } catch (err) {
      setRxUploadProgress(0);
      setRxSaveError(
        err instanceof Error ? err.message : 'Unable to save prescription right now. Please retry.'
      );
    } finally {
      setRxSaving(false);
    }
  };

  const handleSpecialDeliverySubmit = async () => {
    if (specialSubmitting) return;
    setSpecialDeliveryError(null);

    if (!isAuthenticated) {
      setSpecialDeliveryError(
        'Please sign in to submit an Extended Special Delivery Request for staff review.'
      );
      return;
    }

    const fullAddress = [addressLine.trim(), locality.trim(), pincode.trim()]
      .filter(Boolean)
      .join(', ');
    if (addressLine.trim().length < 5) {
      setSpecialDeliveryError('Enter your complete house/flat number and street address above.');
      return;
    }

    setSpecialSubmitting(true);
    try {
      const { request } = await deliveryApi.createSpecialRequest({
        deliveryAddress: fullAddress,
        latitude: lastDeliveryCheck?.latitude,
        longitude: lastDeliveryCheck?.longitude,
        preferredStoreId: pickupStoreId,
        notes: activeProduct
          ? `Interested in ${activeProduct.name} (${activeVariant?.sku ?? activeProduct.packSize}) × ${quantityBoxes}`
          : undefined,
      });
      setSpecialDeliverySuccess(request);
      setBackendSpecialRequests((prev) => [request, ...prev]);
    } catch (err) {
      setSpecialDeliveryError(
        err instanceof Error ? err.message : 'Failed to submit Special Delivery request.'
      );
    } finally {
      setSpecialSubmitting(false);
    }
  };

  const handleSubmitRequest = (e: FormEvent) => {
    e.preventDefault();
    if (submittingLockRef.current || submittingRequest) return;

    setFormError(null);
    const trimmedName = customerName.trim();
    const digits = mobileNumber.replace(/\D/g, '');
    if (trimmedName.length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    const isEligibleDelivery =
      fulfilmentMode === 'local_delivery' &&
      Boolean(lastDeliveryCheck?.result.eligibleForLocalDelivery);

    if (fulfilmentMode === 'local_delivery' && !isEligibleDelivery) {
      setFormError(
        'Please verify an eligible Bengaluru PIN or location in Section 4, submit a Special Delivery Request, or switch to Store Pickup.'
      );
      return;
    }

    if (isEligibleDelivery && addressLine.trim().length < 5) {
      setFormError('Please enter your complete street address or landmark for home delivery.');
      return;
    }

    submittingLockRef.current = true;
    setSubmittingRequest(true);
    try {
      const resolvedStoreKey: 'kengeri' | 'mallathalli' = isEligibleDelivery
        ? lastDeliveryCheck?.result.assignedStoreId ?? pickupStoreId
        : pickupStoreId;
      const legacyStudioId =
        resolvedStoreKey === 'mallathalli' ? 'spexsy-mallathalli' : 'spexsy-kengeri';
      const chosenStudio =
        studios.find((s) => s.id === legacyStudioId) ?? studios[0];
      const chosenBackendStore = storeConfigs.find((s) => s.storeId === resolvedStoreKey);

      const categoryLabel =
        activeCategoryObj?.name ?? activeProduct?.productType ?? 'Contact Lenses';
      const optionLabel = activeProduct
        ? `${activeProduct.name} (${activeVariant?.label ?? activeProduct.packSize})${
            activeProduct.productType !== 'solution' && activeProduct.productType !== 'accessory'
              ? ` · Eye: ${selectedEye.toUpperCase()}`
              : ''
          }`
        : `${categoryLabel} consultation enquiry`;

      // Strictly track event name only; NEVER send Rx details in analytics
      track('contact_lens_enquiry', true);

      const record = submitContactLensRequest({
        customerName: trimmedName,
        mobileNumber: mobileNumber.trim(),
        email: email.trim() || undefined,
        categoryId: activeCategoryObj?.id || 'cat-daily',
        categoryName: categoryLabel,
        optionLabel,
        quantityBoxes,
        prescriptionDetails: prescriptionNotes.trim() || undefined,
        prescriptionFileName: checkedFileInfo?.name,
        fulfilmentMode: isEligibleDelivery ? 'local_delivery' : 'store_pickup',
        storeId: chosenStudio?.id || legacyStudioId,
        storeName: chosenBackendStore?.storeName || chosenStudio?.name || 'SPEXSY Kengeri',
        deliveryAddress: isEligibleDelivery
          ? {
              addressLine: addressLine.trim(),
              locality: locality.trim() || lastDeliveryCheck?.locationLabel || 'Bengaluru',
              pincode:
                pincode.trim() ||
                lastDeliveryCheck?.pincode ||
                (resolvedStoreKey === 'mallathalli' ? '560056' : '560060'),
              instructions: deliveryInstructions.trim() || undefined,
              distanceKm: lastDeliveryCheck?.result.distanceKm ?? 0,
              coordinates: {
                lat: lastDeliveryCheck?.latitude ?? 0,
                lng: lastDeliveryCheck?.longitude ?? 0,
              },
            }
          : undefined,
      });
      setSubmittedRequest(record);
    } finally {
      submittingLockRef.current = false;
      setSubmittingRequest(false);
    }
  };

  const pickupOptions = useMemo(() => {
    if (storeConfigs.length > 0) {
      return storeConfigs.map((cfg) => ({
        storeId: cfg.storeId,
        storeName: cfg.storeName,
        address: cfg.address,
        hours: cfg.openingHours,
        phone: cfg.phone,
        pickupEnabled: cfg.pickupEnabled,
      }));
    }
    return studios.map((s) => ({
      storeId: (s.id === 'spexsy-mallathalli' ? 'mallathalli' : 'kengeri') as
        | 'kengeri'
        | 'mallathalli',
      storeName: s.name,
      address: s.addressText,
      hours: s.hoursText,
      phone: s.phoneText,
      pickupEnabled: true,
    }));
  }, [storeConfigs, studios]);

  const activeCatalogRequiresRx =
    !activeProduct ||
    (activeProduct.productType !== 'solution' && activeProduct.productType !== 'accessory');

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-24">
      {/* 1. Contact Lens Introduction */}
      <section className="bg-[#111111] text-[#F8F6EF] spx-section border-b border-[#F8F6EF]/10">
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#D7F542] font-semibold">
              SPEXSY CONTACT LENSES · BENGALURU HOME DELIVERY &amp; PICKUP
            </p>
            <h1 className="font-display text-[clamp(2.2rem,4.5vw,3.9rem)] font-bold tracking-tight leading-[1.03]">
              Contact Lens Home Delivery &amp; Studio Pickup
            </h1>
            <p className="text-sm sm:text-base text-[#F8F6EF]/80 max-w-xl leading-relaxed">
              Browse verified daily, bi-weekly, monthly, coloured, toric, and multifocal lenses
              plus care solutions from SPEXSY Kengeri (560060) and SPEXSY Mallathalli (560056).
              Check Bengaluru PIN coverage, share prescription details safely, or collect in store.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('catalog-browse')}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Package className="w-4 h-4" />
                Browse Contact Lenses
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('delivery-check')}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#D7F542]" />
                Check Delivery Area
              </button>
              <Link
                to="/cart"
                className="min-h-[44px] px-5 py-3 rounded-xl border border-white/20 hover:border-[#D7F542] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Open Cart
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-white/15">
              <ResilientImage
                src={CONTACT_LENS_MEDIA.hero}
                alt="Close-up optical photography of a clear SPEXSY contact lens"
                fallbackTitle="SPEXSY Contact Lenses"
                fallbackVariant="contact-lens"
                priority
                width={960}
                height={536}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="spx-shell mt-10 sm:mt-14 space-y-12 sm:space-y-16">
        {/* 2. Bengaluru Delivery Availability Checker */}
        <DeliveryCheckerSection
          stores={storeConfigs}
          storesLoading={storesLoading}
          storesError={storesError}
          onRetryStores={() => void loadStoreConfigs()}
          isAuthenticated={isAuthenticated}
          lastCheck={lastDeliveryCheck}
          onCheckComplete={(checked) => {
            setLastDeliveryCheck(checked);
            if (checked?.result.assignedStoreId) {
              setPickupStoreId(checked.result.assignedStoreId);
            }
            if (checked?.pincode) setPincode(checked.pincode);
            if (checked?.locationLabel) setLocality(checked.locationLabel);
          }}
          onChooseHomeDelivery={(storeId, pin, areaLabel) => {
            setPickupStoreId(storeId);
            setFulfilmentMode('local_delivery');
            setSpecialRequestMode(false);
            if (pin) setPincode(pin);
            if (areaLabel) setLocality(areaLabel);
            scrollToSection('request-lenses');
          }}
          onChooseStorePickup={(storeId) => {
            setPickupStoreId(storeId);
            setFulfilmentMode('store_pickup');
            setSpecialRequestMode(false);
            scrollToSection('request-lenses');
          }}
          onRequestSpecialDelivery={(storeId, pin, areaLabel) => {
            setPickupStoreId(storeId);
            setFulfilmentMode('local_delivery');
            setSpecialRequestMode(true);
            if (pin) setPincode(pin);
            if (areaLabel) setLocality(areaLabel);
            scrollToSection('request-lenses');
          }}
        />

        {/* 3. Product Categories & Schedule Guide */}
        <ContactLensTypeGuide
          liveCategories={liveCategories}
          onFilterCatalog={({ categoryId, schedule, lensType }) => {
            setCatalogCategoryFilter(categoryId ?? '');
            setCatalogScheduleFilter(schedule ?? '');
            setCatalogTypeFilter(lensType ?? '');
            if (categoryId) setSelectedCategoryId(categoryId);
          }}
        />

        {/* 4 & 5. Search, Filters & Published Product Catalogue */}
        <ContactLensCatalogSection
          selectedCategoryId={catalogCategoryFilter}
          onSelectedCategoryChange={(catId) => {
            setCatalogCategoryFilter(catId);
            if (catId) setSelectedCategoryId(catId);
          }}
          selectedSchedule={catalogScheduleFilter}
          onSelectedScheduleChange={setCatalogScheduleFilter}
          selectedLensType={catalogTypeFilter}
          onSelectedLensTypeChange={setCatalogTypeFilter}
          onSelectForRequest={handleSelectProductForRequest}
        />

        {/* 6. Prescription Assistance, Request & Order Tracking */}
        <section
          id="request-lenses"
          aria-label="Request Contact Lenses and Track Fulfilment"
          className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Left 7 Columns: Request / Fulfilment & Rx Workflow */}
          <div
            id="prescription-assistance"
            className="scroll-mt-24 lg:col-span-7 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-8 space-y-6"
          >
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3448F5] font-semibold">
                PRESCRIPTION ASSISTANCE &amp; STUDIO REQUEST
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Request Lenses or Order via Cart
              </h2>
              <p className="text-xs text-[#52524E] leading-relaxed">
                For instant cart checkout with stock reservation, open a product above and click{' '}
                <strong>Add to Cart</strong>. Need fitting help or submitting an enquiry? Configure
                your prescription &amp; Bengaluru fulfilment preference below.
              </p>
            </div>

            {activeProduct && (
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#3448F5] font-bold">
                    SELECTED CATALOG PRODUCT
                  </p>
                  <p className="font-display text-sm font-bold text-[#151515]">
                    {activeProduct.name} ·{' '}
                    ₹{Math.round(
                      (activeVariant?.sellingPricePaise ?? activeProduct.sellingPricePaise) / 100
                    ).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[#52524E]">
                    SKU: {activeVariant?.sku ?? 'Standard'} · {activeProduct.packSize}
                  </p>
                </div>
                <Link
                  to={`/contact-lenses/product/${activeProduct.slug}`}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Order Online via Cart
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {submittedRequest ? (
              <div
                role="status"
                className="p-6 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-4"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-mono text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  ENQUIRY RECEIVED · {submittedRequest.referenceCode}
                </div>
                <h3 className="font-display text-2xl font-bold text-[#151515]">
                  Contact Lens Enquiry Submitted
                </h3>
                <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">
                  Your request for <strong>{submittedRequest.optionLabel}</strong> (Qty:{' '}
                  {submittedRequest.quantityBoxes}) has been logged for{' '}
                  <strong>{submittedRequest.storeName}</strong> (
                  {submittedRequest.fulfilmentMode === 'local_delivery'
                    ? `Local Delivery · ${submittedRequest.deliveryAddress?.distanceKm ?? '—'} km`
                    : 'Free Store Pickup'}
                  ). This is a studio verification enquiry — our team confirms prescription and
                  stock availability before dispatch or pickup readiness.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSubmittedRequest(null)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] text-white text-xs font-bold cursor-pointer"
                  >
                    Submit Another Request
                  </button>
                  <Link
                    to="/account?tab=requests"
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center"
                  >
                    Track Requests in My Account
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitRequest} className="space-y-6">
                {/* Product, Category, Variant & Quantity */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cl-cat-select" className="block text-xs font-bold mb-1.5">
                      1. Verified Lens Category *
                    </label>
                    <select
                      id="cl-cat-select"
                      value={selectedCategoryId}
                      onChange={(e) => {
                        setSelectedCategoryId(e.target.value);
                        setSelectedCatalogProduct(null);
                        setSelectedSku('');
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                    >
                      {liveCategories.length === 0 ? (
                        <option value="">General Contact Lens Enquiry</option>
                      ) : (
                        liveCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cl-quantity" className="block text-xs font-bold mb-1.5">
                      2. Quantity (Packs / Boxes) *
                    </label>
                    <input
                      id="cl-quantity"
                      name="quantityBoxes"
                      type="number"
                      inputMode="numeric"
                      required
                      min={1}
                      max={12}
                      value={quantityBoxes}
                      onChange={(e) =>
                        setQuantityBoxes(Math.min(12, Math.max(1, Number(e.target.value) || 1)))
                      }
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                    />
                  </div>

                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="cl-product-select" className="block text-xs font-bold mb-1.5">
                        3. Published Product / Pack
                      </label>
                      <select
                        id="cl-product-select"
                        value={activeProduct?.slug ?? ''}
                        onChange={(e) => {
                          const found =
                            productsInSelectedCategory.find((p) => p.slug === e.target.value) ??
                            null;
                          setSelectedCatalogProduct(found);
                          setSelectedSku(found?.variants[0]?.sku || '');
                        }}
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                      >
                        {productsInSelectedCategory.length === 0 ? (
                          <option value="">No online pack in category — studio enquiry</option>
                        ) : (
                          productsInSelectedCategory.map((prod) => (
                            <option key={prod.id} value={prod.slug}>
                              {prod.name} ({prod.packSize}) · ₹
                              {Math.round(prod.sellingPricePaise / 100).toLocaleString('en-IN')}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    {activeCatalogRequiresRx && (
                      <div>
                        <label htmlFor="cl-eye-select" className="block text-xs font-bold mb-1.5">
                          Eye Selection
                        </label>
                        <select
                          id="cl-eye-select"
                          value={selectedEye}
                          onChange={(e) =>
                            setSelectedEye(e.target.value as 'both' | 'left' | 'right')
                          }
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                        >
                          <option value="both">Both Eyes (OD &amp; OS)</option>
                          <option value="right">Right Eye Only (OD)</option>
                          <option value="left">Left Eye Only (OS)</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                {/* SECTION 5: Fulfilment Choice */}
                <div className="space-y-3 pt-2 border-t border-[#F2EFE7]">
                  <p className="text-xs font-bold text-[#151515]">
                    4. Choose Fulfilment Method *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      aria-pressed={fulfilmentMode === 'local_delivery'}
                      onClick={() => setFulfilmentMode('local_delivery')}
                      className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                        fulfilmentMode === 'local_delivery'
                          ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                          : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                      }`}
                    >
                      <p className="inline-flex items-center gap-2 text-xs font-bold">
                        <Truck className="w-4 h-4 text-[#D7F542]" />
                        Home Delivery (Bengaluru)
                      </p>
                      <p
                        className={`text-[11px] mt-1 ${
                          fulfilmentMode === 'local_delivery'
                            ? 'text-[#F8F6EF]/75'
                            : 'text-[#52524E]'
                        }`}
                      >
                        {lastDeliveryCheck?.result.eligibleForLocalDelivery
                          ? `Eligible via ${lastDeliveryCheck.result.assignedStoreName}`
                          : 'Check PIN / area above or request extended delivery'}
                      </p>
                    </button>

                    <button
                      type="button"
                      aria-pressed={fulfilmentMode === 'store_pickup'}
                      onClick={() => {
                        setFulfilmentMode('store_pickup');
                        setSpecialRequestMode(false);
                      }}
                      className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                        fulfilmentMode === 'store_pickup'
                          ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                          : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                      }`}
                    >
                      <p className="inline-flex items-center gap-2 text-xs font-bold">
                        <Store className="w-4 h-4 text-[#D7F542]" />
                        Free Store Pickup
                      </p>
                      <p
                        className={`text-[11px] mt-1 ${
                          fulfilmentMode === 'store_pickup'
                            ? 'text-[#F8F6EF]/75'
                            : 'text-[#52524E]'
                        }`}
                      >
                        Collect at SPEXSY Kengeri or SPEXSY Mallathalli
                      </p>
                    </button>
                  </div>

                  {fulfilmentMode === 'local_delivery' ? (
                    <div className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
                      {!lastDeliveryCheck && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#151515] bg-white border border-[#E4E0D5] rounded-xl p-3">
                          <span>Check your PIN code or location first to confirm 4 km coverage.</span>
                          <button
                            type="button"
                            onClick={() => scrollToSection('delivery-check')}
                            className="px-3 py-1.5 rounded-lg bg-[#3448F5] text-white font-bold cursor-pointer"
                          >
                            Check Delivery Area
                          </button>
                        </div>
                      )}

                      {lastDeliveryCheck &&
                        !lastDeliveryCheck.result.eligibleForLocalDelivery && (
                          <div className="p-3.5 rounded-xl bg-[#FFF5F0] border border-[#FF794A] space-y-2 text-xs">
                            <p className="font-bold text-[#151515]">
                              {lastDeliveryCheck.result.reason}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setFulfilmentMode('store_pickup')}
                                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#151515] text-[#D7F542] font-bold cursor-pointer"
                              >
                                Switch to Store Pickup
                              </button>
                              <button
                                type="button"
                                onClick={() => setSpecialRequestMode(true)}
                                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#151515]/25 font-bold cursor-pointer"
                              >
                                Request Extended Delivery Review
                              </button>
                            </div>
                          </div>
                        )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label htmlFor="cl-address" className="block text-xs font-bold mb-1">
                            House / Flat No., Building &amp; Street *
                          </label>
                          <input
                            id="cl-address"
                            name="addressLine"
                            type="text"
                            autoComplete="street-address"
                            required={fulfilmentMode === 'local_delivery'}
                            value={addressLine}
                            onChange={(e) => setAddressLine(e.target.value)}
                            placeholder="e.g., #42, 2nd Cross, Hoysala Circle"
                            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                          />
                        </div>
                        <div>
                          <label htmlFor="cl-locality" className="block text-xs font-bold mb-1">
                            Locality / Landmark
                          </label>
                          <input
                            id="cl-locality"
                            type="text"
                            value={locality}
                            onChange={(e) => setLocality(e.target.value)}
                            placeholder="e.g., Kengeri Satellite Town"
                            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                          />
                        </div>
                        <div>
                          <label htmlFor="cl-pincode" className="block text-xs font-bold mb-1">
                            6-digit PIN Code
                          </label>
                          <input
                            id="cl-pincode"
                            name="pincode"
                            type="text"
                            inputMode="numeric"
                            autoComplete="postal-code"
                            maxLength={6}
                            value={pincode}
                            onChange={(e) =>
                              setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder="e.g., 560060"
                            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono bg-white border border-[#E4E0D5] rounded-xl"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="cl-instructions" className="block text-xs font-bold mb-1">
                            Delivery Instructions (Optional)
                          </label>
                          <input
                            id="cl-instructions"
                            type="text"
                            value={deliveryInstructions}
                            onChange={(e) => setDeliveryInstructions(e.target.value)}
                            placeholder="e.g., Call on arrival at main gate"
                            className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                          />
                        </div>
                      </div>

                      {specialRequestMode && (
                        <div className="pt-2 space-y-2 border-t border-[#E4E0D5]">
                          {specialDeliveryError && (
                            <p role="alert" className="text-xs font-semibold text-red-700">
                              {specialDeliveryError}
                            </p>
                          )}
                          {specialDeliverySuccess ? (
                            <p role="status" className="text-xs font-bold text-[#065F46]">
                              Special Delivery Request saved: {specialDeliverySuccess.reference} (
                              {specialDeliverySuccess.status})
                            </p>
                          ) : (
                            <button
                              type="button"
                              disabled={specialSubmitting}
                              onClick={() => void handleSpecialDeliverySubmit()}
                              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#3448F5] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                            >
                              {specialSubmitting
                                ? 'Sending Special Delivery Request...'
                                : 'Submit Extended Special Delivery Request'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {pickupOptions.map((store) => {
                        const selected = pickupStoreId === store.storeId;
                        return (
                          <button
                            key={store.storeId}
                            type="button"
                            disabled={!store.pickupEnabled}
                            aria-pressed={selected}
                            onClick={() => setPickupStoreId(store.storeId)}
                            className={`text-left p-4 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                              selected
                                ? 'bg-[#FAFAF6] border-[#151515] ring-1 ring-[#151515]'
                                : 'bg-[#F8F6EF] border-[#E4E0D5]'
                            }`}
                          >
                            <p className="font-display text-sm font-bold text-[#151515]">
                              {store.storeName}
                            </p>
                            <p className="text-xs text-[#52524E] mt-0.5">{store.address}</p>
                            <p className="text-[11px] font-mono text-[#52524E] mt-1">
                              {store.hours}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* SECTION 6: Prescription & Privacy-Safe Verification */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#151515] inline-flex items-center gap-1.5">
                        <Eye className="w-4 h-4 text-[#3448F5]" />
                        5. Prescription Verification (Required for Powered Lenses)
                      </p>
                      <p className="text-[11px] text-[#52524E] mt-0.5">
                        For your privacy, prescription numbers and files are never stored in browser
                        storage (localStorage or sessionStorage).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowStructuredRx((prev) => !prev)}
                      className="text-xs font-bold text-[#3448F5] underline cursor-pointer shrink-0"
                    >
                      {showStructuredRx ? 'Hide Optical Rx Form' : 'Enter & Save OD / OS Rx'}
                    </button>
                  </div>

                  <div>
                    <label htmlFor="cl-rx-details" className="block text-xs font-semibold mb-1">
                      Session Prescription Note (Optional)
                    </label>
                    <input
                      id="cl-rx-details"
                      name="prescriptionDetails"
                      type="text"
                      value={prescriptionNotes}
                      onChange={(e) => setPrescriptionNotes(e.target.value)}
                      placeholder="e.g., OD: -2.00 SPH · OS: -1.75 SPH · BC 8.6 (or Plano)"
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                    />
                  </div>

                  {showStructuredRx && (
                    <div className="p-4 rounded-xl bg-white border border-[#E4E0D5] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#151515]">
                          Structured Optical Power Entry (Saves to Backend Profile)
                        </p>
                        {!isAuthenticated && (
                          <Link
                            to="/account?redirect=/contact-lenses"
                            className="text-[11px] font-bold text-[#3448F5] underline"
                          >
                            Sign in to save Rx
                          </Link>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <input
                          type="text"
                          aria-label="OD Sphere"
                          placeholder="OD SPH (e.g. -2.00)"
                          value={odSphere}
                          onChange={(e) => setOdSphere(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          aria-label="OD Cylinder"
                          placeholder="OD CYL (optional)"
                          value={odCylinder}
                          onChange={(e) => setOdCylinder(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label="OD Axis"
                          placeholder="OD Axis (1–180)"
                          value={odAxis}
                          onChange={(e) => setOdAxis(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          aria-label="OD Add"
                          placeholder="OD ADD (optional)"
                          value={odAdd}
                          onChange={(e) => setOdAdd(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          aria-label="OS Sphere"
                          placeholder="OS SPH (e.g. -1.75)"
                          value={osSphere}
                          onChange={(e) => setOsSphere(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          aria-label="OS Cylinder"
                          placeholder="OS CYL (optional)"
                          value={osCylinder}
                          onChange={(e) => setOsCylinder(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label="OS Axis"
                          placeholder="OS Axis (1–180)"
                          value={osAxis}
                          onChange={(e) => setOsAxis(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="text"
                          aria-label="OS Add"
                          placeholder="OS ADD (optional)"
                          value={osAdd}
                          onChange={(e) => setOsAdd(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <input
                          type="text"
                          aria-label="Prescribing optometrist or clinic"
                          placeholder="Optometrist / Clinic Name (optional)"
                          value={practitionerName}
                          onChange={(e) => setPractitionerName(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                        <input
                          type="date"
                          aria-label="Prescribed date"
                          value={prescribedDate}
                          onChange={(e) => setPrescribedDate(e.target.value)}
                          className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]"
                        />
                      </div>

                      {rxUploadProgress > 0 && rxUploadProgress < 100 && (
                        <div className="w-full h-1.5 rounded-full bg-[#F2EFE7] overflow-hidden">
                          <div
                            className="h-full bg-[#3448F5] transition-all duration-150"
                            style={{ width: `${rxUploadProgress}%` }}
                          />
                        </div>
                      )}

                      {rxSaveError && (
                        <p role="alert" className="text-xs font-semibold text-red-700">
                          {rxSaveError}
                        </p>
                      )}

                      {savedBackendRx ? (
                        <div
                          role="status"
                          className="p-3 rounded-lg bg-[#D7F542]/30 border border-[#151515]/20 text-xs text-[#151515]"
                        >
                          Saved to your SPEXSY profile (ID: {savedBackendRx.id} · Status:{' '}
                          <strong>{savedBackendRx.status}</strong>).
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={rxSaving}
                          onClick={() => void handleSaveStructuredRx()}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          {rxSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          {rxSaving ? 'Saving Rx...' : 'Save Rx to Account'}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Honest File Check (JPG, PNG, WebP, PDF · <= 10 MB) */}
                  <div className="p-3.5 rounded-xl bg-white border border-[#E4E0D5] space-y-2">
                    <label
                      htmlFor="cl-rx-file"
                      className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 text-[#52524E]">
                        <FileUp className="w-4 h-4 text-[#3448F5] shrink-0" />
                        {checkedFileInfo
                          ? `File validated (${checkedFileInfo.name} · ${checkedFileInfo.sizeKb} KB)`
                          : 'Validate prescription document (JPG, PNG, WebP, PDF · max 10 MB)'}
                      </span>
                      <span className="px-3 py-1.5 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] text-[#151515] font-bold">
                        Select File
                      </span>
                      <input
                        id="cl-rx-file"
                        name="prescriptionFile"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        onChange={(e) => handleFileCandidate(e.target.files?.[0])}
                      />
                    </label>
                    {rxFileError && (
                      <p role="alert" className="text-xs font-semibold text-red-700">
                        {rxFileError}
                      </p>
                    )}
                    <p className="text-[11px] text-[#52524E]">
                      Online binary prescription file upload is not yet enabled on the web API. Use
                      the structured Rx form above if signed in, or share your copy at Kengeri /
                      Mallathalli studio verification before dispatch.
                    </p>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cl-name" className="block text-xs font-bold mb-1.5">
                      Your Full Name *
                    </label>
                    <input
                      id="cl-name"
                      name="customerName"
                      type="text"
                      required
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                  <div>
                    <label htmlFor="cl-mob" className="block text-xs font-bold mb-1.5">
                      10-Digit Mobile Number *
                    </label>
                    <input
                      id="cl-mob"
                      name="mobileNumber"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="cl-email" className="block text-xs font-bold mb-1.5">
                      Email (Optional)
                    </label>
                    <input
                      id="cl-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#3448F5]/8 text-xs text-[#151515]">
                  <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                  <p>
                    <strong>Optical Compliance Notice:</strong> Contact lenses require an
                    appropriate prescription and fitting check. Submitting this form creates a studio
                    verification enquiry rather than an instant purchase order.
                  </p>
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3"
                  >
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingRequest}
                  className="w-full min-h-[48px] py-3.5 px-5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] disabled:opacity-50 text-[#151515] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submittingRequest ? 'Submitting Request...' : 'Request Contact Lenses'}
                </button>
              </form>
            )}
          </div>

          {/* Right 5 Columns: Live Account Tracking & Studio Requests */}
          <div className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#3448F5] font-semibold">
                TRACK ORDERS, REQUESTS &amp; RX
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                Your Contact Lens Activity
              </h3>
              <p className="mt-1 text-xs text-[#52524E]">
                {isAuthenticated
                  ? 'Live persisted contact lens orders, special delivery approvals, and prescription verification status.'
                  : 'Sign in to view persisted orders and saved prescriptions, or review enquiries submitted in this browser session.'}
              </p>
            </div>

            {historyLoading ? (
              <div
                role="status"
                className="p-6 rounded-xl bg-[#F8F6EF] flex items-center justify-center gap-2 text-xs text-[#52524E]"
              >
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading account activity...
              </div>
            ) : (
              <div className="space-y-4">
                {backendOrders.slice(0, 3).map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#3448F5]">{ord.reference}</span>
                      <span className="px-2 py-0.5 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                        {ord.orderStatus}
                      </span>
                    </div>
                    <p className="font-semibold text-[#151515]">
                      ₹{Math.round(ord.totalPayablePaise / 100).toLocaleString('en-IN')} ·{' '}
                      {ord.fulfilmentMethod.replace(/_/g, ' ')}
                    </p>
                  </div>
                ))}

                {backendSpecialRequests.slice(0, 2).map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#3448F5]">{req.reference}</span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E4E0D5] font-mono text-[10px] font-bold">
                        SPECIAL DELIVERY · {req.status}
                      </span>
                    </div>
                    <p className="text-[#52524E]">{req.deliveryAddress}</p>
                  </div>
                ))}

                {backendPrescriptions.slice(0, 2).map((rx) => (
                  <div
                    key={rx.id}
                    className="p-3.5 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#151515]">Saved Rx</p>
                      <p className="text-[11px] text-[#52524E]">
                        {new Date(rx.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E4E0D5] font-mono text-[10px] font-bold">
                      {rx.status}
                    </span>
                  </div>
                ))}

                {contactLensRequests.slice(0, 2).map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#3448F5]">
                          {req.referenceCode}
                        </p>
                        <p className="text-sm font-bold text-[#151515]">
                          {req.categoryName} · {req.quantityBoxes} Pack(s)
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
                          ? `Delivery (${req.deliveryAddress?.distanceKm ?? '—'} km)`
                          : 'Store Pickup'}
                      </span>
                      <span>·</span>
                      <span>{req.storeName}</span>
                    </div>
                  </div>
                ))}

                {backendOrders.length === 0 &&
                  backendSpecialRequests.length === 0 &&
                  contactLensRequests.length === 0 && (
                    <EmptyState
                      variant="appointments"
                      tone="ivory"
                      compact
                      title="No requests or orders yet."
                      description="Browse published contact lenses above or submit a request to track progress here."
                      primaryAction={{
                        label: isAuthenticated ? 'Open Cart' : 'Sign In to Track Orders',
                        to: isAuthenticated ? '/cart' : '/account?redirect=/contact-lenses',
                      }}
                    />
                  )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/account?tab=appointments"
                className="flex-1 min-h-[42px] px-4 py-2.5 rounded-xl bg-[#151515] text-[#F8F6EF] hover:bg-[#3448F5] text-xs font-bold inline-flex items-center justify-center transition-colors"
              >
                Track Orders in Account
              </Link>
              <Link
                to="/cart"
                className="min-h-[42px] px-4 py-2.5 rounded-xl border border-[#E4E0D5] hover:border-[#151515] text-xs font-bold inline-flex items-center justify-center transition-colors"
              >
                Open Cart
              </Link>
            </div>
          </div>
        </section>

        {/* 7. Delivery, Pickup & Optical Care Guidance */}
        <LensCareGuidanceSection />

        {/* 8. Frequently Asked Questions */}
        <ContactLensFaqSection />
      </div>
    </div>
  );
}
