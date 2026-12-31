import {track} from '../seo/analytics'
import { ApiClientError } from '../services/apiClient';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AppointmentRequest,
  AppointmentStatus,
  CustomerEnquiry,
  CustomerProfile,
  LocalPreferences,
  Product,
  RepairRequest,
  ServiceId,
  SlotAvailabilityRecord,
  StudioBranch,
  StudioService,
} from '../types/spexsy';
import { RequestFramePrefill } from '../types/platform';
import { INITIAL_STUDIOS, STUDIO_SERVICES } from '../data/storesData';
import { PROMOTIONAL_OFFERS_VERSION, PromotionalOfferId } from '../data/promotionalOffers';
import { spexsyApi } from '../services/spexsyApi';
import {
  createInitialDemoAppointments,
  createInitialDemoEnquiries,
  createInitialDemoRepairs,
  createInitialSlotAvailability,
  DEFAULT_PREFS, preferencesService,
} from '../services/spexsyServices';
import { authApi } from '../services/authApi';
import { customerApi } from '../services/customerApi';
import type { PublicCustomerProfile } from '../../shared/contracts/auth';
import type { DeliveryEligibilityResult, StoreDeliveryConfig } from '../../shared/contracts/delivery';
import { deliveryApi } from '../services/deliveryApi';
import { journeyService } from '../services/journeyService';

export interface DeliveryPreferenceState {
  selectedStoreId: 'kengeri' | 'mallathalli';
  preferredMode: 'local_delivery' | 'store_pickup';
  pincode?: string;
  locality?: string;
  lastEligibility?: DeliveryEligibilityResult;
}

const DELIVERY_PREF_SESSION_KEY = 'spexsy_delivery_pref_v1';

const DEFAULT_DELIVERY_PREF: DeliveryPreferenceState = {
  selectedStoreId: 'kengeri',
  preferredMode: 'store_pickup',
};

function loadSessionDeliveryPref(): DeliveryPreferenceState {
  if (typeof window === 'undefined') return DEFAULT_DELIVERY_PREF;
  try {
    const raw = window.sessionStorage.getItem(DELIVERY_PREF_SESSION_KEY);
    if (!raw) return DEFAULT_DELIVERY_PREF;
    const parsed = JSON.parse(raw) as Partial<DeliveryPreferenceState>;
    return {
      selectedStoreId: parsed.selectedStoreId === 'mallathalli' ? 'mallathalli' : 'kengeri',
      preferredMode: parsed.preferredMode === 'local_delivery' ? 'local_delivery' : 'store_pickup',
      pincode: typeof parsed.pincode === 'string' && /^\d{6}$/.test(parsed.pincode) ? parsed.pincode : undefined,
      locality: typeof parsed.locality === 'string' ? parsed.locality.slice(0, 120) : undefined,
      lastEligibility: parsed.lastEligibility,
    };
  } catch {
    return DEFAULT_DELIVERY_PREF;
  }
}

interface BookingPrefill {
  serviceId?: ServiceId;
  storeId?: string;
  trialFrameIds?: string[];
  preferredShape?: string;
  notes?: string;
}

interface SpexsyContextValue {
  // Catalog & Studios
  products: Product[];
  productsLoading: boolean;
  productsError: string | null;
  ensureProductsLoaded: () => void;
  refreshProducts: () => Promise<void>;
  addSampleProduct: (product: Product) => void;
  updateProductPrice: (productId: string, priceInr: number) => void;
  studios: StudioBranch[];
  updateStudioMeta: (studioId: string, patch: Partial<StudioBranch>) => void;
  services: StudioService[];
  toggleServiceActive: (serviceId: ServiceId) => void;

  // Shared Contact Lens Delivery Config & Safe Session State
  deliveryStores: StoreDeliveryConfig[];
  deliveryStoresLoading: boolean;
  deliveryStoresError: string | null;
  ensureDeliveryStoresLoaded: () => void;
  refreshDeliveryStores: () => Promise<void>;
  deliveryPreference: DeliveryPreferenceState;
  updateDeliveryPreference: (patch: Partial<DeliveryPreferenceState>) => void;
  clearDeliveryPreference: () => void;

  // Non-sensitive local preferences
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  compareIds: string[];
  toggleCompare: (productId: string) => void;
  clearCompare: () => void;
  recentlyViewedIds: string[];
  markViewed: (productId: string) => void;
  recentSearches: string[];
  recordSearch: (term: string) => void;

