import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ContactLensType, ReplacementSchedule } from '../../../shared/contracts/contactLenses.js';
import { assertStaffPermission } from '../../authorization/authorize.js';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import {
  MethodNotAllowedError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../errors/AppError.js';
import { resolveStaffAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import { createProductImageStorage } from '../../storage/index.js';
import { devImageStorage } from '../../storage/LocalDevImageStorage.js';
import {
  addContactLensBatchSchema,
  adjustContactLensInventorySchema,
  createContactLensProductSchema,
  createContactLensVariantSchema,
  updateContactLensProductSchema,
  updateContactLensVariantSchema,
  upsertContactLensCategorySchema,
} from './contactLens.schemas.js';

function assertMethod(method: string, allowed: string[]) {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

function parseBody<T>(
  schema: {
    safeParse: (
      v: unknown
    ) =>
      | { success: true; data: T }
      | { success: false; error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } } };
  },
  raw: unknown
): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    const rawFields = result.error.flatten().fieldErrors ?? {};
    const fields: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(rawFields)) {
      if (v && v.length > 0) fields[k] = v;
    }
    throw new ValidationError('Invalid contact lens payload.', fields);
  }
  return result.data;
}

async function requireStaffProfile(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
) {
  const ctx = await resolveStaffAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'staff' && ctx.identity.kind !== 'admin') {
    throw new UnauthorizedError('Staff authentication required.');
  }
  const rec = await repos.staff.findById(ctx.identity.staffId);
  if (!rec || !rec.isActive) {
    throw new UnauthorizedError('Staff account is inactive or not found.');
  }
  return repos.staff.toPublicProfile(rec);
}

