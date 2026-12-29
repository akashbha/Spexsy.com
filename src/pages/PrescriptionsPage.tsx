import { DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
  UploadCloud,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { prescriptionAdapter } from '../services/spexsyPlatformAdapter';
import { SpexsyLogo } from '../components/SpexsyLogo';

import { careApi } from '../services/careApi';
import type { CustomerPrescription } from '../../shared/contracts/care';

function PrescriptionHistory() {
  const [rows, setRows] = useState<CustomerPrescription[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void careApi.listPrescriptions().then(result => {
      if (active) setRows(result.prescriptions);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  return (
    <main className="min-h-screen bg-[#F8F6EF] spx-section px-4 sm:px-8">
      <section className="max-w-2xl mx-auto bg-white rounded-2xl p-6 sm:p-8 space-y-5">
        <h1 className="font-display font-bold text-2xl">Prescription history</h1>
        {failed ? <p role="alert">Could not load your history. Reload to retry.</p> :
          !rows ? <p role="status">Loading history…</p> :
          !rows.length ? <p>No prescriptions recorded.</p> :
          rows.map(row => <p key={row.id}>{new Date(row.createdAt).toLocaleDateString('en-IN')} · {row.status.replace(/_/g,' ')}</p>)}
        <p>Online file upload is unavailable. Please bring your prescription to your studio.</p>
        <Link to="/stores" className="inline-block text-[#3448F5] font-bold">Find a studio</Link>
      </section>
    </main>
  );
}

export function PrescriptionsPage() {

  const { customer, studios, authStatus } = useSpexsy();
  const { prescriptions, addPrescriptionSubmission } = usePlatform();

  const [storeId, setStoreId] = useState(studios[0]?.id || 'spexsy-kengeri');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileCandidate = (file: File | undefined) => {
    setErrorMsg(null);
    if (!file) return;
    const check = prescriptionAdapter.validateFile(file);
    if (!check.valid) {
      setErrorMsg(check.error || 'Invalid file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    handleFileCandidate(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedFile) {
      setErrorMsg('Please select or drop a JPG, PNG, WebP, or PDF prescription file.');
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    const result = await prescriptionAdapter.simulateSecureUpload(
      selectedFile,
      (pct) => setUploadProgress(pct)
    );

    const chosenStudio = studios.find((s) => s.id === storeId) || studios[0];
    addPrescriptionSubmission({
      referenceCode: result.referenceCode,
      customerId: customer.customerId,
      customerName: customer.name,
      storeId: chosenStudio.id,
      storeName: chosenStudio.name,
      fileName: selectedFile.name,
      fileType: selectedFile.type,
      fileSizeBytes: selectedFile.size,
      previewUrl: result.previewUrl,
      notes: notes.trim() || undefined,
    });

    setUploading(false);
    setUploadProgress(0);
    setSelectedFile(null);
    setPreviewUrl(null);
    setNotes('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (authStatus === 'checking') return <p role="status">Checking your session…</p>;
  if (import.meta.env.PROD && customer.signedIn) return <PrescriptionHistory key={customer.customerId} />;
  if (!customer.signedIn) {
    return (
      <div className="bg-[#F8F6EF] min-h-screen spx-section">
        <div className="max-w-lg mx-auto px-4 sm:px-8">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-8 text-center space-y-4">
            <SpexsyLogo variant="stacked" theme="light" size="sm" className="mx-auto items-center" />
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#3448F5]">
              <Lock className="w-4 h-4" />
              PROTECTED PRESCRIPTION PORTAL
            </div>
            <h1 className="font-display text-2xl font-bold text-[#151515]">
              Customer Sign-In Required
            </h1>
            <p className="text-xs text-[#52524E] leading-relaxed">
              Sign in to view your prescription history. Bring new prescriptions to your studio.
            </p>
              <Link
              to="/account?redirect=/prescriptions"
              className="inline-flex min-h-[44px] items-center px-5 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
            >
              Sign In to Continue
            </Link>
            <div className="pt-2 flex flex-wrap justify-center gap-3 text-xs">
              <Link to="/book?service=eye-checkup" className="text-[#3448F5] font-semibold hover:underline">
                Book an In-Store Eye Checkup
              </Link>
              <Link to="/stores" className="text-[#52524E] hover:underline">
                Find a Studio
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell space-y-10">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2.5">
            <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
            <p className="font-mono text-xs text-[#3448F5] font-semibold">
              PRESCRIPTION UPLOAD · PRE-VISIT PREPARATION
            </p>
          </div>
          <h1 className="font-display text-[clamp(2.1rem,4vw,3.5rem)] font-bold tracking-tight text-[#151515]">
            Submit Your Optical Prescription
          </h1>
          <p className="text-sm text-[#52524E] leading-relaxed">
            Share your latest prescription ahead of a Bengaluru studio consultation. Our optometrists review each submission in store before recommending lens powers.
          </p>
        </div>

        {/* Security & Preview Mode Notice */}
        <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#D7F542] shrink-0 mt-0.5" />
            <p className="leading-relaxed text-white/85">
              <strong>Privacy Notice:</strong> Files remain only in your current browser session preview and are never saved permanently on public browsers. Bring a copy or WhatsApp only upon speaking directly with your optician.
            </p>
          </div>
          <Link
            to="/stores"
            className="text-[#D7F542] font-bold hover:underline shrink-0"
          >
            Contact a Studio
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Uploader Card */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-6 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-[#151515]">
              Upload Prescription File
            </h2>

            <div>
              <label htmlFor="rx-store" className="block text-xs font-bold mb-1.5">
                Preferred Review Studio
              </label>
              <select
                id="rx-store"
                name="storeId"
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
                className="spexsy-input w-full px-3.5 py-2.5 text-sm"
              >
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Drag and Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`p-8 rounded-2xl border-2 border-dashed text-center transition-colors cursor-pointer space-y-3 ${
                dragActive
                  ? 'border-[#3448F5] bg-[#DCD2FF]/25'
                  : 'border-[#E4E0D5] bg-[#F8F6EF] hover:border-[#151515]'
              }`}
            >
              <UploadCloud className="w-9 h-9 text-[#3448F5] mx-auto" aria-hidden="true" />
              <div>
                <p className="font-display text-base font-bold text-[#151515]">
                  Drag &amp; drop prescription here, or click to browse
                </p>
                <p className="text-xs text-[#52524E] mt-1">
                  Accepted formats: JPG, PNG, WebP, or PDF · Maximum size 10 MB
                </p>
              </div>
              <input
                ref={fileInputRef}
                name="prescriptionFile"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => handleFileCandidate(e.target.files?.[0])}
                className="hidden"
              />
            </div>

            {/* File Preview */}
            {selectedFile && (
              <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Selected prescription preview"
                      className="w-14 h-14 rounded-lg object-cover border border-[#E4E0D5] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-[#151515] text-[#D7F542] flex items-center justify-center shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#151515] truncate">
                      {selectedFile.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#52524E]">
                      {(selectedFile.size / 1024).toFixed(0)} KB · {selectedFile.type}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setSelectedFile(null);
                    setPreviewUrl(null);
                  }}
                  aria-label="Remove selected file"
                  className="p-2 text-[#52524E] hover:text-[#DC2626] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Animated Progress Bar */}
            {uploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between font-mono text-[11px] font-bold">
                  <span>Encrypting &amp; Staging Preview Upload...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#ECE9DF] overflow-hidden">
                  <motion.div
                    className="h-full bg-[#3448F5]"
                    animate={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="rx-notes" className="block text-xs font-bold mb-1.5">
                Optional Context Notes
              </label>
              <textarea
                id="rx-notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="E.g. Looking for screen comfort lenses or upgrading current frame..."
                className="spexsy-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="text-xs font-semibold text-[#DC2626] flex items-center gap-1.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="w-full py-3.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {uploading ? 'Submitting Prescription...' : 'Submit Prescription (Demo Preview)'}
            </button>
          </form>

          {/* Authorised Customer Submission History */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#151515]">
                Your Submission History ({prescriptions.length})
              </h2>
              <span className="font-mono text-[11px] text-[#52524E]">
                FLOW: SUBMITTED REVIEWED
              </span>
            </div>

            {prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#3448F5]">
                    {rx.referenceCode}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-lg font-mono text-[11px] font-bold ${
                      rx.status === 'Reviewed'
                        ? 'bg-[#D7F542] text-[#151515]'
                        : 'bg-[#DCD2FF] text-[#151515]'
                    }`}
                  >
                    {rx.status}
                  </span>
                </div>

                <div className="flex items-start gap-3">
                  {rx.previewUrl ? (
                    <img
                      src={rx.previewUrl}
                      alt={rx.fileName}
                      className="w-16 h-16 rounded-lg object-cover border border-[#E4E0D5] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] flex items-center justify-center shrink-0">
                      <FileText className="w-6 h-6 text-[#151515]" />
                    </div>
                  )}
                  <div className="space-y-1 min-w-0">
                    <p className="font-display text-base font-bold text-[#151515] truncate">
                      {rx.fileName}
                    </p>
                    <p className="text-xs text-[#52524E]">
                      {rx.storeName} · Submitted {rx.submittedAt}
                    </p>
                    {rx.notes && (
                      <p className="text-xs text-[#151515]/80 pt-1">{rx.notes}</p>
                    )}
                  </div>
                </div>

                {/* 2-Stage Status Indicator */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#F2EFE7] text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#151515]">
                    <CheckCircle2 className="w-4 h-4 text-[#3448F5]" />
                    1. Submitted
                  </div>
                  <div
                    className={`flex items-center gap-1.5 font-bold ${
                      rx.status === 'Reviewed'
                        ? 'text-[#151515]'
                        : 'text-[#52524E]/50'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 ${
                        rx.status === 'Reviewed' ? 'text-[#151515]' : 'opacity-40'
                      }`}
                    />
                    2. Reviewed by Optometrist
                  </div>
                </div>

                {rx.staffReviewNote && (
                  <div className="p-3.5 rounded-xl bg-[#F8F6EF] text-xs text-[#151515] space-y-1">
                    <p className="font-bold">
                      Staff Note ({rx.reviewedBy || 'Studio Optometry'}):
                    </p>
                    <p className="text-[#52524E]">{rx.staffReviewNote}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
