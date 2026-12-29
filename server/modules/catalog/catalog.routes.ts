import type { IncomingMessage, ServerResponse } from 'node:http';
import { assertStaffPermission } from '../../authorization/authorize.js';
import { assertStaffStoreAccess, resolvePermittedStores } from '../../authorization/storeAccess.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import { MethodNotAllowedError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import { resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import {
  addVariantSchema,
  createCategorySchema,
  createCollectionSchema,
  createContactLensSchema,
  createSpectacleSchema,
  stockAdjustmentSchema,
  updateContactLensSchema,
  updateSpectacleAvailabilitySchema,
  updateSpectacleFeaturedSchema,
  updateSpectacleSchema,
  updateSpectacleStatusSchema,
  updateVariantSchema,
} from './catalog.schemas.js';

function assertMethod(method: string, allowed: string[]) {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

function parseBody<T>(
  schema: {
    safeParse: (data: unknown) => {
      success: boolean;
      data?: T;
      error?: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } };
    };
  },
  raw: unknown
): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success || !parsed.data) {
    const rawFields = parsed.error?.flatten().fieldErrors ?? {};
    const fields: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rawFields)) {
      if (v && v.length > 0) fields[k] = v;
    }
    throw new ValidationError('Please check the submitted details.', fields);
  }
  return parsed.data;
}

async function getStaffProfileOrNull(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
) {
  const ctx = await resolveStaffAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') return null;
  const rec = await repos.staff.findById(ctx.identity.staffId);
  if (!rec || !rec.isActive) return null;
  return repos.staff.toPublicProfile(rec);
}

