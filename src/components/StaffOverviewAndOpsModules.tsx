import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  RefreshCw,
  ShieldCheck,
  Store,
  UserPlus,
  Users,
} from 'lucide-react';
import type { StoreDeliveryConfig } from '../../shared/contracts/delivery';
import type { EngagementAnalyticsSummary, EnquiryStatus, StaffEnquiryRecord } from '../../shared/contracts/adminEngagement';
import type { FrameRequestSummary, StaffFrameRequest } from '../../shared/contracts/frameRequests';
import type { StaffAppointment } from '../../shared/contracts/appointments';
import type { ContactLensOrder } from '../../shared/contracts/orders';
import type { CustomerPrescription, CustomerReminder, RepairRequest } from '../../shared/contracts/care';
import type { PublicStaffProfile, StaffAuditEvent, StaffPermission, StaffRoleId } from '../../shared/contracts/staffAuth';
import type { VoucherAnalyticsSummary } from '../../shared/contracts/vouchers';
import { appointmentApi } from '../services/appointmentApi';
import { careApi } from '../services/careApi';
import { deliveryApi } from '../services/deliveryApi';
import { engagementApi } from '../services/engagementApi';
import { frameRequestApi } from '../services/frameRequestApi';
import { orderApi } from '../services/orderApi';
import { staffAuthApi } from '../services/staffAuthApi';
import { voucherApi } from '../services/voucherApi';

interface LiveOperationalMetrics {
  appointments: StaffAppointment[];
  appointmentSummary?: { total: number; pending: number; completed: number };
  frameRequests: StaffFrameRequest[];
  frameSummary: FrameRequestSummary | null;
  orders: ContactLensOrder[];
  voucherSummary: VoucherAnalyticsSummary | null;
  engagementAnalytics: EngagementAnalyticsSummary | null;
  specialDeliveryCount: number;
  repairs: RepairRequest[];
  prescriptions: CustomerPrescription[];
  errors: string[];
}

function toBranchShortId(storeFilter: string, stores: string[]): 'kengeri' | 'mallathalli' | undefined {
  const effective = stores.length === 1 ? stores[0] : storeFilter;
  if (effective === 'spexsy-kengeri' || effective === 'kengeri') return 'kengeri';
  if (effective === 'spexsy-mallathalli' || effective === 'mallathalli') return 'mallathalli';
  return undefined;
}

function matchesStore(rowStore: string, storeFilter: string, stores: string[]): boolean {
  const normalizedRow = rowStore.replace(/^spexsy-/, '').toLowerCase();
  const allowedShort = stores.map((s) => s.replace(/^spexsy-/, '').toLowerCase());
  if (!allowedShort.includes(normalizedRow)) return false;
  if (!storeFilter || storeFilter === 'all') return true;
  return normalizedRow === storeFilter.replace(/^spexsy-/, '').toLowerCase();
}

