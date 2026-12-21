const test = require('node:test');
const assert = require('node:assert/strict');
const {read, defaults} = require('../extension/preferences.js');

test('retired highlight mode falls back to fade without resetting other filters', () => {
  assert.deepEqual(read({search:{mode:'highlight',prime:true}}), {...defaults,prime:true});
  assert.deepEqual(read({search:{mode:'hide',votes:1000},'search.mode':'highlight'}),
    {...defaults,votes:1000});
});

test('individual settings override legacy values, including false and zero', () => {
  assert.deepEqual(read({search:{mode:'highlight',votes:1000,prime:true},
    'search.mode':'hide','search.votes':0,'search.prime':false}), {...defaults,mode:'hide'});
});

test('old seller settings no longer affect search or value weights', () => {
  const prefs = read({search:{seller:'prefer'},'search.seller':'only',
    'search.sellerWeight':100,'search.priceWeight':45});
  assert.deepEqual(prefs,{...defaults,priceWeight:45});
  assert.ok(!('seller' in prefs) && !('sellerWeight' in prefs));
});

test('strength accepts zero and rejects invalid stored values', () => {
  assert.equal(read({'search.strength':0}).strength,0);
  for (const bad of [-1,0.5,100001,'100',null]) assert.equal(read({'search.strength':bad}).strength,1000);
});
