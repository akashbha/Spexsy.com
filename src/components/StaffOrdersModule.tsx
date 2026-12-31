import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import type { ContactLensOrder, OrderStatus } from '../../shared/contracts/orders';
import { orderApi } from '../services/orderApi';

export function StaffOrdersModule({ storeId }: { storeId?: 'kengeri' | 'mallathalli' }) {
  const [orders, setOrders] = useState<ContactLensOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await orderApi.listStaffOrders(storeId);
      setOrders(res.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contact lens orders.');
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.orderStatus !== statusFilter) return false;
    if (search.trim() && !o.reference.toLowerCase().includes(search.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const handleUpdate = async (
    orderId: string,
    patch: { orderStatus?: OrderStatus; paymentStatus?: 'PAID'; note?: string }
  ) => {
    setBusyId(orderId);
    setError(null);
    try {
      await orderApi.updateStaffOrderStatus(orderId, patch);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Search SPX-ORD-..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_REVIEW">Pending Review</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PREPARING">Preparing</option>
            <option value="READY_FOR_PICKUP">Ready for Pickup</option>
            <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
            <option value="DELIVERED">Delivered</option>
            <option value="COLLECTED">Collected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-[#52524E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading orders...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E4E0D5] p-6 text-xs text-[#52524E]">
          No contact lens orders found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((o) => (
            <div
              key={o.id}
              data-testid={`staff-order-${o.reference}`}
              className="bg-white rounded-2xl border border-[#E4E0D5] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-display font-bold text-sm text-[#151515]">{o.reference}</span>
                  <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F2F0E6]">
                    {o.assignedStoreId.toUpperCase()}
                  </span>
                  <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#D7F542]">
                    {o.orderStatus}
                  </span>
                  <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#151515] text-white">
                    {o.paymentMethod} · {o.paymentStatus}
                  </span>
                </div>
                <span className="font-display font-bold text-sm text-[#151515]">
                  ₹{Math.round(o.totalPayablePaise / 100).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="text-xs text-[#52524E]">
                {o.items.map((item) => (
                  <p key={item.id}>
                    {item.productName} ({item.sku}) × {item.quantity}
                    {item.prescriptionSummary && <span> · {item.prescriptionSummary}</span>}
                    {item.eyeSelection !== 'none' ? ` · ${item.eyeSelection.toUpperCase()}` : ''}
                  </p>
                ))}
                {o.deliveryAddress && <p className="mt-1">Address: {o.deliveryAddress}</p>}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {o.orderStatus === 'PENDING_REVIEW' && (
                  <button
                    type="button"
                    disabled={busyId === o.id}
                    onClick={() => void handleUpdate(o.id, { orderStatus: 'CONFIRMED', note: 'Rx reviewed' })}
                    className="px-2.5 py-1 rounded-lg bg-[#D7F542] text-[#151515] text-[11px] font-bold"
                  >
                    Approve Rx &amp; Confirm
                  </button>
                )}
                {o.orderStatus === 'CONFIRMED' && (
                  <button
                    type="button"
                    disabled={busyId === o.id}
                    onClick={() => void handleUpdate(o.id, { orderStatus: 'PREPARING' })}
                    className="px-2.5 py-1 rounded-lg border border-[#E4E0D5] text-[11px] font-semibold"
                  >
                    Mark Preparing
                  </button>
                )}
                {o.orderStatus === 'PREPARING' && (
                  <button
                    type="button"
                    disabled={busyId === o.id}
                    onClick={() =>
                      void handleUpdate(o.id, {
                        orderStatus:
                          o.fulfilmentMethod === 'STORE_PICKUP'
                            ? 'READY_FOR_PICKUP'
                            : 'OUT_FOR_DELIVERY',
                      })
                    }
                    className="px-2.5 py-1 rounded-lg border border-[#E4E0D5] text-[11px] font-semibold"
                  >
                    {o.fulfilmentMethod === 'STORE_PICKUP' ? 'Ready for Pickup' : 'Out for Delivery'}
                  </button>
                )}
                {(o.orderStatus === 'READY_FOR_PICKUP' || o.orderStatus === 'OUT_FOR_DELIVERY') && (
                  <button
                    type="button"
                    disabled={busyId === o.id}
                    onClick={() =>
                      void handleUpdate(o.id, {
                        orderStatus:
                          o.fulfilmentMethod === 'STORE_PICKUP' ? 'COLLECTED' : 'DELIVERED',
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#151515] text-white text-[11px] font-bold"
                  >
                    {o.fulfilmentMethod === 'STORE_PICKUP' ? 'Mark Collected' : 'Mark Delivered'}
                  </button>
                )}
                {o.orderStatus !== 'CANCELLED' && o.paymentStatus !== 'PAID' && o.paymentMethod !== 'RAZORPAY' && (
                  <button
                    type="button"
                    disabled={busyId === o.id}
                    onClick={() => void handleUpdate(o.id, { paymentStatus: 'PAID', note: 'Collected' })}
                    className="px-2.5 py-1 rounded-lg border border-[#E4E0D5] text-[11px] font-semibold text-[#065F46]"
                  >
                    Record Payment Paid
                  </button>
                )}
                {o.orderStatus !== 'CANCELLED' &&
                  o.orderStatus !== 'DELIVERED' &&
                  o.orderStatus !== 'COLLECTED' && (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => {
                        if (window.confirm(`Cancel order ${o.reference} and release reserved inventory?`)) {
                          void handleUpdate(o.id, { orderStatus: 'CANCELLED', note: 'Cancelled by studio staff' });
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#FECACA] text-[11px] font-semibold text-[#991B1B]"
                    >
                      Cancel Order
                    </button>
                  )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