async function fetchLiveOperationalMetrics(params: {
  storeFilter: string;
  stores: string[];
  allStoresAccess: boolean;
  permissions: StaffPermission[];
}): Promise<LiveOperationalMetrics> {
  const { storeFilter, stores, allStoresAccess, permissions } = params;
  const branchShort = toBranchShortId(storeFilter, stores);
  const fullStoreParam = stores.length === 1 ? stores[0] : storeFilter !== 'all' ? storeFilter : undefined;

  const result: LiveOperationalMetrics = {
    appointments: [],
    frameRequests: [],
    frameSummary: null,
    orders: [],
    voucherSummary: null,
    engagementAnalytics: null,
    specialDeliveryCount: 0,
    repairs: [],
    prescriptions: [],
    errors: [],
  };

  const tasks: Promise<void>[] = [];

  if (permissions.includes('appointments:read')) {
    tasks.push(
      appointmentApi
        .listStaffAppointments({ storeId: fullStoreParam, limit: 100 })
        .then((res) => {
          result.appointmentSummary = res.summary;
          result.appointments = res.items.filter((a) => matchesStore(a.storeId, storeFilter, stores));
        })
        .catch(() => {
          result.errors.push('Appointments unavailable');
        })
    );
  }

  if (permissions.includes('frame_requests:manage')) {
    tasks.push(
      frameRequestApi
        .staffListRequests({ storeId: fullStoreParam })
        .then((res) => {
          result.frameRequests = res.requests.filter((r) => matchesStore(r.storeId, storeFilter, stores));
        })
        .catch(() => {
          result.errors.push('Frame requests unavailable');
        })
    );
    tasks.push(
      frameRequestApi
        .staffGetSummary()
        .then((res) => {
          result.frameSummary = res.summary;
        })
        .catch(() => {
          // Summary falls back to filtered list below
        })
    );
  }

  if (permissions.includes('contact_lenses:manage')) {
    tasks.push(
      orderApi
        .listStaffOrders(branchShort)
        .then((res) => {
          result.orders = res.orders.filter((o) => matchesStore(o.assignedStoreId, storeFilter, stores));
        })
        .catch(() => {
          result.errors.push('Contact lens orders unavailable');
        })
    );
    tasks.push(
      deliveryApi
        .listStaffSpecialRequests()
        .then((res) => {
          result.specialDeliveryCount = res.requests.filter((r) =>
            matchesStore(r.assignedStoreId ?? r.preferredStoreId, storeFilter, stores)
          ).length;
        })
        .catch(() => {
          // Optional special delivery count
        })
    );
  }

  if (permissions.includes('vouchers:redeem')) {
    tasks.push(
      voucherApi
        .staffGetSummary()
        .then((res) => {
          result.voucherSummary = res.summary;
        })
        .catch(() => {
          result.errors.push('Voucher summary unavailable');
        })
    );
  }

  if (permissions.includes('repairs:manage')) {
    tasks.push(
      careApi
        .staffListRepairs(branchShort)
        .then((res) => {
          result.repairs = res.repairs.filter((r) => matchesStore(r.storeId, storeFilter, stores));
        })
        .catch(() => {
          result.errors.push('Repairs unavailable');
        })
    );
  }

  if (allStoresAccess && permissions.includes('prescriptions:read')) {
    tasks.push(
      careApi
        .staffListPrescriptions(fullStoreParam)
        .then((res) => {
          result.prescriptions = res.prescriptions;
        })
        .catch(() => {
          result.errors.push('Prescriptions unavailable');
        })
    );
  }

  if (permissions.includes('reports:read')) {
    tasks.push(
      engagementApi
        .staffGetAnalytics()
        .then((res) => {
          result.engagementAnalytics = res.analytics;
        })
        .catch(() => {
          // Optional analytics extension
        })
    );
  }

  await Promise.allSettled(tasks);
  return result;
}