  // Slot availability & Appointments (in-memory demo service)
  slotAvailability: SlotAvailabilityRecord;
  getSlotState: (storeId: string, dateIso: string, timeSlot: string) => 'available' | 'booked' | 'disabled';
  toggleSlotDisabled: (storeId: string, dateIso: string, timeSlot: string) => void;
  appointments: AppointmentRequest[];
  submitAppointmentRequest: (
    payload: Omit<AppointmentRequest, 'isDemoRequest' | 'status' | 'createdAt'>
  ) => AppointmentRequest;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  rescheduleAppointment: (id: string, dateIso: string, dateLabel: string, timeSlot: string) => void;

  // Repairs & Enquiries (in-memory demo service)
  repairs: RepairRequest[];
  submitRepairRequest: (
    payload: Omit<RepairRequest, 'id' | 'referenceCode' | 'status' | 'createdAt'>
  ) => RepairRequest;
  updateRepairStatus: (id: string, status: RepairRequest['status']) => void;
  enquiries: CustomerEnquiry[];
  submitEnquiry: (payload: Omit<CustomerEnquiry, 'id' | 'status' | 'createdAt'>) => void;
  markEnquiryReplied: (id: string) => void;

  // Customer Account (API-backed session, never localStorage)
  customer: CustomerProfile;
  authStatus: 'checking' | 'signed_out' | 'authenticated';
  authProvider: 'development' | 'supabase';
  registeredCustomersCount: number;
  applyAuthenticatedCustomer: (profile: PublicCustomerProfile) => void;
  refreshSession: () => Promise<void>;
  signOutCustomer: () => Promise<void>;
  updateCustomerProfile: (patch: Partial<CustomerProfile>) => void;

  // Global UI Modals & Feedback
  quickPreviewProduct: Product | null;
  setQuickPreviewProduct: (product: Product | null) => void;
  frameRequestModalPrefill: RequestFramePrefill | null;
  openFrameRequestModal: (prefill?: RequestFramePrefill) => void;
  closeFrameRequestModal: () => void;
  bookingPrefill: BookingPrefill;
  setBookingPrefill: (prefill: BookingPrefill) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Promotional Offers UI Preferences & Modal Selection (versioned non-sensitive state)
  selectedOfferId: PromotionalOfferId | null;
  setSelectedOfferId: (offerId: PromotionalOfferId | null) => void;
  offersSourcePage: string;
  setOffersSourcePage: (sourcePage: string) => void;
  offersTriggerMinimised: boolean;
  minimiseOffersTrigger: () => void;
  restoreOffersTrigger: () => void;
  dashboardOffersDismissed: boolean;
  dismissDashboardOffers: () => void;
  restoreDashboardOffers: () => void;
  offersHighlightPending: boolean;
  markOffersHighlightSeen: () => void;
}

interface OffersUiPrefs {
  minimisedVersion?: string;
  dashboardDismissedVersion?: string;
  highlightSeenVersion?: string;
}

const OFFERS_PREFS_STORAGE_KEY = 'spexsy_offers_ui_v1';

function loadOffersUiPrefs(): OffersUiPrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OFFERS_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as OffersUiPrefs;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveOffersUiPrefs(prefs: OffersUiPrefs) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFERS_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-browsing failures safely
  }
}

const SpexsyContext = createContext<SpexsyContextValue | null>(null);

