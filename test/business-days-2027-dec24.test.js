import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/lib/calculate.js';
import { calculatorContent } from '../src/data/calculator-content.js';
const result = (startdate, enddate, holidays = 1) => calculate('us-business-days-calculator', {startdate, enddate, holidays});
test('2027 federal weekday calendar includes observed New Year 2028 in December 2027', () => {
  const full = result('2027-01-01','2027-12-31');
  assert.equal(full.headline, '249 business days');
  assert.ok(full.details.includes('Federal holidays removed: 12'));
  assert.ok(full.details.includes('Weekdays in the span: 261'));
  assert.equal(result('2027-01-01','2027-12-31',0).headline,'261 business days');
  assert.equal(result('2027-12-30','2027-12-30').headline,'1 business day');
  assert.equal(result('2027-12-31','2027-12-31').headline,'0 business days');
  assert.equal(result('2028-01-01','2028-01-01').headline,'0 business days');
  assert.equal(result('2027-12-24','2027-12-24').headline,'0 business days');
  assert.equal(result('2026-01-01','2026-12-31').headline,'250 business days');
});
test('2027 page reports the exact annual count while retaining 2026 closure scope', () => {
  const c = calculatorContent['us-business-days-calculator'];
  assert.match(c.title,/2026 & 2027/);
  assert.match(c.intro[0],/249 business days/);
  assert.match(c.intro[0],/31 December 2027/);
  assert.ok(c.sources.some(s=>s.href === 'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/'));
  assert.match(c.faqs.find(f => f.q.includes('2026 calendar year')).a,/249 working days instead/);
});
