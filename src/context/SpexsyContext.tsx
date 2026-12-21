import {track} from '../seo/analytics'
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
import { INITIAL_SAMPLE_PRODUCTS } from '../data/catalogData';
import { INITIAL_STUDIOS, STUDIO_SERVICES } from '../data/storesData';
import {
  createInitialDemoAppointments,
  createInitialDemoEnquiries,
  createInitialDemoRepairs,
  createInitialSlotAvailability,
  DEFAULT_PREFS, preferencesService,
} from '../services/spexsyServices';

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
  addSampleProduct: (product: Product) => void;
  updateProductPrice: (productId: string, priceInr: number) => void;
  studios: StudioBranch[];
  updateStudioMeta: (studioId: string, patch: Partial<StudioBranch>) => void;
  services: StudioService[];
  toggleServiceActive: (serviceId: ServiceId) => void;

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
    payload: Omit<AppointmentRequest, 'id' | 'referenceCode' | 'isDemoRequest' | 'status' | 'createdAt'>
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

  // Demo Customer Account (in-memory only, never localStorage)
  customer: CustomerProfile;
  registeredCustomersCount: number;
  registerDemoCustomer: (payload: {
    name: string;
    mobileNumber: string;
    email: string;
    mobileVerified: boolean;
    emailVerified: boolean;
    preferredStoreId?: string;
    birthMonth?: string;
  }) => { isFirstTimeRegistration: boolean; customerId: string };
  signInDemoCustomer: (name: string, mobile: string, email: string) => void;
  signOutDemoCustomer: () => void;
  requestPasswordResetDemo: (contact: string) => void;
  updateCustomerProfile: (patch: Partial<CustomerProfile>) => void;

  // Global UI Modals & Feedback
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickPreviewProduct: Product | null;
  setQuickPreviewProduct: (product: Product | null) => void;
  frameRequestModalPrefill: RequestFramePrefill | null;
  openFrameRequestModal: (prefill?: RequestFramePrefill) => void;
  closeFrameRequestModal: () => void;
  bookingPrefill: BookingPrefill;
  setBookingPrefill: (prefill: BookingPrefill) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const SpexsyContext = createContext<SpexsyContextValue | null>(null);

