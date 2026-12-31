import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadServerConfig, type ServerConfig } from './config/env.js';
import {
  applySecurityHeaders,
  enforceDevRateLimit,
  getRequestId,
  readJsonBody,
  sendError,
  sendSuccess,
} from './core/http.js';
import { MethodNotAllowedError, NotFoundError } from './errors/AppError.js';
import { handleAppointmentRoutes } from './modules/appointments/appointment.routes.js';
import { handleContactLensRoutes } from './modules/contactLenses/contactLens.routes.js';
import { handleCartRoutes } from './modules/cart/cart.routes.js';
import { handleDeliveryRoutes } from './modules/delivery/delivery.routes.js';
import { handleOrderRoutes } from './modules/orders/order.routes.js';
import { handleLoyaltyRoutes } from './modules/loyalty/loyalty.routes.js';
import { handleCareRoutes } from './modules/care/care.routes.js';
import { handleEngagementRoutes } from './modules/engagement/engagement.routes.js';
import { handleAuthRoutes } from './modules/auth/auth.routes.js';
import { handleCatalogStaffRoutes } from './modules/catalog/catalog.routes.js';
import { handleCustomerRoutes } from './modules/customer/customer.routes.js';
import { handleFrameRequestRoutes } from './modules/frameRequests/frameRequest.routes.js';
import { handleStaffAuthRoutes } from './modules/staffAuth/staffAuth.routes.js';
import { handleVoucherRoutes } from './modules/vouchers/voucher.routes.js';
import { resolveAuthContext } from './middleware/auth.js';
import { getRepositories } from './repositories/registry.js';
import { appointmentService } from './services/appointmentService.js';
import { enquiryService } from './services/enquiryService.js';
import { productService } from './services/productService.js';
import { storeService } from './services/storeService.js';
import {
  availabilityQuerySchema,
  createEnquirySchema,
  parseWithZod,
  productQuerySchema,
} from './validation/schemas.js';

function queryToObject(searchParams: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of searchParams.entries()) {
    out[k] = v;
  }
  return out;
}

function assertMethod(method: string, allowed: string[]): void {
  if (!allowed.includes(method)) {
    throw new MethodNotAllowedError(allowed);
  }
}

