import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { handleApiRequest } from '../../server/router.js';
import { ApiClientError } from '../../src/services/apiClient.js';
import { spexsyApi } from '../../src/services/spexsyApi.js';

let server: http.Server;
let baseUrl: string;

const devConfig = loadServerConfig({
  APP_ENV: 'test',
  DATA_PROVIDER: 'memory',
  RATE_LIMIT_MAX_REQUESTS: '200',
});

beforeAll(async () => {
  server = http.createServer((req, res) => {
    void handleApiRequest(req, res, devConfig);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

beforeEach(() => {
  resetDevRateLimits();
});

async function json(res: Response): Promise<any> {
  return res.json();
}

describe('SPEXSY Phase 3.1 HTTP API Integration', () => {
  it('GET /api/health returns ok and databaseConnected=false in memory mode', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await json(res);
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(body.data.databaseConnected).toBe(false);
    expect(typeof body.meta.requestId).toBe('string');
  });

  it('GET /api/v1/health/ready reports memory provider readiness', async () => {
    const res = await fetch(`${baseUrl}/api/v1/health/ready`);
    const body = await json(res);
    expect(res.status).toBe(200);
    expect(body.data.ready).toBe(true);
    expect(body.data.dataProvider).toBe('memory');
    expect(body.data.databaseConnected).toBe(false);
  });

  it('GET /api/v1/stores lists Kengeri and Mallathalli', async () => {
    const res = await fetch(`${baseUrl}/api/v1/stores`);
    const body = await json(res);
    expect(res.status).toBe(200);
    expect(body.data.stores).toHaveLength(2);
    expect(body.data.stores.map((s: { slug: string }) => s.slug)).toEqual([
      'bengaluru-kengeri',
      'bengaluru-mallathalli',
    ]);
  });

  it('GET /api/v1/stores/:slug returns store detail and 404 for unknown store', async () => {
    const okRes = await fetch(`${baseUrl}/api/v1/stores/bengaluru-kengeri`);
    expect(okRes.status).toBe(200);
    const okBody = await json(okRes);
    expect(okBody.data.store.id).toBe('spexsy-kengeri');

    const missRes = await fetch(`${baseUrl}/api/v1/stores/nonexistent-store`);
    expect(missRes.status).toBe(404);
    const missBody = await json(missRes);
    expect(missBody.success).toBe(false);
    expect(missBody.error.code).toBe('NOT_FOUND');
  });

  it('GET /api/v1/stores/:slug/services returns supported services', async () => {
    const res = await fetch(`${baseUrl}/api/v1/stores/bengaluru-mallathalli/services`);
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(body.data.store.slug).toBe('bengaluru-mallathalli');
    expect(body.data.services.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/products supports search, filters, sorting, pagination, empty results & omits priceInr', async () => {
    const res = await fetch(`${baseUrl}/api/v1/products?page=1&limit=3&sort=weight-asc`);
    const body = await json(res);
    expect(res.status).toBe(200);
    expect(body.data.products).toHaveLength(3);
    expect(body.meta.pagination.page).toBe(1);
    expect(body.meta.pagination.limit).toBe(3);
    expect(body.meta.pagination.total).toBeGreaterThanOrEqual(3);
    expect(body.data.products[0]).not.toHaveProperty('priceInr');

    const searchRes = await fetch(`${baseUrl}/api/v1/products?q=Prism`);
    const searchBody = await json(searchRes);
    expect(searchRes.status).toBe(200);
    expect(searchBody.data.products.length).toBeGreaterThan(0);

    const catRes = await fetch(`${baseUrl}/api/v1/products?category=Sunglasses`);
    const catBody = await json(catRes);
    expect(catRes.status).toBe(200);
    expect(catBody.data.products.every((p: { category: string }) => p.category === 'Sunglasses')).toBe(true);

    const emptyRes = await fetch(`${baseUrl}/api/v1/products?q=zzznomatchframe`);
    const emptyBody = await json(emptyRes);
    expect(emptyRes.status).toBe(200);
    expect(emptyBody.data.products).toHaveLength(0);
  });

  it('GET /api/v1/products rejects invalid query parameters with 400 VALIDATION_ERROR', async () => {
    const res = await fetch(`${baseUrl}/api/v1/products?page=0&unknownParam=1`);
    const body = await json(res);
    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/products/:slug, /related, /collections work and unknown product returns 404', async () => {
    const detail = await fetch(`${baseUrl}/api/v1/products/prism-01-geometric`);
    expect(detail.status).toBe(200);
    const detailBody = await json(detail);
    expect(detailBody.data.product.slug).toBe('prism-01-geometric');

    const related = await fetch(`${baseUrl}/api/v1/products/prism-01-geometric/related`);
    expect(related.status).toBe(200);
    const relatedBody = await json(related);
    expect(relatedBody.data.products.length).toBeGreaterThan(0);

    const cols = await fetch(`${baseUrl}/api/v1/collections`);
    expect(cols.status).toBe(200);
    const colsBody = await json(cols);
    expect(colsBody.data.collections.length).toBe(6);

    const miss = await fetch(`${baseUrl}/api/v1/products/no-such-frame`);
    expect(miss.status).toBe(404);
  });

  it('GET /api/v1/appointment-services and /stores/:slug/availability validate dates & services', async () => {
    const svcs = await fetch(`${baseUrl}/api/v1/appointment-services`);
    expect(svcs.status).toBe(200);
    const svcsBody = await json(svcs);
    expect(svcsBody.data.services.length).toBe(7);

    const okAvail = await fetch(
      `${baseUrl}/api/v1/stores/bengaluru-kengeri/availability?serviceId=eye-checkup`
    );
    expect(okAvail.status).toBe(200);
    const availBody = await json(okAvail);
    expect(availBody.data.timezone).toBe('Asia/Kolkata');
    expect(availBody.data.isDevelopmentFixture).toBe(true);
    expect(availBody.data.slots.length).toBeGreaterThan(0);

    const pastAvail = await fetch(
      `${baseUrl}/api/v1/stores/bengaluru-kengeri/availability?date=2020-01-01`
    );
    expect(pastAvail.status).toBe(400);

    const badDate = await fetch(
      `${baseUrl}/api/v1/stores/bengaluru-kengeri/availability?date=2026-02-30`
    );
    expect(badDate.status).toBe(400);

    const badSvc = await fetch(
      `${baseUrl}/api/v1/stores/bengaluru-kengeri/availability?serviceId=invalid-svc`
    );
    expect(badSvc.status).toBe(400);
  });

  it('POST /api/v1/enquiries validates body, content-type, and returns dev reference', async () => {
    const okRes = await fetch(`${baseUrl}/api/v1/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Synthetic Test Visitor',
        mobileNumber: '+91 90000 00001',
        email: 'synthetic@example.test',
        category: 'Eye Checkup',
        message: 'Testing enquiry validation in dev memory mode.',
        preferredStoreSlug: 'bengaluru-kengeri',
        consentGiven: true,
      }),
    });
    expect(okRes.status).toBe(201);
    const okBody = await json(okRes);
    expect(okBody.data.referenceCode).toMatch(/^DEV-ENQ-/);
    expect(okBody.data.isTemporaryMemoryRecord).toBe(true);

    const badBody = await fetch(`${baseUrl}/api/v1/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'A', consentGiven: false }),
    });
    expect(badBody.status).toBe(400);
    const errJson = await json(badBody);
    expect(errJson.error.code).toBe('VALIDATION_ERROR');
    expect(errJson.error.fields).toBeDefined();

    const wrongType = await fetch(`${baseUrl}/api/v1/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    });
    expect(wrongType.status).toBe(415);
  });

  it('handles unsupported HTTP methods (405) and unknown API routes (404)', async () => {
    const badMethod = await fetch(`${baseUrl}/api/health`, { method: 'POST' });
    expect(badMethod.status).toBe(405);
    const badMethodBody = await json(badMethod);
    expect(badMethodBody.error.code).toBe('METHOD_NOT_ALLOWED');

    const unknownRoute = await fetch(`${baseUrl}/api/v1/unknown-endpoint`);
    expect(unknownRoute.status).toBe(404);
    const unknownBody = await json(unknownRoute);
    expect(unknownBody.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('Frontend spexsyApi client integrates cleanly against live HTTP server', async () => {
    const stores = await spexsyApi.fetchStores({ baseUrl });
    expect(stores).toHaveLength(2);

    const { products, pagination } = await spexsyApi.fetchProducts(
      { category: 'Eyeglasses', limit: 2 },
      { baseUrl }
    );
    expect(products.length).toBeGreaterThan(0);
    expect(pagination?.limit).toBe(2);

    const product = await spexsyApi.fetchProductBySlug('prism-01-geometric', { baseUrl });
    expect(product.name).toBe('Prism 01 Geometric');

    await expect(
      spexsyApi.fetchProductBySlug('nonexistent', { baseUrl })
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});
