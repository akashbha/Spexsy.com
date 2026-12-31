import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Coins,
  Eye,
  Glasses,
  QrCode,
  Sliders,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { voucherApi } from '../services/voucherApi';
import { loyaltyApi } from '../services/loyaltyApi';
import type { CoinRedemptionRequest } from '../../shared/contracts/loyalty';
import type { StaffVoucherValidationResult, VoucherAnalyticsSummary } from '../../shared/contracts/vouchers';
import {
  ContactLensFulfilmentStatus,
  FrameRequestStatus,
} from '../types/platform';

const FRAME_STATUS_OPTIONS: FrameRequestStatus[] = [
  'Submitted',
  'Under Review',
  'Availability Confirmed',
  'Ready for Store Visit',
  'Completed',
  'Unavailable',
  'Cancelled',
];

const CL_STATUS_OPTIONS: ContactLensFulfilmentStatus[] = [
  'Submitted',
  'Under Review',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
  'Unavailable',
];

function LoyaltySetting({ kind }: { kind: 'coins' | 'validity' }) {
  const coins = kind === 'coins';
  const label = coins ? 'Daily Check-In Coins' : 'Voucher Validity (Days)';
  const [current, setCurrent] = useState<number>();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    const load = coins
      ? loyaltyApi.getRewardConfig().then(r => Number(r.rewardConfig.dailyCheckinCoins))
      : voucherApi.getPublicConfig().then(r => r.config.validityDays);
    void load.then(value => {
      if (!Number.isInteger(value)) throw new Error();
      if (active) {
        setCurrent(value);
        setDraft(String(value));
      }
    }).catch(() => { if (active) setMessage('Could not load ' + label + '.'); });
    return () => { active = false; };
  }, [coins, label]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || current === undefined) return;
    setBusy(true);
    setMessage('');
    try {
      const value = Number(draft);
      const saved = coins
        ? Number((await loyaltyApi.staffUpdateRewardConfig({ dailyCheckinCoins: value })).rewardConfig.dailyCheckinCoins)
        : (await voucherApi.adminUpdateConfig({ validityDays: value })).config.validityDays;
      if (saved !== value) throw new Error();
      setCurrent(saved);
      setMessage('Saved');
    } catch {
      setMessage('Save could not be confirmed. Reload before retrying.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-1">
      <label className="block font-bold">{label}
        <input type="number" required min={coins ? 1 : 7} max={coins ? 10 : 365}
          disabled={busy || current === undefined} value={draft}
          onChange={e => { setDraft(e.target.value); setMessage(''); }}
          className="mt-1 w-full rounded-lg border bg-[#F8F6EF] px-3 py-2" />
      </label>
      <button type="submit" aria-label={'Save ' + label}
        disabled={busy || current === undefined || Number(draft) === current}
        className="rounded-lg bg-[#151515] px-3 py-2 text-white disabled:opacity-40">
        {busy ? 'Saving…' : 'Save'}
      </button>
      <span role="status" className="ml-2">{message}</span>
    </form>
  );
}

