const test = require('node:test');
const assert = require('node:assert/strict');
const offers = require('../extension/offers.js');
const createOfferChecks = require('../extension/offer-checks.js');

const item = {id:'A000000001',revision:'first',price:'$10.00'};
const fresh = {price:'$12.00',soldBy:'Shop',delivery:'Tomorrow'};

function setup(load) {
  const products = new Map([[item.id,item]]);
  const checks = createOfferChecks(products,load,()=>{},()=>{},offers);
  return {products, checks};
}

test('late responses cannot replace a newer selection', async () => {
  const {products, checks} = setup(async () => fresh);
  const running = checks.start(true);
  products.set(item.id,{...item,revision:'next'});
  await running;
  assert.equal(checks.displayed(item).price,item.price);
  assert.equal(checks.displayed(products.get(item.id)).price,item.price);
});

test('closing cancels pending checks and drops late responses', async () => {
  let signal;
  const {checks} = setup(async (_,s) => { signal = s; return fresh; });
  const running = checks.start(true);
  assert.ok(checks.isPending(item.id));
  checks.stop();
  assert.ok(signal.aborted);
  await running;
  assert.equal(checks.isPending(item.id),false);
  assert.equal(checks.displayed(item).price,item.price);
});

test('reloaded copies of a saved selection reuse the completed check', async () => {
  let calls = 0;
  const {products, checks} = setup(async () => { calls++; return fresh; });
  const running = checks.start(true);
  products.set(item.id,{...item});
  await running;
  await checks.start(true);
  assert.equal(calls,1);
  assert.equal(checks.displayed(products.get(item.id)).price,fresh.price);
  assert.equal(products.get(item.id).price,item.price);
});
