import type { PublicCollection, PublicProduct, PublicProductVariant } from '../../../shared/contracts/api.js';
import type {
  PaginatedProductsResult,
  ProductQueryOptions,
  ProductRepository,
} from '../interfaces/index.js';
import type { SupabaseRestClient } from './supabaseClient.js';

export class SupabaseProductRepository implements ProductRepository {
  constructor(private readonly db: SupabaseRestClient) {}

  private mapProduct(
    row: Record<string, unknown>,
    variantsByProduct: Map<string, PublicProductVariant[]>,
    imagesByProduct: Map<string, string>
  ): PublicProduct {
    const id = String(row.id);
    const variants = variantsByProduct.get(id) ?? [];
    const fallbackImage = imagesByProduct.get(id) ?? '';
    return {
      id,
      slug: String(row.slug ?? id),
      name: String(row.name ?? ''),
      subtitle: String(row.subtitle ?? ''),
      category: String(row.category_id ?? ''),
      collections: Array.isArray(row.collections) ? (row.collections as string[]) : [],
      shape: String(row.shape ?? ''),
      material: String(row.material ?? ''),
      weightGrams: Number(row.weight_grams ?? 0),
      dimensions: {
        lensMm: Number(row.lens_mm ?? 0),
        bridgeMm: Number(row.bridge_mm ?? 0),
        templeMm: Number(row.temple_mm ?? 0),
      },
      fitSize: String(row.fit_size ?? 'Medium'),
      faceShapes: Array.isArray(row.face_shapes) ? (row.face_shapes as string[]) : [],
      styleTags: Array.isArray(row.style_tags) ? (row.style_tags as string[]) : [],
      usageTags: Array.isArray(row.usage_tags) ? (row.usage_tags as string[]) : [],
      lensCompatibility: Array.isArray(row.lens_compatibility)
        ? (row.lens_compatibility as string[])
        : [],
      description: String(row.description ?? ''),
      careNote: String(row.care_note ?? ''),
      featured: Boolean(row.is_featured ?? false),
      variants: variants.map((v) => ({
        ...v,
        image: v.image || fallbackImage,
      })),
    };
  }

  private async hydrateProducts(rows: Record<string, unknown>[]): Promise<PublicProduct[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => String(r.id));
    const idFilter = `product_id=in.(${ids.map((id) => encodeURIComponent(id)).join(',')})`;
    const [variantRows, imageRows] = await Promise.all([
      this.db.select<Record<string, unknown>>('product_variants', `${idFilter}&is_active=eq.true&order=sort_order.asc`),
      this.db.select<Record<string, unknown>>('product_images', `${idFilter}&order=sort_order.asc`),
    ]);

    const imagesByProduct = new Map<string, string>();
    const imagesByVariant = new Map<string, string>();
    for (const img of imageRows) {
      const pid = String(img.product_id);
      const vid = img.variant_id ? String(img.variant_id) : null;
      const url = String(img.image_url ?? '');
      if (vid && !imagesByVariant.has(vid)) imagesByVariant.set(vid, url);
      if (img.is_primary || !imagesByProduct.has(pid)) imagesByProduct.set(pid, url);
    }

    const variantsByProduct = new Map<string, PublicProductVariant[]>();
    for (const v of variantRows) {
      const pid = String(v.product_id);
      const vid = String(v.id);
      const list = variantsByProduct.get(pid) ?? [];
      list.push({
        id: vid,
        name: String(v.color_name ?? ''),
        hex: String(v.color_hex ?? '#151515'),
        colorFamily: String(v.color_family ?? 'Obsidian'),
        image: imagesByVariant.get(vid) ?? imagesByProduct.get(pid) ?? '',
      });
      variantsByProduct.set(pid, list);
    }

    return rows.map((r) => this.mapProduct(r, variantsByProduct, imagesByProduct));
  }

  async queryProducts(options: ProductQueryOptions): Promise<PaginatedProductsResult> {
    const rows = await this.db.select<Record<string, unknown>>(
      'products',
      'is_active=eq.true&order=created_at.desc'
    );
    let items = await this.hydrateProducts(rows);

    if (options.category) {
      items = items.filter((p) => p.category === options.category);
    }
    if (options.collection) {
      items = items.filter((p) => p.collections.includes(options.collection!));
    }
    if (options.shape) {
      items = items.filter((p) => p.shape.toLowerCase() === options.shape!.toLowerCase());
    }
    if (options.material) {
      items = items.filter((p) => p.material.toLowerCase() === options.material!.toLowerCase());
    }
    if (options.q) {
      const q = options.q.toLowerCase();
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }
    if (options.sort === 'name') {
      items = [...items].sort((a, b) => a.name.localeCompare(b.name));
    } else if (options.sort === 'weight-asc') {
      items = [...items].sort((a, b) => a.weightGrams - b.weightGrams);
    } else if (options.sort === 'weight-desc') {
      items = [...items].sort((a, b) => b.weightGrams - a.weightGrams);
    } else if (options.sort === 'featured') {
      items = [...items].sort((a, b) => Number(b.featured) - Number(a.featured));
    }

    const total = items.length;
    const page = Math.max(1, options.page || 1);
    const limit = Math.max(1, options.limit || 20);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    return {
      items: items.slice(start, start + limit),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  async findProductBySlug(slug: string): Promise<PublicProduct | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'products',
      `slug=eq.${encodeURIComponent(slug)}&is_active=eq.true&limit=1`
    );
    const hydrated = await this.hydrateProducts(rows);
    return hydrated[0] ?? null;
  }

  async findRelatedProducts(slug: string, limit = 4): Promise<PublicProduct[] | null> {
    const rows = await this.db.select<Record<string, unknown>>(
      'products',
      `slug=neq.${encodeURIComponent(slug)}&is_active=eq.true&limit=${limit}`
    );
    return this.hydrateProducts(rows);
  }

  async listCollections(): Promise<PublicCollection[]> {
    const rows = await this.db.select<Record<string, unknown>>(
      'product_categories',
      'order=display_order.asc'
    );
    return rows.map((r) => ({
      slug: String(r.slug ?? r.id),
      title: String(r.name ?? ''),
      kicker: String(r.kicker ?? 'SPEXSY Collection'),
      description: String(r.description ?? ''),
      image: String(r.image_url ?? ''),
    }));
  }
}
