const test = require('node:test');
const assert = require('node:assert/strict');
const {matches} = require('../extension/delivery.js');

const monday = new Date(2026, 11, 21, 12);
const by = (text, arrives, free = false) => matches(text, {arrives, free}, monday);
const custom = (text, deadline) => matches(text, {arrives:'custom', deadline}, monday);

test('inactive filters allow missing delivery, active filters require evidence', () => {
  assert.ok(by('', 'any'));
  assert.ok(!by('', 'today'));
  assert.ok(!by('FREE returns · delivery soon', 'any', true));
  assert.ok(by('FREE delivery', 'any', true));
  assert.ok(!by('FREE delivery. Order within 3 hours', 'tomorrow', true));
});

test('paid and free promises are evaluated independently', () => {
  const text = '3 hour delivery for $4.99 or · FREE delivery Tomorrow 9 AM - 12 PM on $25 of qualifying items';
  assert.ok(by(text, 'today'));
  assert.ok(!by(text, 'today', true));
  assert.ok(by(text, 'tomorrow', true));
  assert.ok(!by('FREE delivery Friday or fastest delivery Today', 'three', true));
  assert.ok(!matches(text, {arrives:'today'}, new Date(2026, 11, 21, 22)));
});

test('dates and weekdays use inclusive local calendar cutoffs', () => {
  assert.ok(by('Today', 'today'));
  assert.ok(by('FREE delivery Thursday 7 AM - 11 AM', 'three'));
  assert.ok(!by('FREE delivery Sat, Dec 26', 'three'));
  assert.ok(by('FREE delivery Sat, Dec 26', 'weekend', true));
  assert.ok(by('Sunday, December 27', 'weekend'));
  assert.ok(!by('Monday, Dec 28', 'weekend'));
  assert.ok(!matches('Tomorrow', {arrives:'weekend'}, new Date(2026, 11, 27)));
});

test('range end controls eligibility, including across New Year', () => {
  assert.ok(!by('Dec 23–25', 'three'));
  assert.ok(!by('Tuesday - Friday', 'three'));
  assert.ok(!custom('Dec 29 - Jan 3', '2027-01-02'));
  assert.ok(custom('Dec 29 - Jan 3', '2027-01-03'));
  assert.ok(!custom('Dec 29, 2026', '2026-12-28'));
  assert.ok(!custom('Dec 32', '2027-01-01'));
  assert.ok(!custom('Tomorrow', '2027-02-29'));
  assert.ok(!custom('Today', '2026-12-20'));
});

test('same-day and timed windows stay on the promised calendar date', () => {
  assert.ok(by('FREE Same-Day Delivery', 'today', true));
  assert.ok(by('FREE delivery Dec 21, 9 AM - 12 PM', 'today', true));
  assert.ok(!by('FREE overnight delivery', 'today', true));
  assert.ok(by('FREE overnight delivery', 'tomorrow', true));
  const spring = new Date(2027, 2, 14, 23, 30);
  assert.ok(!matches('Tomorrow', {arrives:'today'}, spring));
  assert.ok(matches('Mar 15', {arrives:'tomorrow'}, spring));
});
