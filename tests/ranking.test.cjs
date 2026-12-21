const test = require('node:test');
const assert = require('node:assert/strict');
const {weighted, count, matches} = require('../extension/ranking.js');

test('a larger sample can outrank a handful of perfect ratings', () => {
  assert.equal(weighted(5,7).toFixed(2),'4.01');
  assert.equal(weighted(4.8,15000).toFixed(2),'4.75');
  assert.equal(weighted(null,200),null);
  assert.equal(weighted(5,0),null);
});
test('US Amazon rating counts', () => {
  assert.equal(count('4.5'),null);
  assert.equal(count('(4.5)'),null);
  for (const [input, expected] of [['(1.7K)',1700],['7,532 ratings',7532],['1.2M',1200000],['10K+ bought',null],['',null]]) {
    assert.equal(count(input),expected);
  }
});
test('inclusive thresholds and missing data', () => {
  const prefs = {votes:1000, stars:4.5, prime:true};
  assert.ok(matches({votes:1000,stars:4.5,prime:true},prefs));
  assert.ok(!matches({votes:1000,stars:4.5},prefs));
  assert.ok(!matches({stars:5,prime:true},prefs));
});

const {value} = require('../extension/ranking.js');
const {defaults} = require('../extension/preferences.js');
test('best value uses weighted rating, price ratio, log volume and Prime regardless of seller', () => {
  const item = {score:5, cents:2000, votes:10000, amazon:true, prime:true};
  const result = value(item,1000,defaults);
  assert.equal(result.score.toFixed(2),'83.33');
  assert.deepEqual(value({...item,amazon:false},1000,{...defaults,sellerWeight:100}),result);
  assert.equal(value({...item,prime:false},1000,defaults).score.toFixed(2),'77.78');
  assert.equal(value({...item,votes:99},1000,defaults).score.toFixed(2),'75.00');
  assert.equal(value({...item,cents:0},1000,defaults),null);
  assert.equal(value({...item,score:null},1000,defaults),null);
  assert.equal(value(item,1000,{...defaults,priceWeight:0}).score,100);
  assert.equal(value(item,1000,{ratingWeight:0,volumeWeight:0,priceWeight:0,primeWeight:0}),null);
});

test('weighting strength differentiates high-volume ratings and supports legacy and off', () => {
  assert.equal(weighted(4.7,1000).toFixed(2),'4.35');
  assert.equal(weighted(4.7,20000).toFixed(2),'4.67');
  assert.equal(weighted(4.7,50000).toFixed(2),'4.69');
  assert.equal(weighted(4.8,15000,100).toFixed(2),'4.79');
  assert.equal(weighted(4.7,3,0).toFixed(2),'4.70');
  assert.equal(weighted(4.7,0,0),null);
});
