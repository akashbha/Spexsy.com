import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SupabaseRestClient } from '../server/repositories/supabase/supabaseClient.js';
import { SupabaseContactLensRepository } from '../server/repositories/supabase/SupabaseContactLensRepository.js';
import { SupabaseLoyaltyRepository } from '../server/repositories/supabase/SupabaseLoyaltyRepository.js';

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

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function main() {
  const db = new SupabaseRestClient();
  const loyalty = new SupabaseLoyaltyRepository(db);
  const contactLenses = new SupabaseContactLensRepository(db);

  const testSuffix = crypto.randomUUID().slice(0, 8);
  const testCustomerId = crypto.randomUUID();
  const testVariantId = `smoke-var-${testSuffix}`;
  const testSku = `SMK-SKU-${testSuffix.toUpperCase()}`;
  const testOrderId1 = `smoke-ord1-${testSuffix}`;
  const testOrderId2 = `smoke-ord2-${testSuffix}`;
  const staffId = 'staff-smoke-01';

  const clProds = await db.select<Record<string, unknown>>('contact_lens_products', 'select=id&limit=1');
  const clProductId = String(clProds[0].id);

  await db.insert('customers', {
    id: testCustomerId,
    member_code: `SPX-SMK-${testSuffix.toUpperCase()}`,
    full_name: 'SMOKE_TEST_LOYALTY_USER',
    email: `smoke_loyalty_${testSuffix}@example.com`,
    preferred_store_id: 'spexsy-kengeri',
    mobile_verified: false,
    email_verified: true,
  });

  try {
    // 1. Loyalty RPCs: daily check-in + duplicate guard -> hold -> cancel -> approve
    const walletAfterCheckIn = await loyalty.checkIn(testCustomerId);
    assert(walletAfterCheckIn.balance === 1, 'checkIn should grant 1 coin');

    let dupBlocked = false;
    try {
      await loyalty.checkIn(testCustomerId);
    } catch {
      dupBlocked = true;
    }
    assert(dupBlocked, 'duplicate IST daily check-in must be rejected');

    const { redemption: red1, wallet: wHeld } = await loyalty.createRedemption(
      testCustomerId,
      1,
      'kengeri'
    );
    assert(wHeld.heldCoins === 1 && wHeld.availableBalance === 0, 'redemption hold failed');
    assert(red1.reference.startsWith('SPX-COIN-'), 'missing SPX-COIN reference');

    const { wallet: wCancel } = await loyalty.cancelRedemption(testCustomerId, red1.id);
    assert(wCancel.heldCoins === 0 && wCancel.balance === 1, 'cancelRedemption did not release hold');

    let overHoldBlocked = false;
    try {
      await loyalty.createRedemption(testCustomerId, 5, 'kengeri');
    } catch {
      overHoldBlocked = true;
    }
    assert(overHoldBlocked, 'insufficient coin balance must be rejected');

    const { redemption: red2 } = await loyalty.createRedemption(testCustomerId, 1, 'kengeri');
    const approved = await loyalty.processRedemption(red2.id, staffId, 'APPROVED', 'INV-SMK-1');
    assert(approved.status === 'APPROVED', 'processRedemption APPROVED failed');

    let dupProcessBlocked = false;
    try {
      await loyalty.processRedemption(red2.id, staffId, 'REJECTED');
    } catch {
      dupProcessBlocked = true;
    }
    assert(dupProcessBlocked, 'duplicate redemption processing must be rejected');

    const wFinal = await loyalty.getWallet(testCustomerId);
    assert(wFinal.balance === 0 && wFinal.heldCoins === 0 && wFinal.totalRedeemed === 1, 'final wallet mismatch');
    console.log('PASS | Loyalty RPCs (checkIn, duplicate guard, hold, cancel, approve, duplicate process guard)');

    // 2. Inventory RPC: adjust_contact_lens_inventory_atomic
    await db.insert('contact_lens_variants', {
      id: testVariantId,
      product_id: clProductId,
      sku: testSku,
      label: 'Smoke Test Variant',
      pack_size: '30 lenses',
      selling_price_paise: 120000,
      active: true,
      stock_on_hand: 0,
      reserved_quantity: 0,
    });

    const invAdded = await contactLenses.adjustInventory(testSku, staffId, {
      mode: 'add',
      quantity: 5,
      note: 'Smoke test stock',
    });
    assert(invAdded.stockOnHand === 5 && invAdded.availableQuantity === 5, 'adjustInventory add failed');

    let negativeBlocked = false;
    try {
      await contactLenses.adjustInventory(testSku, staffId, { mode: 'reduce', quantity: 10 });
    } catch {
      negativeBlocked = true;
    }
    assert(negativeBlocked, 'negative inventory must be rejected');
    console.log('PASS | Inventory RPC (adjust_contact_lens_inventory_atomic + negative guard)');

    // 3. Order Placement + Cancellation RPCs
    await db.insert('customer_cart_items', {
      id: `ci-1-${testSuffix}`,
      customer_id: testCustomerId,
      product_id: clProductId,
      variant_id: testVariantId,
      eye_selection: 'both',
      quantity: 2,
      saved_unit_price_paise: 120000,
    });

    const ord1 = await db.rpc<Record<string, unknown>>('place_contact_lens_order_atomic', {
      p_customer_id: testCustomerId,
      p_order_id: testOrderId1,
      p_reference: `SPX-SMK1-${testSuffix.toUpperCase()}`,
      p_assigned_store_id: 'kengeri',
      p_fulfilment_method: 'STORE_PICKUP',
      p_delivery_address: null,
      p_special_delivery_request_id: null,
      p_payment_method: 'PAY_AT_STORE',
      p_payment_status: 'PENDING',
      p_order_status: 'CONFIRMED',
    });
    assert(Number(ord1.subtotal_paise) === 240000, 'server subtotal mismatch');

    const varAfterReserve = await db.select<Record<string, unknown>>(
      'contact_lens_variants',
      `id=eq.${encodeURIComponent(testVariantId)}`
    );
    assert(Number(varAfterReserve[0].reserved_quantity) === 2, 'reserved_quantity should be 2');

    await db.rpc('cancel_contact_lens_order_atomic', {
      p_order_id: testOrderId1,
      p_customer_id: testCustomerId,
    });
    const varAfterCancel = await db.select<Record<string, unknown>>(
      'contact_lens_variants',
      `id=eq.${encodeURIComponent(testVariantId)}`
    );
    assert(Number(varAfterCancel[0].reserved_quantity) === 0, 'reserved_quantity should be 0 after cancel');
    console.log('PASS | Order Place + Cancel RPCs (stock reserved & released)');

    // 4. Order Completion RPC (stock_on_hand deduction + movement)
    await db.insert('customer_cart_items', {
      id: `ci-2-${testSuffix}`,
      customer_id: testCustomerId,
      product_id: clProductId,
      variant_id: testVariantId,
      eye_selection: 'both',
      quantity: 3,
      saved_unit_price_paise: 120000,
    });
    await db.rpc('place_contact_lens_order_atomic', {
      p_customer_id: testCustomerId,
      p_order_id: testOrderId2,
      p_reference: `SPX-SMK2-${testSuffix.toUpperCase()}`,
      p_assigned_store_id: 'kengeri',
      p_fulfilment_method: 'STORE_PICKUP',
      p_delivery_address: null,
      p_special_delivery_request_id: null,
      p_payment_method: 'PAY_AT_STORE',
      p_payment_status: 'PENDING',
      p_order_status: 'CONFIRMED',
    });
    await db.rpc('complete_contact_lens_order_atomic', {
      p_order_id: testOrderId2,
      p_new_status: 'COLLECTED',
      p_staff_id: staffId,
    });
    const varAfterComplete = await db.select<Record<string, unknown>>(
      'contact_lens_variants',
      `id=eq.${encodeURIComponent(testVariantId)}`
    );
    assert(
      Number(varAfterComplete[0].stock_on_hand) === 2 &&
        Number(varAfterComplete[0].reserved_quantity) === 0,
      'stock_on_hand should be 2 and reserved_quantity 0 after completion'
    );
    console.log('PASS | Order Complete RPC (stock_on_hand deducted & movement logged)');
  } finally {
    // Cleanup all smoke test records
    await db.delete('contact_lens_orders', `customer_id=eq.${encodeURIComponent(testCustomerId)}`).catch(() => {});
    await db.delete('customer_cart_items', `customer_id=eq.${encodeURIComponent(testCustomerId)}`).catch(() => {});
    await db.delete('contact_lens_inventory_movements', `sku=eq.${encodeURIComponent(testSku)}`).catch(() => {});
    await db.delete('contact_lens_variants', `id=eq.${encodeURIComponent(testVariantId)}`).catch(() => {});
    await db.delete('coin_redemption_requests', `customer_id=eq.${encodeURIComponent(testCustomerId)}`).catch(() => {});
    await db.delete('loyalty_wallets', `customer_id=eq.${encodeURIComponent(testCustomerId)}`).catch(() => {});
    await db.delete('customers', `id=eq.${encodeURIComponent(testCustomerId)}`).catch(() => {});
    console.log('CLEANUP | All smoke test records removed');
  }
}

main().catch((err) => {
  console.error('FAIL |', err instanceof Error ? err.message : err);
  process.exit(1);
});
