import {StoreLinks,RequestLink} from '../seo/Locator'
import {track} from '../seo/analytics'
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  Clock,
  Loader2,
  MapPin,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AppointmentRequest, ServiceId } from '../types/spexsy';
import { getUpcomingDates } from '../data/storesData';
import { FRAME_SHAPES, SUNGLASSES_SHAPES } from '../data/frameShapesData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { spexsyApi } from '../services/spexsyApi';
import { ApiClientError } from '../services/apiClient';
import type { AvailabilitySlotItem } from '../../shared/contracts/api';
import { appointmentApi } from '../services/appointmentApi';
import { repairAdapter } from '../services/spexsyPlatformAdapter';
import { journeyService, type BookingProgressState } from '../services/journeyService';
import { SpexsyLogo } from '../components/SpexsyLogo';
import { BookingResumeCard } from '../components/ContinueJourney';

const STEP_LABELS = ['Service', 'Studio', 'Date & Time', 'Details', 'Review'];

export function BookAppointmentPage() {

  const [searchParams] = useSearchParams();
  const {
    services,
    studios,
    products,
    wishlistIds,
    bookingPrefill,
    setBookingPrefill,
    submitAppointmentRequest,
    rescheduleAppointment,
    updateAppointmentStatus,
  } = useSpexsy();
  const { createTrackedRepair } = usePlatform();

  const activeServices = services.filter((s) => s.active);
  const upcomingDates = useMemo(() => getUpcomingDates(10), []);

  const queryService = searchParams.get('service') as ServiceId | null;
  const queryShapeSlug = searchParams.get('shape');
  const queryCategory = searchParams.get('category');
  const resolvedQueryShape = queryShapeSlug
    ? (() => {
        const pool =
          queryCategory === 'sunglasses' ? SUNGLASSES_SHAPES : FRAME_SHAPES;
        const found =
          pool.find((s) => s.slug === queryShapeSlug.toLowerCase()) ||
          SUNGLASSES_SHAPES.find((s) => s.slug === queryShapeSlug.toLowerCase()) ||
          FRAME_SHAPES.find((s) => s.slug === queryShapeSlug.toLowerCase());
        const baseName = found?.name || queryShapeSlug;
        return queryCategory === 'sunglasses'
          ? `${baseName} Sunglasses`
          : baseName;
      })()
    : undefined;
  const initialPreferredShape =
    resolvedQueryShape || bookingPrefill.preferredShape || '';

  const initialService: ServiceId =
    (queryService && activeServices.some((s) => s.id === queryService)
      ? queryService
      : bookingPrefill.serviceId) ||
    activeServices[0]?.id ||
    'eye-checkup';

  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState<ServiceId>(initialService);
  const [storeId, setStoreId] = useState<string>(
    searchParams.get("store") || bookingPrefill.storeId || studios[0]?.id || 'spexsy-kengeri'
  );
  const [dateIso, setDateIso] = useState<string>(upcomingDates[0]?.iso || '');
  const [timeSlot, setTimeSlot] = useState<string>('');
  const [trialFrameIds, setTrialFrameIds] = useState<string[]>(
    bookingPrefill.trialFrameIds || []
  );
  const [preferredShape, setPreferredShape] = useState<string>(initialPreferredShape);

  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState(
    bookingPrefill.notes ||
      (initialPreferredShape
        ? `Interested in trying ${initialPreferredShape} eyewear silhouettes in-store.`
        : '')
  );
  const [repairFrameModel, setRepairFrameModel] = useState('');
  const [repairPhotoFile, setRepairPhotoFile] = useState<File | null>(null);
  const [repairPhotoPreview, setRepairPhotoPreview] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [submittedRecord, setSubmittedRecord] = useState<AppointmentRequest | null>(null);
  const [createdRepairRef, setCreatedRepairRef] = useState<string | null>(null);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);

  const [savedBooking, setSavedBooking] = useState<BookingProgressState | null>(null);
  const [resumeSlotWarning, setResumeSlotWarning] = useState(false);

  const restoreSavedBooking = () => {
    const saved = journeyService.load().booking;
    if (!saved) return;
    const validService = activeServices.some((s) => s.id === saved.serviceId)
      ? saved.serviceId
      : activeServices[0]?.id || 'eye-checkup';
    const validStudios = studios.filter((st) => st.availableServiceIds.includes(validService));
    const validStore = validStudios.some((st) => st.id === saved.storeId)
      ? saved.storeId
      : validStudios[0]?.id || studios[0]?.id || 'spexsy-kengeri';
    const validDate = upcomingDates.some((d) => d.iso === saved.dateIso)
      ? saved.dateIso
      : upcomingDates[0]?.iso || '';
    setServiceId(validService);
    setStoreId(validStore);
    setDateIso(validDate);
    // A resumed appointment must use current server availability before review.
    setTimeSlot(saved.timeSlot || '');
    setResumeSlotWarning(saved.step >= 3);
    refreshSlots(n => n + 1);
    setTrialFrameIds(
      saved.trialFrameIds.filter((id) => products.some((p) => p.id === id))
    );
    if (saved.preferredShape) setPreferredShape(saved.preferredShape);
    setStep(Math.min(2, Math.max(1, saved.step)));
    setSavedBooking(null);
  };

  useEffect(() => {
    const store = journeyService.load();
    if (store.booking && step === 0 && !submittedRecord) {
      if (searchParams.get('resume') === '1') {
        restoreSavedBooking();
      } else {
        setSavedBooking(store.booking);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist ONLY non-sensitive booking progress (never PII/notes/photos)
  useEffect(() => {
    if (submittedRecord) {
      journeyService.clearBooking();
      return;
    }
    if (step >= 1 && step <= 4) {
      journeyService.saveBooking({
        step,
        serviceId,
        storeId,
        dateIso,
        timeSlot,
        trialFrameIds,
        preferredShape,
      });
    }
  }, [step, serviceId, storeId, dateIso, timeSlot, trialFrameIds, preferredShape, submittedRecord]);

  // Sync URL query param or prefill
  useEffect(() => {
    if (queryService && activeServices.some((s) => s.id === queryService)) {
      setServiceId(queryService);
    } else if (bookingPrefill.serviceId) {
      setServiceId(bookingPrefill.serviceId);
    }
    const requested=searchParams.get("store")||bookingPrefill.storeId; if(requested)setStoreId(requested);
    if (bookingPrefill.trialFrameIds && bookingPrefill.trialFrameIds.length > 0) {
      setTrialFrameIds(bookingPrefill.trialFrameIds);
    }
    const nextShape = resolvedQueryShape || bookingPrefill.preferredShape;
    if (nextShape) {
      setPreferredShape(nextShape);
      setNotes((prev) =>
        prev.trim()
          ? prev
          : bookingPrefill.notes ||
            `Interested in trying ${nextShape} eyewear silhouettes in-store.`
      );
    }
    return () => setBookingPrefill({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryService, queryShapeSlug]);

  // Clean up object URL on unmount or change
  useEffect(() => {
    return () => {
      if (repairPhotoPreview) URL.revokeObjectURL(repairPhotoPreview);
    };
  }, [repairPhotoPreview]);

  useEffect(() => {
    if (!step || submittedRecord) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const guard = (e: MouseEvent) => {
      const link = (e.target as Element).closest('a');
      if (
        !link ||
        link.target ||
        e.ctrlKey ||
        e.metaKey ||
        !link.href.startsWith(location.origin) ||
        (link.pathname === '/book' && link.search === location.search)
      )
        return;
      if (!window.confirm('Leave this booking? Your entered details will be lost.')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', guard, true);
    };
  }, [step, submittedRecord]);

  useEffect(() => {
    if (step && !submittedRecord) {
      const timer = window.setTimeout(() => {
        const row = document.getElementById('booking-steps');
        const current = row?.querySelector<HTMLElement>('[aria-current="step"]');
        if (row && current) row.scrollLeft = current.offsetLeft - row.offsetLeft - 8;
        row?.scrollIntoView({ block: 'start' });
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [step, submittedRecord]);

  // Only show stores supporting the selected service
  const eligibleStudios = useMemo(
    () => studios.filter((st) => st.availableServiceIds.includes(serviceId)),
    [studios, serviceId]
  );

  // Ensure storeId stays valid for eligibleStudios
  useEffect(() => {
    if (
      eligibleStudios.length > 0 &&
      !eligibleStudios.some((st) => st.id === storeId)
    ) {
      setStoreId(eligibleStudios[0].id);
    }
  }, [eligibleStudios, storeId]);

  const [slotRevision, refreshSlots] = useState(0);
  const [availability, setAvailability] = useState<AvailabilitySlotItem[] | null>();
  useEffect(() => {
    let current = true;
    setAvailability(undefined);
    void spexsyApi.fetchStores().then(async stores => {
      const branch = stores.find(s => s.id === storeId);
      if (!branch) throw new Error('Unknown studio');
      const { slots } = await appointmentApi.getStoreAvailability(branch.slug, dateIso, serviceId);
      if (!current) return;
      setAvailability(slots);
      setTimeSlot(previous => slots.some(s => s.available && s.timeSlot === previous)
        ? previous : slots.find(s => s.available)?.timeSlot ?? '');
    }).catch(() => {
      if (current) { setAvailability(null); setTimeSlot(''); }
    });
    return () => { current = false; };
  }, [storeId, dateIso, serviceId, slotRevision]);

  const selectedService =
    activeServices.find((s) => s.id === serviceId) || activeServices[0];
  const selectedStudio =
    eligibleStudios.find((s) => s.id === storeId) || eligibleStudios[0] || studios[0];
  const selectedDate =
    upcomingDates.find((d) => d.iso === dateIso) || upcomingDates[0];

  const isRepairService = serviceId === 'eyewear-repair';

  const toggleTrialFrame = (id: string) => {
    setTrialFrameIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 5)
    );
  };

  const handleRepairPhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = repairAdapter.validateRepairPhoto(file);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Invalid image file.');
      return;
    }
    if (repairPhotoPreview) URL.revokeObjectURL(repairPhotoPreview);
    setRepairPhotoFile(file);
    setRepairPhotoPreview(URL.createObjectURL(file));
  };

  const clearRepairPhoto = () => {
    if (repairPhotoPreview) URL.revokeObjectURL(repairPhotoPreview);
    setRepairPhotoFile(null);
    setRepairPhotoPreview(null);
  };

  const goNext = () => {
    setErrorMsg(null);
    if (step === 1 && eligibleStudios.length === 0) {
      setErrorMsg('No studio currently supports this service.');
      return;
    }
    if (step === 2 && !availability?.some(s => s.timeSlot === timeSlot && s.available)) {
      setErrorMsg('Please select an available time slot to continue.');
      return;
    }
    if (step === 3) {
      const digitsOnly = mobileNumber.replace(/\D/g, '');
      const tenDigitIndian =
        digitsOnly.length === 12 && digitsOnly.startsWith('91')
          ? digitsOnly.slice(2)
          : digitsOnly.length === 11 && digitsOnly.startsWith('0')
            ? digitsOnly.slice(1)
            : digitsOnly;
      if (customerName.trim().length < 2) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (!/^[6-9]\d{9}$/.test(tenDigitIndian)) {
        setErrorMsg('Please enter a valid 10-digit Indian mobile number (starting with 6–9).');
        return;
      }
      if (isRepairService && repairFrameModel.trim().length < 2) {
        setErrorMsg('Please enter the frame model or eyewear type needing repair.');
        return;
      }
      if (!consent) {
        setErrorMsg(
          'Please confirm consent so you can review and share this appointment summary.'
        );
        return;
      }
    }
    if(step===0&&serviceId==="eye-checkup")track("eye_checkup_started");
    setStep((s) => Math.min(4, s + 1));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (step < 4 || submitting) return;
    setErrorMsg(null);

    const todayIso = new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"});
    if (dateIso <= todayIso) {
      setErrorMsg(
        'Past or same-day dates cannot be selected. Please pick an upcoming date.'
      );
      setStep(2);
      return;
    }
    if (!availability?.some(s => s.timeSlot === timeSlot && s.available)) {
      setErrorMsg('That time slot is no longer available. Please choose another slot.');
      setStep(2);
      return;
    }

    setSubmitting(true);

    try {
      const { appointment } = await appointmentApi.createAppointment({
        storeId: selectedStudio.id,
        serviceId: selectedService.id,
        dateIst: selectedDate.iso,
        timeSlot,
        customerNotes: [
          preferredShape ? `Preferred Frame Shape: ${preferredShape}` : '',
          notes.trim(),
          isRepairService ? 'Frame: ' + repairFrameModel.trim() : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      });

      if(serviceId==="eye-checkup")track("eye_checkup_requested",true);
      if(serviceId==="frame-trial")track("frame_trial_requested",true);
      const created = submitAppointmentRequest({
        id: appointment.id,
        referenceCode: appointment.reference,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        storeId: selectedStudio.id,
        storeName: selectedStudio.name,
        dateIso: selectedDate.iso,
        dateLabel: selectedDate.label,
        timeSlot,
        customerName: customerName.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim() || undefined,
        notes: [
          preferredShape ? `Preferred Frame Shape: ${preferredShape}` : '',
          notes.trim(),
          isRepairService ? 'Frame: ' + repairFrameModel.trim() : '',
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
        trialFrameIds,
      });


    if (isRepairService) {
      const tracked = createTrackedRepair({
        customerName: customerName.trim(),
        mobileNumber: mobileNumber.trim(),
        storeId: selectedStudio.id,
        storeName: selectedStudio.name,
        frameModel: repairFrameModel.trim() || 'Customer Eyewear Frame',
        issueDescription: notes.trim() || 'In-store eyewear repair assessment requested.',
        photoName: repairPhotoFile?.name,
      });
      setCreatedRepairRef(tracked.referenceCode);
    } else {
      setCreatedRepairRef(null);
    }

      setSubmitting(false);
      journeyService.clearBooking();
      setSavedBooking(null);
      setSubmittedRecord(created);
      refreshSlots(n => n + 1);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiClientError && err.code === 'SLOT_UNAVAILABLE') {
        setTimeSlot('');
        setStep(2);
        refreshSlots(n => n + 1);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit appointment request.');
    }
  };

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="max-w-[1060px] mx-auto px-4 sm:px-8">
        <div className="mb-10">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              BOOK · SPEXSY STUDIO APPOINTMENTS
            </p>
          </div>
          <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.5rem)] font-bold tracking-tight text-[#151515]">
            Book an Eye Checkup in Bengaluru
          </h1>
          <p className="mt-2 text-sm text-[#52524E] max-w-2xl">
            Sign in to request an appointment. Choose a studio and time, then check your account for confirmation.
          </p>
        </div>

        <StoreLinks id={step>0?storeId:bookingPrefill.storeId||searchParams.get("store")||undefined} />
        {!submittedRecord && step === 0 && savedBooking && (
          <div className="my-6">
            <BookingResumeCard
              step={savedBooking.step}
              serviceLabel={activeServices.find((s) => s.id === savedBooking.serviceId)?.name}
              studioLabel={studios.find((s) => s.id === savedBooking.storeId)?.locality}
              slotInvalid={Boolean(savedBooking.timeSlot && availability &&
                savedBooking.storeId === storeId && savedBooking.dateIso === dateIso &&
                !availability.some(s => s.timeSlot === savedBooking.timeSlot && s.available))}
              onContinue={restoreSavedBooking}
              onStartAgain={() => {
                journeyService.clearBooking();
                setSavedBooking(null);
                setStep(0);
              }}
              onDismiss={() => {
                journeyService.dismissBooking();
                setSavedBooking(null);
              }}
            />
          </div>
        )}
        {resumeSlotWarning && !submittedRecord && (
          <div role="status" className="my-4 rounded-xl bg-[#FFF0E8] border border-[#FF794A]/40 px-4 py-3 text-xs text-[#151515]">
            Please confirm your current appointment time before continuing.
          </div>
        )}
        {/* Submitted Confirmation Receipt */}
        {submittedRecord ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-[#151515]/15 rounded-2xl p-7 sm:p-10 space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#E4E0D5]">
              <div className="space-y-2.5">
                <SpexsyLogo variant="full" theme="light" size="xs" />
                <div>
                  <p className="font-mono text-xs font-bold text-[#3448F5]">
                    APPOINTMENT REQUEST
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                    <Calendar className="sx-confirm inline mr-2" size={18}/>Request Reference: {submittedRecord.referenceCode}
                  </h2>
                </div>
              </div>
              <span className="px-3.5 py-1.5 rounded-lg bg-[#DCD2FF] text-[#151515] font-mono text-xs font-bold">
                {submittedRecord.status}
              </span>
            </div>

            <div className="bg-[#FFF0E8] border border-[#FF794A]/35 rounded-xl p-4 flex items-start gap-3 text-xs text-[#151515]">
              <AlertCircle className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Your account shows the latest status. Please wait for studio confirmation before travelling.
              </p>
            </div>

            {submittedRecord.status!=="Cancelled"&&<RequestLink id={submittedRecord.storeId} service={submittedRecord.serviceId}/>}
            {createdRepairRef && (
              <div className="bg-[#D7F542]/35 border border-[#151515]/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#151515]">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#151515]" />
                  <span>
                    Check the repair tracker for a confirmed ticket number.
                  </span>
                </div>
                <Link
                  to="/repairs"
                  className="font-bold text-[#3448F5] hover:underline"
                >
                  Track Repair Status
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
                <p className="text-xs text-[#52524E]">Service</p>
                <p className="font-bold text-[#151515] mt-0.5">{submittedRecord.serviceName}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
                <p className="text-xs text-[#52524E]">Studio Branch</p>
                <p className="font-bold text-[#151515] mt-0.5">{submittedRecord.storeName}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
                <p className="text-xs text-[#52524E]">Requested Slot</p>
                <p className="font-mono font-bold text-[#151515] mt-0.5 tabular-nums">
                  {submittedRecord.dateLabel} · {submittedRecord.timeSlot}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
                <p className="text-xs text-[#52524E]">Guest</p>
                <p className="font-bold text-[#151515] mt-0.5">
                  {submittedRecord.customerName} ({submittedRecord.mobileNumber})
                </p>
              </div>
            </div>

            {submittedRecord.trialFrameIds.length > 0 && (
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
                <p className="text-xs text-[#52524E] mb-1.5">Attached Frames for In-Store Trial</p>
                <p className="text-sm font-semibold text-[#151515]">
                  {submittedRecord.trialFrameIds
                    .map((id) => products.find((p) => p.id === id)?.name || id)
                    .join(' · ')}
                </p>
              </div>
            )}

            {errorMsg && <p role="alert">{errorMsg}</p>}
            {rescheduleOpen && submittedRecord.status !== 'Cancelled' && (
              <div className="p-5 rounded-xl bg-[#F8F6EF] border border-[#3448F5]/30 space-y-3">
                <p className="text-xs font-bold text-[#151515]">Choose a new available slot:</p>
                {availability === undefined && <p role="status">Checking studio availability…</p>}
                {availability === null && <button type="button" onClick={() => refreshSlots(n => n + 1)}>Retry loading times</button>}
                {availability && !availability.some(s => s.available && s.timeSlot !== submittedRecord.timeSlot) &&
                  <p role="status">No other times are available on this date.</p>}
                <div className="flex flex-wrap gap-2">
                  {availability?.map(({ timeSlot: slot, available }) => {
                    const disabled = !available || slot === submittedRecord.timeSlot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={disabled || submitting}
                        onClick={async () => {
                          setSubmitting(true);
                          setErrorMsg(null);
                          try {
                            await appointmentApi.rescheduleMyAppointment(submittedRecord.id, {
                              dateIst: submittedRecord.dateIso, timeSlot: slot,
                            });
                          } catch (err) {
                            if (err instanceof ApiClientError && err.code === 'SLOT_UNAVAILABLE') {
                              refreshSlots(n => n + 1);
                              setErrorMsg('That time was just taken or blocked. Your original booking is unchanged. Choose another time.');
                            } else {
                              setErrorMsg('Unable to confirm this change. Check the appointment in your account.');
                            }
                            return;
                          } finally {
                            setSubmitting(false);
                          }
                          refreshSlots(n => n + 1);
                          rescheduleAppointment(
                            submittedRecord.id,
                            submittedRecord.dateIso,
                            submittedRecord.dateLabel,
                            slot
                          );
                          setSubmittedRecord((prev) =>
                            prev ? { ...prev, timeSlot: slot } : prev
                          );
                          setRescheduleOpen(false);
                        }}
                        className={`px-3 py-1.5 rounded-lg font-mono text-xs border cursor-pointer ${
                          disabled
                            ? 'opacity-35 line-through cursor-not-allowed border-[#E4E0D5]'
                            : 'bg-white border-[#E4E0D5] hover:border-[#3448F5]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {submittedRecord.status !== 'Cancelled' && (
                <>
                  <button
                    type="button"
                    onClick={() => setRescheduleOpen((o) => !o)}
                    className="px-4 py-2.5 text-xs font-bold bg-[#151515] text-[#F8F6EF] rounded-xl cursor-pointer"
                  >
                    {rescheduleOpen ? 'Close Reschedule' : 'Reschedule Slot'}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setSubmitting(true);
                      setErrorMsg(null);
                      try {
                        await appointmentApi.cancelMyAppointment(submittedRecord.id);
                      } catch {
                        setErrorMsg('Unable to confirm cancellation. Check the appointment in your account.');
                        return;
                      } finally {
                        setSubmitting(false);
                      }
                      updateAppointmentStatus(submittedRecord.id, 'Cancelled');
                      setSubmittedRecord((prev) =>
                        prev ? { ...prev, status: 'Cancelled' } : prev
                      );
                    }}
                    className="px-4 py-2.5 text-xs font-semibold border border-[#E4E0D5] hover:border-[#DC2626] hover:text-[#DC2626] rounded-xl cursor-pointer"
                  >
                    Cancel Request
                  </button>
                </>
              )}
              <Link
                to="/account?tab=appointments"
                className="px-4 py-2.5 text-xs font-bold bg-[#D7F542] text-[#151515] rounded-xl"
              >
                View in Customer Account
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRecord(null);
                  setCreatedRepairRef(null);
                  clearRepairPhoto();
                  setStep(0);
                }}
                className="ml-auto text-xs font-semibold text-[#52524E] hover:text-[#151515] cursor-pointer"
              >
                New Request
              </button>
            </div>
          </motion.div>
        ) : (
          /* 5-Step Interactive Stepper */
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 lg:p-10">
            <div id="booking-steps" className="flex items-center justify-between gap-2 pb-7 border-b border-[#E4E0D5] overflow-x-auto">
              {STEP_LABELS.map((label, idx) => {
                const active = idx === step;
                const done = idx < step;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-current={active?"step":undefined} disabled={idx > step}
                    onClick={() => idx < step && setStep(idx)}
                    className={`flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                      active
                        ? 'text-[#151515]'
                        : done
                          ? 'text-[#3448F5] cursor-pointer'
                          : 'text-[#52524E]/50 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full font-mono text-[11px] flex items-center justify-center ${
                        active
                          ? 'bg-[#D7F542] text-[#151515] font-bold'
                          : done
                            ? 'bg-[#3448F5] text-white'
                            : 'bg-[#F2EFE7] text-[#52524E]'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : idx + 1}
                    </span>
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="mt-8">
              <AnimatePresence mode="wait">
                {/* STEP 1: SERVICE */}
                {step === 0 && (
                  <motion.div
                    key="step-0"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-6"
                  >
                    <h2 className="font-display text-2xl font-bold text-[#151515]">
                      1. Select an in-store service
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {activeServices.map((srv) => {
                        const selected = srv.id === serviceId;
                        return (
                          <button
                            key={srv.id}
                            type="button"
                            onClick={() => setServiceId(srv.id)}
                            className={`text-left p-5 rounded-xl border transition-all cursor-pointer ${
                              selected
                                ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                                : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-display text-lg font-bold">{srv.name}</p>
                              <span
                                className={`font-mono text-xs tabular-nums ${
                                  selected ? 'text-[#D7F542]' : 'text-[#52524E]'
                                }`}
                              >
                                ~{srv.durationMins} min
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs opacity-80 leading-relaxed">
                              {srv.summary}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {preferredShape && !isRepairService && (
                      <div className="p-4 rounded-xl bg-[#EEF1FF] border border-[#3448F5]/25 flex flex-wrap items-center justify-between gap-3 text-xs text-[#151515]">
                        <div>
                          <span className="font-mono text-[11px] font-bold text-[#3448F5]">
                            FRAME SHAPE PREFERENCE ATTACHED
                          </span>
                          <p className="mt-0.5 text-sm font-bold text-[#151515]">
                            {preferredShape} silhouettes — noted for your studio trial
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreferredShape('')}
                          className="text-xs font-semibold text-[#52524E] hover:text-[#151515] cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}

                    {wishlistIds.length > 0 && !isRepairService && (
                      <div className="pt-4 border-t border-[#F2EFE7]">
                        <p className="text-xs font-bold text-[#151515] mb-2">
                          Optional: Attach saved wishlist frames for in-store trial ({trialFrameIds.length} selected)
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {products
                            .filter((p) => wishlistIds.includes(p.id) || trialFrameIds.includes(p.id))
                            .map((p) => {
                              const picked = trialFrameIds.includes(p.id);
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => toggleTrialFrame(p.id)}
                                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                                    picked
                                      ? 'bg-[#3448F5] text-white border-[#3448F5]'
                                      : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5]'
                                  }`}
                                >
                                  {p.name}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* STEP 2: STUDIO (Filtered to only stores supporting selected service) */}
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-6"
                  >
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#151515]">
                        2. Choose a studio supporting {selectedService.name}
                      </h2>
                      <p className="text-xs text-[#52524E] mt-1">
                        Showing {eligibleStudios.length} Bengaluru branch{eligibleStudios.length === 1 ? '' : 'es'} equipped for this service.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {eligibleStudios.map((st) => {
                        const selected = st.id === storeId;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setStoreId(st.id)}
                            className={`text-left p-6 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                              selected
                                ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                                : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs text-[#3448F5] font-semibold">
                                {st.city.toUpperCase()} · {st.verificationStatus.toUpperCase()}
                              </span>
                              {selected && (
                                <span className="text-xs font-bold text-[#D7F542]">Selected</span>
                              )}
                            </div>
                            <h3 className="font-display text-xl font-bold">{st.name}</h3>
                            <p className="text-xs opacity-80 flex items-start gap-2">
                              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#FF794A]" />
                              <span>{st.addressText}</span>
                            </p>
                            <p className="text-xs opacity-65">{st.hoursText}</p>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {/* STEP 3: DATE & TIME */}
                {step === 2 && (
                  <motion.div
                    key="step-2"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-6"
                  >
                    <h2 className="font-display text-2xl font-bold text-[#151515]">
                      3. Pick an upcoming date &amp; time slot
                    </h2>

                    <div>
                      <p className="text-xs font-bold text-[#151515] mb-3">
                        Upcoming Dates (past dates prevented)
                      </p>
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                        {upcomingDates.map((d) => {
                          const active = d.iso === dateIso;
                          return (
                            <button
                              key={d.iso}
                              type="button"
                              onClick={() => setDateIso(d.iso)}
                              className={`py-2.5 px-1.5 rounded-xl border text-center cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#3448F5] text-white border-[#3448F5]'
                                  : 'bg-[#F8F6EF] text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                              }`}
                            >
                              <p className="text-[10px] opacity-75">{d.weekday}</p>
                              <p className="font-mono text-sm font-bold tabular-nums">{d.dayNum}</p>
                              <p className="text-[10px] opacity-75">{d.month}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <p className="text-xs font-bold text-[#151515]">
                          Time Slots for {selectedStudio.locality} · {selectedDate.label}
                        </p>
                        <p className="text-[11px] text-[#52524E]">
                          Clear = Available · Grey = Unavailable / Closed
                        </p>
                      </div>
                      {availability === undefined && <p role="status">Checking studio availability…</p>}
                      {availability === null && <p role="alert">Unable to load times. <button type="button" className="underline" onClick={() => refreshSlots(n => n + 1)}>Retry</button></p>}
                      {availability && !availability.some(s => s.available) && <p role="status">No times available. Please choose another date.</p>}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {availability?.map(({ timeSlot: slot, available }) => {
                          const state = available ? 'available' : 'booked';
                          const isSelected = slot === timeSlot && state === 'available';
                          const isBlocked = state !== 'available';
                          return (
                            <button
                              key={slot}
                              type="button"
                              disabled={isBlocked}
                              onClick={() => { setTimeSlot(slot); setResumeSlotWarning(false); }}
                              className={`py-3 px-3 rounded-xl border font-mono text-xs font-semibold tabular-nums transition-all flex flex-col items-center gap-0.5 ${
                                isSelected
                                  ? 'bg-[#D7F542] text-[#151515] border-[#151515] cursor-pointer'
                                  : isBlocked
                                    ? 'bg-[#F2EFE7] text-[#52524E]/45 border-[#E4E0D5] cursor-not-allowed line-through'
                                    : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#3448F5] cursor-pointer'
                              }`}
                            >
                              <span>{slot}</span>
                              <span className="font-sans text-[10px] font-normal">
                                {isSelected
                                  ? 'Selected'
                                  : isBlocked ? 'Unavailable' : 'Available'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 4: CUSTOMER DETAILS (+ Repair Photo Upload when applicable) */}
                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-5"
                  >
                    <h2 className="font-display text-2xl font-bold text-[#151515]">
                      4. Enter your contact details
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="bk-name" className="block text-xs font-bold text-[#151515] mb-1.5">
                          Full Name *
                        </label>
                        <input
                          id="bk-name"
                          name="name"
                          type="text"
                          autoComplete="name"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Ananya Sharma"
                          className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                        />
                      </div>

                      <div>
                        <label htmlFor="bk-phone" className="block text-xs font-bold text-[#151515] mb-1.5">
                          Mobile Number (10 digits) *
                        </label>
                        <input
                          id="bk-phone"
                          name="tel"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          required
                          value={mobileNumber}
                          onChange={(e) => setMobileNumber(e.target.value)}
                          placeholder="98765 43210"
                          className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="bk-email" className="block text-xs font-bold text-[#151515] mb-1.5">
                          Email Address (Optional)
                        </label>
                        <input
                          id="bk-email"
                          name="email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="ananya@example.com"
                          className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                        />
                      </div>

                      {isRepairService && (
                        <>
                          <div className="sm:col-span-2">
                            <label htmlFor="bk-frame" className="block text-xs font-bold text-[#151515] mb-1.5">
                              Eyewear Frame Model / Brand *
                            </label>
                            <input
                              id="bk-frame"
                              name="frameModel"
                              type="text"
                              required
                              value={repairFrameModel}
                              onChange={(e) => setRepairFrameModel(e.target.value)}
                              placeholder="e.g. Aero 02 Titanium or Acetate Optical Frame"
                              className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                            />
                          </div>

                          <div className="sm:col-span-2 p-4 rounded-xl bg-[#F8F6EF] border border-dashed border-[#151515]/30 space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="bk-repair-photo"
                                className="text-xs font-bold text-[#151515] flex items-center gap-1.5"
                              >
                                <Camera className="w-4 h-4 text-[#3448F5]" />
                                Optional Repair Photo (JPG, PNG, WebP · Max 5 MB)
                              </label>
                              {repairPhotoFile && (
                                <button
                                  type="button"
                                  onClick={clearRepairPhoto}
                                  className="text-xs font-bold text-[#DC2626] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                  Remove
                                </button>
                              )}
                            </div>

                            <input
                              id="bk-repair-photo"
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleRepairPhotoChange}
                              className="block w-full text-xs text-[#52524E] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#151515] file:text-[#F8F6EF] cursor-pointer"
                            />

                            {repairPhotoPreview && (
                              <div className="flex items-center gap-3 pt-1">
                                <img
                                  src={repairPhotoPreview}
                                  alt="Repair issue preview"
                                  className="w-16 h-16 rounded-lg object-cover border border-[#E4E0D5]"
                                />
                                <div className="text-xs">
                                  <p className="font-bold text-[#151515]">
                                    {repairPhotoFile?.name}
                                  </p>
                                  <p className="text-[#52524E]">
                                    Held in temporary session memory only for your preview summary.
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      <div className="sm:col-span-2">
                        <label htmlFor="bk-notes" className="block text-xs font-bold text-[#151515] mb-1.5">
                          Additional Notes
                        </label>
                        <textarea
                          id="bk-notes"
                          name="notes"
                          rows={3}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={
                            isRepairService
                              ? 'Describe the loose hinge, nose pad issue, or alignment concern...'
                              : 'E.g. first-time prescription wearer, kids’ frame check, screen comfort questions...'
                          }
                          className="spexsy-input w-full px-3.5 py-2.5 text-sm"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-3 text-xs text-[#52524E] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-0.5 accent-[#3448F5] w-4 h-4"
                      />
                      <span>
                        I consent to SPEXSY using these details strictly to coordinate my studio appointment request.
                      </span>
                    </label>
                  </motion.div>
                )}

                {/* STEP 5: REVIEW & SUBMIT */}
                {step === 4 && (
                  <motion.div
                    key="step-4"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-6"
                  >
                    <h2 className="font-display text-2xl font-bold text-[#151515]">
                      5. Review your appointment request
                    </h2>

                    <div className="divide-y divide-[#E4E0D5] border border-[#E4E0D5] rounded-xl bg-[#F8F6EF]">
                      {[
                        { label: 'Service', val: selectedService.name, jump: 0 },
                        { label: 'Studio', val: selectedStudio.name, jump: 1 },
                        {
                          label: 'Date & Time',
                          val: `${selectedDate.label} at ${timeSlot}`,
                          jump: 2,
                        },
                        {
                          label: 'Customer',
                          val: `${customerName} · ${mobileNumber}${email ? ` · ${email}` : ''}`,
                          jump: 3,
                        },
                        ...(preferredShape && !isRepairService
                          ? [
                              {
                                label: 'Preferred Frame Shape',
                                val: `${preferredShape} silhouettes`,
                                jump: 0,
                              },
                            ]
                          : []),
                        ...(isRepairService
                          ? [
                              {
                                label: 'Repair Frame & Photo',
                                val: `${repairFrameModel}${repairPhotoFile ? ` · Photo: ${repairPhotoFile.name}` : ''}`,
                                jump: 3,
                              },
                            ]
                          : []),
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="p-4 flex items-center justify-between gap-4 text-sm"
                        >
                          <div>
                            <p className="text-xs text-[#52524E]">{row.label}</p>
                            <p className="font-bold text-[#151515] mt-0.5">{row.val}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setStep(row.jump)}
                            className="text-xs font-bold text-[#3448F5] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs text-[#52524E]">
                      Submitting sends your request to the studio for confirmation. Availability is checked when you submit.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              {errorMsg && (
                <p role="alert" className="mt-5 text-xs font-semibold text-[#DC2626]">
                  {errorMsg}
                </p>
              )}

              <div className="sx-book-actions mt-8 pt-6 border-t border-[#E4E0D5] flex items-center justify-between gap-4">
                <button
                  key="step-back"
                  type="button"
                  disabled={step === 0 || submitting}
                  onClick={() => {
                    setErrorMsg(null);
                    setStep((s) => Math.max(0, s - 1));
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs font-bold text-[#151515] bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>

                {step < 4 ? (
                  <button
                    key="step-continue"
                    type="button"
                    onClick={goNext}
                    className="inline-flex items-center gap-2 min-h-[44px] px-6 py-3 text-xs font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl transition-colors cursor-pointer"
                  >
                    Continue
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    key="step-submit"
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 min-h-[44px] px-7 py-3 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Submitting Request...
                      </>
                    ) : (
                      <>
                        <Calendar className="w-4 h-4" />
                        Submit Appointment Request
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#52524E]">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            Direct confirmation by phone or WhatsApp with Kengeri &amp; Mallathalli
          </span>
          <Link to="/stores" className="font-semibold text-[#3448F5] hover:underline">
            View Studio Hours &amp; Locations
          </Link>
        </div>
      </div>
    </div>
  );
}