export async function handleApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  overrideConfig?: ServerConfig
): Promise<void> {
  const config = overrideConfig ?? loadServerConfig();
  const requestId = getRequestId(req);
  applySecurityHeaders(req, res, requestId, config);

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    const url = new URL(req.url || '/', 'http://localhost');
    // Vercel catch-all functions (api/v1/[...route].ts) inject `...route` into query params.
    url.searchParams.delete('...route');
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    enforceDevRateLimit(req, config, pathname, res);

    // Health & Readiness
    if (pathname === '/api/health') {
      assertMethod(method, ['GET']);
      let databaseConnected = false;
      if (config.dataProvider === 'supabase' && config.supabaseConfigured) {
        try {
          await Promise.race([
            getRepositories(config).stores.listStores(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('DB_HEALTH_TIMEOUT')), 2000)),
          ]);
          databaseConnected = true;
        } catch {
          databaseConnected = false;
        }
      }
      return sendSuccess(
        res,
        200,
        {
          service: 'SPEXSY API',
          status: 'ok',
          environment: config.appEnv,
          databaseConnected,
        },
        requestId
      );
    }

    if (pathname === '/api/v1/health/ready') {
      assertMethod(method, ['GET']);
      let databaseConnected = false;
      if (config.dataProvider === 'supabase' && config.supabaseConfigured) {
        try {
          await Promise.race([
            getRepositories(config).stores.listStores(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('DB_HEALTH_TIMEOUT')), 2000)),
          ]);
          databaseConnected = true;
        } catch {
          databaseConnected = false;
        }
      }
      const ready =
        config.appEnv === 'production'
          ? databaseConnected && config.authConfigured
          : config.dataProvider === 'memory' || databaseConnected;

      return sendSuccess(
        res,
        ready ? 200 : 503,
        {
          service: 'SPEXSY API',
          ready,
          environment: config.appEnv,
          dataProvider: config.dataProvider,
          databaseConnected,
          authConfigured: config.authConfigured,
        },
        requestId
      );
    }

    const repos = getRepositories(config);
    const authCtx = await resolveAuthContext(req, config, repos);

    const handledVoucher = await handleVoucherRoutes({
      req,
      res,
      pathname,
      url,
      method,
      config,
      repos,
      authCtx,
      requestId,
    });
    if (handledVoucher) return;

    const handledFrameRequest = await handleFrameRequestRoutes({
      req,
      res,
      pathname,
      url,
      method,
      config,
      repos,
      authCtx,
      requestId,
    });
    if (handledFrameRequest) return;

    const handledAppointment = await handleAppointmentRoutes(
      req,
      res,
      url,
      method,
      authCtx,
      repos,
      config
    );
    if (handledAppointment) return;

    const handledContactLens = await handleContactLensRoutes(
      req,
      res,
      url,
      method,
      repos,
      config,
      requestId
    );
    if (handledContactLens) return;

    const handledCart = await handleCartRoutes(req, res, url, method, repos, config, requestId);
    if (handledCart) return;

    const handledDelivery = await handleDeliveryRoutes(req, res, url, method, repos, config, requestId);
    if (handledDelivery) return;

    const handledOrders = await handleOrderRoutes(req, res, url, method, repos, config, requestId);
    if (handledOrders) return;

    const handledLoyalty = await handleLoyaltyRoutes(req, res, url, method, repos, config, requestId);
    if (handledLoyalty) return;

    const handledEngagement = await handleEngagementRoutes(
      req,
      res,
      url,
      method,
      repos,
      config,
      requestId
    );
    if (handledEngagement) return;

    const handledCare = await handleCareRoutes(req, res, url, method, repos, config, requestId);
    if (handledCare) return;

    const handledCustomer = await handleCustomerRoutes({
      req,
      res,
      pathname,
      method,
      config,
      repos,
      authCtx,
      requestId,
    });
    if (handledCustomer) return;

    const handledAuth = await handleAuthRoutes({
      pathname,
      method,
      url,
      req,
      res,
      config,
      repos,
      authCtx,
      requestId,
    });
    if (handledAuth) return;

    const handledStaffAuth = await handleStaffAuthRoutes(
      req,
      res,
      pathname,
      url,
      method,
      config,
      repos,
      requestId
    );
    if (handledStaffAuth) return;

    const handledCatalogStaff = await handleCatalogStaffRoutes(
      req,
      res,
      pathname,
      url,
      method,
      config,
      repos,
      requestId
    );
    if (handledCatalogStaff) return;

    // Stores
    if (pathname === '/api/v1/stores') {
      assertMethod(method, ['GET']);
      const stores = await storeService.listStores(repos);
      return sendSuccess(res, 200, { stores }, requestId);
    }

    const storeMatch = pathname.match(/^\/api\/v1\/stores\/([^/]+)$/);
    if (storeMatch) {
      assertMethod(method, ['GET']);
      const store = await storeService.getStoreBySlug(repos, decodeURIComponent(storeMatch[1]));
      return sendSuccess(res, 200, { store }, requestId);
    }

    const storeServicesMatch = pathname.match(/^\/api\/v1\/stores\/([^/]+)\/services$/);
    if (storeServicesMatch) {
      assertMethod(method, ['GET']);
      const result = await storeService.getStoreServices(
        repos,
        decodeURIComponent(storeServicesMatch[1])
      );
      return sendSuccess(res, 200, result, requestId);
    }

    const storeAvailMatch = pathname.match(/^\/api\/v1\/stores\/([^/]+)\/availability$/);
    if (storeAvailMatch) {
      assertMethod(method, ['GET']);
      const q = parseWithZod(availabilityQuerySchema, queryToObject(url.searchParams));
      const availability = await appointmentService.getStoreAvailability(
        repos,
        decodeURIComponent(storeAvailMatch[1]),
        q.date,
        q.serviceId
      );
      return sendSuccess(res, 200, availability, requestId);
    }

    // Products & Collections
    if (pathname === '/api/v1/products') {
      assertMethod(method, ['GET']);
      const q = parseWithZod(productQuerySchema, queryToObject(url.searchParams));
      const result = await productService.listProducts(repos, q);
      return sendSuccess(res, 200, { products: result.items }, requestId, result.pagination);
    }

    if (pathname === '/api/v1/collections') {
      assertMethod(method, ['GET']);
      const collections = await productService.listCollections(repos);
      return sendSuccess(res, 200, { collections }, requestId);
    }

    const relatedMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)\/related$/);
    if (relatedMatch) {
      assertMethod(method, ['GET']);
      const related = await productService.getRelatedProducts(
        repos,
        decodeURIComponent(relatedMatch[1])
      );
      return sendSuccess(res, 200, { products: related }, requestId);
    }

    const productMatch = pathname.match(/^\/api\/v1\/products\/([^/]+)$/);
    if (productMatch) {
      assertMethod(method, ['GET']);
      const product = await productService.getProductBySlug(
        repos,
        decodeURIComponent(productMatch[1])
      );
      return sendSuccess(res, 200, { product }, requestId);
    }

    // Appointment Services
    if (pathname === '/api/v1/appointment-services') {
      assertMethod(method, ['GET']);
      const services = await appointmentService.listServices(repos);
      return sendSuccess(res, 200, { services }, requestId);
    }

    // Enquiries (Development Memory Write Only)
    if (pathname === '/api/v1/enquiries') {
      assertMethod(method, ['POST']);
      const rawBody = await readJsonBody(req, config.bodyLimitBytes);
      const parsed = parseWithZod(createEnquirySchema, rawBody);
      const result = await enquiryService.submitEnquiry(repos, config, parsed);
      return sendSuccess(res, 201, result, requestId);
    }

    throw new NotFoundError(`API route "${pathname}" was not found.`, 'ROUTE_NOT_FOUND');
  } catch (err) {
    return sendError(res, err, requestId);
  }
}
