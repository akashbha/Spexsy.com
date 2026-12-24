import {RequestLink} from '../seo/Locator'
import {track} from '../seo/analytics'
import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ImagePlus,
  Info,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { frameRequestAdapter } from '../services/spexsyPlatformAdapter';
import { FrameRequest } from '../types/platform';
import { ResilientImage } from './ResilientImage';

const SHAPE_OPTIONS = [
  'Square',
  'Rectangle',
  'Round',
  'Cat-Eye',
  'Aviator',
  'Geometric',
  'Browline / Clubmaster',
  'Oval',
  'Oversized',
  'Rimless',
  'Wayfarer',
  'Shield / Wrap',
];

const MATERIAL_OPTIONS = [
  'Bio-Acetate',
  'Beta-Titanium',
  'Mixed Acetate & Metal',
  'Flexible TR-90',
  'Open to Stylist Recommendation',
];

export function RequestFrameModal() {
  const {
    frameRequestModalPrefill,
    closeFrameRequestModal,
    studios,
    customer,
  } = useSpexsy();
  const { submitFrameRequest } = usePlatform();

  const [frameName, setFrameName] = useState('');
  const [category, setCategory] = useState<'Eyeglasses' | 'Sunglasses' | 'Computer' | 'Kids'>(
    'Eyeglasses'
  );
  const [preferredShape, setPreferredShape] = useState('Geometric');
  const [preferredColour, setPreferredColour] = useState('Cobalt / Obsidian');
  const [preferredMaterial, setPreferredMaterial] = useState('Bio-Acetate');
  const [preferredStoreId, setPreferredStoreId] = useState(
    customer.preferredStoreId || studios[0]?.id || 'spexsy-kengeri'
  );
  const [customerName, setCustomerName] = useState(customer.name || '');
  const [mobileNumber, setMobileNumber] = useState(customer.mobileNumber || '');
  const [email, setEmail] = useState(customer.email || '');
  const [notes, setNotes] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | undefined>();
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | undefined>();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<FrameRequest | null>(null);

  useEffect(() => {
    if (!frameRequestModalPrefill) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeFrameRequestModal();
    };
    window.addEventListener('keydown', onKey);
    setSubmittedRecord(null);
    setUploadError(null);
    setUploadedFileName(undefined);
    setUploadedPreviewUrl(undefined);
    setFrameName(frameRequestModalPrefill.frameName || '');
    setCategory(frameRequestModalPrefill.category || 'Eyeglasses');
    setPreferredShape(frameRequestModalPrefill.preferredShape || 'Geometric');
    setPreferredColour(frameRequestModalPrefill.preferredColour || 'Open to Studio Finishes');
    setPreferredMaterial(frameRequestModalPrefill.preferredMaterial || 'Bio-Acetate');
    setNotes(frameRequestModalPrefill.notes || '');
    setCustomerName(customer.name || '');
    setMobileNumber(customer.mobileNumber || '');
    setEmail(customer.email || '');
    setPreferredStoreId(customer.preferredStoreId || studios[0]?.id || 'spexsy-kengeri');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [frameRequestModalPrefill, customer, studios, closeFrameRequestModal]);

  const handleFileChange = (file?: File) => {
    setUploadError(null);
    if (!file) return;
    const check = frameRequestAdapter.validateReferenceImage(file);
    if (!check.valid) {
      setUploadError(check.error || 'Invalid image');
      return;
    }
    setUploadedFileName(file.name);
    setUploadedPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const chosenStore =
      studios.find((s) => s.id === preferredStoreId) || studios[0];
    track("frame_trial_requested",true);
    const rec = submitFrameRequest({
      customerName: customerName.trim() || 'SPEXSY Guest',
      mobileNumber: mobileNumber.trim() || 'Pending mobile',
      email: email.trim() || undefined,
      productId: frameRequestModalPrefill?.productId,
      frameName: frameName.trim() || `${preferredShape} ${category} Enquiry`,
      category,
      preferredShape,
      preferredColour: preferredColour.trim() || 'Open to suggestions',
      preferredMaterial,
      previewImageUrl: frameRequestModalPrefill?.previewImageUrl,
      uploadedReferenceName: uploadedFileName,
      uploadedReferenceUrl: uploadedPreviewUrl,
      preferredStoreId: chosenStore.id,
      preferredStoreName: chosenStore.name,
      notes: notes.trim() || undefined,
    });
    setSubmittedRecord(rec);
  };

  return (
    <AnimatePresence>
      {frameRequestModalPrefill && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] bg-black/65 backdrop-blur-xs flex items-center justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Request This Frame"
          onClick={closeFrameRequestModal}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-xl h-full bg-[#F8F6EF] text-[#151515] overflow-y-auto shadow-2xl border-l border-[#E4E0D5] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 z-10 bg-[#151515] text-[#F8F6EF] px-6 py-5 flex items-center justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D7F542]">
                  OFFLINE STUDIO ENQUIRY · NO ONLINE CHECKOUT
                </p>
                <h2 className="mt-1 font-display text-xl font-bold">
                  Request This Frame
                </h2>
              </div>
              <button
                type="button"
                onClick={closeFrameRequestModal}
                aria-label="Close request frame drawer"
                className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 flex-1">
              {submittedRecord ? (
                <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
                  <div className="w-12 h-12 rounded-2xl bg-[#D7F542] text-[#151515] flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-mono text-xs font-bold text-[#3448F5]">
                      REFERENCE: {submittedRecord.referenceCode} · SAVED PREVIEW
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-bold">
                      Frame enquiry preview
                    </h3>
                    <p className="mt-2 text-sm text-[#52524E] leading-relaxed">
                      Ask {submittedRecord.preferredStoreName} about {submittedRecord.frameName}. This preview stays in your browser.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs text-[#52524E] space-y-1">
                    <p>
                      <strong>Status:</strong> Preview only
                    </p>
                    <p>
                      <strong>Important:</strong> Submitting a request checks store
                      availability and does not represent an instant purchase or
                      guaranteed stock reservation.
                    </p>
                  </div>

                  <RequestLink id={submittedRecord.preferredStoreId} service="frame-trial"/>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to="/account"
                      onClick={closeFrameRequestModal}
                      className="px-5 py-3 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold hover:bg-[#3448F5] hover:text-white transition-colors"
                    >
                      Track in My Account
                    </Link>
                    <Link
                      to="/book"
                      onClick={closeFrameRequestModal}
                      className="px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold hover:bg-[#c8e733] transition-colors"
                    >
                      Also Book Studio Visit
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Optional Frame Preview Card */}
                  {frameRequestModalPrefill.previewImageUrl && (
                    <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-white border border-[#E4E0D5]">
                      <div className="w-20 h-16 rounded-xl overflow-hidden bg-[#F8F6EF] shrink-0">
                        <ResilientImage
                          src={frameRequestModalPrefill.previewImageUrl}
                          alt={frameName || 'Selected frame'}
                          fallbackTitle={frameName || 'SPEXSY Frame'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#3448F5] font-semibold">
                          SELECTED STYLE REFERENCE
                        </p>
                        <p className="font-display text-base font-bold truncate">
                          {frameName || preferredShape}
                        </p>
                        <p className="text-xs text-[#52524E]">
                          {category} · {preferredShape}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Honest Non-Reservation Notice */}
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#3448F5]/8 border border-[#3448F5]/20 text-xs text-[#151515]">
                    <Info className="w-4 h-4 text-[#3448F5] shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong>In-Store Verification:</strong> Requesting a frame notifies
                      your chosen SPEXSY Bengaluru studio to verify availability and
                      invite you for an in-store trial. It does not guarantee instant
                      stock reservation or online checkout.
                    </p>
                  </div>

                  {/* Frame Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold mb-1.5">
                        Frame Name or Style Reference *
                      </label>
                      <input
                        type="text"
                        required
                        value={frameName}
                        onChange={(e) => setFrameName(e.target.value)}
                        placeholder="e.g., Prism 01 Geometric, Gold Aviator, or Custom Style"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl focus:outline-none focus:border-[#3448F5]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1.5">Category</label>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(
                            e.target.value as
                              | 'Eyeglasses'
                              | 'Sunglasses'
                              | 'Computer'
                              | 'Kids'
                          )
                        }
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      >
                        <option value="Eyeglasses">Eyeglasses</option>
                        <option value="Sunglasses">Sunglasses</option>
                        <option value="Computer">Computer Eyewear</option>
                        <option value="Kids">Kids Eyewear</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1.5">
                        Preferred Shape
                      </label>
                      <select
                        value={preferredShape}
                        onChange={(e) => setPreferredShape(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      >
                        {SHAPE_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1.5">
                        Preferred Colour / Finish
                      </label>
                      <input
                        type="text"
                        value={preferredColour}
                        onChange={(e) => setPreferredColour(e.target.value)}
                        placeholder="e.g., Tortoise, Matte Black, Gold"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1.5">
                        Preferred Material
                      </label>
                      <select
                        value={preferredMaterial}
                        onChange={(e) => setPreferredMaterial(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      >
                        {MATERIAL_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Optional External Inspiration Image Upload */}
                  <div className="p-4 rounded-2xl bg-white border border-dashed border-[#151515]/30 space-y-2.5">
                    <label className="flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
                      <span className="inline-flex items-center gap-2">
                        <ImagePlus className="w-4 h-4 text-[#3448F5]" />
                        Upload Inspiration Photo (Optional — JPG/PNG/WebP, max 6 MB)
                      </span>
                      <span className="px-3 py-1 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] text-[11px]">
                        Choose File
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => handleFileChange(e.target.files?.[0])}
                      />
                    </label>
                    <p className="text-[11px] text-[#52524E]">
                      Seen a specific eyewear silhouette outside our lookbook? Attach a
                      reference photo so our stylists can check close studio matches.
                    </p>
                    {uploadError && (
                      <p className="text-xs font-semibold text-red-600">{uploadError}</p>
                    )}
                    {uploadedPreviewUrl && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={uploadedPreviewUrl}
                          alt="Uploaded frame reference"
                          className="w-16 h-12 rounded-lg object-cover border border-[#E4E0D5]"
                        />
                        <span className="text-xs font-mono text-[#151515] truncate">
                          {uploadedFileName} (in-memory preview)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Preferred SPEXSY Store */}
                  <div>
                    <label className="block text-xs font-bold mb-1.5">
                      Preferred SPEXSY Bengaluru Store *
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {studios.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setPreferredStoreId(s.id)}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            preferredStoreId === s.id
                              ? 'bg-[#151515] text-[#F8F6EF] border-[#151515]'
                              : 'bg-white text-[#151515] border-[#E4E0D5] hover:border-[#151515]'
                          }`}
                        >
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold">
                            <Store className="w-3.5 h-3.5 text-[#D7F542]" />
                            {s.locality}
                          </p>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              preferredStoreId === s.id
                                ? 'text-[#F8F6EF]/70'
                                : 'text-[#52524E]'
                            }`}
                          >
                            {s.name}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <RequestLink id={preferredStoreId} service="frame-trial"/><p className="text-xs">Optional preview only. Use sample details below.</p>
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
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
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
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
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
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold mb-1.5">
                        Additional Styling or Fit Notes
                      </label>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Bridge width preference, prescription lens interest, or preferred studio visit window..."
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E4E0D5] rounded-xl"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 px-5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Submit Frame Request to Studio
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
