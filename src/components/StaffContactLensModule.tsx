import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Loader2, Package, Plus, RefreshCw } from 'lucide-react';
import type { ContactLensProduct } from '../../shared/contracts/contactLenses';
import { contactLensApi } from '../services/contactLensApi';

export function StaffContactLensModule() {
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newPackSize, setNewPackSize] = useState('3 lenses');
  const [newPriceInr, setNewPriceInr] = useState('999');
  const [newStock, setNewStock] = useState('50');
  const [creating, setCreating] = useState(false);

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

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newSlug.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await contactLensApi.createStaffProduct({
        name: newName.trim(),
        slug: newSlug.trim().toLowerCase(),
        categoryId: 'cat-monthly',
        description: `${newName.trim()} (${newPackSize.trim()})`,
        productType: 'clear',
        replacementSchedule: 'monthly',
        packSize: newPackSize.trim(),
        sellingPricePaise: Math.max(100, Math.round(Number(newPriceInr) * 100)),
        status: 'PUBLISHED',
        initialStock: Math.max(0, Math.round(Number(newStock))),
      });
      setNewName('');
      setNewSlug('');
      setShowCreate(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create contact lens product.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#151515]">
            Contact Lens Catalog &amp; Shared Central Inventory
          </h3>
          <p className="text-xs text-[#52524E]">
            One shared SKU inventory across SPEXSY Kengeri and SPEXSY Mallathalli.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((s) => !s)}
            className="px-3 py-2 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Contact Lens Product
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-[#E4E0D5] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder="Product Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
          />
          <input
            type="text"
            required
            placeholder="slug-name"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
          />
          <input
            type="text"
            required
            placeholder="Pack Size"
            value={newPackSize}
            onChange={(e) => setNewPackSize(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
          />
          <input
            type="number"
            min={1}
            required
            placeholder="Price (INR)"
            value={newPriceInr}
            onChange={(e) => setNewPriceInr(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              required
              placeholder="Stock"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs w-20"
            />
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold flex-1"
            >
              {creating ? 'Saving...' : 'Create'}
            </button>
          </div>
        </form>
      )}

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
                data-testid={`staff-cl-${p.slug}`}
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
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusyId(p.id);
                      try {
                        await contactLensApi.updateStaffProduct(p.id, {
                          status: p.status === 'ARCHIVED' ? 'PUBLISHED' : 'ARCHIVED',
                        });
                        await load();
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
                  >
                    {p.status === 'ARCHIVED' ? 'Restore' : 'Archive'}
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
