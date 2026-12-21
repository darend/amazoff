const test = require('node:test');
const assert = require('node:assert/strict');
const history = require('../extension/history.js');

test('deduplicates unchanged prices within each local day but keeps intraday changes', () => {
  const at = new Date(2026, 4, 5, 23, 59).getTime();
  const first = history.append([], 1000, at);
  assert.equal(history.append(first, 1000, at + 1), first);
  assert.equal(history.append(first, 1000, at + 60000).length, 2);
  assert.equal(history.append(first, 900, at + 1).length, 2);
  for (const invalid of [0, -10, null, '99', NaN, 10.5, Infinity]) {
    assert.equal(history.append(first, invalid, at + 1), first);
  }
});

test('keeps only the latest 90 valid samples in order', () => {
  let points = [];
  for (let i=1; i<=100; i++) points = history.append(points, i, i);
  assert.equal(points.length, 90);
  assert.equal(points[0].at, 11);
  assert.deepEqual(history.samples([null, {}, {at:1,cents:0}, ...points.slice().reverse()]), points);
});

test('signals are grounded in previous visits and require a matching current price', () => {
  const points = [1200, 1100, 1000].map((cents,i) => ({at:i+1,cents}));
  assert.deepEqual(history.summary(points, 1000, 25), {
    low:1000, high:1200, average:1100, drop:100, questionable:false
  });
  assert.equal(history.summary(points, null, 25).drop, 0);
  assert.equal(history.summary(points.slice(0,1), 1200, 25).questionable, false);
  const higher = history.append(points, 1100, 4);
  assert.equal(history.summary(higher, 1100, 20).questionable, true);
  assert.equal(history.summary(higher, 1100, null).questionable, false);
  assert.equal(history.summary(higher, 1200, 20).questionable, false);
});

test('limits products, respects pause, and clears only price records', async t => {
  const stored = {'digest.autoOpen':false, 'compare.B000000001':{}, 'history.other':true};
  global.chrome = {storage:{local:{
    getKeys: async () => Object.keys(stored),
    get: async keys => Object.fromEntries(keys.map(key => [key, stored[key]])),
    set: async values => Object.assign(stored, values),
    remove: async keys => keys.forEach(key => delete stored[key])
  }}};
  t.after(() => delete global.chrome);
  await history.record('invalid',100);
  await history.record('B000000001',0);
  assert.equal(Object.keys(stored).length,3);
  for (let i=1; i<=200; i++) stored['history.price.' + String(i).padStart(10,'0')] = [{at:i,cents:100}];
  await history.record('B000000001',500);
  assert.equal((await history.read('0000000001')).points.length,0);
  assert.equal((await history.read('0000000002')).points.length,1);
  await history.enable(false);
  await history.record('B000000001',600);
  assert.equal((await history.read('B000000001')).points.length,1);
  await history.clear();
  assert.deepEqual(stored, {'digest.autoOpen':false,'compare.B000000001':{},'history.other':true,'history.enabled':false});
});
