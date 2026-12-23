import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/lib/calculate.js';
const estimate = (price, buyer, residence, period = 1) =>
  calculate('england-stamp-duty-calculator', { price, buyer, residence, period });

test('non-resident surcharge starts at £40,000 for the modeled rent-free freehold', () => {
  for (const [buyer, atMinimum] of [[1,'£800.00'], [2,'£800.00'], [3,'£2,800.00']]) {
    const below = estimate(39999.99, buyer, 2);
    assert.equal(below.headline, '£0.00');
    assert.match(below.details[3], /below £40,000/);
    assert.equal(estimate(40000, buyer, 2).headline, atMinimum);
  }
  assert.equal(estimate(40000, 3, 1).headline, '£2,000.00');
  assert.equal(estimate(40000, 1, 2, 7).headline, '£0.00');
  assert.match(estimate(40000, 1, 2, 7).details[3], /started on 1 April 2021/);
  assert.equal(estimate(270000, 1, 1).headline, '£3,500.00');
  assert.equal(estimate(270000, 2, 1).headline, '£0.00');
  assert.equal(estimate(270000, 3, 1).headline, '£17,000.00');
});
