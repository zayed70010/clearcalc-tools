import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSalesTax as f } from '../src/lib/priority-math.js';
test('uses the exact NM statewide GRT base in both directions', () => {
  const x = f({amount: 2000, mode: 1, preset: 'NM'});
  assert.equal(x.headline, '$2,097.50 total');
  assert.equal(x.details[0], 'Sales tax: $97.50');
  assert.equal(x.details[2], 'Rate used: 4.875%');
  assert.match(x.details[5], /gross receipts tax base/);
  assert.equal(f({amount: 2097.50, mode: 2, preset: 'NM'}).headline, '$2,000.00 before tax');
  assert.equal(f({amount: 200, mode: 1, preset: 'NJ'}).headline, '$213.25 total');
  assert.equal(f({amount: 100, mode: 1, preset: 'custom', rate: 10.66}).headline, '$110.66 total');
});