export function SpexsyProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState<boolean>(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const productsRequestedRef = useRef<boolean>(false);

  const [deliveryStores, setDeliveryStores] = useState<StoreDeliveryConfig[]>([]);
  const [deliveryStoresLoading, setDeliveryStoresLoading] = useState<boolean>(false);
  const [deliveryStoresError, setDeliveryStoresError] = useState<string | null>(null);
  const deliveryStoresRequestedRef = useRef<boolean>(false);
  const [deliveryPreference, setDeliveryPreference] =
    useState<DeliveryPreferenceState>(loadSessionDeliveryPref);

  const [studios, setStudios] = useState<StudioBranch[]>(INITIAL_STUDIOS);
  const [services, setServices] = useState<StudioService[]>(STUDIO_SERVICES);

  // Non-sensitive local preferences only
  const [prefs, setPrefs] = useState<LocalPreferences>(DEFAULT_PREFS);
  useEffect(()=>{setPrefs(preferencesService.load())},[]);

  // In-memory demo operational state
  const [slotAvailability, setSlotAvailability] = useState<SlotAvailabilityRecord>(() =>
    import.meta.env.DEV ? createInitialSlotAvailability() : {}
  );
  const [appointments, setAppointments] = useState<AppointmentRequest[]>(() =>
    import.meta.env.DEV ? createInitialDemoAppointments() : []
  );
  const [repairs, setRepairs] = useState<RepairRequest[]>(() =>
    import.meta.env.DEV ? createInitialDemoRepairs() : []
  );
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>(() =>
    import.meta.env.DEV ? createInitialDemoEnquiries() : []
  );

  const [customer, setCustomer] = useState<CustomerProfile>({
    customerId: '',
    signedIn: false,
    name: '',
    mobileNumber: '',
    email: '',
    mobileVerified: false,
    emailVerified: false,
    preferredStoreId: 'spexsy-kengeri',
    birthMonth: 'October',
    registeredAt: '',
    welcomeVoucherIssued: false,
    smsUpdates: false,
    emailUpdates: false,
  });
  const [authStatus, setAuthStatus] = useState<'checking' | 'signed_out' | 'authenticated'>(
    typeof window === 'undefined' ? 'signed_out' : 'checking'
  );
  const [authProvider, setAuthProvider] = useState<'development' | 'supabase'>('development');
  const [registeredCustomersCount, setRegisteredCustomersCount] = useState<number>(3);

  // Global overlays
  const [quickPreviewProduct, setQuickPreviewProduct] = useState<Product | null>(null);
  const [frameRequestModalPrefill, setFrameRequestModalPrefill] =
    useState<RequestFramePrefill | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);

  // Promotional offers modal selection & versioned non-sensitive dismissal prefs
  const [selectedOfferId, setSelectedOfferId] = useState<PromotionalOfferId | null>(null);
  const [offersSourcePage, setOffersSourcePage] = useState<string>('/');
  const [offersUiPrefs, setOffersUiPrefs] = useState<OffersUiPrefs>(loadOffersUiPrefs);

  const offersTriggerMinimised = offersUiPrefs.minimisedVersion === PROMOTIONAL_OFFERS_VERSION;
  const dashboardOffersDismissed =
    offersUiPrefs.dashboardDismissedVersion === PROMOTIONAL_OFFERS_VERSION;
  const offersHighlightPending =
    offersUiPrefs.highlightSeenVersion !== PROMOTIONAL_OFFERS_VERSION;

  const updateOffersUiPrefs = useCallback(
    (updater: (prev: OffersUiPrefs) => OffersUiPrefs) => {
      setOffersUiPrefs((prev) => {
        const next = updater(prev);
        saveOffersUiPrefs(next);
        return next;
      });
    },
    [],
  );

  const minimiseOffersTrigger = useCallback(() => {
    updateOffersUiPrefs((prev) => ({
      ...prev,
      minimisedVersion: PROMOTIONAL_OFFERS_VERSION,
      highlightSeenVersion: PROMOTIONAL_OFFERS_VERSION,
    }));
  }, [updateOffersUiPrefs]);

  const restoreOffersTrigger = useCallback(() => {
    updateOffersUiPrefs((prev) => ({
      ...prev,
      minimisedVersion: undefined,
    }));
  }, [updateOffersUiPrefs]);

  const dismissDashboardOffers = useCallback(() => {
    updateOffersUiPrefs((prev) => ({
      ...prev,
      dashboardDismissedVersion: PROMOTIONAL_OFFERS_VERSION,
    }));
  }, [updateOffersUiPrefs]);

  const restoreDashboardOffers = useCallback(() => {
    updateOffersUiPrefs((prev) => ({
      ...prev,
      dashboardDismissedVersion: undefined,
    }));
  }, [updateOffersUiPrefs]);

  const markOffersHighlightSeen = useCallback(() => {
    updateOffersUiPrefs((prev) => {
      if (prev.highlightSeenVersion === PROMOTIONAL_OFFERS_VERSION) return prev;
      return {
        ...prev,
        highlightSeenVersion: PROMOTIONAL_OFFERS_VERSION,
      };
    });
  }, [updateOffersUiPrefs]);

  useEffect(() => {
    if(prefs!==DEFAULT_PREFS)preferencesService.save(prefs);
  }, [prefs]);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      const exists = prefs.wishlistIds.includes(productId);
      setPrefs((prev) => {
        const next = exists
          ? prev.wishlistIds.filter((id) => id !== productId)
          : [productId, ...prev.wishlistIds];
        if (!exists) track('wishlist_add');
        showToast(exists ? 'Removed from saved frames' : 'Saved frame to wishlist');
        return { ...prev, wishlistIds: next };
      });
      if (customer.signedIn) {
        const op = exists
          ? customerApi.removeWishlistItem(productId)
          : customerApi.addWishlistItem(productId);
        void op
          .then((res) => {
            setPrefs((prev) => ({ ...prev, wishlistIds: res.productIds }));
          })
          .catch(() => {
            // Keep optimistic state if network fails
          });
      }
    },
    [customer.signedIn, prefs.wishlistIds, showToast]
  );

  const toggleCompare = useCallback(
    (productId: string) => {
      setPrefs((prev) => {
        const exists = prev.compareIds.includes(productId);
        if (exists) {
          return { ...prev, compareIds: prev.compareIds.filter((id) => id !== productId) };
        }
        if (prev.compareIds.length >= 3) {
          showToast('Compare up to 3 frames at a time');
          return prev;
        }
        showToast('Added frame to comparison tray');
        return { ...prev, compareIds: [...prev.compareIds, productId] };
      });
    },
    [showToast]
  );

  const clearCompare = useCallback(() => {
    setPrefs((prev) => ({ ...prev, compareIds: [] }));
  }, []);

  const markViewed = useCallback((productId: string) => {
    setPrefs((prev) => {
      const filtered = prev.recentlyViewedIds.filter((id) => id !== productId);
      return { ...prev, recentlyViewedIds: [productId, ...filtered].slice(0, 6) };
    });
  }, []);

  const recordSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setPrefs((prev) => {
      const filtered = prev.recentSearches.filter(
        (t) => t.toLowerCase() !== clean.toLowerCase()
      );
      return { ...prev, recentSearches: [clean, ...filtered].slice(0, 5) };
    });
  }, []);

  const getSlotState = useCallback(
    (storeId: string, dateIso: string, timeSlot: string) => {
      const key = `${storeId}__${dateIso}__${timeSlot}`;
      return slotAvailability[key] ?? 'available';
    },
    [slotAvailability]
  );

  const toggleSlotDisabled = useCallback(
    (storeId: string, dateIso: string, timeSlot: string) => {
      const key = `${storeId}__${dateIso}__${timeSlot}`;
      setSlotAvailability((prev) => {
        const current = prev[key] ?? 'available';
        const next = current === 'disabled' ? 'available' : 'disabled';
        return { ...prev, [key]: next };
      });
    },
    []
  );

  useEffect(() => {
    setAppointments([]);
    setSlotAvailability({});
  }, [customer.customerId]);

  const submitAppointmentRequest = useCallback<
    SpexsyContextValue['submitAppointmentRequest']
  >(
    (payload) => {
      const record: AppointmentRequest = {
        ...payload,
        isDemoRequest: false,
        status: 'Pending',
        createdAt: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      };

      const slotKey = `${payload.storeId}__${payload.dateIso}__${payload.timeSlot}`;
      setSlotAvailability((prev) => ({ ...prev, [slotKey]: 'booked' }));
      setAppointments((prev) => [record, ...prev]);
      showToast(`Request ${record.referenceCode} submitted (Pending store confirmation)`);
      return record;
    },
    [showToast]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setAppointments((prev) =>
        prev.map((apt) => (apt.id === id ? { ...apt, status } : apt))
      );
      showToast(`Appointment status updated to ${status}`);
    },
    [showToast]
  );

  const rescheduleAppointment = useCallback(
    (id: string, dateIso: string, dateLabel: string, timeSlot: string) => {
      setAppointments((prev) =>
        prev.map((apt) => {
          if (apt.id !== id) return apt;
          const oldKey = `${apt.storeId}__${apt.dateIso}__${apt.timeSlot}`;
          const newKey = `${apt.storeId}__${dateIso}__${timeSlot}`;
          setSlotAvailability((slots) => ({
            ...slots,
            [oldKey]: 'available',
            [newKey]: 'booked',
          }));
          return { ...apt, dateIso, dateLabel, timeSlot, status: 'Pending' };
        })
      );
      showToast(`Rescheduled to ${dateLabel} · ${timeSlot}`);
    },
    [showToast]
  );

  const submitRepairRequest = useCallback<SpexsyContextValue['submitRepairRequest']>(
    (payload) => {
      const rec: RepairRequest = {
        ...payload,
        id: `rep-${Date.now()}`,
        referenceCode: `DEMO-REP-${Math.floor(100 + Math.random() * 900)}`,
        status: 'Requested',
        createdAt: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
      };
      setRepairs((prev) => [rec, ...prev]);
      showToast(`Repair request ${rec.referenceCode} logged`);
      return rec;
    },
    [showToast]
  );

  const updateRepairStatus = useCallback(
    (id: string, status: RepairRequest['status']) => {
      setRepairs((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status } : r))
      );
      showToast(`Repair status updated to ${status}`);
    },
    [showToast]
  );

  const submitEnquiry = useCallback<SpexsyContextValue['submitEnquiry']>(
    (payload) => {
      const enq: CustomerEnquiry = {
        ...payload,
        id: `enq-${Date.now()}`,
        status: 'Open',
        createdAt: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
      };
      setEnquiries((prev) => [enq, ...prev]);
      showToast('Message received in SPEXSY demo inbox');
    },
    [showToast]
  );

  const markEnquiryReplied = useCallback((id: string) => {
    setEnquiries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, status: 'Replied' } : e))
    );
  }, []);

  const addSampleProduct = useCallback(
    (product: Product) => {
      setProducts((prev) => [product, ...prev]);
      showToast(`Added sample frame "${product.name}"`);
    },
    [showToast]
  );

  const updateProductPrice = useCallback(
    (productId: string, priceInr: number) => {
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, priceInr } : p))
      );
      showToast('Updated sample catalogue price');
    },
    [showToast]
  );

  const updateStudioMeta = useCallback(
    (studioId: string, patch: Partial<StudioBranch>) => {
      setStudios((prev) =>
        prev.map((s) => (s.id === studioId ? { ...s, ...patch } : s))
      );
      showToast('Updated studio configuration');
    },
    [showToast]
  );

  const toggleServiceActive = useCallback((serviceId: ServiceId) => {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, active: !s.active } : s))
    );
  }, []);

  const applyAuthenticatedCustomer = useCallback(
    (profile: PublicCustomerProfile) => {
      setCustomer((prev) => ({
        ...prev,
        customerId: profile.customerId,
        signedIn: true,
        name: profile.fullName,
        mobileNumber: profile.mobileMasked,
        email: profile.email || '',
        mobileVerified: profile.mobileVerified,
        emailVerified: profile.emailVerified,
        preferredStoreId: profile.preferredStoreId || prev.preferredStoreId,
        birthMonth: profile.birthMonth || prev.birthMonth,
        registeredAt: new Date(profile.registeredAt).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        welcomeVoucherIssued: true,
      }));
      setAuthStatus('authenticated');
      setRegisteredCustomersCount((c) => (c < 4 ? 4 : c));

      if (typeof window !== 'undefined') {
        const guestWishlist = !customer.signedIn ? [...prefs.wishlistIds] : [];
        void (async () => {
          try {
            if (guestWishlist.length > 0) {
              for (const pid of guestWishlist) {
                await customerApi.addWishlistItem(pid).catch(() => undefined);
              }
            }
            const wl = await customerApi.getWishlist();
            setPrefs((prev) => ({ ...prev, wishlistIds: wl.productIds }));
          } catch {
            // Ignore if offline
          }
        })();
      }
    },
    [customer.signedIn, prefs.wishlistIds]
  );

  const sessionRequestSeqRef = useRef(0);

  const refreshSession = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const seq = ++sessionRequestSeqRef.current;
    try {
      const session = await authApi.getSession();
      if (seq !== sessionRequestSeqRef.current) return;
      if (session.authProvider) {
        setAuthProvider(session.authProvider);
      }
      if (session.authenticated && session.customer) {
        applyAuthenticatedCustomer(session.customer);
      } else {
        setCustomer((prev) => ({
          ...prev,
          customerId: '',
          signedIn: false,
          name: '',
          mobileNumber: '',
          email: '',
          mobileVerified: false,
          emailVerified: false,
          registeredAt: '',
          welcomeVoucherIssued: false,
        }));
        setAuthStatus('signed_out');
      }
    } catch (err) {
      if (seq !== sessionRequestSeqRef.current) return;
      // Do not treat transient 429 or network/timeout errors as an unauthenticated session
      if (
        err instanceof ApiClientError &&
        (err.statusCode === 429 || err.code === 'NETWORK_ERROR' || err.code === 'TIMEOUT_ERROR')
      ) {
        return;
      }
      setAuthStatus('signed_out');
    }
  }, [applyAuthenticatedCustomer]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const signOutCustomer = useCallback(async () => {
    try {
      await authApi.logout();
      sessionStorage.removeItem('spexsy_checkout_fulfilment');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete server sign-out. Please try again.';
      showToast(message);
      return;
    }
    setCustomer((prev) => ({
      ...prev,
      customerId: '',
      signedIn: false,
      name: '',
      mobileNumber: '',
      email: '',
      mobileVerified: false,
      emailVerified: false,
      registeredAt: '',
      welcomeVoucherIssued: false,
    }));
    setAuthStatus('signed_out');
    setPrefs((prev) => ({ ...prev, wishlistIds: [] }));
    setDeliveryPreference(DEFAULT_DELIVERY_PREF);
    try {
      sessionStorage.removeItem(DELIVERY_PREF_SESSION_KEY);
    } catch {
      // ignore
    }
    journeyService.clearSessionOnLogout();
    showToast('Signed out of your SPEXSY session');
  }, [showToast]);

  const updateCustomerProfile = useCallback(
    (patch: Partial<CustomerProfile>) => {
      setCustomer((prev) => ({ ...prev, ...patch }));
      showToast('Profile preferences updated');
    },
    [showToast]
  );

  const wishlistIdsRef = useRef(prefs.wishlistIds);
  wishlistIdsRef.current = prefs.wishlistIds;

  const refreshProducts = useCallback(async () => {
    if (typeof window === 'undefined') return;
    productsRequestedRef.current = true;
    setProductsLoading(true);
    setProductsError(null);
    try {
      const first = await spexsyApi.fetchProducts({ page: 1, limit: 50 });
      const all = [...first.products];
      const totalPages = first.pagination?.totalPages ?? 1;
      for (let page = 2; page <= totalPages; page += 1) {
        const next = await spexsyApi.fetchProducts({ page, limit: 50 });
        all.push(...next.products);
      }
      setProducts(all as unknown as Product[]);
    } catch (err) {
      setProductsError(err instanceof Error ? err.message : 'Unable to load spectacle catalog.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  const ensureProductsLoaded = useCallback(() => {
    if (typeof window === 'undefined' || productsRequestedRef.current) return;
    void refreshProducts();
  }, [refreshProducts]);

  const refreshDeliveryStores = useCallback(async () => {
    if (typeof window === 'undefined') return;
    deliveryStoresRequestedRef.current = true;
    setDeliveryStoresLoading(true);
    setDeliveryStoresError(null);
    try {
      const res = await deliveryApi.listPublicStores();
      setDeliveryStores(res.stores);
    } catch (err) {
      setDeliveryStoresError(
        err instanceof Error ? err.message : 'Could not fetch Bengaluru branch delivery configs.'
      );
    } finally {
      setDeliveryStoresLoading(false);
    }
  }, []);

  const ensureDeliveryStoresLoaded = useCallback(() => {
    if (typeof window === 'undefined' || deliveryStoresRequestedRef.current) return;
    void refreshDeliveryStores();
  }, [refreshDeliveryStores]);

  const updateDeliveryPreference = useCallback((patch: Partial<DeliveryPreferenceState>) => {
    setDeliveryPreference((prev) => {
      const next: DeliveryPreferenceState = {
        ...prev,
        ...patch,
        selectedStoreId:
          patch.selectedStoreId === 'mallathalli'
            ? 'mallathalli'
            : patch.selectedStoreId === 'kengeri'
              ? 'kengeri'
              : prev.selectedStoreId,
        preferredMode:
          patch.preferredMode === 'local_delivery'
            ? 'local_delivery'
            : patch.preferredMode === 'store_pickup'
              ? 'store_pickup'
              : prev.preferredMode,
      };
      try {
        window.sessionStorage.setItem(DELIVERY_PREF_SESSION_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const clearDeliveryPreference = useCallback(() => {
    setDeliveryPreference(DEFAULT_DELIVERY_PREF);
    try {
      window.sessionStorage.removeItem(DELIVERY_PREF_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const openFrameRequestModal = useCallback((prefill?: RequestFramePrefill) => {
    setFrameRequestModalPrefill(prefill ?? {});
  }, []);

  const closeFrameRequestModal = useCallback(() => {
    setFrameRequestModalPrefill(null);
  }, []);

  const value = useMemo<SpexsyContextValue>(
    () => ({
      products,
      productsLoading,
      productsError,
      ensureProductsLoaded,
      refreshProducts,
      addSampleProduct,
      updateProductPrice,
      studios,
      updateStudioMeta,
      services,
      toggleServiceActive,
      deliveryStores,
      deliveryStoresLoading,
      deliveryStoresError,
      ensureDeliveryStoresLoaded,
      refreshDeliveryStores,
      deliveryPreference,
      updateDeliveryPreference,
      clearDeliveryPreference,
      wishlistIds: prefs.wishlistIds,
      toggleWishlist,
      compareIds: prefs.compareIds,
      toggleCompare,
      clearCompare,
      recentlyViewedIds: prefs.recentlyViewedIds,
      markViewed,
      recentSearches: prefs.recentSearches,
      recordSearch,
      slotAvailability,
      getSlotState,
      toggleSlotDisabled,
      appointments,
      submitAppointmentRequest,
      updateAppointmentStatus,
      rescheduleAppointment,
      repairs,
      submitRepairRequest,
      updateRepairStatus,
      enquiries,
      submitEnquiry,
      markEnquiryReplied,
      customer,
      authStatus,
      authProvider,
      registeredCustomersCount,
      applyAuthenticatedCustomer,
      refreshSession,
      signOutCustomer,
      updateCustomerProfile,
      quickPreviewProduct,
      setQuickPreviewProduct,
      frameRequestModalPrefill,
      openFrameRequestModal,
      closeFrameRequestModal,
      bookingPrefill,
      setBookingPrefill,
      toastMessage,
      showToast,
      selectedOfferId,
      setSelectedOfferId,
      offersSourcePage,
      setOffersSourcePage,
      offersTriggerMinimised,
      minimiseOffersTrigger,
      restoreOffersTrigger,
      dashboardOffersDismissed,
      dismissDashboardOffers,
      restoreDashboardOffers,
      offersHighlightPending,
      markOffersHighlightSeen,
    }),
    [
      products,
      productsLoading,
      productsError,
      ensureProductsLoaded,
      refreshProducts,
      addSampleProduct,
      updateProductPrice,
      studios,
      updateStudioMeta,
      services,
      toggleServiceActive,
      deliveryStores,
      deliveryStoresLoading,
      deliveryStoresError,
      ensureDeliveryStoresLoaded,
      refreshDeliveryStores,
      deliveryPreference,
      updateDeliveryPreference,
      clearDeliveryPreference,
      updateProductPrice,
      studios,
      updateStudioMeta,
      services,
      toggleServiceActive,
      prefs.wishlistIds,
      toggleWishlist,
      prefs.compareIds,
      toggleCompare,
      clearCompare,
      prefs.recentlyViewedIds,
      markViewed,
      prefs.recentSearches,
      recordSearch,
      slotAvailability,
      getSlotState,
      toggleSlotDisabled,
      appointments,
      submitAppointmentRequest,
      updateAppointmentStatus,
      rescheduleAppointment,
      repairs,
      submitRepairRequest,
      updateRepairStatus,
      enquiries,
      submitEnquiry,
      markEnquiryReplied,
      customer,
      authStatus,
      authProvider,
      registeredCustomersCount,
      applyAuthenticatedCustomer,
      refreshSession,
      signOutCustomer,
      updateCustomerProfile,
      quickPreviewProduct,
      frameRequestModalPrefill,
      openFrameRequestModal,
      closeFrameRequestModal,
      bookingPrefill,
      toastMessage,
      showToast,
      selectedOfferId,
      offersSourcePage,
      offersTriggerMinimised,
      minimiseOffersTrigger,
      restoreOffersTrigger,
      dashboardOffersDismissed,
      dismissDashboardOffers,
      restoreDashboardOffers,
      offersHighlightPending,
      markOffersHighlightSeen,
    ]
  );

  return <SpexsyContext.Provider value={value}>{children}</SpexsyContext.Provider>;
}

export function useSpexsy() {
  const ctx = useContext(SpexsyContext);
  if (!ctx) throw new Error('useSpexsy must be used inside SpexsyProvider');
  return ctx;
}
