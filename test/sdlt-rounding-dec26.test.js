import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/lib/calculate.js';
import { calculatorContent } from '../src/data/calculator-content.js';
import { calculators } from '../src/data/calculators.js';

const sdlt = (price,buyer=1,residence=1,period=1) => calculate('england-stamp-duty-calculator',{price,buyer,residence,period});

test('SDLT rounds exact aggregate down just once, including fractional-penny subtotals',()=>{
  for (const [price,expected] of [[250001,'£2,500.00'],[250010,'£2,500.00'],[250019,'£2,500.00'],[250019.99,'£2,500.00'],[250020,'£2,501.00']]) {
    assert.equal(sdlt(price).headline,expected);
    assert.equal(sdlt(price,1,1,10).headline,expected);
  }
  assert.equal(sdlt(500000,2).headline,'£10,000.00');
  assert.equal(sdlt(500001,2).headline,'£15,000.00');
  assert.equal(sdlt(250001,1,1,11).headline,'£7,500.00');
  assert.equal(sdlt(250033.33,1,1,11).headline,'£7,500.00');
  assert.equal(sdlt(250033.34,1,1,11).headline,'£7,501.00');
  assert.equal(sdlt(270000).headline,'£3,500.00');
  assert.equal(sdlt(270000,2).headline,'£0.00');
  assert.equal(sdlt(270000,3).headline,'£17,000.00');
  assert.equal(sdlt(39999,1,2).headline,'£0.00');
  assert.equal(sdlt(40000,1,2).headline,'£800.00');
  assert.equal(sdlt(40001,3,2).headline,'£2,800.00');
  assert.equal(calculate('wales-land-transaction-tax-calculator',{price:400001,buyer:1}).headline,'£10,500.08');
});

test('SDLT rate selector and historic scope describe eligibility and whole-pound rounding',()=>{
  const tool=calculators.find(x=>x.slug==='england-stamp-duty-calculator');
  const choices=tool.fields.find(x=>x[0]==='buyer')[5];
  assert.deepEqual(choices,[['1','Standard rates — no additional-property surcharge'],['2','First-time buyer'],['3','Higher rates — additional property']]);
  const c=calculatorContent['england-stamp-duty-calculator'];
  assert.match(c.intro.join(' '),/higher rates usually apply upfront/);
  assert.match(c.intro.join(' '),/within three years/);
  assert.match(c.formula,/rounded down once to the whole pound/);
  assert.ok(c.sources.some(s=>s.href.includes('sdltm00050')));
  assert.ok(c.faqs.some(f=>f.a.includes('Wales still used SDLT in 2017')));
  assert.ok(c.faqs.some(f=>f.a.includes('UK mortgage page estimates')));
});
