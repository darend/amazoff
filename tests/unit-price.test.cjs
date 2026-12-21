const test = require('node:test');
const assert = require('node:assert/strict');
const {estimate} = require('../extension/unit-price.js');

test('cord lengths, packs and grocery sizes use the listed price', () => {
  for (const [title,cents,label] of [
    ['50FT 14/3 Outdoor Extension Cord',3999,'$0.80/ft'],
    ['16/3 200-foot cord',5999,'$0.30/ft'],
    ['Outdoor 16/3, 25ft cord',1500,'$0.60/ft'],
    ['AA Batteries (Pack of 24)',1200,'$0.50/each'],
    ['Cable Matters 2-Pack 16 AWG',1899,'$9.50/each'],
    ['Coffee, 2 lb',1600,'$0.50/oz'],
    ['Coffee, 12.5 oz',1000,'$0.80/oz'],
    ['Drink, 12 fl oz',300,'$0.25/fl oz'],
    ['Wipes 500 count',300,'<$0.01/each']
  ]) assert.equal(estimate(title,cents).label,label,title);
});
test('skip ambiguous sizes, missing prices and unrelated numbers', () => {
  for (const title of ['12 oz, pack of 4','50ft x 20ft','2 x 8 oz','10-20 feet',
    'For 20 lb dogs','16/3 AWG','Zero 0ft','AA 1.5V','10 oz or 20 oz','6/12 oz']) {
    assert.equal(estimate(title,1000),null,title);
  }
  for (const cents of [0,null,Infinity,-1]) assert.equal(estimate('Cable 10 ft',cents),null);
});
