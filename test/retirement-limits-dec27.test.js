import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/lib/calculate.js';
import { rothContributionLimit } from '../src/lib/nov11.js';
import { calculatorContent } from '../src/data/calculator-content.js';
import { calculators } from '../src/data/calculators.js';

const k = (salary,rate,cap,limit,match=100) => calculate('401k-contribution-calculator',{salary,rate,cap,limit,match});
test('401(k) applies year-specific employer match compensation caps but preserves salary deferral',()=>{
  let a=k(450000,7,6,24500);
  assert.equal(a.headline,'$46,100.00 / year'); assert.equal(a.details[1],'Employer match: $21,600.00'); assert.match(a.details[6],/\$25,900.00/);
  a=k(450000,7,6,25500);
  assert.equal(a.headline,'$48,000.00 / year'); assert.equal(a.details[1],'Employer match: $22,500.00'); assert.match(a.details[6],/\$27,000.00/);
  a=k(450000,5,6,24500); assert.equal(a.details[0],'Your elective deferral: $22,500.00');
  a=k(200000,20,6,34000,50); assert.equal(a.details[4],'Catch-up portion of your deferral: $8,500.00');
  a=k(200000,20,6,37250,50); assert.equal(a.details[4],'Catch-up portion of your deferral: $11,750.00');
  assert.equal(k(80000,6,4,24500).headline,'$8,000.00 / year');
  assert.match(k(20000,95,6,24500).details[6],/Over the \$20,000.00 annual additions limit by: \$200.00/);
  assert.match(k(20000,94,6,24500).details[6],/Room under the \$20,000.00 annual additions limit: \$0.00/);
});
test('Roth year selection changes only MAGI ranges, with unchanged base caps per person',()=>{
  assert.equal(rothContributionLimit(1,false,168000).allowed,0);
  assert.equal(rothContributionLimit(1,false,168000,2027).allowed,2500);
  assert.equal(rothContributionLimit(1,false,173000,2027).allowed,0);
  assert.equal(rothContributionLimit(2,false,255000,2027).allowed,3750);
  assert.equal(rothContributionLimit(2,false,255000,2026).allowed,0);
  assert.equal(rothContributionLimit(2,false,260000,2027).allowed,0);
  assert.equal(rothContributionLimit(1,true,80000,2027).allowed,8600);
  assert.equal(rothContributionLimit(3,false,10000,2027).allowed,0);
  const a=calculate('roth-ira-calculator',{year:2027,status:2,catchup:0,magi:255000,balance:0,contribution:7500,rate:7,years:10,timing:0});
  assert.equal(a.details[1],'2027 income-based limit per person: $3,750.00');
  assert.match(a.details.join(' '),/not a household limit/);
});
test('retirement pages present both years, default 2026, and cite official sources',()=>{
  for(const slug of ['401k-contribution-calculator','roth-ira-calculator']){
    const c=calculatorContent[slug];
    assert.match(c.title,/2026.*2027/);
    assert.ok(c.sources.some(x=>x.href.includes('n-26-66.pdf')));
    const form=calculators.find(x=>x.slug===slug).fields;
    assert.equal(form.find(x=>x[0]===(slug.startsWith('401')?'limit':'year'))[3],slug.startsWith('401')?'24500':'2026');
  }
});