export async function handleCatalogStaffRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  url: URL,
  method: string,
  config: ServerConfig,
  repos: RepositoryRegistry,
  requestId: string
): Promise<boolean> {
  const isCatalogPath =
    pathname.startsWith('/api/v1/staff/products') ||
    pathname === '/api/v1/staff/categories' ||
    pathname === '/api/v1/staff/collections' ||
    pathname.startsWith('/api/v1/staff/contact-lenses') ||
    pathname.startsWith('/api/v1/staff/inventory');

  if (!isCatalogPath) return false;

  const staff = await getStaffProfileOrNull(req, config, repos);

  if (pathname === '/api/v1/staff/categories') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      assertStaffPermission(staff, 'products:read');
      const categories = await repos.catalogManagement.listCategories();
      sendSuccess(res, 200, { categories }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createCategorySchema, raw);
    const categories = await repos.catalogManagement.createCategory(input.name);
    sendSuccess(res, 201, { categories }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/collections') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      assertStaffPermission(staff, 'products:read');
      const collections = await repos.catalogManagement.listCollections();
      sendSuccess(res, 200, { collections }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createCollectionSchema, raw);
    const collections = await repos.catalogManagement.createCollection(input);
    sendSuccess(res, 201, { collections }, requestId);
    return true;
  }

  // Spectacles: /api/v1/staff/products
  if (pathname === '/api/v1/staff/products') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      assertStaffPermission(staff, 'products:read');
      const includeArchived = url.searchParams.get('includeArchived') === 'true';
      const products = await repos.catalogManagement.listSpectacles(includeArchived);
      // The current SQL schema has no draft/archive or SKU fields.
      sendSuccess(res, 200, { products, supportsProductEditing: config.dataProvider === 'memory' }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createSpectacleSchema, raw);
    const product = await repos.catalogManagement.createSpectacle(input);
    sendSuccess(res, 201, { product }, requestId);
    return true;
  }

  const availMatch = pathname.match(/^\/api\/v1\/staff\/products\/([^/]+)\/availability$/);
  if (availMatch) {
    assertMethod(method, ['GET', 'PATCH', 'PUT']);
    const verifiedStaff = assertStaffPermission(staff, 'products:read');
    const idOrSlug = decodeURIComponent(availMatch[1]);
    if (method === 'GET') {
      const product = await repos.catalogManagement.findSpectacleById(idOrSlug);
      if (!product) throw new NotFoundError('Product not found.');
      sendSuccess(res, 200, { storeAvailability: product.storeAvailability }, requestId);
      return true;
    }
    if (
      verifiedStaff.roleId !== 'admin' &&
      verifiedStaff.roleId !== 'store_manager'
    ) {
      assertStaffPermission(verifiedStaff, 'products:manage');
    }
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateSpectacleAvailabilitySchema, raw);
    assertStaffStoreAccess(verifiedStaff, input.storeId);
    const product = await repos.catalogManagement.setSpectacleAvailability(
      idOrSlug,
      input.storeId,
      input.variantId,
      input.status
    );
    if (!product) throw new NotFoundError('Product not found.');
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  const featuredMatch = pathname.match(/^\/api\/v1\/staff\/products\/([^/]+)\/featured$/);
  if (featuredMatch) {
    assertMethod(method, ['PATCH']);
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateSpectacleFeaturedSchema, raw);
    const product = await repos.catalogManagement.setSpectacleFeatured(
      decodeURIComponent(featuredMatch[1]),
      input.featured
    );
    if (!product) throw new NotFoundError('Product not found.');
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  const variantsAddMatch = pathname.match(/^\/api\/v1\/staff\/products\/([^/]+)\/variants$/);
  if (variantsAddMatch) {
    assertMethod(method, ['POST']);
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(addVariantSchema, raw);
    const product = await repos.catalogManagement.addSpectacleVariant(
      decodeURIComponent(variantsAddMatch[1]),
      input
    );
    if (!product) throw new NotFoundError('Product not found.');
    sendSuccess(res, 201, { product }, requestId);
    return true;
  }

  const variantEditMatch = pathname.match(
    /^\/api\/v1\/staff\/products\/([^/]+)\/variants\/([^/]+)$/
  );
  if (variantEditMatch) {
    assertMethod(method, ['PATCH']);
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateVariantSchema, raw);
    const product = await repos.catalogManagement.updateSpectacleVariant(
      decodeURIComponent(variantEditMatch[1]),
      decodeURIComponent(variantEditMatch[2]),
      input
    );
    if (!product) throw new NotFoundError('Product not found.');
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  const statusMatch = pathname.match(/^\/api\/v1\/staff\/products\/([^/]+)\/status$/);
  if (statusMatch) {
    assertMethod(method, ['PATCH']);
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateSpectacleStatusSchema, raw);
    const product = await repos.catalogManagement.setSpectacleStatus(
      decodeURIComponent(statusMatch[1]),
      input
    );
    if (!product) throw new NotFoundError('Product not found.');
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  const productByIdMatch = pathname.match(/^\/api\/v1\/staff\/products\/([^/]+)$/);
  if (productByIdMatch) {
    assertMethod(method, ['GET', 'PATCH']);
    const idOrSlug = decodeURIComponent(productByIdMatch[1]);
    if (method === 'GET') {
      assertStaffPermission(staff, 'products:read');
      const product = await repos.catalogManagement.findSpectacleById(idOrSlug);
      if (!product) throw new NotFoundError('Product not found.');
      sendSuccess(res, 200, { product }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateSpectacleSchema, raw);
    const product = await repos.catalogManagement.updateSpectacle(idOrSlug, input);
    if (!product) throw new NotFoundError('Product not found.');
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  // Contact Lenses: /api/v1/staff/contact-lenses
  if (pathname === '/api/v1/staff/contact-lenses') {
    assertMethod(method, ['GET', 'POST']);
    if (method === 'GET') {
      assertStaffPermission(staff, 'products:read');
      const contactLenses = await repos.catalogManagement.listContactLenses();
      sendSuccess(res, 200, { contactLenses }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(createContactLensSchema, raw);
    const contactLens = await repos.catalogManagement.createContactLens(input);
    sendSuccess(res, 201, { contactLens }, requestId);
    return true;
  }

  const clByIdMatch = pathname.match(/^\/api\/v1\/staff\/contact-lenses\/([^/]+)$/);
  if (clByIdMatch) {
    assertMethod(method, ['GET', 'PATCH']);
    const idOrSlug = decodeURIComponent(clByIdMatch[1]);
    if (method === 'GET') {
      assertStaffPermission(staff, 'products:read');
      const contactLens = await repos.catalogManagement.findContactLensById(idOrSlug);
      if (!contactLens) throw new NotFoundError('Contact lens product not found.');
      sendSuccess(res, 200, { contactLens }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'products:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(updateContactLensSchema, raw);
    const contactLens = await repos.catalogManagement.updateContactLens(idOrSlug, input);
    if (!contactLens) throw new NotFoundError('Contact lens product not found.');
    sendSuccess(res, 200, { contactLens }, requestId);
    return true;
  }

  // Contact Lens Inventory
  if (pathname === '/api/v1/staff/inventory') {
    assertMethod(method, ['GET']);
    const verifiedStaff = assertStaffPermission(staff, 'products:read');
    const requestedStore = url.searchParams.get('storeId') || undefined;
    if (requestedStore) assertStaffStoreAccess(verifiedStaff, requestedStore);
    const permitted = resolvePermittedStores(verifiedStaff);
    const all = await repos.catalogManagement.listInventory({
      storeId: requestedStore,
      productId: url.searchParams.get('productId') || undefined,
    });
    const scoped = all.filter((r) => permitted.includes(r.storeId));
    sendSuccess(res, 200, { inventory: scoped }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/inventory/low-stock') {
    assertMethod(method, ['GET']);
    const verifiedStaff = assertStaffPermission(staff, 'products:read');
    const permitted = resolvePermittedStores(verifiedStaff);
    const all = await repos.catalogManagement.listLowStockInventory();
    const scoped = all.filter((r) => permitted.includes(r.storeId));
    sendSuccess(res, 200, { inventory: scoped }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/inventory/movements') {
    assertMethod(method, ['GET']);
    const verifiedStaff = assertStaffPermission(staff, 'products:read');
    const permitted = resolvePermittedStores(verifiedStaff);
    const all = await repos.catalogManagement.listStockMovements({
      productId: url.searchParams.get('productId') || undefined,
    });
    const scoped = all.filter((m) => permitted.includes(m.storeId));
    sendSuccess(res, 200, { movements: scoped }, requestId);
    return true;
  }

  if (pathname === '/api/v1/staff/inventory/adjustments') {
    assertMethod(method, ['POST']);
    const verifiedStaff = assertStaffPermission(staff, 'inventory:manage');
    assertSameOriginCsrf(req, config);
    const raw = await readJsonBody(req, config.bodyLimitBytes);
    const input = parseBody(stockAdjustmentSchema, raw);
    assertStaffStoreAccess(verifiedStaff, input.storeId);
    const result = await repos.catalogManagement.adjustInventory(
      input,
      verifiedStaff.staffId
    );
    sendSuccess(res, 200, result, requestId);
    return true;
  }

  return false;
}
