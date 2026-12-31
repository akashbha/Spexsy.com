import { FormEvent, useEffect, useState } from 'react';
import { Archive, CheckCircle2, Glasses, Plus, Search } from 'lucide-react';
import type { StaffSpectacleProduct } from '../../shared/contracts/catalogManagement';
import { catalogApi } from '../services/catalogApi';
import { ApiClientError } from '../services/apiClient';
import { apiRequest } from '../services/apiClient';

export function StaffCatalogModule({ canManage, stores }: { canManage: boolean; stores: string[] }) {
  const [supportsProductEditing, setSupportsProductEditing] = useState(false);
  const canEditProducts = canManage && supportsProductEditing;
  const [products, setProducts] = useState<StaffSpectacleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(12);
  const [q, setQ] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Product form state
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<'Eyeglasses' | 'Sunglasses' | 'Blue-Cut' | 'Kids'>('Eyeglasses');
  const [shape, setShape] = useState('Geometric');
  const [material, setMaterial] = useState('Titanium');
  const [description, setDescription] = useState('');
  const [pubStatus, setPubStatus] = useState<'draft' | 'published'>('published');

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await catalogApi.listSpectacles(true);
      setProducts(res.products);
      setSupportsProductEditing(res.supportsProductEditing);
    } catch {
      setError('Could not load products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const cleanSlug =
        slug.trim() ||
        name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
      await catalogApi.createSpectacle({
        name: name.trim(),
        sku: sku.trim(),
        slug: cleanSlug,
        category,
        collections: ['minimal-metal'],
        shape,
        material,
        description: description.trim() || 'SPEXSY studio spectacle design.',
        publicationStatus: pubStatus,
        variants: [
          {
            id: `${cleanSlug}-blk`,
            name: 'Midnight Black',
            hex: '#151515',
            colorFamily: 'Black',
            image: '/src/assets/images/prism-01.jpg',
          },
          {
            id: `${cleanSlug}-blu`,
            name: 'Crystal Blue',
            hex: '#3448F5',
            colorFamily: 'Blue',
            image: '/src/assets/images/prism-01.jpg',
          },
        ],
      });
      setNotice(`Created "${name.trim()}" (${pubStatus}).`);
      setShowAdd(false);
      setName('');
      setSku('');
      setSlug('');
      setDescription('');
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to create product.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, publicationStatus: 'published' | 'draft' | 'archived') => {
    setError(null);
    try {
      await apiRequest(`/api/v1/staff/products/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: { publicationStatus },
      });
      setNotice(`Updated product status to ${publicationStatus}.`);
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update status.');
    }
  };

  const handleAvailability = async (
    productId: string,
    variantId: string,
    storeId: string,
    status: 'available' | 'unavailable'
  ) => {
    setError(null);
    try {
      setSaving(true);
      setNotice(null);
      await catalogApi.setSpectacleAvailability(productId, { storeId, variantId, status });
      setNotice(`Updated ${storeId} availability to ${status}.`);
      await loadProducts();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update availability.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = products.filter(
    (p) =>
      !q.trim() ||
      p.name.toLowerCase().includes(q.trim().toLowerCase()) ||
      p.sku.toLowerCase().includes(q.trim().toLowerCase())
  );

  return (
    <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold inline-flex items-center gap-2">
            <Glasses className="w-5 h-5 text-[#3448F5]" />
            Spectacle Catalog &amp; Store Availability ({products.length})
          </h2>
          <p className="text-xs text-[#52524E]">
            Store availability by frame and colour.
          </p>
        </div>
        {canEditProducts && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        )}
      </div>

      {notice && (
        <p className="text-xs font-semibold text-[#151515] bg-[#D7F542]/25 border border-[#151515]/20 px-3 py-2 rounded-xl inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          {notice}
        </p>
      )}
      {error && <p className="text-xs font-semibold text-[#DC2626]">{error}</p>}

      {showAdd && canEditProducts && (
        <form onSubmit={handleCreate} className="p-4 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Product Name"
              className="px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            />
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU (e.g. SPX-TST-01)"
              className="px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            >
              <option value="Eyeglasses">Eyeglasses</option>
              <option value="Sunglasses">Sunglasses</option>
              <option value="Blue-Cut">Blue-Cut</option>
              <option value="Kids">Kids</option>
            </select>
            <input
              type="text"
              value={shape}
              onChange={(e) => setShape(e.target.value)}
              placeholder="Frame Shape"
              className="px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            />
            <input
              type="text"
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder="Material"
              className="px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            />
            <select
              value={pubStatus}
              onChange={(e) => setPubStatus(e.target.value as 'draft' | 'published')}
              className="px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
            >
              <option value="published">Publish Immediately</option>
              <option value="draft">Save as Draft</option>
            </select>
          </div>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Product description"
            className="w-full px-3 py-2 text-xs bg-white border border-[#E4E0D5] rounded-lg"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#151515] text-[#D7F542] text-xs font-bold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Create Spectacle'}
          </button>
        </form>
      )}

      <div className="relative max-w-xs">
        <Search className="w-4 h-4 text-[#52524E] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setLimit(12); }}
          placeholder="Search name or SKU..."
          className="w-full pl-8 pr-3 py-2 text-xs bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl"
        />
      </div>

      {loading ? (
        <p className="text-xs text-[#52524E]">Loading spectacle catalog...</p>
      ) : (
        <div className="space-y-2.5">
          {!filtered.length && !error && <p role="status">{q ? "No matching frames." : "No catalog products available."}</p>}
          {filtered.slice(0, limit).map((p) => {
            return (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-[#151515]">
                    {p.name}{' '}
                    <span className="font-mono text-[10px] text-[#52524E]">({p.sku})</span>
                  </p>
                  <p className="text-[#52524E]">
                    {p.category} · {p.variants.length} variant(s) · Status:{' '}
                    <strong className="uppercase">{p.publicationStatus}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  {p.variants.map(variant => stores.map(storeId => {
                    const current = p.storeAvailability[storeId]?.[variant.id] ?? 'unknown';
                    return (
                      <label key={storeId + ':' + variant.id} className="flex items-center gap-2">
                        {variant.name} / {storeId.replace('spexsy-', '')}
                        {canManage ? (
                          <select
                            className="rounded-lg border bg-white p-2"
                            value={current}
                            disabled={saving}
                            onChange={e => {
                              const status = e.target.value;
                              if (status === 'available' || status === 'unavailable') {
                                void handleAvailability(p.id, variant.id, storeId, status);
                              }
                            }}
                          >
                            <option value="unknown" disabled>Unconfirmed</option>
                            <option value="available">Available</option>
                            <option value="unavailable">Unavailable</option>
                          </select>
                        ) : <strong>{current}</strong>}
                      </label>
                    );
                  }))}
                  {canEditProducts && p.publicationStatus !== 'published' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(p.id, 'published')}
                      className="px-2.5 py-1 rounded-lg bg-[#D7F542] text-[#151515] font-bold cursor-pointer"
                    >
                      Publish
                    </button>
                  )}
                  {canEditProducts && !p.isArchived && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(p.id, 'archived')}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E4E0D5] text-[#DC2626] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="w-4 h-4" />
                      Archive
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {filtered.length > limit && <button type="button" onClick={() => setLimit(n => n + 12)}>Show more frames</button>}
        </div>
      )}
    </div>
  );
}
