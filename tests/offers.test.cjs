const test = require('node:test');
const assert = require('node:assert/strict');
const offers = require('../extension/offers.js');

const first = {id:'A000000001', title:'Cord', price:'$15.97', soldBy:'Shop', shipsFrom:'Amazon',
  delivery:'Tomorrow', prime:true, stars:4.8, votes:17000};
const saved = offers.snapshot(null,first,100);
const change = {...first,title:'Long cord',price:'$19.00',soldBy:'Other',shipsFrom:'Other',
  delivery:'Friday',prime:false};

test('partial updates keep the entire prior offer and observation time', () => {
  for (const field of ['price','soldBy','shipsFrom','delivery']) {
    const next = offers.snapshot(saved,{...change,[field]:'',stars:0,votes:0},200);
    assert.deepEqual(next,{...saved,title:'Long cord',updated:200});
  }
  assert.equal(offers.complete({...first,soldBy:'Learn more about the seller'}),false);
});

test('complete offers replace the previous snapshot as a unit', () => {
  const next = offers.snapshot(saved,change,200);
  assert.deepEqual(next,{...change,saved:100,updated:200,image:'',offerAt:200});
  assert.equal(saved.prime,true);
});

test('only recognized USD prices and Amazon image hosts are accepted', () => {
  assert.equal(offers.usdCents('$ 1,099 .99'),109999);
  assert.equal(offers.usdCents('$19 to $29'),null);
  assert.equal(offers.safeImage('https://m.media-amazon.com/i.jpg?tag=x#ref'),'https://m.media-amazon.com/i.jpg');
  for (const src of ['data:image/png,abc','https://media-amazon.com.example.org/i','http://m.media-amazon.com/i']) {
    assert.equal(offers.safeImage(src),'');
  }
});

test('only explicit Amazon seller names qualify', () => {
  for (const name of ['Amazon','Amazon.com','Amazon.com Services LLC']) assert.ok(offers.isAmazon(name));
  for (const name of [undefined,'','Ships from Amazon','Amazon Direct Outlet','Prime']) assert.ok(!offers.isAmazon(name));
});

test('delivery keeps separate offers after countdowns and rejects old embedded styles', () => {
  assert.equal(offers.delivery('FREE delivery Friday. Order within 4 hrs or fastest delivery Today'),
    'FREE delivery Friday · fastest delivery Today');
  assert.equal(offers.delivery('FREE delivery Tomorrow on $25 or more'), 'FREE delivery Tomorrow on $25 or more');
  assert.equal(offers.normalize({delivery:'.sample{color:blue}FREE delivery Tomorrow'}).delivery, '');
});
