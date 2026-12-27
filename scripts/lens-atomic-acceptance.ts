import assert from 'node:assert/strict';
import { SupabaseRestClient } from '../server/repositories/supabase/supabaseClient.js';
import { SupabaseContactLensRepository } from '../server/repositories/supabase/SupabaseContactLensRepository.js';
import { SupabaseCartRepository } from '../server/repositories/supabase/SupabaseCartRepository.js';
import { SupabaseOrderRepository } from '../server/repositories/supabase/SupabaseOrderRepository.js';

assert(process.env.SUPABASE_URL === 'https://ggqfviueficjugfatora.supabase.co');
const db = new SupabaseRestClient();
const lenses = new SupabaseContactLensRepository(db);
const cart = new SupabaseCartRepository(db, lenses);
const orders = new SupabaseOrderRepository(db, cart);
const tag = 'race-' + crypto.randomUUID().slice(0,12);
const a = tag + '-a', b = tag + '-b';
const product = await lenses.createProduct(tag, {
  name: tag, slug: tag, categoryId: (await lenses.listCategories())[0].id,
  description: 'Development concurrency test', productType: 'clear', replacementSchedule: 'daily',
  packSize: 'fixture', sellingPricePaise: 100, sku: tag, initialStock: 1,
});
const variant = product.variants[0];
const line = {productId: product.id, variantId: variant.id, quantity: 1, eyeSelection: 'none' as const};
const stock = async (physical: number, reserved: number) => {
  const inv = (await lenses.findProductById(product.id))!.variants[0].inventory;
  assert.deepEqual([inv.stockOnHand, inv.reservedQuantity], [physical,reserved]);
};
const checkout = (id: string) => orders.createFromCart(id, {
  fulfilmentMethod:'STORE_PICKUP', assignedStoreId:'kengeri', deliveryChargePaise:0,
  paymentMethod:'PAY_AT_STORE', idempotencyKey:id,
});
try {
  await lenses.updateProduct(product.id, {status:'PUBLISHED'});
  const carts = await Promise.all([a,b].map(id => cart.addItem(id,line)));
  // Bypass the client preflight for this race so both transactions reach PostgreSQL.
  const reserve = (id:string,index:number) => db.rpc<string>('place_lens_order_v2',{
    p_customer_id:id, p_order_id:id, p_reference:id, p_assigned_store_id:'kengeri',
    p_fulfilment_method:'STORE_PICKUP', p_delivery_address:null, p_special_delivery_request_id:null,
    p_payment_method:'PAY_AT_STORE', p_checkout_key:id, p_expected_charge:0,
    p_expected_cart:{[carts[index].items[0].id]:[variant.id,1,100]},
  });
  const results = await Promise.allSettled([reserve(a,0), reserve(b,1)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length,1);
  const [winner,loser] = results[0].status === 'fulfilled' ? [a,b] : [b,a];
  await stock(1,1);
  assert.equal((await orders.listByCustomer(loser)).length,0);
  assert.equal((await cart.getCart(loser)).totalQuantity,1);
  assert.equal((await reserve(winner, winner===a ? 0 : 1)),winner);
  assert.equal((await checkout(winner)).id,winner);
  assert.equal((await orders.findById(winner))?.statusHistory.length,1);
  console.log('PASS single last-unit winner, loser rollback and retry');
  await Promise.all([1,2].map(() => orders.cancelOrder(winner,winner)));
  await stock(1,0);
  assert.equal((await orders.findById(winner))?.statusHistory.length,2);
  const [first,retry] = await Promise.all([checkout(loser),checkout(loser)]);
  assert.equal(first.id,retry.id);
  const id = first.id;
  await orders.updateStatus(id,tag,{orderStatus:'PREPARING'});
  await orders.updateStatus(id,tag,{orderStatus:'READY_FOR_PICKUP'});
  // A missing audit actor must fail AFTER the inventory RPC runs.
  let code = '';
  const original = globalThis.fetch;
  globalThis.fetch = async (...args) => {
    const response = await original(...args);
    if (!response.ok) code = (await response.clone().json()).code;
    return response;
  };
  try {
    await assert.rejects(db.rpc('transition_lens_order_v2', {
      p_id:id,p_actor:null,p_status:'COLLECTED',p_payment:'PAID',p_note:null,p_customer:null,
    }));
  } finally { globalThis.fetch = original; }
  assert.equal(code,'23502');
  await stock(1,1);
  const prior = (await orders.findById(id))!;
  assert.equal(prior.orderStatus,'READY_FOR_PICKUP');
  assert.equal(prior.paymentStatus,'PENDING');
  assert.equal(prior.statusHistory.length,3);
  assert.equal((await lenses.listMovements(tag)).length,0);
  console.log('PASS duplicate checkout and cancellation, forced history failure 23502 rolled back');
  await Promise.all([1,2].map(() => orders.updateStatus(id,tag,{orderStatus:'COLLECTED',paymentStatus:'PAID'})));
  await stock(0,0);
  const final = (await orders.findById(id))!;
  assert.equal(final.statusHistory.length,4);
  assert.equal(final.paymentStatus,'PAID');
  assert.equal((await lenses.listMovements(tag)).length,1);
  console.log('PASS duplicate completion consumed one unit with one movement and one final event');
} finally {
  await lenses.updateProduct(product.id,{status:'ARCHIVED'});
}
