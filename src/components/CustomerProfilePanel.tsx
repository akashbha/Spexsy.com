import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, MapPin, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  CustomerAddress,
  CustomerDeletionRequest,
  CustomerPreferences,
} from '../../shared/contracts/customer';
import { useSpexsy } from '../context/SpexsyContext';
import { ApiClientError } from '../services/apiClient';
import { customerApi } from '../services/customerApi';

export function CustomerProfilePanel() {
  const { customer, studios, applyAuthenticatedCustomer, showToast } = useSpexsy();

  // Profile edit state
  const [fullName, setFullName] = useState(customer.name);
  const [preferredStoreId, setPreferredStoreId] = useState(customer.preferredStoreId);
  const [birthMonth, setBirthMonth] = useState(customer.birthMonth || '');
  const [mobileInput, setMobileInput] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Preferences state
  const [prefs, setPrefs] = useState<CustomerPreferences | null>(null);
  const [prefsSaving, setPrefsSaving] = useState(false);

  // Addresses state
  const [loadError, setLoadError] = useState(false);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [editingAddrId, setEditingAddrId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState(customer.name);
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrLocality, setAddrLocality] = useState('');
  const [addrCity, setAddrCity] = useState('Bengaluru');
  const [addrState, setAddrState] = useState('Karnataka');
  const [addrPin, setAddrPin] = useState('');
  const [addrSaving, setAddrSaving] = useState(false);
  const [addrError, setAddrError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Deletion request state
  const [deletionReq, setDeletionReq] = useState<CustomerDeletionRequest | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(customer.name);
    setPreferredStoreId(customer.preferredStoreId);
    setBirthMonth(customer.birthMonth || '');
  }, [customer.name, customer.preferredStoreId, customer.birthMonth]);

  useEffect(() => {
    if (!editingAddrId && !showAddrForm) {
      setAddrRecipient(customer.name);
    }
  }, [customer.name, editingAddrId, showAddrForm]);

  useEffect(() => {
    if (!customer.signedIn) return;
    let cancelled = false;
    setLoadError(false);
    setAddresses([]);
    setPrefs(null);
    setDeletionReq(null);
    void (async () => {
      try {
        const [addrRes, prefRes, delRes] = await Promise.all([
          customerApi.listAddresses(),
          customerApi.getPreferences(),
          customerApi.getDeletionRequest(),
        ]);
        if (cancelled) return;
        setAddresses(addrRes.addresses);
        setPrefs(prefRes.preferences);
        setDeletionReq(delRes.deletionRequest);
      } catch {
        if (!cancelled) setLoadError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customer.signedIn,customer.customerId]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaving(true);
    try {
      const res = await customerApi.updateProfile({
        fullName: fullName.trim(),
        preferredStoreId,
        ...(birthMonth ? { birthMonth } : {}),
        ...(!customer.mobileNumber && mobileInput.trim() ? { mobileNumber: mobileInput.trim() } : {}),
      });
      applyAuthenticatedCustomer(res.customer);
      setMobileInput('');
      showToast('Profile saved');
    } catch (err) {
      setProfileError(err instanceof ApiClientError ? err.message : 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleTogglePref = async (key: keyof Omit<CustomerPreferences, 'updatedAt'>, val: boolean) => {
    if (!prefs) return;
    setPrefsSaving(true);
    try {
      const res = await customerApi.updatePreferences({ [key]: val });
      setPrefs(res.preferences);
      showToast('Communication preferences updated');
    } catch {
      showToast('Could not update preferences');
    } finally {
      setPrefsSaving(false);
    }
  };

  const resetAddrForm = () => {
    setShowAddrForm(false);
    setEditingAddrId(null);
    setAddrLabel('Home');
    setAddrRecipient(customer.name);
    setAddrPhone('');
    setAddrLine('');
    setAddrLocality('');
    setAddrCity('Bengaluru');
    setAddrState('Karnataka');
    setAddrPin('');
    setAddrError(null);
  };

  const handleSaveAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (addrSaving) return;
    setAddrError(null);
    setAddrSaving(true);
    try {
      const payload = {
        label: addrLabel.trim(),
        recipientName: addrRecipient.trim(),
        contactNumber: addrPhone.trim(),
        addressLine: addrLine.trim(),
        locality: addrLocality.trim(),
        city: addrCity.trim(),
        state: addrState.trim(),
        pinCode: addrPin.trim(),
      };
      if (editingAddrId) {
        await customerApi.updateAddress(editingAddrId, payload);
        showToast('Address updated');
      } else {
        await customerApi.createAddress(payload);
        showToast('Address added');
      }
      const listRes = await customerApi.listAddresses();
      setAddresses(listRes.addresses);
      resetAddrForm();
    } catch (err) {
      setAddrError(err instanceof ApiClientError ? err.message : 'Failed to save address.');
    } finally {
      setAddrSaving(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await customerApi.setDefaultAddress(id);
      const listRes = await customerApi.listAddresses();
      setAddresses(listRes.addresses);
      showToast('Default address updated');
    } catch {
      showToast('Could not update default address');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    try {
      await customerApi.deleteAddress(id);
      const listRes = await customerApi.listAddresses();
      setAddresses(listRes.addresses);
      setConfirmDeleteId(null);
      showToast('Address removed');
    } catch {
      showToast('Could not delete address');
    }
  };

  const handleDeletionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deleteConfirmed) {
      setDeleteError('Please confirm that you want to request account deletion.');
      return;
    }
    setDeleteError(null);
    setDeleteSaving(true);
    try {
      const res = await customerApi.createDeletionRequest(deleteReason.trim() || undefined);
      setDeletionReq(res.deletionRequest);
      setDeleteConfirmed(false);
      setDeleteReason('');
      showToast('Account deletion request submitted');
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : 'Could not submit request.');
    } finally {
      setDeleteSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-6 space-y-6">
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-xl font-bold">Profile &amp; Preferred Studio</h2>
          <div>
            <label htmlFor="prof-fullname" className="block text-xs font-bold mb-1">
              Full Name
            </label>
            <input
              id="prof-fullname"
              name="fullName"
              autoComplete="name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="spexsy-input w-full px-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-mobile" className="block text-xs font-bold mb-1">
                {customer.mobileNumber ? 'Contact Mobile' : 'Add Mobile Number (Optional)'}
              </label>
              {customer.mobileNumber ? (
                <input
                  type="tel"
                  id="prof-mobile"
                  readOnly
                  value={customer.mobileNumber}
                  className="w-full px-3 py-2.5 text-xs bg-[#F4F2EB] border border-[#E4E0D5] rounded-xl text-[#52524E] cursor-not-allowed"
                />
              ) : (
                <input
                  type="tel"
                  id="prof-mobile"
                  inputMode="tel"
                  autoComplete="tel"
                  value={mobileInput}
                  onChange={(e) => setMobileInput(e.target.value)}
                  placeholder="98450 12345 (10 digits)"
                  className="spexsy-input w-full px-3 py-2.5 text-xs"
                />
              )}
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-bold mb-1">Email (Read-Only)</label>
              <input
                type="email"
                id="prof-email"
                readOnly
                value={customer.email}
                className="w-full px-3 py-2.5 text-xs bg-[#F4F2EB] border border-[#E4E0D5] rounded-xl text-[#52524E] cursor-not-allowed"
              />
            </div>
          </div>
          <p className="text-[11px] text-[#52524E]">
            Adding a mobile number helps studio staff coordinate eye checkups, repairs, and local lens delivery.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prof-store" className="block text-xs font-bold mb-1">
                Home Bengaluru Studio
              </label>
              <select
                id="prof-store"
                name="preferredStoreId"
                value={preferredStoreId}
                onChange={(e) => setPreferredStoreId(e.target.value)}
                className="spexsy-input w-full px-3 py-2.5 text-sm"
              >
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prof-birth-month" className="block text-xs font-bold mb-1">
                Birth Month (Birthday Privilege)
              </label>
              <select
                id="prof-birth-month"
                name="birthMonth"
                value={birthMonth}
                onChange={(e) => setBirthMonth(e.target.value)}
                className="spexsy-input w-full px-3 py-2.5 text-sm"
              >
                <option value="">Not specified</option>
                {[
                  'January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December',
                ].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {profileError && (
            <p role="alert" className="text-xs font-semibold text-[#DC2626]">
              {profileError}
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={profileSaving}
              className="px-4 py-2.5 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFullName(customer.name);
                setPreferredStoreId(customer.preferredStoreId);
                setProfileError(null);
              }}
              className="px-4 py-2.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-xl font-bold">Communication Preferences</h2>
          {!prefs ? (
            <p className="text-xs text-[#52524E]">{loadError ? 'Profile settings unavailable. Reload to retry.' : 'Loading preferences…'}</p>
          ) : (
            <div className="space-y-2">
              {(
                [
                  { key: 'appointmentReminders', label: 'Appointment Reminders (Essential)' },
                  { key: 'serviceUpdates', label: 'Order & Repair Service Updates (Essential)' },
                  { key: 'eyeCareReminders', label: 'Annual Eye-Care Reminders' },
                  { key: 'promotionalSms', label: 'Promotional SMS Offers (Marketing)' },
                  { key: 'promotionalEmail', label: 'Studio Care & Lookbook Emails (Marketing)' },
                  { key: 'whatsappUpdates', label: 'WhatsApp Studio Updates (Marketing)' },
                ] as const
              ).filter(item => import.meta.env.DEV || ['appointmentReminders','whatsappUpdates'].includes(item.key)).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between py-1.5 text-sm cursor-pointer"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    name={item.key}
                    disabled={prefsSaving}
                    checked={prefs[item.key]}
                    onChange={(e) => void handleTogglePref(item.key, e.target.checked)}
                    className="accent-[#3448F5] w-4 h-4"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-6 space-y-6">
        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold inline-flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#3448F5]" />
              Delivery Addresses ({addresses.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                resetAddrForm();
                setShowAddrForm(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
            >
              + Add Address
            </button>
          </div>

          {showAddrForm && (
            <form onSubmit={handleSaveAddress} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home / Office)"
                  aria-label="Address label"
                  name="label"
                  className="spexsy-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  placeholder="Recipient Name"
                  aria-label="Recipient name"
                  name="recipientName"
                  autoComplete="name"
                  className="spexsy-input px-3 py-2 text-xs"
                />
                <input
                  type="tel"
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="10-digit Mobile"
                  aria-label="Recipient mobile number"
                  name="contactNumber"
                  inputMode="tel"
                  autoComplete="tel"
                  className="spexsy-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  placeholder="6-digit PIN (e.g. 560060)"
                  aria-label="6-digit PIN code"
                  name="pinCode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  className="spexsy-input px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder="House / Flat / Street Address"
                aria-label="Street address"
                name="addressLine"
                autoComplete="address-line1"
                className="spexsy-input w-full px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={addrLocality}
                  onChange={(e) => setAddrLocality(e.target.value)}
                  placeholder="Locality"
                  aria-label="Locality"
                  name="locality"
                  autoComplete="address-line2"
                  className="spexsy-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City"
                  aria-label="City"
                  name="city"
                  autoComplete="address-level2"
                  className="spexsy-input px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State"
                  aria-label="State"
                  name="state"
                  autoComplete="address-level1"
                  className="spexsy-input px-3 py-2 text-xs"
                />
              </div>
              {addrError && <p className="text-xs font-semibold text-[#DC2626]">{addrError}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={addrSaving}
                  className="px-3.5 py-2 rounded-lg bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
                >
                  {addrSaving ? 'Saving...' : editingAddrId ? 'Update Address' : 'Save Address'}
                </button>
                <button
                  type="button"
                  onClick={resetAddrForm}
                  className="px-3.5 py-2 rounded-lg bg-white border border-[#E4E0D5] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {loadError ? <p role="alert">Address history unavailable.</p> : addresses.length === 0 ? (
            <p className="text-xs text-[#52524E]">No saved addresses yet.</p>
          ) : (
            <div className="space-y-2.5">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#151515]">
                      {addr.label} · {addr.recipientName}{' '}
                      {addr.isDefault && (
                        <span className="ml-1.5 px-2 py-0.5 rounded bg-[#D7F542] text-[10px] font-mono">
                          DEFAULT
                        </span>
                      )}
                    </p>
                    <p className="text-[#52524E]">
                      {addr.addressLine}, {addr.locality}, {addr.city} - {addr.pinCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefault(addr.id)}
                        className="font-semibold text-[#3448F5] cursor-pointer"
                      >
                        Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddrId(addr.id);
                        setAddrLabel(addr.label);
                        setAddrRecipient(addr.recipientName);
                        setAddrPhone(addr.contactNumber);
                        setAddrLine(addr.addressLine);
                        setAddrLocality(addr.locality);
                        setAddrCity(addr.city);
                        setAddrState(addr.state);
                        setAddrPin(addr.pinCode);
                        setShowAddrForm(true);
                      }}
                      className="font-semibold text-[#151515] cursor-pointer"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === addr.id ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteAddress(addr.id)}
                        className="font-bold text-[#DC2626] cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(addr.id)}
                        aria-label={`Delete ${addr.label} address`}
                        className="text-[#52524E] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#D7F542]">
            <Lock className="w-5 h-5" />
            <p className="font-mono text-xs font-semibold">
              PRIVACY &amp; ACCOUNT DELETION
            </p>
          </div>
          {loadError ? <p role="alert">Request status unavailable.</p> : deletionReq ? (
            <p className="text-xs text-[#D7F542]">
              Deletion request <strong>{deletionReq.referenceCode}</strong> is currently{' '}
              <strong>{deletionReq.status}</strong>.
            </p>
          ) : (
            <form onSubmit={handleDeletionSubmit} className="space-y-3">
              <p className="text-xs text-white/75">
                You may request account deletion. Requests are reviewed by SPEXSY support and do not immediately purge active clinical records.
              </p>
              <input
                type="text"
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Optional reason for deletion request"
                aria-label="Optional reason for deletion request"
                name="reason"
                className="w-full px-3 py-2 text-xs bg-white/10 border border-white/20 rounded-xl text-white placeholder:text-white/50"
              />
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  name="confirmDeletion"
                  checked={deleteConfirmed}
                  onChange={(e) => setDeleteConfirmed(e.target.checked)}
                  className="accent-[#D7F542]"
                />
                <span>I confirm I want to request deletion of my SPEXSY account.</span>
              </label>
              {deleteError && <p className="text-xs text-red-400">{deleteError}</p>}
              <button
                type="submit"
                disabled={deleteSaving}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-red-600 text-xs font-bold cursor-pointer"
              >
                {deleteSaving ? 'Submitting...' : 'Request Account Deletion'}
              </button>
            </form>
          )}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
            <Link
              to="/prescriptions"
              className="px-4 py-2 rounded-xl bg-[#D7F542] text-[#151515] text-xs font-bold"
            >
              Open Prescription Portal
            </Link>
            <span className="inline-flex items-center gap-1.5 text-xs text-white/75">
              <ShieldCheck className="w-4 h-4 text-[#D7F542]" />
              Server-isolated customer session
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
