import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadServerConfig } from '../server/config/env.js';
import { getRepositories } from '../server/repositories/registry.js';
import { SupabaseRestClient } from '../server/repositories/supabase/supabaseClient.js';

function loadEnvLocal() {
  const filePath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

async function check(name: string, fn: () => Promise<unknown>) {
  try {
    const res = await fn();
    console.log(`PASS | ${name} | ${typeof res === 'object' ? JSON.stringify(res).slice(0, 100) : String(res)}`);
  } catch (err) {
    console.log(`FAIL | ${name} | ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  const cfg = { ...loadServerConfig(), dataProvider: 'supabase' as const };
  const repos = getRepositories(cfg);
  const db = new SupabaseRestClient();

  await check('stores.listStores', () => repos.stores.listStores());
  await check('products.queryProducts', () => repos.products.queryProducts({ page: 1, limit: 10 }));
  await check('catalogManagement.listSpectacles', () => repos.catalogManagement.listSpectacles());
  await check('contactLenses.listCategories', () => repos.contactLenses.listCategories());
  await check('contactLenses.listProducts', () => repos.contactLenses.listProducts({}));
  await check('delivery.listStoreConfigs', () => repos.delivery.listStoreConfigs());
  await check('vouchers.getConfig', () => repos.vouchers.getConfig());
  await check('staff.listAll', () => repos.staff.listAll());

  // Smoke test Customer + Session create -> read -> delete
  const testEmail = `smoke_${crypto.randomUUID().slice(0, 8)}@example.com`;
  const supabaseUrl = process.env.SUPABASE_URL!.trim().replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SECRET_KEY!.trim();
  const authCreateRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: testEmail, email_confirm: true }),
  });
  const authUser = (await authCreateRes.json()) as { id?: string };

  let createdCustomerId: string | null = null;
  await check('customers.create+findByAuthUserId', async () => {
    const authUuid = authUser.id!;
    const c = await repos.customers.createVerifiedCustomer({
      authUserId: authUuid,
      fullName: 'SMOKE_TEST_USER',
      normalizedEmail: testEmail,
      normalizedMobile: '',
      mobileVerified: false,
      emailVerified: true,
      preferredStoreId: 'spexsy-kengeri',
    });
    createdCustomerId = c.customerId;
    const found = await repos.customers.findByAuthUserId(authUuid);
    return { customerId: c.customerId, found: Boolean(found), mobileVerified: c.mobileVerified };
  });

  if (createdCustomerId) {
    await check('sessions.create+find+delete', async () => {
      const s = await repos.sessions.createSession(createdCustomerId!, 600);
      const found = await repos.sessions.findValidSession(s.token);
      await repos.sessions.deleteSession(s.token);
      const after = await repos.sessions.findValidSession(s.token);
      return { created: Boolean(s.token), found: Boolean(found), deleted: after === null };
    });

    await check('appointments.listCustomerAppointments', () =>
      repos.appointments.listCustomerAppointments(createdCustomerId!)
    );
    await check('frameRequests.listByCustomerId', () =>
      repos.frameRequests.listByCustomerId(createdCustomerId!)
    );
    await check('cart.getCart', () =>
      repos.cart.getCart(createdCustomerId!)
    );
    await check('orders.listByCustomer', () =>
      repos.orders.listByCustomer(createdCustomerId!)
    );
    await check('loyalty.getWallet', () =>
      repos.loyalty.getWallet(createdCustomerId!)
    );
    await check('care.listPrescriptions', () =>
      repos.care.listPrescriptions(createdCustomerId!)
    );
    await check('customerAccount.listWishlist', () =>
      repos.customerAccount.listWishlist(createdCustomerId!)
    );
    await check('enquiries.ready', async () => typeof repos.enquiries.createEnquiry === 'function');

    // Cleanup identifiable smoke test customer & related rows
    try {
      await db.delete('auth_sessions', `subject_id=eq.${encodeURIComponent(createdCustomerId)}`);
      await db.delete('customers', `id=eq.${encodeURIComponent(createdCustomerId)}`);
      if (authUser.id) {
        await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(authUser.id)}`, {
          method: 'DELETE',
          headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
        });
      }
      console.log(`CLEANUP | deleted SMOKE_TEST_USER ${createdCustomerId}`);
    } catch (e) {
      console.log(`CLEANUP_WARN | ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
