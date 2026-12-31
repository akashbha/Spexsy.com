import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  History,
  Image as ImageIcon,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ContactLensCategory,
  ContactLensInventoryMovement,
  ContactLensProduct,
  ContactLensProductStatus,
  ContactLensType,
  ReplacementSchedule,
} from '../../shared/contracts/contactLenses';
import { contactLensApi } from '../services/contactLensApi';
import { StaffDeliveryModule } from './StaffDeliveryModule';
import { StaffOrdersModule } from './StaffOrdersModule';

const GENERIC_SVG_GALLERY = [
  { url: '/images/temporary/contact-lenses/daily-clear-30-pack.webp', label: 'Daily Clear' },
  { url: '/images/temporary/contact-lenses/two-week-clear-6-pack.webp', label: 'Two-Week Clear' },
  { url: '/images/temporary/contact-lenses/monthly-clear-pack.webp', label: 'Monthly Clear' },
  { url: '/images/temporary/contact-lenses/colour-natural-brown.webp', label: 'Natural Brown' },
  { url: '/images/temporary/contact-lenses/colour-ocean-blue.webp', label: 'Ocean Blue' },
  { url: '/images/temporary/contact-lenses/colour-mist-grey.webp', label: 'Mist Grey' },
  { url: '/images/temporary/contact-lenses/toric-monthly-3-pack.webp', label: 'Toric' },
  { url: '/images/temporary/contact-lenses/multifocal-monthly-3-pack.webp', label: 'Multifocal' },
  { url: '/images/temporary/accessories/solution-120ml.webp', label: 'Solution 120ml' },
  { url: '/images/temporary/accessories/solution-360ml-kit.webp', label: 'Solution 360ml' },
  { url: '/images/temporary/accessories/contact-lens-storage-case.webp', label: 'Storage Case' },
];

interface EditableImage {
  id?: string;
  url: string;
  altText: string;
  isPrimary: boolean;
}

