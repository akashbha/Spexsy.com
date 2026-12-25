import { COLLECTIONS, INITIAL_SAMPLE_PRODUCTS } from '../../../src/data/catalogData.js';
import type { Product } from '../../../src/types/spexsy.js';
import type { PublicCollection, PublicProduct } from '../../../shared/contracts/api.js';
import type {
  PaginatedProductsResult,
  ProductQueryOptions,
  ProductRepository,
} from '../interfaces/index.js';

function toPublicProduct(product: Product): PublicProduct {
  // Explicitly omit priceInr to preserve SPEXSY's offline-first discovery model.
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    subtitle: product.subtitle,
    category: product.category,
    collections: [...product.collections],
    shape: product.shape,
    material: product.material,
    weightGrams: product.weightGrams,
    dimensions: { ...product.dimensions },
    fitSize: product.fitSize,
    faceShapes: [...product.faceShapes],
    styleTags: [...product.styleTags],
    usageTags: [...product.usageTags],
    lensCompatibility: [...product.lensCompatibility],
    description: product.description,
    careNote: product.careNote,
    featured: Boolean(product.featured),
    variants: product.variants.map((v) => ({
      id: v.id,
      name: v.name,
      hex: v.hex,
      colorFamily: v.colorFamily,
      image: v.image,
    })),
  };
}

export class MemoryProductRepository implements ProductRepository {
  private readonly getDynamicProducts?: () => PublicProduct[];
  private readonly fallbackProducts: PublicProduct[];
  private readonly collections: PublicCollection[];

  constructor(getDynamicProducts?: () => PublicProduct[]) {
    this.getDynamicProducts = getDynamicProducts;
    this.fallbackProducts = INITIAL_SAMPLE_PRODUCTS.map(toPublicProduct);
    this.collections = COLLECTIONS.map((c) => ({
      slug: c.slug,
      title: c.title,
      kicker: c.kicker,
      description: c.description,
      image: c.image,
    }));
  }

  private get products(): PublicProduct[] {
    return this.getDynamicProducts ? this.getDynamicProducts() : this.fallbackProducts;
  }

  async queryProducts(options: ProductQueryOptions): Promise<PaginatedProductsResult> {
    let list = [...this.products];

    if (options.q) {
      const needle = options.q.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(needle) ||
          p.subtitle.toLowerCase().includes(needle) ||
          p.shape.toLowerCase().includes(needle) ||
          p.material.toLowerCase().includes(needle) ||
          p.variants.some(
            (v) =>
              v.name.toLowerCase().includes(needle) ||
              v.colorFamily.toLowerCase().includes(needle)
          )
      );
    }

    if (options.collection && options.collection !== 'all') {
      const col = options.collection.toLowerCase();
      list = list.filter((p) => p.collections.some((c) => c.toLowerCase() === col));
    }

    if (options.category && options.category !== 'all') {
      const cat = options.category.toLowerCase();
      list = list.filter((p) => p.category.toLowerCase() === cat);
    }

    if (options.shape && options.shape !== 'all') {
      const shape = options.shape.toLowerCase();
      list = list.filter((p) => p.shape.toLowerCase() === shape);
    }

    if (options.material && options.material !== 'all') {
      const mat = options.material.toLowerCase();
      list = list.filter((p) => p.material.toLowerCase() === mat);
    }

    if (options.color && options.color !== 'all') {
      const color = options.color.toLowerCase();
      list = list.filter((p) =>
        p.variants.some(
          (v) =>
            v.colorFamily.toLowerCase() === color ||
            v.name.toLowerCase().includes(color)
        )
      );
    }

    switch (options.sort) {
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'weight-asc':
        list.sort((a, b) => a.weightGrams - b.weightGrams);
        break;
      case 'weight-desc':
        list.sort((a, b) => b.weightGrams - a.weightGrams);
        break;
      case 'featured':
      default:
        list.sort((a, b) => Number(b.featured) - Number(a.featured));
        break;
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / options.limit));
    const safePage = Math.min(options.page, totalPages);
    const start = (safePage - 1) * options.limit;
    const items = list.slice(start, start + options.limit);

    return {
      items,
      pagination: {
        page: safePage,
        limit: options.limit,
        total,
        totalPages,
      },
    };
  }

  async findProductBySlug(slug: string): Promise<PublicProduct | null> {
    const normalized = slug.trim().toLowerCase();
    return this.products.find((p) => p.slug.toLowerCase() === normalized) || null;
  }

  async findRelatedProducts(slug: string, limit = 3): Promise<PublicProduct[] | null> {
    const target = await this.findProductBySlug(slug);
    if (!target) return null;
    const sameCategory = this.products.filter(
      (p) => p.id !== target.id && p.category === target.category
    );
    const fallback = this.products.filter(
      (p) => p.id !== target.id && p.category !== target.category
    );
    return [...sameCategory, ...fallback].slice(0, limit);
  }

  async listCollections(): Promise<PublicCollection[]> {
    return this.collections;
  }
}