export function StaffVouchersAndCoinsModule({
  stores, canApproveCoins, canConfigure,
}: {
  stores: string[];
  canApproveCoins: boolean;
  canConfigure: boolean;
}) {
  const { studios } = useSpexsy();
  const {
    rewardConfig,
    staffAdjustCoins,
  } = usePlatform();

  const [lookupCode, setLookupCode] = useState('');
  const [voucherSummary, setVoucherSummary] = useState<VoucherAnalyticsSummary | null>(null);
  const [staffRedemptions, setStaffRedemptions] = useState<CoinRedemptionRequest[]>([]);
  const [redemptionsLoading, setRedemptionsLoading] = useState(true);
  const [redemptionsError, setRedemptionsError] = useState<string | null>(null);
  const [voucherBusy, setVoucherBusy] = useState(false);

  const refreshStaffRedemptions = async () => {
    setRedemptionsLoading(true);
    setRedemptionsError(null);
    try {
      const { redemptions } = await loyaltyApi.staffListRedemptions();
      setStaffRedemptions(redemptions.filter(item => stores.includes('spexsy-' + item.storeId.replace(/^spexsy-/, ''))));
    } catch (err) {
      setRedemptionsError(err instanceof Error ? err.message : 'Unable to load redemption queue.');
    } finally {
      setRedemptionsLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    void voucherApi
      .staffGetSummary()
      .then(({ summary }) => {
        if (active) setVoucherSummary(summary);
      })
      .catch(() => {
        // Keep fallback null if summary unavailable
      });
    if (canApproveCoins) void refreshStaffRedemptions();
    return () => {
      active = false;
    };
  }, [canApproveCoins]);
  const [validatedVoucher, setValidatedVoucher] = useState<StaffVoucherValidationResult | null>(null);
  const [purchaseCategory, setPurchaseCategory] = useState<'spectacles' | 'sunglasses'>('spectacles');
  const [billAmountInr, setBillAmountInr] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [redeemStoreId, setRedeemStoreId] = useState(stores[0] ?? '');
  const [voucherResult, setVoucherResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [adjustDelta, setAdjustDelta] = useState('5');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustCustomerId, setAdjustCustomerId] = useState('');
  const adjustIdemKeyRef = useRef<string | null>(null);

  const handleVoucherLookupRedeem = async (e: FormEvent) => {
    e.preventDefault();
    const code = lookupCode.trim();
    if (!code) {
      setVoucherResult({ ok: false, message: 'Please enter a voucher code or QR token.' });
      return;
    }
    setVoucherBusy(true);
    setVoucherResult(null);
    setValidatedVoucher(null);
    try {
      const validation = await voucherApi.staffValidateVoucher(code);
      if (!validation.valid || !validation.voucher) {
        setVoucherResult({
          ok: false,
          message: validation.reason || `No eligible welcome voucher matched ${code}.`,
        });
      } else {
        setValidatedVoucher(validation);
        setVoucherResult({
          ok: true,
          message: `Voucher ${validation.voucher.displayCode} is ${validation.voucher.status} (₹${Math.round(validation.voucher.discountAmountPaise / 100)} off min ₹${Math.round(validation.voucher.minPurchasePaise / 100)}). Enter bill details below to redeem.`,
        });
      }
    } catch (err) {
      setVoucherResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to validate voucher.',
      });
    } finally {
      setVoucherBusy(false);
    }
  };

  const handleConfirmRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!validatedVoucher?.voucher || !stores.includes(redeemStoreId)) return;
    const billInr = Number(billAmountInr);
    if (!Number.isFinite(billInr) || billInr <= 0) {
      setVoucherResult({ ok: false, message: 'Please enter a valid bill amount in ₹.' });
      return;
    }
    const inv = invoiceRef.trim();
    if (!inv) {
      setVoucherResult({ ok: false, message: 'Please enter the store invoice reference.' });
      return;
    }
    setVoucherBusy(true);
    try {
      const redeemed = await voucherApi.staffRedeemVoucher({
        codeOrToken: validatedVoucher.voucher.displayCode,
        storeId: redeemStoreId,
        purchaseCategory,
        eligibleBillPaise: Math.round(billInr * 100),
        invoiceReference: inv,
      });
      setVoucherResult({
        ok: true,
        message: `Redeemed ${redeemed.voucher.displayCode} (₹${Math.round(redeemed.voucher.discountAmountPaise / 100)} off) against invoice ${redeemed.redemption.invoiceReference}.`,
      });
      void voucherApi.staffGetSummary().then(({ summary }) => setVoucherSummary(summary)).catch(() => {});
      setValidatedVoucher(null);
      setLookupCode('');
      setBillAmountInr('');
      setInvoiceRef('');
    } catch (err) {
      setVoucherResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to redeem voucher.',
      });
    } finally {
      setVoucherBusy(false);
    }
  };

  const handleCoinAdjustment = async (e: FormEvent) => {
    e.preventDefault();
    const st = studios.find((s) => s.id === redeemStoreId);
    if (!st || !stores.includes(st.id)) return;
    if (!adjustIdemKeyRef.current) {
      adjustIdemKeyRef.current = `ADJ-${crypto.randomUUID()}`;
    }
    const ok = await staffAdjustCoins(
      Number(adjustDelta),
      adjustReason,
      st.name,
      adjustCustomerId,
      adjustIdemKeyRef.current
    );
    if (ok) {
      adjustIdemKeyRef.current = null;
      setAdjustReason('');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. ₹500 Welcome Voucher Verification & Atomic Redemption */}
      <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] text-[#3448F5] font-bold">
              WELCOME VOUCHER DESK · ATOMIC REDEMPTION
            </p>
            <h2 className="font-display text-xl font-bold text-[#151515]">
              Verify &amp; Redeem ₹{rewardConfig.welcomeVoucherAmountInr} Welcome
              Vouchers
            </h2>
          </div>
          <span className="font-mono text-xs text-[#52524E]">
            {voucherSummary ? voucherSummary.totalIssued : 0} issued ·{' '}
            {voucherSummary ? voucherSummary.redeemedCount : 0} redeemed
          </span>
        </div>

        <form
          onSubmit={handleVoucherLookupRedeem}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]"
        >
          <div className="md:col-span-5">
            <input
              type="text"
              required
              value={lookupCode}
              disabled={voucherBusy || !redeemStoreId}
              onChange={(e) => { setLookupCode(e.target.value); setValidatedVoucher(null); setVoucherResult(null); }}
              placeholder="Enter voucher code (e.g., SPX500-...) or opaque QR token"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#E4E0D5] rounded-lg"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={redeemStoreId}
              aria-label="Transaction studio"
              disabled={voucherBusy}
              onChange={(e) => setRedeemStoreId(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            >
              {studios.filter((s) => stores.includes(s.id)).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={voucherBusy || !redeemStoreId}
              className="w-full py-2 px-3 rounded-lg bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              Verify Voucher
            </button>
          </div>
        </form>

        {validatedVoucher?.valid && validatedVoucher.voucher && (
          <form
            onSubmit={handleConfirmRedeem}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]"
          >
            <div className="md:col-span-3">
              <select
                value={purchaseCategory}
                onChange={(e) => setPurchaseCategory(e.target.value as 'spectacles' | 'sunglasses')}
                className="w-full px-3 py-2 text-xs bg-white border border-[#A7F3D0] rounded-lg"
              >
                <option value="spectacles">Eyeglasses (Spectacles)</option>
                <option value="sunglasses">Sunglasses</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <input
                type="number"
                min={1}
                required
                value={billAmountInr}
                onChange={(e) => setBillAmountInr(e.target.value)}
                placeholder="Eligible bill (₹)"
                className="w-full px-3 py-2 text-xs bg-white border border-[#A7F3D0] rounded-lg"
              />
            </div>
            <div className="md:col-span-3">
              <input
                type="text"
                required
                value={invoiceRef}
                onChange={(e) => setInvoiceRef(e.target.value)}
                placeholder="Invoice ref (e.g., INV-101)"
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#A7F3D0] rounded-lg"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={voucherBusy}
                className="w-full py-2 px-4 bg-[#15803D] text-white text-xs font-bold rounded-lg hover:bg-[#166534] disabled:opacity-60"
              >
                {voucherBusy ? 'Redeeming...' : 'Confirm Redemption'}
              </button>
            </div>
          </form>
        )}

        {voucherResult && (
          <p
            className={`text-xs font-semibold p-3 rounded-xl ${
              voucherResult.ok
                ? 'bg-[#D7F542]/30 text-[#151515]'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {voucherResult.message}
          </p>
        )}

        <div className="space-y-2.5">
          {voucherSummary ? (
            <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs text-[#52524E]">
              Authoritative summary: <strong className="text-[#151515]">{voucherSummary.totalIssued}</strong> issued ·{' '}
              <strong className="text-[#151515]">{voucherSummary.redeemedCount}</strong> redeemed ·{' '}
              <strong className="text-[#151515]">₹{Math.round((voucherSummary.totalDiscountPaise ?? 0) / 100)}</strong> total discount granted. Use the lookup form above to validate or redeem a customer voucher.
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs text-[#52524E]">
              Use the lookup form above to validate or redeem a customer welcome voucher.
            </div>
          )}
        </div>
      </div>

      {/* 2. SPEXSY Coins Pending Redemptions + Audited Staff Adjustments */}
      {canApproveCoins && (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Coins className="w-5 h-5 text-[#3448F5]" />
              Pending Coin Redemptions ({staffRedemptions.filter((r) => r.status === 'PENDING').length})
            </h3>
          </div>

          {redemptionsLoading ? (
            <p className="text-xs text-[#52524E]">Loading redemption queue...</p>
          ) : redemptionsError ? (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center justify-between gap-2">
              <span>{redemptionsError}</span>
              <button
                type="button"
                onClick={() => void refreshStaffRedemptions()}
                className="px-2.5 py-1 rounded bg-[#991B1B] text-white font-semibold"
              >
                Retry
              </button>
            </div>
          ) : staffRedemptions.length === 0 ? (
            <p className="text-xs text-[#52524E]">No coin redemption requests in queue.</p>
          ) : (
            <div className="space-y-3">
              {!staffRedemptions.some(r => r.status === 'PENDING') && <p>No pending requests.</p>}
              {staffRedemptions.filter(r => r.status === 'PENDING').map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#3448F5]">
                      {req.reference || req.id} · {req.coins} Coins (₹{req.coins})
                    </span>
                    <span className="font-mono font-bold">{req.status}</span>
                  </div>
                  <p className="text-[#52524E]">
                    {req.storeId === 'mallathalli' ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri'} · {req.createdAt}
                  </p>
                  {req.status === 'PENDING' && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        disabled={voucherBusy}
                        onClick={async () => {
                          setVoucherBusy(true);
                          try {
                            await loyaltyApi.staffProcessRedemption(req.id, 'APPROVE');
                            await refreshStaffRedemptions();
                          } catch {
                            setRedemptionsError('Decision could not be confirmed. Refresh before retrying.');
                          } finally {
                            setVoucherBusy(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve &amp; Deduct Coins
                      </button>
                      <button
                        type="button"
                        disabled={voucherBusy}
                        onClick={async () => {
                          setVoucherBusy(true);
                          try {
                            await loyaltyApi.staffProcessRedemption(req.id, 'REJECT');
                            await refreshStaffRedemptions();
                          } catch {
                            setRedemptionsError('Decision could not be confirmed. Refresh before retrying.');
                          } finally {
                            setVoucherBusy(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-red-300 text-red-700 font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {staffRedemptions.some(r => r.status !== 'PENDING') && (
                <details>
                  <summary className="cursor-pointer font-bold">Redemption history</summary>
                  {staffRedemptions.filter(r => r.status !== 'PENDING').map(r => (
                    <p key={r.id} className="py-2 text-xs">{r.reference || r.id} · {r.coins} coins · {r.storeId} · {r.status} · {r.createdAt}</p>
                  ))}
                </details>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Audited Manual Coin Adjustment */}
          <form
            onSubmit={handleCoinAdjustment}
            className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3 text-xs"
          >
            <h3 className="font-display text-lg font-bold">
              Audited Coin Adjustment
            </h3>
            <input
              type="text"
              value={adjustCustomerId}
              onChange={(e) => setAdjustCustomerId(e.target.value)}
              placeholder="Target Customer ID (UUID)"
              required
              className="w-full px-3 py-2 border border-[#E4E0D5] rounded-lg"
            />
            <p className="text-[#52524E]">
              Every credit or debit requires a mandatory reason and writes an
              immutable ledger + audit log entry.
            </p>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                required
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                placeholder="+5 or -5"
                className="px-3 py-2 font-mono bg-[#F8F6EF] border border-[#E4E0D5] rounded-lg"
              />
              <input
                type="text"
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="Mandatory audit reason..."
                className="col-span-2 px-3 py-2 bg-[#F8F6EF] border border-[#E4E0D5] rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#151515] text-[#D7F542] font-bold cursor-pointer"
            >
              Record Audited Coin Adjustment
            </button>
          </form>

          {/* Configurable Loyalty Parameters */}
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3 text-xs">
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#3448F5]" />
              Configurable Loyalty Rules
            </h3>
            <LoyaltySetting kind="coins" />
            {canConfigure && <LoyaltySetting kind="validity" />}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

export function StaffFrameRequestsModule({
  storeFilter,
}: {
  storeFilter: string;
}) {
  const { frameRequests, staffUpdateFrameRequest } = usePlatform();
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  const visible = frameRequests.filter(
    (fr) => storeFilter === 'all' || fr.preferredStoreId === storeFilter
  );

  return (
    <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] text-[#3448F5] font-bold">
            EYEWEAR FRAME REQUESTS INBOX
          </p>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <Glasses className="w-5 h-5 text-[#3448F5]" />
            Customer Frame Requests ({visible.length})
          </h2>
        </div>
      </div>

      <div className="space-y-4">
        {visible.map((fr) => (
          <div
            key={fr.id}
            className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono font-bold text-[#3448F5]">
                  {fr.referenceCode} · {fr.preferredStoreName}
                </p>
                <p className="text-sm font-bold text-[#151515] mt-0.5">
                  {fr.frameName} ({fr.category})
                </p>
                <p className="text-[#52524E]">
                  Shape: {fr.preferredShape} · Colour: {fr.preferredColour} ·
                  Material: {fr.preferredMaterial}
                </p>
                <p className="text-[#52524E] mt-0.5">
                  Customer: <strong>{fr.customerName}</strong> ·{' '}
                  {fr.mobileNumber}
                </p>
                {fr.notes && (
                  <p className="text-[#151515] mt-1">Notes: “{fr.notes}”</p>
                )}
              </div>

              {fr.uploadedReferenceUrl && (
                <img
                  src={fr.uploadedReferenceUrl}
                  alt="Customer frame inspiration"
                  className="w-20 h-16 rounded-xl object-cover border border-[#E4E0D5]"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[#E4E0D5]">
              <input
                type="text"
                value={notesMap[fr.id] ?? ''}
                onChange={(e) =>
                  setNotesMap((prev) => ({ ...prev, [fr.id]: e.target.value }))
                }
                placeholder="Studio update note for customer..."
                className="sm:col-span-7 px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg"
              />
              <select
                value={fr.status}
                onChange={(e) =>
                  staffUpdateFrameRequest(
                    fr.id,
                    e.target.value as FrameRequestStatus,
                    notesMap[fr.id] || `Status updated to ${e.target.value}.`
                  )
                }
                className="sm:col-span-5 px-3 py-2 bg-[#151515] text-[#D7F542] rounded-lg font-bold cursor-pointer"
              >
                {FRAME_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StaffContactLensRequestsModule({
  storeFilter,
}: {
  storeFilter: string;
}) {
  const { contactLensRequests, staffUpdateContactLensRequest } = usePlatform();
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});

  const visible = contactLensRequests.filter(
    (req) => storeFilter === 'all' || req.storeId === storeFilter
  );

  return (
    <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
      <div>
        <p className="font-mono text-[11px] text-[#3448F5] font-bold">
          CONTACT LENS FULFILMENT &amp; LOCAL DELIVERY OPS
        </p>
        <h2 className="font-display text-xl font-bold flex items-center gap-2">
          <Eye className="w-5 h-5 text-[#3448F5]" />
          Contact Lens Requests ({visible.length})
        </h2>
      </div>

      <div className="space-y-4">
        {visible.map((req) => (
          <div
            key={req.id}
            className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono font-bold text-[#3448F5]">
                  {req.referenceCode} · {req.storeName}
                </p>
                <p className="text-sm font-bold text-[#151515] mt-0.5">
                  {req.categoryName} · {req.quantityBoxes} Box(es)
                </p>
                <p className="text-[#52524E]">{req.optionLabel}</p>
                <p className="text-[#52524E] mt-0.5">
                  Customer: <strong>{req.customerName}</strong> ·{' '}
                  {req.mobileNumber}
                </p>
                {req.prescriptionDetails && (
                  <p className="text-[#151515] mt-1">
                    <strong>Rx:</strong> {req.prescriptionDetails}{' '}
                    {req.prescriptionFileName
                      ? `(${req.prescriptionFileName})`
                      : ''}
                  </p>
                )}
                {req.fulfilmentMode === 'local_delivery' &&
                  req.deliveryAddress && (
                    <p className="text-[#151515] mt-1 inline-flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-[#3448F5]" />
                      <strong>
                        Local Delivery ({req.deliveryAddress.distanceKm} km):
                      </strong>{' '}
                      {req.deliveryAddress.addressLine},{' '}
                      {req.deliveryAddress.locality} —{' '}
                      {req.deliveryAddress.pincode}
                    </p>
                  )}
                {req.fulfilmentMode === 'store_pickup' && (
                  <p className="text-[#151515] mt-1 inline-flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-[#3448F5]" />
                    <strong>Collect From Store:</strong> {req.storeName}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  staffUpdateContactLensRequest(
                    req.id,
                    req.status,
                    notesMap[req.id] ||
                      (req.prescriptionVerified
                        ? 'Prescription marked pending check.'
                        : 'Prescription verified by optical team.'),
                    !req.prescriptionVerified
                  )
                }
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  req.prescriptionVerified
                    ? 'bg-[#D7F542] text-[#151515]'
                    : 'bg-white border border-[#151515] text-[#151515]'
                }`}
              >
                {req.prescriptionVerified ? 'Rx Verified' : 'Verify Rx'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[#E4E0D5]">
              <input
                type="text"
                value={notesMap[req.id] ?? ''}
                onChange={(e) =>
                  setNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                }
                placeholder="Fulfilment / dispatch update note..."
                className="sm:col-span-7 px-3 py-2 bg-white border border-[#E4E0D5] rounded-lg"
              />
              <select
                value={req.status}
                onChange={(e) =>
                  staffUpdateContactLensRequest(
                    req.id,
                    e.target.value as ContactLensFulfilmentStatus,
                    notesMap[req.id] ||
                      `Fulfilment stage updated to ${e.target.value}.`
                  )
                }
                className="sm:col-span-5 px-3 py-2 bg-[#151515] text-[#D7F542] rounded-lg font-bold cursor-pointer"
              >
                {CL_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StaffAnalyticsModule({ storeFilter }: { storeFilter: string }) {
  const { appointments, registeredCustomersCount } = useSpexsy();
  const {
    allIssuedVouchers,
    coinWallet,
    referrals,
    frameRequests,
    contactLensRequests,
    membership,
  } = usePlatform();

  const [dateWindow, setDateWindow] = useState<'7d' | '30d' | 'all'>('30d');

  const scopedAppointments = appointments.filter(
    (a) => storeFilter === 'all' || a.storeId === storeFilter
  );
  const scopedFrames = frameRequests.filter(
    (f) => storeFilter === 'all' || f.preferredStoreId === storeFilter
  );
  const scopedCl = contactLensRequests.filter(
    (c) => storeFilter === 'all' || c.storeId === storeFilter
  );

  const metrics = [
    { label: 'Customer Registrations', val: registeredCustomersCount },
    { label: 'Welcome Vouchers Issued', val: allIssuedVouchers.length },
    {
      label: 'Welcome Vouchers Redeemed',
      val: allIssuedVouchers.filter((v) => v.status === 'Redeemed').length,
    },
    {
      label: 'Daily Active Check-In Users',
      val: coinWallet.checkInHistory.length > 0 ? 1 : 0,
    },
    { label: 'Daily Check-Ins Completed', val: coinWallet.checkInHistory.length },
    { label: 'SPEXSY Coins Issued', val: coinWallet.totalEarned },
    { label: 'SPEXSY Coins Redeemed', val: coinWallet.totalRedeemed },
    { label: 'Outstanding Coin Liability', val: `${coinWallet.balance} (₹${coinWallet.balance})` },
    { label: 'Referrals Logged / Verified', val: `${referrals.length} / ${referrals.filter((r) => r.status === 'Verified').length}` },
    { label: 'Frame Requests Received', val: scopedFrames.length },
    { label: 'Contact Lens Requests', val: scopedCl.length },
    {
      label: 'Local Delivery Orders',
      val: scopedCl.filter((c) => c.fulfilmentMode === 'local_delivery').length,
    },
    {
      label: 'Store Pickup Orders',
      val: scopedCl.filter((c) => c.fulfilmentMode === 'store_pickup').length,
    },
    { label: 'Appointments Booked', val: scopedAppointments.length },
    { label: 'Completed Store Visits', val: membership.verifiedVisitsCount },
  ];

  return (
    <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] text-[#3448F5] font-bold">
            STORE &amp; LOYALTY OPERATIONS ANALYTICS · LIVE PREVIEW STATE
          </p>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#3448F5]" />
            Engagement &amp; Footfall Conversion Metrics
          </h2>
        </div>

        <div className="flex items-center gap-1.5 bg-[#F8F6EF] p-1 rounded-xl border border-[#E4E0D5]">
          {(['7d', '30d', 'all'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setDateWindow(w)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                dateWindow === w
                  ? 'bg-[#151515] text-[#D7F542]'
                  : 'text-[#52524E]'
              }`}
            >
              {w === '7d' ? 'Last 7d' : w === '30d' ? 'Last 30d' : 'All Time'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="p-4 rounded-2xl bg-[#F8F6EF] border border-[#E4E0D5]"
          >
            <p className="font-mono text-xl font-bold text-[#151515] tabular-nums">
              {m.val}
            </p>
            <p className="text-[11px] text-[#52524E] mt-1 leading-snug">
              {m.label}
            </p>
          </div>
        ))}
      </div>

      {/* Bklit UI-inspired responsive operational breakdown bar chart (live operational figures only) */}
      {(() => {
        const series = [
          { label: 'Registrations', value: registeredCustomersCount, color: '#151515' },
          { label: 'Vouchers Issued', value: allIssuedVouchers.length, color: '#3448F5' },
          { label: 'Appointments', value: scopedAppointments.length, color: '#22c55e' },
          { label: 'Frame Requests', value: scopedFrames.length, color: '#FF794A' },
          { label: 'Lens Requests', value: scopedCl.length, color: '#7350B9' },
        ];
        const peak = Math.max(1, ...series.map((s) => s.value));
        return (
          <div
            role="region"
            aria-label="Operational activity breakdown chart"
            className="pt-4 border-t border-[#E4E0D5] space-y-2.5"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-[#52524E]">
              <span>OPERATIONAL DISTRIBUTION ({dateWindow.toUpperCase()})</span>
              <span className="tabular-nums">PEAK COUNT: {peak === 1 && series.every((s) => s.value === 0) ? 0 : peak}</span>
            </div>
            <div className="space-y-2">
              {series.map((row) => {
                const pct = row.value > 0 ? Math.max(4, Math.round((row.value / peak) * 100)) : 0;
                return (
                  <div key={row.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <span className="col-span-5 sm:col-span-3 font-medium text-[#151515] truncate">
                      {row.label}
                    </span>
                    <div className="col-span-5 sm:col-span-8 h-2.5 rounded-full bg-[#F8F6EF] border border-[#E4E0D5] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ width: `${pct}%`, backgroundColor: row.color }}
                      />
                    </div>
                    <span className="col-span-2 sm:col-span-1 text-right font-mono font-bold text-[#151515] tabular-nums">
                      {row.value}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
