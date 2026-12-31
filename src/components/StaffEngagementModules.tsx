import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Gift,
  MessageSquareHeart,
  RefreshCw,
  Search,
  ShoppingBag,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AdminCustomerRecord,
  BirthdayPrivilegeRecord,
  BirthdayPrivilegeStatus,
  ReferralDbStatus,
  StaffReferralRecord,
  VerifiedPurchaseRecord,
  VisitFeedbackRecord,
  VisitFeedbackStatus,
} from '../../shared/contracts/adminEngagement';
import { engagementApi } from '../services/engagementApi';

const panelCls = 'bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5';
const inputCls = 'px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs text-[#151515]';

function formatStoreName(storeId?: string): string {
  if (!storeId) return 'All Studios';
  return storeId.includes('mallathalli') ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri';
}

function PaginationBar({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E4E0D5] text-xs">
      <span className="text-[#52524E]">
        Page {page} of {totalPages} · {total} record{total === 1 ? '' : 's'}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF] font-semibold disabled:opacity-45 cursor-pointer"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-[#F8F6EF] font-semibold disabled:opacity-45 cursor-pointer"
        >
          Next
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 10: CUSTOMERS & VERIFIED IN-STORE PURCHASES
// ============================================================================
export function StaffCustomersModule({
  storeFilter,
  stores,
  canUpdate = true,
}: {
  storeFilter: string;
  stores: string[];
  canUpdate?: boolean;
}) {
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [purchases, setPurchases] = useState<VerifiedPurchaseRecord[]>([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Log purchase form state
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [purchaseStoreId, setPurchaseStoreId] = useState(stores[0] || 'spexsy-kengeri');
  const [summary, setSummary] = useState('Complete Eyewear Purchase');
  const [billRef, setBillRef] = useState('');
  const [amountInr, setAmountInr] = useState('');
  const [category, setCategory] = useState('optical_eyewear');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const effectiveStore = storeFilter === 'all' ? undefined : storeFilter;
      const [custRes, purRes] = await Promise.all([
        engagementApi.staffListCustomers({ search: search.trim() || undefined, storeId: effectiveStore, page, limit: 15 }),
        engagementApi.staffListPurchases({ search: search.trim() || undefined, storeId: effectiveStore, page: 1, limit: 25 }),
      ]);
      setCustomers(custRes.items);
      setTotal(custRes.total);
      setTotalPages(custRes.totalPages);
      setPurchases(purRes.items);
      if (custRes.items.length > 0 && !custRes.items.some((c) => c.customerId === selectedCustomerId)) {
        setSelectedCustomerId(custRes.items[0].customerId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer directory.');
    } finally {
      setLoading(false);
    }
  }, [search, storeFilter, page, selectedCustomerId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleLogPurchase(e: FormEvent) {
    e.preventDefault();
    if (!selectedCustomerId) {
      setError('Select a customer profile first.');
      return;
    }
    const targetCustomer = customers.find((c) => c.customerId === selectedCustomerId);
    if (!window.confirm(`Verify in-store purchase for ${targetCustomer?.fullName || selectedCustomerId}? This also unlocks Refer a Friend.`)) {
      return;
    }
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const res = await engagementApi.staffCreatePurchase({
        customerId: selectedCustomerId,
        storeId: purchaseStoreId,
        billReference: billRef.trim() || undefined,
        amountInr: amountInr.trim() ? Number(amountInr) : undefined,
        summary: summary.trim(),
        category,
      });
      setNotice(`Purchase ${res.purchase.referenceCode} verified cleanly.`);
      setBillRef('');
      setAmountInr('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log verified purchase.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className={panelCls}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-bold">
              MODULE 10 · LIVE DATABASE DIRECTORY
            </p>
            <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2 mt-0.5">
              <UserCheck className="w-5 h-5 text-[#3448F5]" />
              Customer Directory &amp; Verified Purchases ({total})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#52524E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, mobile..."
                aria-label="Search customers"
                className={`${inputCls} pl-8 w-56`}
              />
            </div>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
        </div>

        {error && <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">{error}</p>}
        {notice && <p className="text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2.5">{notice}</p>}

        {canUpdate && (
          <form onSubmit={(e) => void handleLogPurchase(e)} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
            <p className="text-xs font-bold text-[#151515] flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4 text-[#3448F5]" />
              Verify In-Store Purchase (Unlocks Refer a Friend)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <select
                aria-label="Customer for purchase"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="lg:col-span-2 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs font-semibold"
              >
                {customers.length === 0 ? (
                  <option value="">No customers loaded</option>
                ) : (
                  customers.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.fullName} ({c.mobileMasked || c.email || c.customerId.slice(0, 8)})
                    </option>
                  ))
                )}
              </select>
              <select
                aria-label="Studio branch for purchase"
                value={purchaseStoreId}
                onChange={(e) => setPurchaseStoreId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs font-semibold"
              >
                {stores.map((s) => (
                  <option key={s} value={s}>
                    {formatStoreName(s)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Purchase summary"
                aria-label="Purchase summary"
                className="px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs"
              />
              <input
                type="text"
                value={billRef}
                onChange={(e) => setBillRef(e.target.value)}
                placeholder="Bill / Invoice Ref"
                aria-label="Bill reference"
                className="px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={amountInr}
                  onChange={(e) => setAmountInr(e.target.value)}
                  placeholder="INR ₹"
                  aria-label="Purchase amount in INR"
                  className="w-24 px-2.5 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs"
                />
                <button
                  type="submit"
                  disabled={submitting || !selectedCustomerId}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#D7F542] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Verify Purchase'}
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#52524E]">
              <span>Category:</span>
              <select
                aria-label="Purchase category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-2 py-1 rounded-lg border border-[#E4E0D5] bg-white text-xs"
              >
                <option value="optical_eyewear">Complete Eyewear / Frames</option>
                <option value="prescription_lenses">Prescription Lenses</option>
                <option value="contact_lenses">Contact Lenses</option>
                <option value="sunglasses">Sunglasses</option>
              </select>
            </div>
          </form>
        )}

        {loading ? (
          <p className="text-xs text-[#52524E]">Loading persisted customer records...</p>
        ) : customers.length === 0 ? (
          <p className="text-xs text-[#52524E]">No matching customer accounts found for your assigned studio(s).</p>
        ) : (
          <div className="space-y-2.5">
            {customers.map((c) => (
              <div
                key={c.customerId}
                className={`p-4 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
                  selectedCustomerId === c.customerId
                    ? 'bg-[#FFFDF4] border-[#3448F5]'
                    : 'bg-[#F8F6EF] border-[#E4E0D5]'
                }`}
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-[#151515] text-sm">
                    {c.fullName}{' '}
                    <span className="ml-1 font-mono text-[11px] text-[#52524E]">
                      ({formatStoreName(c.preferredStoreId)})
                    </span>
                  </p>
                  <p className="text-[#52524E]">
                    {c.email || 'No email'} · {c.mobileMasked || 'No mobile'} · {c.coinBalance} Coins
                    {c.birthMonth ? ` · Birth Month: ${c.birthMonth}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono font-bold ${
                      c.verifiedPurchasesCount > 0
                        ? 'bg-[#D7F542] text-[#151515]'
                        : 'bg-white border border-[#E4E0D5] text-[#52524E]'
                    }`}
                  >
                    {c.verifiedPurchasesCount > 0
                      ? `${c.verifiedPurchasesCount} Purchase${c.verifiedPurchasesCount === 1 ? '' : 's'} · Referrals Unlocked`
                      : '0 Verified Purchases'}
                  </span>
                  {canUpdate && (
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId(c.customerId)}
                      className="px-3 py-1.5 rounded-lg bg-[#151515] text-white font-semibold cursor-pointer"
                    >
                      Select
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={setPage} />
      </div>

      {/* Verified Purchases History Table */}
      <div className={panelCls}>
        <h3 className="font-display text-lg font-bold text-[#151515]">
          Recent Verified In-Store Purchases ({purchases.length})
        </h3>
        {purchases.length === 0 ? (
          <p className="text-xs text-[#52524E]">No verified in-store purchases recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {purchases.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[#151515]">
                    <span className="font-mono text-[#3448F5]">{p.referenceCode}</span> · {p.customerName || p.customerId}
                  </p>
                  <p className="text-[#52524E]">
                    {p.summary} {p.billReference ? `· Bill ${p.billReference}` : ''}
                    {p.amountPaise !== undefined ? ` · ₹${Math.round(p.amountPaise / 100)}` : ''}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#52524E]">
                  {formatStoreName(p.storeId)} · {new Date(p.verifiedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// MODULE 11: BIRTHDAY PRIVILEGES MANAGEMENT
// ============================================================================
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function StaffBirthdaysModule({
  storeFilter,
  stores,
}: {
  storeFilter: string;
  stores: string[];
}) {
  const [items, setItems] = useState<BirthdayPrivilegeRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [billInput, setBillInput] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await engagementApi.staffListBirthdayPrivileges({
        search: search.trim() || undefined,
        storeId: storeFilter === 'all' ? undefined : storeFilter,
        status: statusFilter === 'all' ? undefined : statusFilter,
        month: monthFilter === 'all' ? undefined : Number(monthFilter),
        page,
        limit: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load birthday privileges.');
    } finally {
      setLoading(false);
    }
  }, [search, storeFilter, statusFilter, monthFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleUpdateStatus(
    item: BirthdayPrivilegeRecord,
    status: BirthdayPrivilegeStatus,
    redeemStoreId?: string
  ) {
    const label = status === 'redeemed' ? `Redeem at ${formatStoreName(redeemStoreId)}` : `Set status "${status}"`;
    if (!window.confirm(`${label} for ${item.customerName} (${item.referenceCode})?`)) return;
    setError('');
    setNotice('');
    try {
      const res = await engagementApi.staffUpdateBirthdayPrivilege(item.id, {
        status,
        storeId: redeemStoreId,
        billReference: billInput[item.id]?.trim() || undefined,
      });
      setNotice(`Birthday privilege ${res.birthdayPrivilege.referenceCode} updated to ${res.birthdayPrivilege.status}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update birthday privilege.');
    }
  }

  return (
    <div className={panelCls}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-bold">
            MODULE 11 · STORE-VERIFIED BIRTHDAY BENEFITS
          </p>
          <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2 mt-0.5">
            <Gift className="w-5 h-5 text-[#3448F5]" />
            Birthday Privileges ({total})
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search member or ref..."
            aria-label="Search birthday privileges"
            className={inputCls}
          />
          <select
            aria-label="Filter by birth month"
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="all">All Months</option>
            {MONTHS.map((m, idx) => (
              <option key={m} value={String(idx + 1)}>
                {m}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by privilege status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="all">All Statuses</option>
            <option value="eligible">Eligible</option>
            <option value="claimed">Claimed</option>
            <option value="redeemed">Redeemed</option>
            <option value="expired">Expired</option>
            <option value="revoked">Revoked</option>
          </select>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">{error}</p>}
      {notice && <p className="text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2.5">{notice}</p>}

      {loading ? (
        <p className="text-xs text-[#52524E]">Loading birthday privileges...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-[#52524E]">No birthday privilege records match the active filters.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#151515]">
                    {item.customerName} ·{' '}
                    <span className="font-mono text-[#3448F5]">{item.referenceCode}</span>
                  </p>
                  <p className="text-[#52524E]">
                    Birth Month: <strong>{MONTHS[item.birthMonth - 1] || item.birthMonth}</strong> ({item.benefitYear}) · {formatStoreName(item.storeId)}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-lg font-mono font-bold uppercase ${
                  item.status === 'redeemed' ? 'bg-[#151515] text-[#D7F542]' :
                  item.status === 'claimed' ? 'bg-[#D7F542] text-[#151515]' :
                  'bg-white border border-[#E4E0D5] text-[#151515]'
                }`}>
                  {item.status}
                </span>
              </div>

              {item.id.startsWith('eligible-') ? (
                <p className="text-xs">Ask the customer to claim their birthday code first.</p>
              ) : item.status !== 'redeemed' && item.status !== 'revoked' && item.status !== 'expired' ? (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E4E0D5]">
                  <input
                    type="text"
                    value={billInput[item.id] ?? ''}
                    onChange={(e) => setBillInput((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Bill / Invoice ref (optional)"
                    className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs"
                  />
                  {stores.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => void handleUpdateStatus(item, 'redeemed', st)}
                      className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-bold cursor-pointer hover:bg-[#c8e733]"
                    >
                      Verify &amp; Redeem ({st.includes('mallathalli') ? 'Mallathalli' : 'Kengeri'})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => void handleUpdateStatus(item, 'revoked')}
                    className="px-3 py-1.5 rounded-lg border border-[#FECACA] bg-white text-[#991B1B] font-semibold cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              ) : (
                <p className="text-[#3448F5] font-semibold">
                  {item.status === 'redeemed'
                    ? `Redeemed at ${formatStoreName(item.redeemedStoreId)}${item.billReference ? ` · Bill ${item.billReference}` : ''}`
                    : `Privilege status: ${item.status}`}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={setPage} />
    </div>
  );
}

// ============================================================================
// MODULE 12: REFERRALS VERIFICATION & AUDIT
// ============================================================================
export function StaffReferralsModule({
  storeFilter,
  stores,
}: {
  storeFilter: string;
  stores: string[];
}) {
  const [items, setItems] = useState<StaffReferralRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [purchaseRefs, setPurchaseRefs] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await engagementApi.staffListReferrals({
        search: search.trim() || undefined,
        storeId: storeFilter === 'all' ? undefined : storeFilter,
        status: statusFilter === 'all' ? undefined : statusFilter,
        page,
        limit: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load referrals.');
    } finally {
      setLoading(false);
    }
  }, [search, storeFilter, statusFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleStatusChange(item: StaffReferralRecord, nextStatus: ReferralDbStatus) {
    if (nextStatus === 'rejected_abuse' && !window.confirm(`Mark referral "${item.friendName}" as rejected_abuse?`)) {
      return;
    }
    setError('');
    setNotice('');
    try {
      const res = await engagementApi.staffUpdateReferral(item.id, {
        status: nextStatus,
        storeId: item.storeId || stores[0],
        verifiedPurchaseRef: purchaseRefs[item.id]?.trim() || item.verifiedPurchaseRef,
      });
      setNotice(`Referral for ${res.referral.friendName} updated to "${res.referral.status}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update referral.');
    }
  }

  return (
    <div className={panelCls}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-bold">
            MODULE 12 · VERIFIED REFERRAL OVERSIGHT
          </p>
          <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2 mt-0.5">
            <Users className="w-5 h-5 text-[#3448F5]" />
            Referral Invites &amp; Verification ({total})
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search referrer, friend, code..."
            aria-label="Search referrals"
            className={inputCls}
          />
          <select
            aria-label="Filter referrals by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="all">All Statuses</option>
            <option value="invited">Invited</option>
            <option value="visited_studio">Visited Studio</option>
            <option value="verified">Verified</option>
            <option value="rejected_abuse">Rejected</option>
          </select>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">{error}</p>}
      {notice && <p className="text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2.5">{notice}</p>}

      {loading ? (
        <p className="text-xs text-[#52524E]">Loading persisted referrals...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-[#52524E]">No referral invites match your filter criteria.</p>
      ) : (
        <div className="space-y-3">
          {items.map((ref) => (
            <div key={ref.id} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#151515]">
                    {ref.friendName} ({ref.friendContactMasked}) · Referrer: {ref.referrerName}
                  </p>
                  <p className="text-[#52524E]">
                    Code: <span className="font-mono text-[#3448F5]">{ref.referralCode}</span> · {formatStoreName(ref.storeId)} · {ref.rewardNote}
                  </p>
                </div>
                <select
                  aria-label={`Referral status for ${ref.friendName}`}
                  value={ref.status}
                  onChange={(e) => void handleStatusChange(ref, e.target.value as ReferralDbStatus)}
                  className="px-3 py-1.5 bg-white border border-[#E4E0D5] rounded-lg font-bold"
                >
                  <option value="invited">Invited</option>
                  <option value="visited_studio">Visited Studio</option>
                  <option value="verified">Verified</option>
                  <option value="rejected_abuse">Rejected</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={purchaseRefs[ref.id] ?? ref.verifiedPurchaseRef ?? ''}
                  onChange={(e) => setPurchaseRefs((prev) => ({ ...prev, [ref.id]: e.target.value }))}
                  placeholder="Friend purchase / bill ref (optional)"
                  className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs w-64"
                />
                {ref.status !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(ref, 'verified')}
                    className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] font-bold cursor-pointer"
                  >
                    Mark Verified
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={setPage} />
    </div>
  );
}

// ============================================================================
// MODULE 13: FEEDBACK & CALLBACK REQUESTS RESOLUTION
// ============================================================================
export function StaffFeedbackModule({ storeFilter }: { storeFilter: string }) {
  const [items, setItems] = useState<VisitFeedbackRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [callbackOnly, setCallbackOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notesInput, setNotesInput] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await engagementApi.staffListFeedback({
        search: search.trim() || undefined,
        storeId: storeFilter === 'all' ? undefined : storeFilter,
        status: statusFilter === 'all' ? undefined : statusFilter,
        callbackOnly: callbackOnly || undefined,
        page,
        limit: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer feedback.');
    } finally {
      setLoading(false);
    }
  }, [search, storeFilter, statusFilter, callbackOnly, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleUpdateFeedback(
    fb: VisitFeedbackRecord,
    patch: { status?: VisitFeedbackStatus; callbackResolved?: boolean }
  ) {
    if (patch.status === 'archived' && !window.confirm(`Archive feedback from ${fb.customerName}?`)) {
      return;
    }
    setError('');
    setNotice('');
    try {
      const res = await engagementApi.staffUpdateFeedback(fb.id, {
        ...patch,
        staffNotes: notesInput[fb.id]?.trim() || fb.staffNotes,
      });
      setNotice(`Updated feedback from ${res.feedback.customerName}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update feedback.');
    }
  }

  return (
    <div className={panelCls}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-bold">
            MODULE 13 · POST-VISIT FEEDBACK &amp; CALLBACK QUEUE
          </p>
          <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2 mt-0.5">
            <MessageSquareHeart className="w-5 h-5 text-[#3448F5]" />
            Visit Feedback &amp; Callbacks ({total})
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search guest, comment, ref..."
            aria-label="Search feedback"
            className={inputCls}
          />
          <select
            aria-label="Filter feedback status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={inputCls}
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="archived">Archived</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] cursor-pointer">
            <input
              type="checkbox"
              checked={callbackOnly}
              onChange={(e) => {
                setCallbackOnly(e.target.checked);
                setPage(1);
              }}
            />
            Callbacks Only
          </label>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">{error}</p>}
      {notice && <p className="text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-3.5 py-2.5">{notice}</p>}

      {loading ? (
        <p className="text-xs text-[#52524E]">Loading customer feedback records...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-[#52524E]">No feedback submissions found for this view.</p>
      ) : (
        <div className="space-y-3">
          {items.map((fb) => (
            <div key={fb.id} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#151515]">
                  {fb.customerName} · {formatStoreName(fb.storeId)}
                </span>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-white border border-[#E4E0D5] font-mono font-bold uppercase">
                    {fb.status}
                  </span>
                  <span className="px-2.5 py-1 rounded-md bg-[#151515] text-[#D7F542] font-mono font-bold">
                    Rating {fb.rating}/5
                  </span>
                </div>
              </div>
              <p className="text-[#151515] leading-relaxed">“{fb.comment}”</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E0D5]">
                <span className="font-mono text-[11px] text-[#52524E]">
                  {fb.visitRef ? `Visit ${fb.visitRef}` : 'Studio visit'} ·{' '}
                  {new Date(fb.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={notesInput[fb.id] ?? fb.staffNotes ?? ''}
                    onChange={(e) => setNotesInput((prev) => ({ ...prev, [fb.id]: e.target.value }))}
                    placeholder="Staff resolution note..."
                    className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs"
                  />
                  {fb.callbackRequested && !fb.callbackResolved ? (
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateFeedback(fb, { callbackResolved: true, status: 'resolved' })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#FF794A] text-white font-bold cursor-pointer"
                    >
                      Mark Callback Completed
                    </button>
                  ) : fb.callbackRequested ? (
                    <span className="text-[#3448F5] font-bold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Callback Resolved
                    </span>
                  ) : fb.status !== 'resolved' ? (
                    <button
                      type="button"
                      onClick={() => void handleUpdateFeedback(fb, { status: 'resolved' })}
                      className="px-3 py-1.5 rounded-lg bg-[#151515] text-[#D7F542] font-bold cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                  ) : null}
                  {fb.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={() => void handleUpdateFeedback(fb, { status: 'archived' })}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-[#52524E] font-semibold cursor-pointer"
                    >
                      Archive
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar page={page} totalPages={totalPages} total={total} onPageChange={setPage} />
    </div>
  );
}