export async function handleContactLensRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  // Public: Categories
  if (path === '/api/v1/contact-lenses/categories') {
    assertMethod(method, ['GET']);
    const categories = await repos.contactLenses.listCategories(false);
    sendSuccess(res, 200, { categories }, requestId);
    return true;
  }

  // Public: Brands
  if (path === '/api/v1/contact-lenses/brands') {
    assertMethod(method, ['GET']);
    const brands = await repos.contactLenses.listBrands(false);
    sendSuccess(res, 200, { brands }, requestId);
    return true;
  }

  // Public: Controlled serving of dev-uploaded product images
  const uploadServeMatch = path.match(/^\/api\/v1\/contact-lenses\/uploads\/([^/]+)$/);
  if (uploadServeMatch) {
    assertMethod(method, ['GET']);
    const file = await devImageStorage.readImage(uploadServeMatch[1]);
    if (!file) throw new NotFoundError('Uploaded image not found.');
    res.statusCode = 200;
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(file.buffer);
    return true;
  }

  // Staff Admin: Upload custom product image (dev local adapter or Supabase Storage)
  if (path === '/api/v1/staff/contact-lenses/images/upload') {
    assertMethod(method, ['POST']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'contact_lens_catalog:manage');
    assertSameOriginCsrf(req, config);
    const body = (await readJsonBody(req, 3 * 1024 * 1024)) as {
      dataUrl?: string;
      filename?: string;
    };
    if (!body?.dataUrl || typeof body.dataUrl !== 'string') {
      throw new ValidationError('Image dataUrl is required.');
    }
    const match = body.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new ValidationError('Invalid base64 image payload.');
    }
    const buffer = Buffer.from(match[2], 'base64');
    const storage = createProductImageStorage(config);
    const stored = await storage.saveImage(buffer, match[1]);
    sendSuccess(res, 201, { image: stored }, requestId);
    return true;
  }

  // Public: List products
  if (path === '/api/v1/contact-lenses/products') {
    assertMethod(method, ['GET']);
    const items = await repos.contactLenses.listProducts({
      q: url.searchParams.get('q') || undefined,
      category: url.searchParams.get('category') || undefined,
      schedule: (url.searchParams.get('schedule') as ReplacementSchedule | null) || undefined,
      lensType: (url.searchParams.get('lensType') as ContactLensType | null) || undefined,
      sort: (url.searchParams.get('sort') as 'featured' | 'price-asc' | 'price-desc' | 'name' | null) || 'featured',
      includeUnpublished: false,
    });
    sendSuccess(res, 200, { items }, requestId);
    return true;
  }

  // Public: Product availability
  const availMatch = path.match(/^\/api\/v1\/contact-lenses\/products\/([^/]+)\/availability$/);
  if (availMatch) {
    assertMethod(method, ['GET']);
    const availability = await repos.contactLenses.getPublicAvailability(availMatch[1]);
    if (!availability) throw new NotFoundError('Contact lens product not found.');
    sendSuccess(res, 200, availability, requestId);
    return true;
  }

  // Public: Product by slug
  const slugMatch = path.match(/^\/api\/v1\/contact-lenses\/products\/([^/]+)$/);
  if (slugMatch) {
    assertMethod(method, ['GET']);
    const product = await repos.contactLenses.findProductBySlug(slugMatch[1], false);
    if (!product) throw new NotFoundError('Contact lens product not found.');
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  // Staff Admin: List & Create products
  if (path === '/api/v1/staff/contact-lenses/products') {
    assertMethod(method, ['GET', 'POST']);
    const staff = await requireStaffProfile(req, config, repos);

    if (method === 'GET') {
      assertStaffPermission(staff, 'contact_lens_catalog:read');
      const items = await repos.contactLenses.listProducts({ includeUnpublished: true });
      sendSuccess(res, 200, { items }, requestId);
      return true;
    }

    assertStaffPermission(staff, 'contact_lens_catalog:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(createContactLensProductSchema, await readJsonBody(req, 65536));
    const product = await repos.contactLenses.createProduct(staff.staffId, body);
    sendSuccess(res, 201, { product }, requestId);
    return true;
  }

  // Staff Admin: Update product
  const staffProdMatch = path.match(/^\/api\/v1\/staff\/contact-lenses\/products\/([^/]+)$/);
  if (staffProdMatch) {
    assertMethod(method, ['PATCH']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'contact_lens_catalog:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(updateContactLensProductSchema, await readJsonBody(req, 65536));
    if (body.sellingPricePaise !== undefined || body.mrpPaise !== undefined) {
      assertStaffPermission(staff, 'contact_lens_pricing:manage');
    }
    const product = await repos.contactLenses.updateProduct(staffProdMatch[1], body);
    sendSuccess(res, 200, { product }, requestId);
    return true;
  }

  // Staff Admin: Add variant to product
  const addVarMatch = path.match(/^\/api\/v1\/staff\/contact-lenses\/products\/([^/]+)\/variants$/);
  if (addVarMatch) {
    assertMethod(method, ['POST']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'contact_lens_catalog:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(createContactLensVariantSchema, await readJsonBody(req, 65536));
    const variant = await repos.contactLenses.addVariant(addVarMatch[1], staff.staffId, body);
    sendSuccess(res, 201, { variant }, requestId);
    return true;
  }

  // Staff Admin: Update variant
  const updVarMatch = path.match(/^\/api\/v1\/staff\/contact-lenses\/variants\/([^/]+)$/);
  if (updVarMatch) {
    assertMethod(method, ['PATCH']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'contact_lens_catalog:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(updateContactLensVariantSchema, await readJsonBody(req, 65536));
    if (body.sellingPricePaise !== undefined || body.mrpPaise !== undefined) {
      assertStaffPermission(staff, 'contact_lens_pricing:manage');
    }
    const variant = await repos.contactLenses.updateVariant(updVarMatch[1], body);
    sendSuccess(res, 200, { variant }, requestId);
    return true;
  }

  // Staff Admin: Shared Inventory adjustment
  const invMatch = path.match(/^\/api\/v1\/staff\/contact-lenses\/inventory\/([^/]+)$/);
  if (invMatch) {
    assertMethod(method, ['PATCH']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'contact_lens_inventory:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(adjustContactLensInventorySchema, await readJsonBody(req, 65536));
    const inventory = await repos.contactLenses.adjustInventory(invMatch[1], staff.staffId, body);
    sendSuccess(res, 200, { inventory }, requestId);
    return true;
  }

  // Staff Admin: Batches & Movements
  if (path === '/api/v1/staff/contact-lenses/batches') {
    assertMethod(method, ['GET', 'POST']);
    const staff = await requireStaffProfile(req, config, repos);
    if (method === 'GET') {
      assertStaffPermission(staff, 'contact_lens_inventory:read');
      const batches = await repos.contactLenses.listBatches(url.searchParams.get('sku') || undefined);
      sendSuccess(res, 200, { batches }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'contact_lens_inventory:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(addContactLensBatchSchema, await readJsonBody(req, 65536));
    const batch = await repos.contactLenses.addBatch(body);
    sendSuccess(res, 201, { batch }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/contact-lenses/movements') {
    assertMethod(method, ['GET']);
    const staff = await requireStaffProfile(req, config, repos);
    assertStaffPermission(staff, 'contact_lens_history:read');
    const movements = await repos.contactLenses.listMovements(url.searchParams.get('sku') || undefined);
    sendSuccess(res, 200, { movements }, requestId);
    return true;
  }

  if (path === '/api/v1/staff/contact-lenses/categories') {
    assertMethod(method, ['GET', 'POST']);
    const staff = await requireStaffProfile(req, config, repos);
    if (method === 'GET') {
      assertStaffPermission(staff, 'contact_lens_catalog:read');
      const categories = await repos.contactLenses.listCategories(true);
      sendSuccess(res, 200, { categories }, requestId);
      return true;
    }
    assertStaffPermission(staff, 'contact_lens_catalog:manage');
    assertSameOriginCsrf(req, config);
    const body = parseBody(upsertContactLensCategorySchema, await readJsonBody(req, 65536));
    const category = await repos.contactLenses.upsertCategory(body);
    sendSuccess(res, 200, { category }, requestId);
    return true;
  }

  return false;
}

