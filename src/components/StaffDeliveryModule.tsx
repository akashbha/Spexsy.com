import { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import type { SpecialDeliveryRequest, StoreDeliveryConfig } from '../../shared/contracts/delivery';
import { deliveryApi } from '../services/deliveryApi';

export function StaffDeliveryModule({ storesFilter, canConfigure }: { storesFilter: string[]; canConfigure: boolean }) {
  const [allStores, setStores] = useState<StoreDeliveryConfig[]>([]);
  const [allRequests, setRequests] = useState<SpecialDeliveryRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const stores = allStores.filter(s => storesFilter.includes('spexsy-' + s.storeId));
  const requests = allRequests.filter(r => storesFilter.includes('spexsy-' + (r.assignedStoreId ?? r.preferredStoreId)));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, reqRes] = await Promise.all([
        deliveryApi.listStaffConfigs(),
        deliveryApi.listStaffSpecialRequests(),
      ]);
      setStores(cfgRes.stores);
      setRequests(reqRes.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load delivery settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-[#52524E]">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading delivery settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h4 className="font-display text-sm font-bold text-[#151515]">
          Store Delivery &amp; Pickup Configuration
        </h4>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {stores.map((s) => (
          <div key={s.storeId} className="bg-white rounded-2xl border border-[#E4E0D5] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-[#151515]">{s.storeName}</span>
              <span className="text-[11px] font-mono text-[#52524E]">Radius: {s.radiusKm} km</span>
            </div>
            <p className="text-xs text-[#52524E]">
              Delivery: {s.deliveryEnabled ? 'Enabled' : 'Disabled'} · Pickup:{' '}
              {s.pickupEnabled ? 'Enabled' : 'Disabled'} · Fee: ₹
              {Math.round(s.deliveryChargePaise / 100)}
            </p>
            {canConfigure && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyId === s.storeId}
                onClick={async () => {
                  setBusyId(s.storeId);
                  try {
                    await deliveryApi.updateStaffConfig(s.storeId, {
                      deliveryEnabled: !s.deliveryEnabled,
                    });
                    await load();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Update failed.');
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
              >
                {s.deliveryEnabled ? 'Disable Delivery' : 'Enable Delivery'}
              </button>
              <button
                type="button"
                disabled={busyId === s.storeId}
                onClick={async () => {
                  setBusyId(s.storeId);
                  try {
                    await deliveryApi.updateStaffConfig(s.storeId, {
                      radiusKm: s.radiusKm === 4 ? 6 : 4,
                    });
                    await load();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Update failed.');
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
              >
                Toggle Radius ({s.radiusKm === 4 ? 'Set 6 km' : 'Reset 4 km'})
              </button>
            </div>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h4 className="font-display text-sm font-bold text-[#151515]">
          Special Delivery Requests ({requests.length})
        </h4>
        {requests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E4E0D5] p-4 text-xs text-[#52524E]">
            No special delivery requests yet.
          </div>
        ) : (
          requests.map((r) => (
            <div key={r.id} className="bg-white rounded-2xl border border-[#E4E0D5] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display font-bold text-sm text-[#151515]">
                  {r.reference} · {r.customerName}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F2F0E6]">
                  {r.status}
                </span>
              </div>
              <p className="text-xs text-[#52524E]">{r.deliveryAddress}</p>
              {(r.status === 'REQUESTED' || r.status === 'UNDER_REVIEW') && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={async () => {
                    setBusyId(r.id);
                    try {
                      await deliveryApi.updateStaffSpecialRequest(r.id, {
                        status: 'APPROVED',
                        assignedStoreId: r.assignedStoreId ?? r.preferredStoreId,
                        customDeliveryChargePaise: 9900,
                      });
                      await load();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not update delivery request.");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold"
                >
                  Approve (₹99)
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={async () => {
                    setBusyId(r.id);
                    try {
                      await deliveryApi.updateStaffSpecialRequest(r.id, { status: 'DECLINED' });
                      await load();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Could not update delivery request.");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg border border-[#E4E0D5] text-xs font-semibold text-[#991B1B]"
                >
                  Decline
                </button>
              </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