export function StaffContactLensModule({ storeFilter, stores, permissions }: {
  storeFilter: string;
  stores: string[];
  permissions: readonly string[];
}) {
  const canRead = permissions.includes('contact_lens_catalog:read');
  const canEdit = permissions.includes('contact_lens_catalog:manage');
  const canViewHistory = permissions.includes('contact_lens_history:read');
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'catalog' | 'orders' | 'delivery'>(canRead ? 'catalog' : 'orders');
  const [categories, setCategories] = useState<ContactLensCategory[]>([]);
  const [movements, setMovements] = useState<ContactLensInventoryMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create / Edit Product Form State
  const [showForm, setShowForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('cat-daily');
  const [formProductType, setFormProductType] = useState<ContactLensType>('clear');
  const [formSchedule, setFormSchedule] = useState<ReplacementSchedule>('daily');
  const [formStatus, setFormStatus] = useState<ContactLensProductStatus>('PUBLISHED');
  const [formPackSize, setFormPackSize] = useState('30 lenses');
  const [formBrandId, setFormBrandId] = useState('');
  const [formPriceInr, setFormPriceInr] = useState('999');
  const [formMrpInr, setFormMrpInr] = useState('');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formStock, setFormStock] = useState('50');
  const [formLowStockThreshold, setFormLowStockThreshold] = useState('10');
  const [formImages, setFormImages] = useState<EditableImage[]>([
    { url: '/images/temporary/contact-lenses/daily-clear-30-pack.webp', altText: 'Daily Clear Contact Lenses', isPrimary: true },
  ]);
  const [savingForm, setSavingForm] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Stock Adjustment State
  const [adjustSku, setAdjustSku] = useState<string | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'reduce' | 'correct'>('add');
  const [adjustQty, setAdjustQty] = useState('25');
  const [adjustNote, setAdjustNote] = useState('Admin stock adjustment');
  const [adjustIdempotencyKey, setAdjustIdempotencyKey] = useState<string>(() => crypto.randomUUID());

  // Quick Price Edit State
  const [quickPriceId, setQuickPriceId] = useState<string | null>(null);
  const [quickPriceInr, setQuickPriceInr] = useState('');

  // Multi-Variant Add State
  const [addVariantProductId, setAddVariantProductId] = useState<string | null>(null);
  const [varSku, setVarSku] = useState('');
  const [varLabel, setVarLabel] = useState('');
  const [varSphere, setVarSphere] = useState('');
  const [varCyl, setVarCyl] = useState('');
  const [varAxis, setVarAxis] = useState('');
  const [varAdd, setVarAdd] = useState('');
  const [varColour, setVarColour] = useState('');
  const [varPriceInr, setVarPriceInr] = useState('999');
  const [varStock, setVarStock] = useState('25');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<'ALL' | ContactLensProductStatus>('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catRes, movRes] = await Promise.all([
        contactLensApi.listStaffProducts(),
        contactLensApi.listCategories(),
        canViewHistory ? contactLensApi.listMovements().catch(() => ({ movements: [] })) : { movements: [] },
      ]);
      setProducts(prodRes.items);
      setCategories(catRes.categories);
      setMovements(movRes.movements.slice(0, 15));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load contact lens catalog.');
    } finally {
      setLoading(false);
    }
  }, [canViewHistory]);

  useEffect(() => {
    if (canRead) void load();
  }, [load, canRead]);

  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(null), 4000);
    return () => clearTimeout(timer);
  }, [successMsg]);

  const openCreateForm = () => {
    setEditingProductId(null);
    setFormName('');
    setFormSlug('');
    setFormDescription('');
    setFormCategoryId(categories[0]?.id || 'cat-daily');
    setFormProductType('clear');
    setFormSchedule('daily');
    setFormStatus('PUBLISHED');
    setFormPackSize('30 lenses');
    setFormBrandId('');
    setFormPriceInr('999');
    setFormMrpInr('');
    setFormFeatured(false);
    setFormStock('50');
    setFormLowStockThreshold('10');
    setFormImages([
      { url: '/images/temporary/contact-lenses/daily-clear-30-pack.webp', altText: 'Daily Clear Contact Lenses', isPrimary: true },
    ]);
    setError(null);
    setSuccessMsg(null);
    setShowForm(true);
  };

  const openEditForm = (p: ContactLensProduct) => {
    setEditingProductId(p.id);
    setFormName(p.name);
    setFormSlug(p.slug);
    setFormDescription(p.description);
    setFormCategoryId(p.categoryId);
    setFormProductType(p.productType);
    setFormSchedule(p.replacementSchedule);
    setFormStatus(p.status);
    setFormPackSize(p.packSize);
    setFormBrandId(p.brandId || '');
    setFormPriceInr(String(Math.round(p.sellingPricePaise / 100)));
    setFormMrpInr(p.mrpPaise ? String(Math.round(p.mrpPaise / 100)) : '');
    setFormFeatured(p.featured);
    setFormLowStockThreshold(String(p.variants[0]?.inventory.lowStockThreshold ?? 10));
    setFormImages(
      p.images.length > 0
        ? p.images.map((img) => ({ id: img.id, url: img.url, altText: img.altText, isPrimary: img.isPrimary }))
        : [{ url: '/images/temporary/contact-lenses/daily-clear-30-pack.webp', altText: p.name, isPrimary: true }]
    );
    setError(null);
    setSuccessMsg(null);
    setShowForm(true);
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPG, JPEG, PNG, and WebP images are supported.');
      return;
    }
    setUploadingImage(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await contactLensApi.uploadImage(dataUrl, file.name);
      setFormImages((prev) => [
        ...prev,
        {
          url: res.image.url,
          altText: formName.trim() || file.name.replace(/\.[^.]+$/, ''),
          isPrimary: prev.length === 0,
        },
      ]);
      setSuccessMsg('Custom product image uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveForm = async (e: FormEvent, overrideStatus?: ContactLensProductStatus) => {
    e.preventDefault();
    if (savingForm) return;
    if (!formName.trim() || formName.trim().length < 2) {
      setError('Product name must be at least 2 characters.');
      return;
    }
    if (!editingProductId && (!formSlug.trim() || !/^[a-z0-9-]+$/.test(formSlug.trim()))) {
      setError('Slug must contain only lowercase letters, numbers, and hyphens.');
      return;
    }
    const priceNum = Number(formPriceInr);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setError('Selling price must be greater than zero.');
      return;
    }
    const mrpNum = formMrpInr.trim() ? Number(formMrpInr) : undefined;
    if (mrpNum !== undefined && (!Number.isFinite(mrpNum) || mrpNum <= 0)) {
      setError('MRP must be a positive number.');
      return;
    }
    const thresholdNum = Number(formLowStockThreshold);
    if (!Number.isInteger(thresholdNum) || thresholdNum < 0) {
      setError('Low-stock threshold must be a non-negative integer.');
      return;
    }

    const finalStatus = overrideStatus ?? formStatus;
    const normalizedImages = formImages.map((img, idx) => ({
      ...img,
      altText: img.altText.trim() || `${formName.trim()} image ${idx + 1}`,
    }));
    if (normalizedImages.length > 0 && !normalizedImages.some((i) => i.isPrimary)) {
      normalizedImages[0].isPrimary = true;
    }

    setSavingForm(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (editingProductId) {
        await contactLensApi.updateStaffProduct(editingProductId, {
          name: formName.trim(),
          description: formDescription.trim() || `${formName.trim()} (${formPackSize.trim()})`,
          categoryId: formCategoryId,
          brandId: formBrandId.trim() || undefined,
          productType: formProductType,
          replacementSchedule: formSchedule,
          packSize: formPackSize.trim(),
          sellingPricePaise: Math.round(priceNum * 100),
          mrpPaise: mrpNum !== undefined ? Math.round(mrpNum * 100) : undefined,
          featured: formFeatured,
          status: finalStatus,
          lowStockThreshold: thresholdNum,
          images: normalizedImages,
        });
        setSuccessMsg(`Updated "${formName.trim()}" successfully.`);
      } else {
        await contactLensApi.createStaffProduct({
          name: formName.trim(),
          slug: formSlug.trim().toLowerCase(),
          categoryId: formCategoryId,
          brandId: formBrandId.trim() || undefined,
          description: formDescription.trim() || `${formName.trim()} (${formPackSize.trim()})`,
          productType: formProductType,
          replacementSchedule: formSchedule,
          packSize: formPackSize.trim(),
          sellingPricePaise: Math.round(priceNum * 100),
          mrpPaise: mrpNum !== undefined ? Math.round(mrpNum * 100) : undefined,
          featured: formFeatured,
          status: finalStatus,
          initialStock: Math.max(0, Math.round(Number(formStock) || 0)),
          lowStockThreshold: thresholdNum,
          images: normalizedImages,
        });
        setSuccessMsg(`Created "${formName.trim()}" successfully.`);
      }
      setShowForm(false);
      setEditingProductId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save contact lens product.');
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E4E0D5] pb-3">
        {(
          [
            ['catalog', 'Catalog & Inventory'],
            ['orders', 'Orders'],
            ['delivery', 'Delivery & Pickup'],
          ] as const
        ).filter(([key]) => key !== 'catalog' || canRead).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveSubTab(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
              activeSubTab === key
                ? 'bg-[#151515] text-white'
                : 'bg-white border border-[#E4E0D5] text-[#52524E]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeSubTab === 'orders' && <StaffOrdersModule key={storeFilter} storeId={storeFilter === 'spexsy-kengeri' ? 'kengeri' : storeFilter === 'spexsy-mallathalli' ? 'mallathalli' : undefined} />}
      {activeSubTab === 'delivery' && <StaffDeliveryModule storesFilter={stores} canConfigure={permissions.includes('system:configure')} />}

      {activeSubTab === 'catalog' && (
        <>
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
          {canEdit && (
          <button
            type="button"
            onClick={openCreateForm}
            className="px-3 py-2 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Add Contact Lens Product
          </button>
          )}
          <button
            type="button"
            onClick={() => void load()}
            className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSaveForm(e)}
          data-testid="contact-lens-product-form"
          className="bg-white rounded-2xl border border-[#E4E0D5] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base font-bold text-[#151515]">
              {editingProductId ? 'Edit Contact Lens Product' : 'Add Contact Lens Product'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingProductId(null);
              }}
              className="text-xs font-semibold text-[#52524E] hover:text-[#151515]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Product Name
              <input
                type="text"
                required
                placeholder="Product Name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Slug
              <input
                type="text"
                required={!editingProductId}
                disabled={Boolean(editingProductId)}
                placeholder="slug-name"
                value={formSlug}
                onChange={(e) => setFormSlug(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515] disabled:bg-[#F5F4EE]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Category
              <select
                value={formCategoryId}
                onChange={(e) => setFormCategoryId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white text-[#151515]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Product Type
              <select
                value={formProductType}
                onChange={(e) => setFormProductType(e.target.value as ContactLensType)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white text-[#151515]"
              >
                <option value="clear">Clear</option>
                <option value="coloured">Coloured</option>
                <option value="toric">Toric</option>
                <option value="multifocal">Multifocal</option>
                <option value="solution">Solution</option>
                <option value="accessory">Accessory</option>
              </select>
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Replacement Schedule
              <select
                value={formSchedule}
                onChange={(e) => setFormSchedule(e.target.value as ReplacementSchedule)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white text-[#151515]"
              >
                <option value="daily">Daily</option>
                <option value="two-week">Two-Week</option>
                <option value="monthly">Monthly</option>
                <option value="solution-accessory">Solution / Accessory</option>
              </select>
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Pack Size / Volume
              <input
                type="text"
                required
                placeholder="Pack Size (e.g. 30 lenses)"
                value={formPackSize}
                onChange={(e) => setFormPackSize(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Selling Price (₹)
              <input
                type="number"
                required
                min={1}
                placeholder="Price (INR)"
                value={formPriceInr}
                onChange={(e) => setFormPriceInr(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Optional MRP (₹)
              <input
                type="number"
                min={1}
                placeholder="Optional MRP"
                value={formMrpInr}
                onChange={(e) => setFormMrpInr(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Optional Brand ID
              <input
                type="text"
                placeholder="Unbranded if blank"
                value={formBrandId}
                onChange={(e) => setFormBrandId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
              />
            </label>
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Publication Status
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as ContactLensProductStatus)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs bg-white text-[#151515]"
              >
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </label>
            {!editingProductId && (
              <label className="block text-[11px] font-semibold text-[#52524E]">
                Initial Stock
                <input
                  type="number"
                  min={0}
                  placeholder="Initial Stock"
                  value={formStock}
                  onChange={(e) => setFormStock(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
                />
              </label>
            )}
            <label className="block text-[11px] font-semibold text-[#52524E]">
              Low-Stock Threshold
              <input
                type="number"
                min={0}
                value={formLowStockThreshold}
                onChange={(e) => setFormLowStockThreshold(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
              />
            </label>
          </div>

          <label className="block text-[11px] font-semibold text-[#52524E]">
            Product Description
            <textarea
              rows={2}
              placeholder="Product description..."
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-[#E4E0D5] text-xs text-[#151515]"
            />
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#151515]">
            <input
              type="checkbox"
              checked={formFeatured}
              onChange={(e) => setFormFeatured(e.target.checked)}
              className="rounded border-[#E4E0D5]"
            />
            Featured Product
          </label>

          {/* Image Management Section */}
          <div className="border-t border-[#E4E0D5] pt-4 space-y-3" data-testid="product-image-manager">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#151515]" />
                <span className="text-xs font-bold text-[#151515]">Product Images ({formImages.length})</span>
              </div>
              <label className="px-3 py-1.5 rounded-lg border border-[#E4E0D5] bg-[#F7F6F0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EEECE2]">
                <Upload className="w-4 h-4" />
                {uploadingImage ? 'Uploading...' : 'Upload Custom Image (JPG/PNG/WebP)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleUploadFile(e)}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-[#52524E] mb-2">
                Generic Unbranded Illustrations (click to add):
              </p>
              <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-11 gap-2">
                {GENERIC_SVG_GALLERY.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() =>
                      setFormImages((prev) => [
                        ...prev,
                        {
                          url: item.url,
                          altText: `${formName.trim() || item.label}`,
                          isPrimary: prev.length === 0,
                        },
                      ])
                    }
                    className="p-1.5 rounded-lg border border-[#E4E0D5] bg-[#F7F6F0] hover:border-[#151515] text-center"
                    title={`Add ${item.label}`}
                  >
                    <img src={item.url} alt={item.label} className="w-full h-10 object-contain mx-auto" />
                    <span className="block text-[9px] text-[#52524E] truncate mt-1">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {formImages.length > 0 && (
              <div className="space-y-2">
                {formImages.map((img, idx) => (
                  <div
                    key={`${img.url}-${idx}`}
                    className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-[#E4E0D5] bg-[#FAFAF6]"
                  >
                    <img src={img.url} alt={img.altText} className="w-10 h-10 object-contain rounded bg-white border border-[#E4E0D5]" />
                    <input
                      type="text"
                      value={img.altText}
                      onChange={(e) =>
                        setFormImages((prev) =>
                          prev.map((pImg, pIdx) => (pIdx === idx ? { ...pImg, altText: e.target.value } : pImg))
                        )
                      }
                      placeholder="Image alt text"
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded border border-[#E4E0D5] text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormImages((prev) =>
                          prev.map((pImg, pIdx) => ({ ...pImg, isPrimary: pIdx === idx }))
                        )
                      }
                      className={`px-2 py-1 rounded text-[11px] font-bold ${
                        img.isPrimary ? 'bg-[#D7F542] text-[#151515]' : 'border border-[#E4E0D5] bg-white text-[#52524E]'
                      }`}
                    >
                      {img.isPrimary ? 'Primary' : 'Set Primary'}
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setFormImages((prev) => {
                          if (idx === 0) return prev;
                          const copy = [...prev];
                          [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                          return copy;
                        })
                      }
                      className="p-1 rounded border border-[#E4E0D5] bg-white disabled:opacity-40"
                      title="Move Up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === formImages.length - 1}
                      onClick={() =>
                        setFormImages((prev) => {
                          if (idx === prev.length - 1) return prev;
                          const copy = [...prev];
                          [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                          return copy;
                        })
                      }
                      className="p-1 rounded border border-[#E4E0D5] bg-white disabled:opacity-40"
                      title="Move Down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFormImages((prev) => {
                          const next = prev.filter((_, pIdx) => pIdx !== idx);
                          if (next.length > 0 && !next.some((i) => i.isPrimary)) {
                            next[0] = { ...next[0], isPrimary: true };
                          }
                          return next;
                        })
                      }
                      className="p-1 rounded border border-[#E4E0D5] bg-white text-[#991B1B]"
                      title="Remove Image"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={savingForm}
              className="px-4 py-2 rounded-lg bg-[#151515] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {savingForm && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingProductId ? 'Save Changes' : 'Create'}
            </button>
            <button
              type="button"
              disabled={savingForm}
              onClick={(e) => void handleSaveForm(e as unknown as FormEvent, 'DRAFT')}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold text-[#151515]"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={savingForm}
              onClick={() => {
                setShowForm(false);
                setEditingProductId(null);
              }}
              className="px-3 py-2 rounded-lg border border-[#E4E0D5] bg-white text-xs font-semibold text-[#52524E]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#991B1B]">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 text-xs text-[#065F46]">
          {successMsg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="search"
          aria-label="Search contact lens catalog"
          value={catalogQuery}
          onChange={(e) => setCatalogQuery(e.target.value)}
          placeholder="Search name, slug, SKU, or lens type..."
          className="flex-1 px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs text-[#151515]"
        />
        <select
          aria-label="Filter contact lens catalog by status"
          value={catalogStatusFilter}
          onChange={(e) => setCatalogStatusFilter(e.target.value as 'ALL' | ContactLensProductStatus)}
          className="px-3 py-2 rounded-xl border border-[#E4E0D5] bg-white text-xs text-[#151515]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-[#52524E]">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading contact lens inventory...
        </div>
      ) : (() => {
        const q = catalogQuery.trim().toLowerCase();
        const filteredProducts = products.filter((p) => {
          if (catalogStatusFilter !== 'ALL' && p.status !== catalogStatusFilter) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.slug.toLowerCase().includes(q) ||
            p.productType.toLowerCase().includes(q) ||
            p.variants.some((v) => v.sku.toLowerCase().includes(q) || v.label.toLowerCase().includes(q))
          );
        });
        return filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E4E0D5] p-6 text-xs text-[#52524E]">
            No contact lens products match the current filter.
          </div>
        ) : (
        <div className="space-y-3">
          {filteredProducts.map((p) => {
            const v = p.variants.find(item => item.sku === adjustSku) ?? p.variants[0];
            const inv = v?.inventory;
            const primaryImg = p.images.find((i) => i.isPrimary) ?? p.images[0];
            return (
              <div
                key={p.id}
                data-testid={`staff-cl-${p.slug}`}
                className="bg-white rounded-2xl border border-[#E4E0D5] p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {primaryImg && (
                      <img
                        src={primaryImg.url}
                        alt={primaryImg.altText}
                        className="w-12 h-12 rounded-lg border border-[#E4E0D5] bg-[#F7F6F0] object-contain p-1"
                      />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-sm text-[#151515]">{p.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F2F0E6] text-[#52524E]">
                          {p.status}
                        </span>
                        {p.featured && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#D7F542] text-[#151515]">
                            FEATURED
                          </span>
                        )}
                        {inv && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#151515] text-white">
                            {inv.availability} ({inv.availableQuantity} avail)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#52524E] mt-0.5">
                        SKU: {v?.sku} · ₹{Math.round(p.sellingPricePaise / 100)} · {p.packSize} · Available: {inv?.availableQuantity ?? 0}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canEdit && (<>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => openEditForm(p)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-4 h-4" />
                      Edit Product
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => {
                        setQuickPriceId(quickPriceId === p.id ? null : p.id);
                        setQuickPriceInr(String(Math.round(p.sellingPricePaise / 100)));
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
                    >
                      Edit Price
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={async () => {
                        setBusyId(p.id);
                        setError(null);
                        try {
                          await contactLensApi.updateStaffProduct(p.id, { featured: !p.featured });
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to update featured status.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Star className="w-4 h-4" />
                      {p.featured ? 'Remove Featured' : 'Mark Featured'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={async () => {
                        setBusyId(p.id);
                        setError(null);
                        try {
                          const nextStatus: ContactLensProductStatus =
                            p.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
                          await contactLensApi.updateStaffProduct(p.id, { status: nextStatus });
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to update status.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold"
                    >
                      {p.status === 'PUBLISHED' ? 'Unpublish' : p.status === 'ARCHIVED' ? 'Restore & Publish' : 'Publish'}
                    </button>
                    {p.status !== 'ARCHIVED' && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={async () => {
                          setBusyId(p.id);
                          setError(null);
                          try {
                            await contactLensApi.updateStaffProduct(p.id, { status: 'ARCHIVED' });
                            await load();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Archive failed.');
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold text-[#991B1B]"
                      >
                        Archive
                      </button>
                    )}
                    </>)}
                    {v && permissions.includes('contact_lens_inventory:manage') && (
                      <button
                        type="button"
                        disabled={busyId === p.id}
                        onClick={() => {
                          if (adjustSku === v.sku) {
                            setAdjustSku(null);
                          } else {
                            setAdjustSku(v.sku);
                            setAdjustIdempotencyKey(crypto.randomUUID());
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#D7F542] text-[#151515] text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Package className="w-4 h-4" />
                        Manage Stock
                      </button>
                    )}
                    {canEdit && (
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => {
                        setAddVariantProductId(addVariantProductId === p.id ? null : p.id);
                        setVarSku(`SPX-CL-${Date.now().toString().slice(-6)}`);
                        setVarLabel('');
                        setVarPriceInr(String(Math.round(p.sellingPricePaise / 100)));
                        setVarStock('25');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      Add Variant
                    </button>
                    )}
                  </div>
                </div>

                {quickPriceId === p.id && (
                  <div className="pt-2 border-t border-[#E4E0D5] flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      aria-label="New Price INR"
                      value={quickPriceInr}
                      onChange={(e) => setQuickPriceInr(e.target.value)}
                      className="w-28 px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={async () => {
                        const parsed = Number(quickPriceInr);
                        if (!Number.isFinite(parsed) || parsed <= 0) {
                          setError('Price must be greater than zero.');
                          return;
                        }
                        setBusyId(p.id);
                        setError(null);
                        try {
                          await contactLensApi.updateStaffProduct(p.id, {
                            sellingPricePaise: Math.round(parsed * 100),
                          });
                          setQuickPriceId(null);
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Price update failed.');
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

                {adjustSku === v?.sku && (
                  <div className="pt-2 border-t border-[#E4E0D5] flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Stock variant"
                      value={v.sku}
                      disabled={busyId === p.id}
                      onChange={e => {
                        setAdjustSku(e.target.value);
                        setAdjustQty('');
                        setAdjustNote('');
                        setAdjustIdempotencyKey(crypto.randomUUID());
                      }}
                      className="rounded-lg border bg-white p-2 text-xs"
                    >
                      {p.variants.map(item => <option key={item.id} value={item.sku}>{item.sku} ({item.inventory.availableQuantity} available)</option>)}
                    </select>
                    <select
                      aria-label="Adjustment mode"
                      value={adjustMode}
                      onChange={(e) => {
                        setAdjustMode(e.target.value as 'add' | 'reduce' | 'correct');
                        setAdjustIdempotencyKey(crypto.randomUUID());
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs bg-white"
                    >
                      <option value="add">Add Stock</option>
                      <option value="reduce">Reduce Stock</option>
                      <option value="correct">Correct Total</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      aria-label="Adjustment quantity"
                      value={adjustQty}
                      onChange={(e) => setAdjustQty(e.target.value)}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <input
                      type="text"
                      value={adjustNote}
                      onChange={(e) => setAdjustNote(e.target.value)}
                      placeholder="Reason / note"
                      className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={async () => {
                        const parsed = Number(adjustQty);
                        if (!adjustQty.trim() || !Number.isInteger(parsed) || parsed < 0) {
                          setError('Adjustment quantity must be a valid non-negative integer.');
                          return;
                        }
                        if (adjustMode === 'correct' && adjustNote.trim().length < 3) {
                          setError('A meaningful reason (at least 3 characters) is required for stock corrections.');
                          return;
                        }
                        setBusyId(p.id);
                        setError(null);
                        try {
                          await contactLensApi.adjustInventory(v.sku, {
                            mode: adjustMode,
                            quantity: parsed,
                            note: adjustNote.trim() || undefined,
                            idempotencyKey: adjustIdempotencyKey,
                          });
                          setAdjustSku(null);
                          setAdjustIdempotencyKey(crypto.randomUUID());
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

                {p.variants.length > 1 && (
                  <div className="pt-2 border-t border-[#E4E0D5] space-y-1.5" data-testid={`staff-variants-${p.slug}`}>
                    <p className="text-[11px] font-bold text-[#52524E]">SKUs &amp; Variants ({p.variants.length})</p>
                    {p.variants.map((variant) => (
                      <div
                        key={variant.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FAFAF6] border border-[#E4E0D5] text-xs"
                      >
                        <span className="text-[#151515]">
                          <strong>{variant.label}</strong> · {variant.sku} · ₹{Math.round(variant.sellingPricePaise / 100)} · Avail: {variant.inventory.availableQuantity}
                          {variant.active === false ? ' (INACTIVE)' : ''}
                        </span>
                        {canEdit && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={async () => {
                              setBusyId(p.id);
                              setError(null);
                              try {
                                await contactLensApi.updateStaffVariant(variant.id, {
                                  active: variant.active === false,
                                });
                                await load();
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Failed to update variant.');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="px-2 py-1 rounded border border-[#E4E0D5] bg-white text-[11px] font-semibold"
                          >
                            {variant.active === false ? 'Activate' : 'Deactivate'}
                          </button>
                        </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {addVariantProductId === p.id && (
                  <div className="pt-2 border-t border-[#E4E0D5] grid grid-cols-1 sm:grid-cols-3 gap-2" data-testid={`add-variant-form-${p.slug}`}>
                    <input
                      type="text"
                      placeholder="Variant SKU"
                      value={varSku}
                      onChange={(e) => setVarSku(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Variant Label (e.g. -2.00 SPH)"
                      value={varLabel}
                      onChange={(e) => setVarLabel(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Variant Price (INR)"
                      value={varPriceInr}
                      onChange={(e) => setVarPriceInr(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    {p.productType === 'coloured' && (
                      <input
                        type="text"
                        placeholder="Lens Colour"
                        value={varColour}
                        onChange={(e) => setVarColour(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                      />
                    )}
                    {p.productType !== 'solution' && p.productType !== 'accessory' && (
                      <input
                        type="text"
                        placeholder="Sphere Power (e.g. -2.00)"
                        value={varSphere}
                        onChange={(e) => setVarSphere(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                      />
                    )}
                    {p.productType === 'toric' && (
                      <>
                        <input
                          type="text"
                          placeholder="Cylinder (e.g. -1.25)"
                          value={varCyl}
                          onChange={(e) => setVarCyl(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Axis (e.g. 180)"
                          value={varAxis}
                          onChange={(e) => setVarAxis(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                        />
                      </>
                    )}
                    {p.productType === 'multifocal' && (
                      <input
                        type="text"
                        placeholder="Add Power (e.g. +1.50)"
                        value={varAdd}
                        onChange={(e) => setVarAdd(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                      />
                    )}
                    <input
                      type="number"
                      min={0}
                      placeholder="Initial Stock"
                      value={varStock}
                      onChange={(e) => setVarStock(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E4E0D5] text-xs"
                    />
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={async () => {
                        if (!varSku.trim() || !varLabel.trim()) {
                          setError('Variant SKU and label are required.');
                          return;
                        }
                        setBusyId(p.id);
                        setError(null);
                        try {
                          await contactLensApi.addStaffVariant(p.id, {
                            sku: varSku.trim(),
                            label: varLabel.trim(),
                            packSize: p.packSize,
                            lensColour: varColour.trim() || undefined,
                            spherePower: varSphere.trim() || undefined,
                            cylinderPower: varCyl.trim() || undefined,
                            axis: varAxis.trim() || undefined,
                            addPower: varAdd.trim() || undefined,
                            sellingPricePaise: Math.round(Number(varPriceInr) * 100),
                            initialStock: Math.max(0, Math.round(Number(varStock) || 0)),
                          });
                          setAddVariantProductId(null);
                          setSuccessMsg(`Added variant ${varSku.trim()}.`);
                          await load();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to add variant.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#151515] text-white text-xs font-bold"
                    >
                      Save Variant
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        );
      })()}

      {activeSubTab === 'catalog' && movements.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E4E0D5] p-4">
          <h4 className="font-display text-sm font-bold text-[#151515] flex items-center gap-2 mb-3">
            <History className="w-4 h-4" />
            Recent Shared Inventory Movements
          </h4>
          <div className="space-y-1.5 text-xs">
            {movements.map((m) => (
              <div key={m.id} className="flex items-center justify-between text-[#52524E]">
                <span>
                  <strong className="text-[#151515]">{m.sku}</strong> · {m.reason} ({m.delta >= 0 ? `+${m.delta}` : m.delta})
                  {m.note ? ` — ${m.note}` : ''}
                </span>
                <span>{new Date(m.createdAt).toLocaleDateString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