export function SpexsyProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_SAMPLE_PRODUCTS);
  const [studios, setStudios] = useState<StudioBranch[]>(INITIAL_STUDIOS);
  const [services, setServices] = useState<StudioService[]>(STUDIO_SERVICES);

  // Non-sensitive local preferences only
  const [prefs, setPrefs] = useState<LocalPreferences>(DEFAULT_PREFS);
  useEffect(()=>{setPrefs(preferencesService.load())},[]);

  // In-memory demo operational state
  const [slotAvailability, setSlotAvailability] = useState<SlotAvailabilityRecord>(() =>
    createInitialSlotAvailability()
  );
  const [appointments, setAppointments] = useState<AppointmentRequest[]>(() =>
    createInitialDemoAppointments()
  );
  const [repairs, setRepairs] = useState<RepairRequest[]>(() =>
    createInitialDemoRepairs()
  );
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>(() =>
    createInitialDemoEnquiries()
  );

  const [customer, setCustomer] = useState<CustomerProfile>({
    customerId: 'demo-cust-aarav-01',
    signedIn: true,
    name: 'Aarav Demo Guest',
    mobileNumber: '98XXX-XXXXX (Demo)',
    email: 'guest@example.com',
    mobileVerified: true,
    emailVerified: true,
    preferredStoreId: 'spexsy-kengeri',
    birthMonth: 'October',
    registeredAt: '12 Feb 2026',
    welcomeVoucherIssued: true,
    smsUpdates: true,
    emailUpdates: false,
  });
  const [registeredCustomersCount, setRegisteredCustomersCount] = useState<number>(3);
  const [registeredContacts, setRegisteredContacts] = useState<Set<string>>(
    () => new Set(['guest@example.com'])
  );

  // Global overlays
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickPreviewProduct, setQuickPreviewProduct] = useState<Product | null>(null);
  const [frameRequestModalPrefill, setFrameRequestModalPrefill] =
    useState<RequestFramePrefill | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<BookingPrefill>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);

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
      setPrefs((prev) => {
        const exists = prev.wishlistIds.includes(productId);
        const next = exists
          ? prev.wishlistIds.filter((id) => id !== productId)
          : [productId, ...prev.wishlistIds];
        if(!exists)track('wishlist_add');
        showToast(exists ? 'Removed from saved frames' : 'Saved frame to wishlist');
        return { ...prev, wishlistIds: next };
      });
    },
    [showToast]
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

  const submitAppointmentRequest = useCallback<
    SpexsyContextValue['submitAppointmentRequest']
  >(
    (payload) => {
      const record: AppointmentRequest = {
        ...payload,
        id: `apt-${Date.now()}`,
        referenceCode: `DEMO-SPX-${Math.floor(1000 + Math.random() * 9000)}`,
        isDemoRequest: true,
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
      showToast(`Demo request ${record.referenceCode} submitted (Pending store confirmation)`);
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

  const registerDemoCustomer = useCallback<
    SpexsyContextValue['registerDemoCustomer']
  >(
    (payload) => {
      const normalizedEmail = payload.email.trim().toLowerCase();
      const normalizedMobile = payload.mobileNumber.replace(/\D/g, '');
      const alreadyRegistered =
        (normalizedEmail && registeredContacts.has(normalizedEmail)) ||
        (normalizedMobile.length >= 8 && registeredContacts.has(normalizedMobile));

      const newCustomerId = alreadyRegistered
        ? customer.customerId
        : `demo-cust-${Date.now().toString(36)}`;

      if (!alreadyRegistered) {
        setRegisteredContacts((prev) => {
          const next = new Set(prev);
          if (normalizedEmail) next.add(normalizedEmail);
          if (normalizedMobile) next.add(normalizedMobile);
          return next;
        });
        setRegisteredCustomersCount((c) => c + 1);
      }

      setCustomer((prev) => ({
        ...prev,
        customerId: newCustomerId,
        signedIn: true,
        name: payload.name.trim() || 'SPEXSY Member',
        mobileNumber: payload.mobileNumber.trim(),
        email: payload.email.trim(),
        mobileVerified: payload.mobileVerified,
        emailVerified: payload.emailVerified,
        preferredStoreId: payload.preferredStoreId || prev.preferredStoreId,
        birthMonth: payload.birthMonth || prev.birthMonth,
        registeredAt: new Date().toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        welcomeVoucherIssued: true,
      }));

      showToast(
        alreadyRegistered
          ? 'Welcome back! Signed in (welcome voucher is issued once per account).'
          : 'Account registered (Demo) — ₹500 Welcome Voucher unlocked!'
      );
      return {
        isFirstTimeRegistration: !alreadyRegistered,
        customerId: newCustomerId,
      };
    },
    [customer.customerId, registeredContacts, showToast]
  );

  const signInDemoCustomer = useCallback(
    (name: string, mobileNumber: string, email: string) => {
      setCustomer((prev) => ({
        ...prev,
        signedIn: true,
        name: name.trim() || prev.name || 'SPEXSY Guest',
        mobileNumber: mobileNumber.trim() || prev.mobileNumber,
        email: email.trim() || prev.email,
      }));
      showToast('Signed into SPEXSY demo session (returning login — no duplicate voucher issued)');
    },
    [showToast]
  );

  const signOutDemoCustomer = useCallback(() => {
    setCustomer((prev) => ({ ...prev, signedIn: false }));
    showToast('Signed out of demo session');
  }, [showToast]);

  const requestPasswordResetDemo = useCallback(
    (contact: string) => {
      showToast(
        `Password reset link preview queued for ${contact.trim() || 'your registered contact'} (Demo)`
      );
    },
    [showToast]
  );

  const updateCustomerProfile = useCallback(
    (patch: Partial<CustomerProfile>) => {
      setCustomer((prev) => ({ ...prev, ...patch }));
      showToast('Demo profile preferences updated');
    },
    [showToast]
  );

  const openFrameRequestModal = useCallback((prefill?: RequestFramePrefill) => {
    setFrameRequestModalPrefill(prefill ?? {});
  }, []);

  const closeFrameRequestModal = useCallback(() => {
    setFrameRequestModalPrefill(null);
  }, []);

  const value = useMemo<SpexsyContextValue>(
    () => ({
      products,
      addSampleProduct,
      updateProductPrice,
      studios,
      updateStudioMeta,
      services,
      toggleServiceActive,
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
      registeredCustomersCount,
      registerDemoCustomer,
      signInDemoCustomer,
      signOutDemoCustomer,
      requestPasswordResetDemo,
      updateCustomerProfile,
      searchOpen,
      setSearchOpen,
      quickPreviewProduct,
      setQuickPreviewProduct,
      frameRequestModalPrefill,
      openFrameRequestModal,
      closeFrameRequestModal,
      bookingPrefill,
      setBookingPrefill,
      toastMessage,
      showToast,
    }),
    [
      products,
      addSampleProduct,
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
      registeredCustomersCount,
      registerDemoCustomer,
      signInDemoCustomer,
      signOutDemoCustomer,
      requestPasswordResetDemo,
      updateCustomerProfile,
      searchOpen,
      quickPreviewProduct,
      frameRequestModalPrefill,
      openFrameRequestModal,
      closeFrameRequestModal,
      bookingPrefill,
      toastMessage,
      showToast,
    ]
  );

  return <SpexsyContext.Provider value={value}>{children}</SpexsyContext.Provider>;
}

export function useSpexsy() {
  const ctx = useContext(SpexsyContext);
  if (!ctx) throw new Error('useSpexsy must be used inside SpexsyProvider');
  return ctx;
}
