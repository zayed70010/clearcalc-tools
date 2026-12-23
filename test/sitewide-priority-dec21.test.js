import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calculate } from '../src/lib/calculate.js';
test('BTU shared boundaries agree with the neutral ENERGY STAR chart', () => {
  for (const [area, headline] of [[249,'6,000 BTU/h'],[250,'7,000 BTU/h'],[299,'7,000 BTU/h'],[300,'8,000 BTU/h']]) {
    assert.equal(calculate('btu-calculator', { area, sun: 2, kitchen: 0, people: 2 }).headline, headline);
  }
  assert.match(readFileSync(new URL('../src/data/nov12-rest-content.js', import.meta.url), 'utf8'), /250 sq ft is 7,000 BTU\/h/);
});
test('Scottish LBTT copy makes the transition and current rate scope explicit', () => {
  const copy = readFileSync(new URL('../src/data/daily-calculator-content.js', import.meta.url), 'utf8');
  assert.match(copy, /on or before 4 December 2024 can qualify for the transitional 6% rate even if the purchase completed later/);
});
