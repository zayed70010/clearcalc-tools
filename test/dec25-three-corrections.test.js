import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/lib/calculate.js';
import { calculatorContent } from '../src/data/calculator-content.js';

test('Quebec separate tax rounding and reverse estimate agree with explanatory copy', () => {
  const q = (amount, mode) => calculate('canada-gst-hst-calculator', { amount, mode, province: 10 });
  assert.equal(q(1.10,1).headline,'$1.27 total');
  assert.equal(q(1.27,2).headline,'$1.10 before tax');
  assert.equal(q(1.26,2).headline,'$1.09 before tax');
  assert.match(q(1.26,2).details.join(' '),/rounding gap .*\$0\.01/i);
  assert.equal(q(100,1).headline,'$114.98 total');
  assert.equal(calculate('canada-gst-hst-calculator',{amount:650,mode:1,province:9}).headline,'$734.50 total');
  const c = calculatorContent['canada-gst-hst-calculator'];
  assert.match(c.formulaNotes.join(' '), /\$1\.27 total; the one-step method gives \$1\.26 total/);
  assert.ok(c.sources.some(s=>s.href.includes('revenuquebec.ca')));
});
test('same numerical mpg uses more litres for UK gallons than US gallons', () => {
  const f = (distance, economy, economyunit, price) => calculate('fuel-cost-calculator', {distance,distanceunit:1,economy,economyunit,price,priceunit:3,currency:2});
  assert.equal(f(300,30,2,1.50).headline,'£68.19');
  assert.equal(f(300,30,1,1.50).headline,'£56.78');
  assert.equal(f(200,40,2,1.45).headline,'£32.96');
});
test('ACT flat above threshold matches public estimator; the separate exemption is not modeled', () => {
  const a = (price,buyer) => calculate('act-stamp-duty-calculator',{price,buyer});
  for (const buyer of [1,2]) {
    assert.equal(a(1455001,buyer).headline,'$66,061.54');
    assert.equal(a(2500001,buyer).headline,'$113,504.54');
  }
  assert.equal(a(800000,1).headline,'$22,158.00');
  assert.equal(a(800000,2).headline,'$25,150.00');
  assert.equal(a(800000,3).headline,'$0.00');
  assert.match(a(800000,3).details[4],/full-waiver threshold/);
  const c = calculatorContent['act-stamp-duty-calculator'];
  assert.match(c.limits.join(' '),/Newly Unit Titled Duty Exemption/);
  assert.ok(c.sources.some(s=>s.href.includes('newly-unit-titled-duty-exemption')));
});
