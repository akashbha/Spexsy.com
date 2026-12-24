import type { PublicCollection, PublicProduct } from '../../shared/contracts/api.js';
import { NotFoundError } from '../errors/AppError.js';
import type {
  PaginatedProductsResult,
  ProductQueryOptions,
  RepositoryRegistry,
} from '../repositories/interfaces/index.js';

export const productService = {
  async listProducts(
    repos: RepositoryRegistry,
    options: ProductQueryOptions
  ): Promise<PaginatedProductsResult> {
    return repos.products.queryProducts(options);
  },

  async getProductBySlug(repos: RepositoryRegistry, slug: string): Promise<PublicProduct> {
    const product = await repos.products.findProductBySlug(slug);
    if (!product) {
      throw new NotFoundError(`Product "${slug}" was not found.`);
    }
    return product;
  },

  async getRelatedProducts(
    repos: RepositoryRegistry,
    slug: string
  ): Promise<PublicProduct[]> {
    const related = await repos.products.findRelatedProducts(slug, 3);
    if (!related) {
      throw new NotFoundError(`Product "${slug}" was not found.`);
    }
    return related;
  },

  async listCollections(repos: RepositoryRegistry): Promise<PublicCollection[]> {
    return repos.products.listCollections();
  },
};
