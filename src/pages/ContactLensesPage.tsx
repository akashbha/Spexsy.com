import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Eye,
  FileUp,
  Info,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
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
import type { SpecialDeliveryRequest } from '../../shared/contracts/delivery';
import type { ContactLensOrder } from '../../shared/contracts/orders';
import { ContactLensCatalogSection } from '../components/ContactLensCatalogSection';
import {
  ContactLensFaqSection,
  ContactLensTypeGuide,
  LensCareGuidanceSection,
} from '../components/contactLenses/ContactLensGuideAndFaq';
import { EmptyState } from '../components/EmptyState';
import { ResilientImage } from '../components/ResilientImage';
import { SpexsyXMark } from '../components/SpexsyXMark';
import { useSpexsy } from '../context/SpexsyContext';
import { CONTACT_LENS_MEDIA } from '../data/contactLensData';
import { TEMP_CONTACT_LENS_MEDIA } from '../data/imageRegistry';
import { track } from '../seo/analytics';
import { careApi } from '../services/careApi';
import { contactLensApi } from '../services/contactLensApi';
import { deliveryApi } from '../services/deliveryApi';
import { orderApi } from '../services/orderApi';
import { prescriptionAdapter } from '../services/spexsyPlatformAdapter';

const CONTACT_LENS_CATEGORY_CARDS: ReadonlyArray<{
  key: string;
  title: string;
  subtitle: string;
  image: string;
  alt: string;
  categorySlug?: string;
  schedule?: ReplacementSchedule;
  lensType?: ContactLensType;
}> = [
  {
    key: 'daily',
    title: 'Daily Disposable',
    subtitle: 'Fresh single-use sterile lenses',
    image: TEMP_CONTACT_LENS_MEDIA.dailyPack,
    alt: 'Daily disposable sterile contact lens packs',
    categorySlug: 'daily-disposable',
    schedule: 'daily',
  },
  {
    key: 'monthly',
    title: 'Monthly Disposable',
    subtitle: '30-day comfortable optical packs',
    image: TEMP_CONTACT_LENS_MEDIA.monthlyPack,
    alt: 'Monthly disposable clear soft contact lenses',
    categorySlug: 'monthly-disposable',
    schedule: 'monthly',
  },
  {
    key: 'biweekly',
    title: 'Bi-weekly',
    subtitle: '14-day structured wear cycle',
    image: TEMP_CONTACT_LENS_MEDIA.twoWeekPack,
    alt: 'Bi-weekly two-week replacement contact lens packs',
    categorySlug: 'two-week-disposable',
    schedule: 'two-week',
  },
  {
    key: 'toric',
    title: 'Toric',
    subtitle: 'Astigmatism axis-stabilised designs',
    image: TEMP_CONTACT_LENS_MEDIA.toric,
    alt: 'Toric contact lenses for astigmatism correction',
    categorySlug: 'toric-contact-lenses',
    lensType: 'toric',
  },
  {
    key: 'multifocal',
    title: 'Multifocal',
    subtitle: 'Seamless distance + near ADD zones',
    image: TEMP_CONTACT_LENS_MEDIA.multifocal,
    alt: 'Multifocal progressive contact lenses',
    categorySlug: 'multifocal-contact-lenses',
    lensType: 'multifocal',
  },
  {
    key: 'coloured',
    title: 'Coloured',
    subtitle: 'Cosmetic tinted plano & powered options',
    image: TEMP_CONTACT_LENS_MEDIA.colourTrio,
    alt: 'Coloured contact lenses in subtle iris shades',
    categorySlug: 'coloured-contact-lenses',
    lensType: 'coloured',
  },
  {
    key: 'solutions',
    title: 'Lens Solutions',
    subtitle: 'Multipurpose disinfecting care bottles',
    image: TEMP_CONTACT_LENS_MEDIA.solution360,
    alt: 'Multipurpose disinfecting contact lens solution bottle',
    categorySlug: 'lens-solutions-accessories',
    lensType: 'solution',
  },
  {
    key: 'accessories',
    title: 'Accessories',
    subtitle: 'Clean dual-well sterile lens cases',
    image: TEMP_CONTACT_LENS_MEDIA.storageCase,
    alt: 'Dual-well sterile contact lens storage case',
    categorySlug: 'lens-solutions-accessories',
    lensType: 'accessory',
  },
];

