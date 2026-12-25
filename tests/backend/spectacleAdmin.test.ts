import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadServerConfig } from '../../server/config/env.js';
import { resetDevRateLimits } from '../../server/core/http.js';
import { handleApiRequest } from '../../server/router.js';

let server: http.Server;
let baseUrl: string;

const testConfig = loadServerConfig({
  APP_ENV: 'test',
  DATA_PROVIDER: 'memory',
  AUTH_PROVIDER: 'development',
  RATE_LIMIT_MAX_REQUESTS: '300',
});

beforeAll(async () => {
  server = http.createServer((req, res) => {
    void handleApiRequest(req, res, testConfig);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
});

beforeEach(() => {
  resetDevRateLimits();
});

async function staffLogin(email: string): Promise<string> {
  const startRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const challengeId = ((await startRes.json()) as any).data.challengeId;
  const otpRes = await fetch(
    `${baseUrl}/api/v1/staff/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otp = ((await otpRes.json()) as any).data.otp;
  const verifyRes = await fetch(`${baseUrl}/api/v1/staff/auth/login/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, otp }),
  });
  return (verifyRes.headers.get('set-cookie') || '').split(';')[0] ?? '';
}

describe('SPEXSY Phase 3.7 Spectacle Admin, Variants, Categories & Availability', () => {
  it('hides draft spectacles publicly, supports publish/featured/variant management, and PUT availability', async () => {
    const adminCookie = await staffLogin('admin.dev@spexsy.local');

    // Create as Draft
    const createRes = await fetch(`${baseUrl}/api/v1/staff/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        name: 'SPEXSY Draft Frame',
        sku: 'SPX-DRF-001',
        slug: 'spexsy-draft-frame',
        category: 'Eyeglasses',
        collections: ['minimal-metal'],
        shape: 'Square',
        material: 'Titanium',
        publicationStatus: 'draft',
        description: 'Draft spectacle design.',
        variants: [
          {
            id: 'drf-blk',
            name: 'Obsidian Black',
            hex: '#151515',
            colorFamily: 'Black',
            image: '/src/assets/images/prism-01.jpg',
          },
        ],
      }),
    });
    expect(createRes.status).toBe(201);

    // Draft must NOT appear in public catalog
    const pubDraft = await fetch(`${baseUrl}/api/v1/products/spexsy-draft-frame`);
    expect(pubDraft.status).toBe(404);

    // Publish & mark featured
    const pubRes = await fetch(`${baseUrl}/api/v1/staff/products/spexsy-draft-frame/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ publicationStatus: 'published' }),
    });
    expect(pubRes.status).toBe(200);

    const featRes = await fetch(`${baseUrl}/api/v1/staff/products/spexsy-draft-frame/featured`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ featured: true }),
    });
    expect(featRes.status).toBe(200);
    expect(((await featRes.json()) as any).data.product.featured).toBe(true);

    // Add variant & edit variant
    const addVar = await fetch(`${baseUrl}/api/v1/staff/products/spexsy-draft-frame/variants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        id: 'drf-blu',
        name: 'Electric Cobalt',
        hex: '#3448F5',
        colorFamily: 'Blue',
        image: '/src/assets/images/prism-01.jpg',
      }),
    });
    expect(addVar.status).toBe(201);

    const editVar = await fetch(
      `${baseUrl}/api/v1/staff/products/spexsy-draft-frame/variants/drf-blu`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({ name: 'Cobalt Blue' }),
      }
    );
    expect(editVar.status).toBe(200);

    // PUT & GET availability
    const putAvail = await fetch(
      `${baseUrl}/api/v1/staff/products/spexsy-draft-frame/availability`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
        body: JSON.stringify({
          storeId: 'spexsy-kengeri',
          variantId: 'drf-blu',
          status: 'available',
        }),
      }
    );
    expect(putAvail.status).toBe(200);

    const getAvail = await fetch(
      `${baseUrl}/api/v1/staff/products/spexsy-draft-frame/availability`,
      { headers: { Cookie: adminCookie } }
    );
    expect(getAvail.status).toBe(200);
    const availData = ((await getAvail.json()) as any).data.storeAvailability;
    expect(availData['spexsy-kengeri']['drf-blu']).toBe('available');

    // Public catalog now returns published product without priceInr
    const pubLive = await fetch(`${baseUrl}/api/v1/products/spexsy-draft-frame`);
    expect(pubLive.status).toBe(200);
    const liveData = ((await pubLive.json()) as any).data.product;
    expect(liveData.priceInr).toBeUndefined();
    expect(liveData.variants.length).toBe(2);
  });

  it('supports admin category and collection creation while blocking unauthorized staff', async () => {
    const adminCookie = await staffLogin('admin.dev@spexsy.local');
    const empCookie = await staffLogin('mallathalli.staff@spexsy.local');

    const empCat = await fetch(`${baseUrl}/api/v1/staff/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: empCookie },
      body: JSON.stringify({ name: 'Reading Glasses' }),
    });
    expect(empCat.status).toBe(403);

    const adminCat = await fetch(`${baseUrl}/api/v1/staff/categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ name: 'Reading Glasses' }),
    });
    expect(adminCat.status).toBe(201);
    expect(((await adminCat.json()) as any).data.categories).toContain('Reading Glasses');

    const adminCol = await fetch(`${baseUrl}/api/v1/staff/collections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        slug: 'titanium-edit',
        title: 'Titanium Edit',
        kicker: 'Featherweight',
        description: 'Ultra-lightweight titanium frames.',
        image: '/src/assets/images/prism-01.jpg',
      }),
    });
    expect(adminCol.status).toBe(201);
  });
});
