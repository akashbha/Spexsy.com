import { FormEvent, useCallback, useEffect, useState } from 'react';
import { History, Loader2, Package, Plus, RefreshCw } from 'lucide-react';
import type {
  ContactLensCategory,
  ContactLensInventoryMovement,
  ContactLensProduct,
  ContactLensProductStatus,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';
import { contactLensApi } from '../services/contactLensApi';

export function StaffContactLensModule() {
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [categories, setCategories] = useState<ContactLensCategory[]>([]);
  const [movements, setMovements] = useState<ContactLensInventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('cat-daily');
  const [newProductType, setNewProductType] = useState<ContactLensType>('clear');
  const [newSchedule, setNewSchedule] = useState<ReplacementSchedule>('daily');
  const [newStatus, setNewStatus] = useState<ContactLensProductStatus>('PUBLISHED');
  const [newPackSize, setNewPackSize] = useState('30 lenses');
  const [newPriceInr, setNewPriceInr] = useState('999');
  const [newStock, setNewStock] = useState('50');
  const [creating, setCreating] = useState(false);

  const [adjustSku, setAdjustSku] = useState<string | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'reduce' | 'correct'>('add');
  const [adjustQty, setAdjustQty] = useState('25');
  const [adjustNote, setAdjustNote] = useState('Admin stock adjustment');

  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [editPriceInr, setEditPriceInr] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catRes, movRes] = await Promise.all([
        contactLensApi.listStaffProducts(),
        contactLensApi.listCategories(),
        contactLensApi.listMovements().catch(() => ({ movements: [] })),
      ]);
      setProducts(prodRes.items);
      setCategories(catRes.categories);
      setMovements(movRes.movements.slice(0, 15));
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
        categoryId: newCategoryId,
        description: `${newName.trim()} (${newPackSize.trim()})`,
        productType: newProductType,
        replacementSchedule: newSchedule,
        packSize: newPackSize.trim(),
        sellingPricePaise: Math.round(Number(newPriceInr) * 100),
        status: newStatus,
        initialStock: Math.round(Number(newStock)),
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
    <div className="space-y-6">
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
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-[#E4E0D5] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
          <select
            aria-label="Product category"
            value={newCategoryId}
            onChange={(e) => setNewCategoryId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Replacement schedule"
            value={newSchedule}
            onChange={(e) => setNewSchedule(e.target.value as ReplacementSchedule)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white"
          >
            <option value="daily">Daily</option>
            <option value="two-week">Two-Week</option>
            <option value="monthly">Monthly</option>
            <option value="solution-accessory">Solution / Accessory</option>
          </select>
          <select
            aria-label="Product type"
            value={newProductType}
            onChange={(e) => setNewProductType(e.target.value as ContactLensType)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white"
          >
            <option value="clear">Clear</option>
            <option value="coloured">Coloured</option>
            <option value="toric">Toric</option>
            <option value="multifocal">Multifocal</option>
            <option value="solution">Solution</option>
            <option value="accessory">Accessory</option>
          </select>
          <select
            aria-label="Publication status"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as ContactLensProductStatus)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white"
          >
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="DRAFT">DRAFT</option>
          </select>
          <input
            type="text"
            required
            placeholder="Pack Size"
            value={newPackSize}
            onChange={(e) => setNewPackSize(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              required
              placeholder="Price (INR)"
              value={newPriceInr}
              onChange={(e) => setNewPriceInr(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs w-24"
            />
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
            const isAdjusting = adjustSku === v?.sku;
            const isEditing = editProductId === p.id;
            return (
              <div
                key={p.id}
                data-testid={`staff-cl-${p.slug}`}
                className="bg-white rounded-2xl border border-[#E4E0D5] p-4 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                      onClick={() => {
                        setAdjustSku(isAdjusting ? null : v?.sku || null);
                        setAdjustMode('add');
                        setAdjustQty('25');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold"
                    >
                      Manage Stock
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setEditProductId(isEditing ? null : p.id);
                        setEditPriceInr(String(Math.round(p.sellingPricePaise / 100)));
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
                    >
                      Edit Price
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

                {isEditing && (
                  <div className="p-3 rounded-xl bg-[#F8F6EF] flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      aria-label="New Price INR"
                      value={editPriceInr}
                      onChange={(e) => setEditPriceInr(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs w-28"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        setBusyId(p.id);
                        try {
                          await contactLensApi.updateStaffProduct(p.id, {
                            sellingPricePaise: Math.round(Number(editPriceInr) * 100),
                          });
                          setEditProductId(null);
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to update price.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#151515] text-white text-xs font-bold"
                    >
                      Save Price
                    </button>
                  </div>
                )}

                {isAdjusting && v && (
                  <div className="p-3 rounded-xl bg-[#F8F6EF] flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Adjustment mode"
                      value={adjustMode}
                      onChange={(e) => setAdjustMode(e.target.value as typeof adjustMode)}
                      className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs"
                    >
                      <option value="add">Add Stock</option>
                      <option value="reduce">Reduce Stock</option>
                      <option value="correct">Correct Stock</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      aria-label="Adjustment quantity"
                      value={adjustQty}
                      onChange={(e) => setAdjustQty(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs w-24"
                    />
                    <input
                      type="text"
                      aria-label="Adjustment reason"
                      value={adjustNote}
                      onChange={(e) => setAdjustNote(e.target.value)}
                      className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-white text-xs flex-1 min-w-[160px]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const parsed = Number(adjustQty);
                        if (!adjustQty.trim() || !Number.isInteger(parsed) || parsed < 0) {
                          setError('Adjustment quantity must be a valid non-negative integer.');
                          return;
                        }
                        setBusyId(p.id);
                        setError(null);
                        try {
                          await contactLensApi.adjustInventory(v.sku, {
                            mode: adjustMode,
                            quantity: parsed,
                            note: adjustNote.trim() || undefined,
                            idempotencyKey: crypto.randomUUID(),
                          });
                          setAdjustSku(null);
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Stock adjustment failed.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#3448F5] text-white text-xs font-bold"
                    >
                      Apply Adjustment
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {movements.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-3">
          <h4 className="font-display font-bold text-sm text-[#151515] inline-flex items-center gap-1.5">
            <History className="w-4 h-4 text-[#3448F5]" />
            Recent Shared Inventory Movements
          </h4>
          <div className="space-y-1.5 text-xs font-mono text-[#52524E]">
            {movements.map((m) => (
              <div key={m.id} className="flex flex-wrap justify-between gap-2 py-1 border-b border-[#F2EFE7] last:border-0">
                <span>
                  {m.sku} · {m.reason} ({m.delta >= 0 ? `+${m.delta}` : m.delta}) {m.note ? `— ${m.note}` : ''}
                </span>
                <span>{m.actedByStaffId}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