export function ContactLensesPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    studios,
    customer,
    authStatus,
    deliveryStores,
    deliveryStoresLoading,
    ensureDeliveryStoresLoaded,
    deliveryPreference,
    updateDeliveryPreference,
  } = useSpexsy();
  const isAuthenticated = authStatus === 'authenticated';

  const [liveCategories, setLiveCategories] = useState<ContactLensCategory[]>([]);
  const [liveProducts, setLiveProducts] = useState<ContactLensProduct[]>([]);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('');
  const [catalogScheduleFilter, setCatalogScheduleFilter] = useState<'' | ReplacementSchedule>('');
  const [catalogTypeFilter, setCatalogTypeFilter] = useState<'' | ContactLensType>('');
  const [selectedCardKey, setSelectedCardKey] = useState<string>('');

  const [selectedCatalogProduct, setSelectedCatalogProduct] =
    useState<ContactLensProduct | null>(null);
  const [selectedSku, setSelectedSku] = useState<string>('');
  const [selectedEye, setSelectedEye] = useState<'both' | 'left' | 'right'>('both');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [quantityBoxes, setQuantityBoxes] = useState<number>(1);

  const [pickupStoreId, setPickupStoreId] = useState<'kengeri' | 'mallathalli'>(
    deliveryPreference.selectedStoreId ||
      (customer.preferredStoreId === 'spexsy-mallathalli' ? 'mallathalli' : 'kengeri')
  );
  const [specialAddressLine, setSpecialAddressLine] = useState('');
  const [specialSubmitting, setSpecialSubmitting] = useState(false);
  const [specialDeliverySuccess, setSpecialDeliverySuccess] =
    useState<SpecialDeliveryRequest | null>(null);
  const [specialDeliveryError, setSpecialDeliveryError] = useState<string | null>(null);

  // Structured optical Rx save (NEVER in localStorage/sessionStorage)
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

  // Truthful Store-Contact Assistance Drawer State (replaces fake DEMO-CL submissions)
  const [enquiryNotes, setEnquiryNotes] = useState('');
  const [preparedEnquirySummary, setPreparedEnquirySummary] = useState<string | null>(null);

  // Authenticated tracking history
  const [backendOrders, setBackendOrders] = useState<ContactLensOrder[]>([]);
  const [backendSpecialRequests, setBackendSpecialRequests] = useState<SpecialDeliveryRequest[]>([]);
  const [backendPrescriptions, setBackendPrescriptions] = useState<CustomerPrescription[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const scrollToSection = useCallback((id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    ensureDeliveryStoresLoaded();
    void Promise.all([
      contactLensApi.listCategories().catch(() => ({ categories: [] as ContactLensCategory[] })),
      contactLensApi.listProducts({ sort: 'featured' }).catch(() => ({
        items: [] as ContactLensProduct[],
      })),
    ]).then(([catRes, prodRes]) => {
      const safeCats = Array.isArray(catRes?.categories) ? catRes.categories : [];
      const safeProds = Array.isArray(prodRes?.items) ? prodRes.items : [];
      setLiveCategories(safeCats);
      setLiveProducts(safeProds);
      if (safeCats.length > 0) {
        setSelectedCategoryId((prev) => prev || safeCats[0].id);
      }
    });
  }, [ensureDeliveryStoresLoaded]);

  useEffect(() => {
    if (!isAuthenticated) {
      setBackendOrders([]);
      setBackendSpecialRequests([]);
      setBackendPrescriptions([]);
      setSavedBackendRx(null);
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
  }, [isAuthenticated]);

  // Sync URL query params (?category=, ?product=, ?sku=, ?eye=, ?store=)
  useEffect(() => {
    const storeParam = searchParams.get('store');
    if (storeParam === 'kengeri' || storeParam === 'mallathalli') {
      setPickupStoreId(storeParam);
    }

    const catParam = searchParams.get('category');
    if (catParam) {
      if (catParam === 'solutions') {
        setCatalogTypeFilter('solution');
        setCatalogCategoryFilter('');
        setCatalogScheduleFilter('');
        setSelectedCardKey('solutions');
      } else if (catParam === 'accessories') {
        setCatalogTypeFilter('accessory');
        setCatalogCategoryFilter('');
        setCatalogScheduleFilter('');
        setSelectedCardKey('accessories');
      } else {
        const matchedCard = CONTACT_LENS_CATEGORY_CARDS.find(
          (c) => c.key === catParam || c.categorySlug === catParam
        );
        if (matchedCard) {
          setSelectedCardKey(matchedCard.key);
          setCatalogScheduleFilter(matchedCard.schedule ?? '');
          setCatalogTypeFilter(matchedCard.lensType ?? '');
          const matchedLiveCat = liveCategories.find((c) => c.slug === matchedCard.categorySlug);
          if (matchedLiveCat) setCatalogCategoryFilter(matchedLiveCat.id);
        } else {
          setCatalogCategoryFilter(catParam);
          setSelectedCategoryId(catParam);
        }
      }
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
          // Product slug unavailable
        });
      return () => {
        active = false;
      };
    }
  }, [liveCategories, searchParams]);

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace(/^#/, '');
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const handleSelectCategoryCard = (card: (typeof CONTACT_LENS_CATEGORY_CARDS)[number]) => {
    setSelectedCardKey(card.key);
    const matchedLiveCat = card.categorySlug
      ? liveCategories.find((c) => c.slug === card.categorySlug)
      : undefined;
    setCatalogCategoryFilter(matchedLiveCat?.id ?? '');
    setCatalogScheduleFilter(card.schedule ?? '');
    setCatalogTypeFilter(card.lensType ?? '');
    if (matchedLiveCat) setSelectedCategoryId(matchedLiveCat.id);
    const next = new URLSearchParams(searchParams);
    next.set('category', card.key);
    setSearchParams(next, { replace: true });
    scrollToSection('catalog-browse');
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
    const variantList = Array.isArray(activeProduct.variants) ? activeProduct.variants : [];
    return (
      variantList.find((v) => v.sku === selectedSku) ?? variantList[0] ?? null
    );
  }, [activeProduct, selectedSku]);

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
    setRxSaving(true);
    setRxUploadProgress(25);
    try {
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

  const handleSpecialDeliverySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (specialSubmitting || !isAuthenticated) return;
    setSpecialDeliveryError(null);
    if (specialAddressLine.trim().length < 5) {
      setSpecialDeliveryError('Enter your complete house/flat number and street address.');
      return;
    }
    setSpecialSubmitting(true);
    try {
      const { request } = await deliveryApi.createSpecialRequest({
        deliveryAddress: [specialAddressLine.trim(), deliveryPreference.pincode]
          .filter(Boolean)
          .join(', '),
        preferredStoreId: pickupStoreId,
        notes: activeProduct
          ? `Interested in ${activeProduct.name} (${activeVariant?.sku ?? activeProduct.packSize}) × ${quantityBoxes}`
          : undefined,
      });
      setSpecialDeliverySuccess(request);
      setBackendSpecialRequests((prev) => [request, ...prev]);
      setSpecialAddressLine('');
    } catch (err) {
      setSpecialDeliveryError(
        err instanceof Error ? err.message : 'Failed to submit Special Delivery request.'
      );
    } finally {
      setSpecialSubmitting(false);
    }
  };

  const handlePrepareStoreEnquiry = (e: FormEvent) => {
    e.preventDefault();
    track('contact_lens_enquiry', true);
    const chosenStore = deliveryStores.find((s) => s.storeId === pickupStoreId);
    const storeName =
      chosenStore?.storeName ||
      (pickupStoreId === 'mallathalli' ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri');
    const itemDesc = activeProduct
      ? `${activeProduct.name} (${activeVariant?.label ?? activeProduct.packSize}) × ${quantityBoxes}`
      : `${activeCategoryObj?.name ?? 'Contact Lenses'} consultation`;
    const summary = `Hello ${storeName}, I would like assistance regarding: ${itemDesc}${
      activeProduct && activeProduct.productType !== 'solution' && activeProduct.productType !== 'accessory'
        ? ` (${selectedEye.toUpperCase()} eye selection)`
        : ''
    }. Preferred fulfilment: ${
      deliveryPreference.preferredMode === 'local_delivery' ? 'Local Home Delivery' : 'Store Pickup'
    }${deliveryPreference.pincode ? ` (PIN ${deliveryPreference.pincode})` : ''}.${
      enquiryNotes.trim() ? ` Notes: ${enquiryNotes.trim()}` : ''
    }`;
    setPreparedEnquirySummary(summary);
  };

  const activeRadii = Array.from(
    new Set(
      deliveryStores
        .filter((s) => s.deliveryEnabled)
        .map((s) => s.radiusKm)
        .filter((r) => Number.isFinite(r) && r > 0)
    )
  );
  const radiusLabel =
    activeRadii.length === 1
      ? `${activeRadii[0]} km`
      : activeRadii.length > 1
        ? `${Math.min(...activeRadii)}–${Math.max(...activeRadii)} km`
        : null;

  const kengeriStudio = studios.find((s) => s.id === 'spexsy-kengeri') ?? studios[0];
  const mallathalliStudio = studios.find((s) => s.id === 'spexsy-mallathalli') ?? studios[1];

  return (
    <div className="bg-[#F8F6EF] min-h-screen pb-24">
      {/* 1. Compact Contact Lens Hero */}
      <section className="bg-[#081426] text-[#F8F6EF] spx-section border-b border-white/10">
        <div className="spx-shell grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyXMark variant="on-dark" size={26} />
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#D7F542] font-semibold">
                ONLINE CONTACT LENS STORE · BENGALURU
              </p>
            </div>
            <h1 className="font-display text-[clamp(2.1rem,4.4vw,3.7rem)] font-bold tracking-tight leading-[1.03]">
              Contact Lenses &amp; Local Bengaluru Delivery
            </h1>
            <p className="text-sm sm:text-base text-white/80 max-w-xl leading-relaxed">
              Shop verified daily, monthly, bi-weekly, toric, multifocal, and coloured lenses plus sterile care solutions. Eligible Bengaluru locations qualify for home delivery alongside free pickup at Kengeri and Mallathalli.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('catalog-browse')}
                className="min-h-[46px] px-5 py-3 rounded-full bg-[#3448F5] hover:bg-[#D7F542] text-white hover:text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Package className="w-4 h-4" />
                Browse Contact Lenses
              </button>
              <Link
                to="/contact-lenses/home-delivery"
                className="min-h-[46px] px-5 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <MapPin className="w-4 h-4 text-[#D7F542]" />
                Check Home Delivery
              </Link>
              <Link
                to="/cart"
                className="min-h-[46px] px-5 py-3 rounded-full border border-white/25 hover:border-[#D7F542] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                Open Cart
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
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
        {/* 2. Eight Interactive Lens Categories */}
        <section id="lens-categories" aria-label="Contact Lens Categories" className="scroll-mt-24 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
                CHOOSE LENS TYPE OR CARE
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Explore by Contact Lens Category
              </h2>
            </div>
            {selectedCardKey && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCardKey('');
                  setCatalogCategoryFilter('');
                  setCatalogScheduleFilter('');
                  setCatalogTypeFilter('');
                  const next = new URLSearchParams(searchParams);
                  next.delete('category');
                  setSearchParams(next, { replace: true });
                }}
                className="text-xs font-bold text-[#3448F5] underline cursor-pointer self-start sm:self-auto"
              >
                Show All Categories
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {CONTACT_LENS_CATEGORY_CARDS.map((card) => {
              const isSelected = selectedCardKey === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => handleSelectCategoryCard(card)}
                  aria-pressed={isSelected}
                  className={`group text-left rounded-2xl border p-3 flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                      : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#3448F5]'
                  }`}
                >
                  <div className="aspect-[4/3] w-full rounded-xl bg-[#F8F6EF] p-2 overflow-hidden flex items-center justify-center">
                    <ResilientImage
                      src={card.image}
                      alt={card.alt}
                      fallbackTitle={card.title}
                      fallbackVariant="contact-lens"
                      width={320}
                      height={240}
                      className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div>
                    <p className="font-display text-xs sm:text-sm font-bold leading-snug">
                      {card.title}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] leading-tight line-clamp-2 ${
                        isSelected ? 'text-white/75' : 'text-[#52524E]'
                      }`}
                    >
                      {card.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Home Delivery Promotional Strip (Dedicated full flow on /contact-lenses/home-delivery) */}
        <section
          id="delivery-check"
          aria-label="Local Home Delivery Summary"
          className="scroll-mt-24 rounded-2xl bg-[#081426] text-[#F8F6EF] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        >
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#D7F542] font-semibold">
              BENGALURU DOORSTEP DELIVERY &amp; PICKUP
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Check if your Bengaluru PIN qualifies for local delivery
            </h2>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              {!deliveryStoresLoading && radiusLabel
                ? `Active local coverage runs within ${radiusLabel} of SPEXSY Kengeri (560060) and Mallathalli (560056), subject to exact location verification. Free store pickup is open daily.`
                : 'Check real-time eligibility for Kengeri and Mallathalli local delivery zones or switch to free store pickup.'}
            </p>
            {deliveryPreference.pincode && deliveryPreference.lastEligibility && (
              <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-xs font-mono text-[#D7F542]">
                <Truck className="w-3.5 h-3.5" />
                Last checked PIN {deliveryPreference.pincode}:{' '}
                {deliveryPreference.lastEligibility.eligibleForLocalDelivery
                  ? `Eligible via ${deliveryPreference.lastEligibility.assignedStoreName}`
                  : 'Outside delivery radius · Store pickup ready'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/contact-lenses/home-delivery"
              className="min-h-[46px] px-5 py-3 rounded-full bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Open Home Delivery Checker
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                updateDeliveryPreference({ preferredMode: 'store_pickup' });
                scrollToSection('request-lenses');
              }}
              className="min-h-[46px] px-4 py-3 rounded-full border border-white/25 hover:border-white text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#D7F542]" />
              Choose Store Pickup
            </button>
          </div>
        </section>

        {/* 4. Published Contact Lens Catalogue + Accessible Filter Drawer */}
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
          onSelectForRequest={(prod) => {
            setSelectedCatalogProduct(prod);
            setSelectedCategoryId(prod.categoryId);
            setSelectedSku(prod.variants[0]?.sku || '');
            scrollToSection('request-lenses');
          }}
        />

        {/* 5. Lens Selection Assistance Guide */}
        <ContactLensTypeGuide
          liveCategories={liveCategories}
          onFilterCatalog={({ categoryId, schedule, lensType }) => {
            setCatalogCategoryFilter(categoryId ?? '');
            setCatalogScheduleFilter(schedule ?? '');
            setCatalogTypeFilter(lensType ?? '');
            if (categoryId) setSelectedCategoryId(categoryId);
          }}
        />

        {/* 6. Prescription & Consultation Assistance (Honest Studio Contact & Live Rx Save — Zero Fake DEMO-CL Refs) */}
        <section
          id="request-lenses"
          aria-label="Prescription Assistance and Store Fulfilment"
          className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          <div
            id="prescription-assistance"
            className="scroll-mt-24 lg:col-span-7 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
                PRESCRIPTION &amp; CONSULTATION ASSISTANCE
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                Order Verified Packs or Connect With an Optician
              </h2>
              <p className="text-xs sm:text-sm text-[#52524E] leading-relaxed">
                Contact lenses require a verified prescription and appropriate fitting. Add stocked packs directly via their product page to reserve inventory and check out online, save structured OD/OS power records to your signed-in profile, or connect directly with our Bengaluru branches.
              </p>
            </div>

            {activeProduct && (
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#3448F5] font-bold">
                    SELECTED PRODUCT FOR ORDER / ASSISTANCE
                  </p>
                  <p className="font-display text-sm font-bold text-[#151515]">
                    {activeProduct.name}
                  </p>
                  <p className="text-[#52524E]">
                    SKU: {activeVariant?.sku ?? 'Standard'} · {activeProduct.packSize}
                  </p>
                </div>
                <Link
                  to={`/contact-lenses/product/${activeProduct.slug}`}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Select Options &amp; Order
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {/* Real Backend Prescription Save */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#151515] inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-[#3448F5]" />
                    Optical Prescription Verification
                  </p>
                  <p className="text-[11px] text-[#52524E] mt-0.5">
                    Prescription parameters are saved strictly on the backend when signed in — never stored in browser localStorage or URLs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStructuredRx((prev) => !prev)}
                  className="text-xs font-bold text-[#3448F5] underline cursor-pointer shrink-0"
                >
                  {showStructuredRx ? 'Hide OD / OS Form' : 'Enter & Save OD / OS Rx'}
                </button>
              </div>

              {showStructuredRx && (
                <div className="p-4 rounded-xl bg-white border border-[#E4E0D5] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#151515]">
                      Structured Power Record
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
                    <input type="text" aria-label="OD Sphere" placeholder="OD SPH (e.g. -2.00)" value={odSphere} onChange={(e) => setOdSphere(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" aria-label="OD Cylinder" placeholder="OD CYL" value={odCylinder} onChange={(e) => setOdCylinder(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" inputMode="numeric" aria-label="OD Axis" placeholder="OD Axis" value={odAxis} onChange={(e) => setOdAxis(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" aria-label="OD Add" placeholder="OD ADD" value={odAdd} onChange={(e) => setOdAdd(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" aria-label="OS Sphere" placeholder="OS SPH (e.g. -1.75)" value={osSphere} onChange={(e) => setOsSphere(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" aria-label="OS Cylinder" placeholder="OS CYL" value={osCylinder} onChange={(e) => setOsCylinder(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" inputMode="numeric" aria-label="OS Axis" placeholder="OS Axis" value={osAxis} onChange={(e) => setOsAxis(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="text" aria-label="OS Add" placeholder="OS ADD" value={osAdd} onChange={(e) => setOsAdd(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input type="text" aria-label="Optometrist name" placeholder="Optometrist / Clinic (optional)" value={practitionerName} onChange={(e) => setPractitionerName(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                    <input type="date" aria-label="Prescribed date" value={prescribedDate} onChange={(e) => setPrescribedDate(e.target.value)} className="min-h-[40px] px-2.5 py-2 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF]" />
                  </div>
                  {rxUploadProgress > 0 && rxUploadProgress < 100 && (
                    <div className="w-full h-1.5 rounded-full bg-[#F2EFE7] overflow-hidden">
                      <div className="h-full bg-[#3448F5]" style={{ width: `${rxUploadProgress}%` }} />
                    </div>
                  )}
                  {rxSaveError && (
                    <p role="alert" className="text-xs font-semibold text-[#991B1B]">{rxSaveError}</p>
                  )}
                  {savedBackendRx ? (
                    <p role="status" className="p-3 rounded-lg bg-[#D7F542]/30 text-xs font-semibold text-[#151515]">
                      Saved to SPEXSY account ({savedBackendRx.status}).
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={rxSaving}
                      onClick={() => void handleSaveStructuredRx()}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold cursor-pointer"
                    >
                      {rxSaving ? 'Saving Rx...' : 'Save Rx to Account'}
                    </button>
                  )}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-white border border-[#E4E0D5] space-y-1.5">
                <label
                  htmlFor="cl-rx-file"
                  className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2 text-[#52524E]">
                    <FileUp className="w-4 h-4 text-[#3448F5] shrink-0" />
                    {checkedFileInfo
                      ? `Format verified (${checkedFileInfo.name} · ${checkedFileInfo.sizeKb} KB)`
                      : 'Check prescription file compatibility (JPG, PNG, WebP, PDF · <= 10 MB)'}
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] text-[#151515] font-bold">
                    Select File
                  </span>
                  <input
                    id="cl-rx-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => handleFileCandidate(e.target.files?.[0])}
                  />
                </label>
                {rxFileError && <p role="alert" className="text-xs text-[#991B1B] font-semibold">{rxFileError}</p>}
                <p className="text-[11px] text-[#52524E]">
                  Binary file uploads are not transmitted via the web API; bring your copy to Kengeri / Mallathalli or send it via branch WhatsApp verification.
                </p>
              </div>
            </div>

            {/* Direct Branch WhatsApp / Call Availability Assistant */}
            <form onSubmit={handlePrepareStoreEnquiry} className="space-y-4 pt-2 border-t border-[#F2EFE7]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="cl-branch-pick" className="block text-xs font-bold mb-1">
                    Preferred Store
                  </label>
                  <select
                    id="cl-branch-pick"
                    value={pickupStoreId}
                    onChange={(e) => {
                      const nextStore = e.target.value as 'kengeri' | 'mallathalli';
                      setPickupStoreId(nextStore);
                      updateDeliveryPreference({ selectedStoreId: nextStore });
                    }}
                    className="spexsy-input w-full px-3 py-2 text-xs"
                  >
                    <option value="kengeri">SPEXSY Kengeri</option>
                    <option value="mallathalli">SPEXSY Mallathalli</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cl-eye-pick" className="block text-xs font-bold mb-1">
                    Eye Selection
                  </label>
                  <select
                    id="cl-eye-pick"
                    value={selectedEye}
                    onChange={(e) => setSelectedEye(e.target.value as 'both' | 'left' | 'right')}
                    className="spexsy-input w-full px-3 py-2 text-xs"
                  >
                    <option value="both">Both Eyes (OD &amp; OS)</option>
                    <option value="right">Right Eye Only (OD)</option>
                    <option value="left">Left Eye Only (OS)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="cl-qty-pick" className="block text-xs font-bold mb-1">
                    Quantity (Boxes)
                  </label>
                  <input
                    id="cl-qty-pick"
                    type="number"
                    min={1}
                    max={12}
                    value={quantityBoxes}
                    onChange={(e) => setQuantityBoxes(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
                    className="spexsy-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cl-enquiry-notes" className="block text-xs font-bold mb-1">
                  Availability Question (Optional)
                </label>
                <input
                  id="cl-enquiry-notes"
                  type="text"
                  value={enquiryNotes}
                  onChange={(e) => setEnquiryNotes(e.target.value)}
                  placeholder="e.g., Asking about toric stock readiness at Mallathalli"
                  className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#3448F5]/8 text-xs text-[#151515]">
                <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                <p>
                  For verified stock checkout, click <strong>View Details</strong> on any published contact lens pack above to order via your cart. Unauthenticated web contact-lens request storage is disabled so we never show placeholder enquiry codes; prepare a direct branch message or book a consultation below.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 text-[#D7F542]" />
                  Prepare Branch Enquiry Options
                </button>
                <Link
                  to="/book?service=contact-lens-consultation"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-4 h-4" />
                  Book In-Studio Fitting
                </Link>
              </div>
            </form>

            {preparedEnquirySummary && (
              <div
                role="status"
                className="rounded-2xl bg-[#F8F6EF] border border-[#151515]/25 p-5 space-y-3"
              >
                <p className="font-display text-base font-bold text-[#151515]">
                  Connect Directly With Our Bengaluru Studios
                </p>
                <p className="text-xs text-[#52524E] leading-relaxed">{preparedEnquirySummary}</p>
                <div className="flex flex-wrap gap-2.5">
                  {kengeriStudio && (
                    <a
                      href={`https://wa.me/918553336722?text=${encodeURIComponent(preparedEnquirySummary)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('whatsapp_click')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send on Kengeri WhatsApp
                    </a>
                  )}
                  {mallathalliStudio && (
                    <a
                      href={`https://wa.me/917204258824?text=${encodeURIComponent(preparedEnquirySummary)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('whatsapp_click')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send on Mallathalli WhatsApp
                    </a>
                  )}
                  {kengeriStudio && (
                    <a
                      href={`tel:${kengeriStudio.phoneText}`}
                      onClick={() => track('phone_call_click')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#E4E0D5] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      Call Studio
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Authenticated Special Delivery Request */}
            {isAuthenticated && (
              <form
                onSubmit={(e) => void handleSpecialDeliverySubmit(e)}
                className="pt-4 border-t border-[#F2EFE7] space-y-3"
              >
                <p className="text-xs font-bold text-[#151515]">
                  Outside Standard Radius? Submit an Extended Special Delivery Request
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={specialAddressLine}
                    onChange={(e) => setSpecialAddressLine(e.target.value)}
                    placeholder="House / flat number and street address for extended review"
                    className="spexsy-input flex-1 px-3.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={specialSubmitting}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3448F5] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {specialSubmitting ? 'Submitting...' : 'Request Extended Delivery'}
                  </button>
                </div>
                {specialDeliveryError && (
                  <p role="alert" className="text-xs text-[#991B1B] font-semibold">
                    {specialDeliveryError}
                  </p>
                )}
                {specialDeliverySuccess && (
                  <p role="status" className="text-xs text-[#065F46] font-bold">
                    Extended Special Delivery Request submitted ({specialDeliverySuccess.reference} ·{' '}
                    {specialDeliverySuccess.status})
                  </p>
                )}
              </form>
            )}
          </div>

          {/* Right 5 Columns: Live Authenticated Account Activity */}
          <div className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#3448F5] font-semibold">
                TRACK ORDERS &amp; RX
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold text-[#151515]">
                Your Contact Lens Activity
              </h3>
              <p className="mt-1 text-xs text-[#52524E]">
                {isAuthenticated
                  ? 'Live persisted contact lens orders, special delivery approvals, and prescription records.'
                  : 'Sign in to view your live contact lens orders, delivery requests, and saved prescriptions.'}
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

                {backendOrders.length === 0 && backendSpecialRequests.length === 0 && (
                  <EmptyState
                    variant="appointments"
                    tone="ivory"
                    compact
                    title={isAuthenticated ? 'No contact lens orders yet.' : 'Track orders in your account.'}
                    description="Place an online order from a published lens pack above to view live status here."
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

        {/* 7. Guidance & FAQs */}
        <LensCareGuidanceSection />
        <ContactLensFaqSection />
      </div>
    </div>
  );
}
