import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ServerConfig } from '../../config/env.js';
import { assertSameOriginCsrf, readJsonBody, sendSuccess } from '../../core/http.js';
import { MethodNotAllowedError, UnauthorizedError, ValidationError } from '../../errors/AppError.js';
import { resolveAuthContext } from '../../middleware/auth.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import { addCartItemSchema, updateCartItemSchema } from './cart.schemas.js';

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
    throw new ValidationError('Invalid cart payload.', fields);
  }
  return result.data;
}

async function requireCustomerId(
  req: IncomingMessage,
  config: ServerConfig,
  repos: RepositoryRegistry
): Promise<string> {
  const ctx = await resolveAuthContext(req, config, repos);
  if (ctx.identity.kind !== 'customer') {
    throw new UnauthorizedError('Verified customer authentication required.');
  }
  return ctx.identity.customerId;
}

export async function handleCartRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  method: string,
  repos: RepositoryRegistry,
  config: ServerConfig,
  requestId = 'req'
): Promise<boolean> {
  const path = url.pathname;

  if (path === '/api/v1/customers/me/cart') {
    assertMethod(method, ['GET', 'DELETE']);
    const customerId = await requireCustomerId(req, config, repos);
    if (method === 'GET') {
      const cart = await repos.cart.getCart(customerId);
      sendSuccess(res, 200, { cart }, requestId);
      return true;
    }
    assertSameOriginCsrf(req, config);
    const cart = await repos.cart.clearCart(customerId);
    sendSuccess(res, 200, { cart }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/cart/validate') {
    assertMethod(method, ['POST']);
    const customerId = await requireCustomerId(req, config, repos);
    assertSameOriginCsrf(req, config);
    const cart = await repos.cart.validateCart(customerId);
    sendSuccess(res, 200, { cart }, requestId);
    return true;
  }

  if (path === '/api/v1/customers/me/cart/items') {
    assertMethod(method, ['POST']);
    const customerId = await requireCustomerId(req, config, repos);
    assertSameOriginCsrf(req, config);
    const body = parseBody(addCartItemSchema, await readJsonBody(req, 16384));
    const cart = await repos.cart.addItem(customerId, body);
    sendSuccess(res, 201, { cart }, requestId);
    return true;
  }

  const itemMatch = path.match(/^\/api\/v1\/customers\/me\/cart\/items\/([^/]+)$/);
  if (itemMatch) {
    assertMethod(method, ['PATCH', 'DELETE']);
    const customerId = await requireCustomerId(req, config, repos);
    assertSameOriginCsrf(req, config);
    if (method === 'PATCH') {
      const body = parseBody(updateCartItemSchema, await readJsonBody(req, 8192));
      const cart = await repos.cart.updateItem(customerId, itemMatch[1], body.quantity);
      sendSuccess(res, 200, { cart }, requestId);
      return true;
    }
    const cart = await repos.cart.removeItem(customerId, itemMatch[1]);
    sendSuccess(res, 200, { cart }, requestId);
    return true;
  }

  return false;
}
