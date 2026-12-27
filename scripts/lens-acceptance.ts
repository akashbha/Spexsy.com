import assert from 'node:assert/strict';
import {SupabaseRestClient} from '../server/repositories/supabase/supabaseClient.js';
import {SupabaseContactLensRepository} from '../server/repositories/supabase/SupabaseContactLensRepository.js';
import {SupabaseCartRepository} from '../server/repositories/supabase/SupabaseCartRepository.js';
import {SupabaseOrderRepository} from '../server/repositories/supabase/SupabaseOrderRepository.js';

assert(process.env.SUPABASE_URL === 'https://ggqfviueficjugfatora.supabase.co');
const request = globalThis.fetch;
globalThis.fetch = async (...args) => {
  const r = await request(...args);
  if (!r.ok) {
    const {code} = await r.clone().json();
    console.error(r.status, code);
  }
  return r;
};
const db = new SupabaseRestClient();
const {SupabaseLoyaltyRepository} = await import('../server/repositories/supabase/SupabaseLoyaltyRepository.js');
const loyalty = new SupabaseLoyaltyRepository(db);
const unknownCustomer = crypto.randomUUID();
assert.equal((await loyalty.getReferrals(unknownCustomer)).referrals.length,0);
assert.equal((await loyalty.getBirthdayBenefit(unknownCustomer)).eligible,false);
const lenses = new SupabaseContactLensRepository(db);
const cart = new SupabaseCartRepository(db,lenses);
const orders = new SupabaseOrderRepository(db,cart);
const tag = 'qa-'+crypto.randomUUID().slice(0,12);
const category = (await lenses.listCategories())[0];
assert(category);
const p = await lenses.createProduct(tag,{name:tag,slug:tag,categoryId:category.id,
  description:'Isolated development check',productType:'clear',replacementSchedule:'daily',
  packSize:'test',sellingPricePaise:100,sku:tag,initialStock:4});
console.log('Draft created',p.variants.length);
try {
  await lenses.updateProduct(p.id,{status:'PUBLISHED'});
  const extra = await lenses.addVariant(p.id,tag,{sku:tag+'-alt',label:'alt',packSize:'test',sellingPricePaise:200});
  await lenses.updateVariant(extra.id,{active:false});
  const stock = async (onHand:number,reserved:number) => {
    const v = (await lenses.findProductById(p.id))?.variants.find(v => v.id === p.variants[0].id);
    assert.equal(v?.inventory.stockOnHand,onHand);
    assert.equal(v?.inventory.reservedQuantity,reserved);
  };
  await lenses.adjustInventory(tag,tag,{mode:'add',quantity:1});
  await stock(5,0);
  assert.equal((await lenses.listMovements(tag))[0].actedByStaffId,tag);
  assert.equal((await lenses.listProducts({q:tag})).length,1);
  await lenses.adjustInventory(tag,tag,{mode:'set_availability',manualUnavailable:true});
  await assert.rejects(cart.addItem(tag,{productId:p.id,variantId:p.variants[0].id,eyeSelection:'both',quantity:1}),/quantity unavailable/);
  await lenses.adjustInventory(tag,tag,{mode:'set_availability',manualUnavailable:false});
  const line = {productId:p.id,variantId:p.variants[0].id,eyeSelection:'both' as const,quantity:1};
  await assert.rejects(cart.addItem(tag,{...line,quantity:6}),/quantity unavailable/);
  await assert.rejects(cart.addItem(tag,{...line,variantId:extra.id}),/unavailable/);
  const testCart = await cart.addItem(tag,line);
  await assert.rejects(cart.updateItem(tag,testCart.items[0].id,6),/quantity unavailable/);
  await lenses.updateVariant(line.variantId,{sellingPricePaise:101});
  assert((await cart.validateCart(tag)).hasPriceChanges);
  await cart.removeItem(tag,testCart.items[0].id);
  for (const status of ['CANCELLED','COLLECTED'] as const) {
    await cart.addItem(tag,{productId:p.id,variantId:p.variants[0].id,eyeSelection:'both',quantity:1});
    const o = await orders.createFromCart(tag,{assignedStoreId:'kengeri',fulfilmentMethod:'STORE_PICKUP',paymentMethod:'PAY_AT_STORE',deliveryChargePaise:0});
    assert.equal(o.orderStatus,'PENDING_REVIEW');
    await stock(5,1);
    assert.equal(o.totalPayablePaise,101);
    assert.equal((await cart.getCart(tag)).items.length,0);
    assert.equal(await orders.findById('missing-'+tag),null);
    assert(!(await orders.listForStaff('mallathalli')).some(x => x.id === o.id));
    assert((await orders.listForStaff('kengeri')).some(x => x.id === o.id));
    console.log('Placed',o.orderStatus, o.items.length);
    if(status==='COLLECTED'){
      await orders.updateStatus(o.id,tag,{orderStatus:'CONFIRMED'});
      await orders.updateStatus(o.id,tag,{orderStatus:'PREPARING'});
      await orders.updateStatus(o.id,tag,{orderStatus:'READY_FOR_PICKUP'});
    }
    await orders.updateStatus(o.id,tag,{orderStatus:status});
    const saved = await orders.findById(o.id);
    await stock(status==='CANCELLED'?5:4,0);
    assert.equal(saved?.items[0]?.unitPricePaise,101);
    assert.equal(saved?.orderStatus,status);
    assert.equal(saved?.statusHistory.length,status==='CANCELLED'?2:5);
    assert.equal((await orders.listByCustomer(tag)).find(x=>x.id===o.id)?.statusHistory.at(-1)?.status,status);
    console.log(saved?.orderStatus,saved?.items.length,saved?.statusHistory.length);
  }
} finally {
  await lenses.updateProduct(p.id,{status:'ARCHIVED'});
}
