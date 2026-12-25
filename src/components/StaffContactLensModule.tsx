import { useCallback, useEffect, useState } from 'react';
import { Loader2, Package, RefreshCw } from 'lucide-react';
import type { ContactLensProduct } from '../../shared/contracts/contactLenses';
import { contactLensApi } from '../services/contactLensApi';

export function StaffContactLensModule() {
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await contactLensApi.listStaffProducts();
      setProducts(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contact lens catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#151515]">
            Contact Lens Catalog & Shared Central Inventory
          </h3>
          <p className="text-xs text-[#52524E]">
            One shared SKU inventory across SPEXSY Kengeri and SPEXSY Mallathalli.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#FF794A]/15 border border-[#FF794A]/40 text-xs text-[#151515]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-6 bg-white rounded-2xl border border-[#E4E0D5] flex items-center gap-2 text-xs text-[#52524E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading centralized contact lens inventory...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {products.map((p) => {
            const v = p.variants[0];
            const inv = v?.inventory;
            const busy = busyId === p.id;
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-[#E4E0D5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#3448F5] inline-flex items-center gap-1">
                      <Package className="w-3.5 h-3.5" />
                      {v?.sku}
                    </span>
                    <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-[#F8F6EF] border border-[#E4E0D5]">
                      {p.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-[#D7F542]/40">
                      {inv?.availability}
                    </span>
                  </div>
                  <p className="font-display font-bold text-sm text-[#151515]">
                    {p.name} · {p.packSize} · ₹{Math.round(p.sellingPricePaise / 100).toLocaleString('en-IN')}
                  </p>
                  <p className="font-mono text-xs text-[#52524E]">
                    Shared Stock: {inv?.stockOnHand ?? 0} | Reserved: {inv?.reservedQuantity ?? 0} | Available: {inv?.availableQuantity ?? 0}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || !v}
                    onClick={async () => {
                      if (!v) return;
                      setBusyId(p.id);
                      try {
                        await contactLensApi.adjustInventory(v.sku, { mode: 'add', quantity: 10, note: 'Admin +10' });
                        await load();
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold"
                  >
                    +10 Stock
                  </button>
                  <button
                    type="button"
                    disabled={busy || !v || (inv?.availableQuantity ?? 0) < 10}
                    onClick={async () => {
                      if (!v) return;
                      setBusyId(p.id);
                      try {
                        await contactLensApi.adjustInventory(v.sku, { mode: 'reduce', quantity: 10, note: 'Admin -10' });
                        await load();
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
                  >
                    -10 Stock
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