export function StaffOverviewModule({
  storeFilter,
  stores,
  allStoresAccess,
  permissions,
  onSelectModule,
}: {
  storeFilter: string;
  stores: string[];
  allStoresAccess: boolean;
  permissions: StaffPermission[];
  onSelectModule: (
    id:
      | 'appointments'
      | 'frame_requests'
      | 'contact_lenses'
      | 'vouchers_coins'
      | 'prescriptions'
      | 'repairs'
      | 'catalog'
  ) => void;
}) {
  const [metrics, setMetrics] = useState<LiveOperationalMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchLiveOperationalMetrics({
      storeFilter,
      stores,
      allStoresAccess,
      permissions,
    });
    setMetrics(data);
    setLoading(false);
  }, [storeFilter, stores, allStoresAccess, permissions]);

  useEffect(() => {
    void load();
  }, [load]);

  const cards = useMemo(() => {
    if (!metrics) return [];
    const list: { label: string; value: string | number; target?: Parameters<typeof onSelectModule>[0] }[] = [];
    if (permissions.includes('appointments:read')) {
      const pending = metrics.appointmentSummary?.pending ?? metrics.appointments.filter((a) => a.status === 'PENDING').length;
      list.push({
        label: `Appointments (${pending} pending)`,
        value: metrics.appointmentSummary?.total ?? metrics.appointments.length,
        target: 'appointments',
      });
    }
    if (permissions.includes('frame_requests:manage')) {
      list.push({
        label: 'Frame Requests',
        value: metrics.frameRequests.length,
        target: 'frame_requests',
      });
    }
    if (permissions.includes('contact_lenses:manage')) {
      list.push({
        label: 'Contact Lens Orders',
        value: metrics.orders.length,
        target: 'contact_lenses',
      });
    }
    if (permissions.includes('vouchers:redeem') && metrics.voucherSummary) {
      list.push({
        label: `Vouchers (${metrics.voucherSummary.redeemedCount} redeemed)`,
        value: metrics.voucherSummary.totalIssued,
        target: 'vouchers_coins',
      });
    }
    if (permissions.includes('repairs:manage')) {
      list.push({
        label: 'Repair Jobs',
        value: metrics.repairs.length,
        target: 'repairs',
      });
    }
    if (allStoresAccess && permissions.includes('prescriptions:read')) {
      const pendingRx = metrics.prescriptions.filter(
        (p) => p.status === 'SUBMITTED' || p.status === 'UNDER_REVIEW'
      ).length;
      list.push({
        label: `Prescriptions (${pendingRx} open)`,
        value: metrics.prescriptions.length,
        target: 'prescriptions',
      });
    }
    return list;
  }, [metrics, permissions, allStoresAccess]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-bold">
              LIVE STUDIO OVERVIEW · {stores.join(', ').toUpperCase()}
            </p>
            <h2 className="font-display text-xl font-bold text-[#151515] flex items-center gap-2 mt-0.5">
              <Activity className="w-5 h-5 text-[#3448F5]" />
              Today&apos;s Operational Summary
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold text-[#151515] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-[#52524E]">Loading live branch counters...</p>
        ) : (
          <>
            {metrics && metrics.errors.length > 0 && (
              <p role="alert" className="text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
                Partial load warning: {metrics.errors.join(', ')}.
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              {cards.map((card) => (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => card.target && onSelectModule(card.target)}
                  className="text-left p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] transition-colors cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-[#52524E]">{card.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold text-[#151515]">{card.value}</p>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {!loading && metrics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {permissions.includes('appointments:read') && (
            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#151515]">Recent Studio Appointments</h3>
                <button
                  type="button"
                  onClick={() => onSelectModule('appointments')}
                  className="text-xs font-bold text-[#3448F5] hover:underline cursor-pointer"
                >
                  Open Queue
                </button>
              </div>
              {metrics.appointments.length === 0 ? (
                <p className="text-xs text-[#52524E]">No studio appointments recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {metrics.appointments.slice(0, 5).map((apt) => (
                    <div
                      key={apt.id}
                      className="flex items-center justify-between gap-2 text-xs p-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]"
                    >
                      <div>
                        <p className="font-bold text-[#151515]">
                          {apt.reference} · {apt.customerName}
                        </p>
                        <p className="text-[#52524E]">
                          {apt.storeName} · {apt.dateIst} {apt.timeSlot}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                        {apt.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {permissions.includes('contact_lenses:manage') && (
            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#151515]">Recent Contact Lens Orders</h3>
                <button
                  type="button"
                  onClick={() => onSelectModule('contact_lenses')}
                  className="text-xs font-bold text-[#3448F5] hover:underline cursor-pointer"
                >
                  Open Orders
                </button>
              </div>
              {metrics.orders.length === 0 ? (
                <p className="text-xs text-[#52524E]">No contact lens orders recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {metrics.orders.slice(0, 5).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between gap-2 text-xs p-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]"
                    >
                      <div>
                        <p className="font-bold text-[#151515]">
                          {ord.reference} · ₹{Math.round(ord.totalPayablePaise / 100)}
                        </p>
                        <p className="text-[#52524E]">
                          {ord.assignedStoreId.toUpperCase()} · {ord.fulfilmentMethod}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#151515] text-[#D7F542] font-mono text-[10px] font-bold">
                        {ord.orderStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function StaffLiveAnalyticsModule({
  storeFilter,
  stores,
  allStoresAccess,
  permissions,
}: {
  storeFilter: string;
  stores: string[];
  allStoresAccess: boolean;
  permissions: StaffPermission[];
}) {
  const [metrics, setMetrics] = useState<LiveOperationalMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchLiveOperationalMetrics({
      storeFilter,
      stores,
      allStoresAccess,
      permissions,
    });
    setMetrics(data);
    setLoading(false);
  }, [storeFilter, stores, allStoresAccess, permissions]);

  useEffect(() => {
    void load();
  }, [load]);

  const cards = useMemo(() => {
    if (!metrics) return [];
    const vs = metrics.voucherSummary;
    const completedApts = metrics.appointmentSummary?.completed ?? metrics.appointments.filter((a) => a.status === 'COMPLETED').length;
    const localDeliveryOrders = metrics.orders.filter((o) => o.fulfilmentMethod === 'LOCAL_DELIVERY').length;
    const pickupOrders = metrics.orders.filter((o) => o.fulfilmentMethod === 'STORE_PICKUP').length;
    const orderRevenueInr = Math.round(
      metrics.orders.reduce((sum, o) => sum + (o.orderStatus === 'CANCELLED' ? 0 : o.totalPayablePaise), 0) / 100
    );

    const ea = metrics.engagementAnalytics;
    return [
      { label: 'Welcome Vouchers Issued', value: vs ? vs.totalIssued : 'No access' },
      { label: 'Welcome Vouchers Redeemed', value: vs ? vs.redeemedCount : 'No access' },
      {
        label: 'Voucher Redemption Rate',
        value: vs ? `${vs.redemptionRatePercent}%` : 'No access',
      },
      {
        label: 'Total Voucher Discount Granted',
        value: vs ? `₹${Math.round(vs.totalDiscountPaise / 100)}` : 'No access',
      },
      { label: 'Registered Customers (Scoped)', value: ea ? ea.totalCustomers : 'Unavailable' },
      { label: 'Verified In-Store Purchases', value: ea ? ea.totalVerifiedPurchases : 'Unavailable' },
      { label: 'Verified Referrals', value: ea ? ea.referrals.verified : 'Unavailable' },
      {
        label: 'Birthday Claimed / Redeemed',
        value: ea ? `${ea.birthdayPrivileges.claimed} / ${ea.birthdayPrivileges.redeemed}` : 'Unavailable',
      },
      { label: 'Studio Appointments (Scoped)', value: metrics.appointmentSummary?.total ?? metrics.appointments.length },
      { label: 'Completed Appointments', value: completedApts },
      { label: 'Frame Requests Received', value: metrics.frameRequests.length },
      { label: 'Contact Lens Orders', value: metrics.orders.length },
      { label: 'Local Delivery / Store Pickup', value: `${localDeliveryOrders} / ${pickupOrders}` },
      { label: 'Special Delivery Enquiries', value: metrics.specialDeliveryCount },
      { label: 'Active CL Order Value', value: `₹${orderRevenueInr}` },
      { label: 'Workshop Repair Jobs', value: metrics.repairs.length },
    ];
  }, [metrics]);

  return (
    <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3448F5] font-bold">
            AUTHORITATIVE STORE &amp; VOUCHER METRICS
          </p>
          <h2 className="font-display text-xl font-bold flex items-center gap-2 mt-0.5">
            <BarChart3 className="w-5 h-5 text-[#3448F5]" />
            SPEXSY Operational &amp; Loyalty Analytics
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Metrics
        </button>
      </div>

      {loading ? (
        <p className="text-xs text-[#52524E]">Calculating backend metrics...</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {cards.map((c) => (
              <div key={c.label} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
                <p className="text-[11px] font-semibold text-[#52524E]">{c.label}</p>
                <p className="mt-1 font-display text-xl font-bold text-[#151515]">{c.value}</p>
              </div>
            ))}
          </div>

          {metrics?.voucherSummary?.byStore && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {Object.entries(metrics.voucherSummary.byStore).map(([sid, stats]) => (
                <div key={sid} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs">
                  <p className="font-bold text-[#151515] uppercase">{sid.replace('spexsy-', 'SPEXSY ')}</p>
                  <p className="text-[#52524E] mt-1">
                    Vouchers Redeemed: <strong>{stats.redeemedCount}</strong> · Discount Granted:{' '}
                    <strong>₹{Math.round(stats.totalDiscountPaise / 100)}</strong>
                  </p>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-[#52524E] border-t border-[#E4E0D5] pt-3">
            Metrics above reflect live branch-scoped records across vouchers, customer profiles, verified purchases, referrals, appointments, lens orders, and workshop repairs.
          </p>
        </>
      )}
    </div>
  );
}

export function StaffOperationsModule({
  permissions,
  allStoresAccess,
  stores,
  onOpenDeliverySettings,
}: {
  permissions: StaffPermission[];
  allStoresAccess: boolean;
  stores: string[];
  onOpenDeliverySettings: () => void;
}) {
  const [reminders, setReminders] = useState<CustomerReminder[]>([]);
  const [remSearch, setRemSearch] = useState('');
  const [remError, setRemError] = useState('');

  const [staffUsers, setStaffUsers] = useState<PublicStaffProfile[]>([]);
  const [userError, setUserError] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<StaffRoleId>('store_associate');
  const [newStores, setNewStores] = useState<string[]>(['spexsy-kengeri']);
  const [newAllStores, setNewAllStores] = useState(false);

  const [auditEvents, setAuditEvents] = useState<StaffAuditEvent[]>([]);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditError, setAuditError] = useState('');

  const [branchConfigs, setBranchConfigs] = useState<StoreDeliveryConfig[]>([]);
  const [enquiries, setEnquiries] = useState<StaffEnquiryRecord[]>([]);
  const [enqError, setEnqError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const canReminders = allStoresAccess && permissions.includes('reminders:manage');
  const canUsers = permissions.includes('staff:manage');
  const canAudit = permissions.includes('audit:read');
  const canEnquiries = permissions.includes('feedback:manage');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setRemError('');
    setUserError('');
    setAuditError('');

    const jobs: Promise<void>[] = [
      deliveryApi
        .listPublicStores()
        .then((res) => setBranchConfigs(res.stores))
        .catch(() => {
          // Optional store summary
        }),
    ];

    if (canReminders) {
      jobs.push(
        careApi
          .staffListReminders()
          .then((res) => setReminders(res.reminders))
          .catch((err) => setRemError(err instanceof Error ? err.message : 'Unable to load reminders.'))
      );
    }

    if (canUsers) {
      jobs.push(
        staffAuthApi
          .listUsers()
          .then((res) => setStaffUsers(res.users))
          .catch((err) => setUserError(err instanceof Error ? err.message : 'Unable to load staff accounts.'))
      );
    }

    if (canAudit) {
      jobs.push(
        staffAuthApi
          .listAuditEvents()
          .then((res) => setAuditEvents(res.events))
          .catch((err) => setAuditError(err instanceof Error ? err.message : 'Unable to load audit log.'))
      );
    }

    if (canEnquiries) {
      jobs.push(
        engagementApi
          .staffListEnquiries({ limit: 50 })
          .then((res) => setEnquiries(res.items))
          .catch((err) => setEnqError(err instanceof Error ? err.message : 'Unable to load enquiries.'))
      );
    }

    await Promise.allSettled(jobs);
    setLoading(false);
  }, [canReminders, canUsers, canAudit, canEnquiries]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleToggleReminder(rem: CustomerReminder) {
    if (!window.confirm(`${rem.enabled ? 'Pause' : 'Enable'} reminder "${rem.title}"?`)) return;
    setRemError('');
    try {
      const res = await careApi.staffUpdateReminder(rem.id, { enabled: !rem.enabled });
      setReminders((prev) => prev.map((r) => (r.id === rem.id ? res.reminder : r)));
      setStatusNotice(`Updated reminder "${rem.title}".`);
    } catch (err) {
      setRemError(err instanceof Error ? err.message : 'Failed to update reminder.');
    }
  }

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    setUserError('');
    setStatusNotice('');
    try {
      const assigned = newAllStores ? ['spexsy-kengeri', 'spexsy-mallathalli'] : newStores;
      const res = await staffAuthApi.createUser({
        fullName: newName.trim(),
        email: newEmail.trim(),
        roleId: newRole,
        assignedStoreIds: assigned,
        allStoresAccess: newAllStores,
      });
      setStaffUsers((prev) => [res.user, ...prev]);
      setNewName('');
      setNewEmail('');
      setStatusNotice(`Created staff account ${res.user.email}.`);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Failed to create staff user.');
    }
  }

  const filteredReminders = reminders.filter((r) => {
    const q = remSearch.trim().toLowerCase();
    if (!q) return true;
    return r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q) || r.dueDateIst.includes(q);
  });

  const filteredAudit = auditEvents.filter((ev) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      ev.action.toLowerCase().includes(q) ||
      (ev.actorEmail ?? '').toLowerCase().includes(q) ||
      ev.targetEntity.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E4E0D5] rounded-2xl p-6">
        <div>
          <p className="font-mono text-[11px] text-[#3448F5] font-bold uppercase">
            SYSTEM OPERATIONS, REMINDERS &amp; AUDIT
          </p>
          <h2 className="font-display text-xl font-bold text-[#151515] mt-0.5">
            Reminders, Staff Access, Store Policy &amp; Audit
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs font-bold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh All
        </button>
      </div>

      {statusNotice && (
        <p className="text-xs font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl px-4 py-3">
          {statusNotice}
        </p>
      )}

      {/* 1. Store Operations Summary */}
      <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Store className="w-5 h-5 text-[#3448F5]" />
            Bengaluru Branch Configuration ({branchConfigs.length || stores.length})
          </h3>
          <button
            type="button"
            onClick={onOpenDeliverySettings}
            className="px-3 py-2 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
          >
            Manage Delivery in Contact Lenses
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {branchConfigs.map((cfg) => (
            <div key={cfg.storeId} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-1">
              <p className="font-bold text-[#151515]">
                {cfg.storeName}
              </p>
              <p className="text-[#52524E]">
                {cfg.openingHours} · Standard Delivery Radius: <strong>{cfg.radiusKm} km</strong> ·{' '}
                Delivery: <strong>{cfg.deliveryEnabled ? 'Enabled' : 'Disabled'}</strong>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Customer Care Reminders */}
      <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#3448F5]" />
            Customer Care Reminders ({filteredReminders.length})
          </h3>
          <input
            type="search"
            aria-label="Search reminders"
            value={remSearch}
            onChange={(e) => setRemSearch(e.target.value)}
            placeholder="Search reminders..."
            className="px-3 py-1.5 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
          />
        </div>
        {!canReminders ? (
          <p className="text-xs text-[#52524E]">Reminders require all-studio reminder management permission.</p>
        ) : remError ? (
          <p role="alert" className="text-xs text-[#991B1B]">{remError}</p>
        ) : loading ? (
          <p className="text-xs text-[#52524E]">Loading reminders...</p>
        ) : filteredReminders.length === 0 ? (
          <p className="text-xs text-[#52524E]">No customer reminders scheduled.</p>
        ) : (
          <div className="space-y-2">
            {filteredReminders.slice(0, 20).map((rem) => (
              <div
                key={rem.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs"
              >
                <div>
                  <p className="font-bold text-[#151515]">{rem.title}</p>
                  <p className="text-[#52524E]">
                    {rem.category} · Due (IST): {rem.dueDateIst} · {rem.completed ? 'Completed' : rem.enabled ? 'Active' : 'Paused'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleReminder(rem)}
                  className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white font-semibold cursor-pointer"
                >
                  {rem.enabled ? 'Pause Reminder' : 'Enable Reminder'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Staff Users Management */}
      {canUsers && (
        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Users className="w-5 h-5 text-[#3448F5]" />
            Staff Accounts &amp; Role Assignment ({staffUsers.length})
          </h3>
          {userError && <p role="alert" className="text-xs text-[#991B1B]">{userError}</p>}

          <form onSubmit={(e) => void handleCreateStaff(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5]">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Staff full name"
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs"
            />
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="staff@spexsy.in"
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs"
            />
            <select
              aria-label="New staff role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as StaffRoleId)}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs"
            >
              <option value="store_associate">Store Associate</option>
              <option value="store_manager">Store Manager</option>
              <option value="optometrist">Optometrist</option>
              <option value="workshop_specialist">Workshop Specialist</option>
              <option value="admin">Admin</option>
            </select>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={newAllStores}
                  onChange={(e) => setNewAllStores(e.target.checked)}
                />
                All Studios
              </label>
              {!newAllStores && (
                <select
                  aria-label="Assigned studio for new staff"
                  value={newStores[0] ?? 'spexsy-kengeri'}
                  onChange={(e) => setNewStores([e.target.value])}
                  className="px-2 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs"
                >
                  <option value="spexsy-kengeri">Kengeri</option>
                  <option value="spexsy-mallathalli">Mallathalli</option>
                </select>
              )}
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Staff User
            </button>
          </form>

          <div className="space-y-2">
            {staffUsers.map((u) => (
              <div
                key={u.staffId}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs"
              >
                <div>
                  <p className="font-bold text-[#151515]">
                    {u.fullName} · {u.email}
                  </p>
                  <p className="text-[#52524E]">
                    Role: {u.roleDisplayName} · Studios: {u.allStoresAccess ? 'All Studios' : u.assignedStoreIds.join(', ')} ·{' '}
                    Status: <strong>{u.isActive ? 'Active' : 'Disabled'}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`${u.isActive ? 'Disable' : 'Activate'} ${u.email}?`)) return;
                    const res = await staffAuthApi.updateUserStatus(u.staffId, !u.isActive).catch((err) => {
                      setUserError(err instanceof Error ? err.message : 'Status update failed.');
                      return null;
                    });
                    if (res) {
                      setStaffUsers((prev) => prev.map((item) => (item.staffId === u.staffId ? res.user : item)));
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white font-semibold cursor-pointer"
                >
                  {u.isActive ? 'Disable' : 'Activate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. General Customer Enquiries Oversight */}
      {canEnquiries && (
        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-bold text-[#151515]">
            Studio Enquiries Oversight ({enquiries.length})
          </h3>
          {enqError ? (
            <p role="alert" className="text-xs text-[#991B1B]">{enqError}</p>
          ) : enquiries.length === 0 ? (
            <p className="text-xs text-[#52524E]">No studio enquiries recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {enquiries.slice(0, 25).map((enq) => (
                <div
                  key={enq.id}
                  className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#151515]">
                      {enq.customerName} ({enq.contact}) · {enq.topic}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-[#E4E0D5] font-mono font-bold uppercase">
                      {enq.status}
                    </span>
                  </div>
                  <p className="text-[#52524E]">{enq.message}</p>
                  <div className="flex flex-wrap gap-2">
                    {(['replied', 'closed'] as EnquiryStatus[]).map((st) =>
                      enq.status !== st ? (
                        <button
                          key={st}
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await engagementApi.staffUpdateEnquiry(enq.id, { status: st });
                              setEnquiries((prev) => prev.map((x) => (x.id === enq.id ? res.enquiry : x)));
                              setStatusNotice(`Enquiry from ${enq.customerName} marked ${st}.`);
                            } catch (err) {
                              setEnqError(err instanceof Error ? err.message : 'Failed to update enquiry.');
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg border border-[#E4E0D5] bg-white font-semibold cursor-pointer"
                        >
                          Mark {st}
                        </button>
                      ) : null
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Staff Audit Log */}
      {canAudit && (
        <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#3448F5]" />
              Server Staff Audit Log ({filteredAudit.length})
            </h3>
            <input
              type="search"
              aria-label="Search audit events"
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
              placeholder="Search actor, action, target..."
              className="px-3 py-1.5 rounded-xl border border-[#E4E0D5] bg-[#F8F6EF] text-xs"
            />
          </div>
          {auditError ? (
            <p role="alert" className="text-xs text-[#991B1B]">{auditError}</p>
          ) : filteredAudit.length === 0 ? (
            <p className="text-xs text-[#52524E]">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredAudit.slice(0, 50).map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-[#151515]">
                      {ev.action} · {ev.targetEntity}
                      {ev.targetId ? ` (${ev.targetId})` : ''}
                    </p>
                    <p className="text-[#52524E]">
                      Actor: {ev.actorEmail || ev.actorStaffId || 'System'}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[#52524E]">
                    {new Date(ev.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
