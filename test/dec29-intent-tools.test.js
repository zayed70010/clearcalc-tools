import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import { calculate } from '../src/lib/calculate.js';
import { calculateForPage } from '../src/lib/client-calculate.js';
import { calculatorContent } from '../src/data/calculator-content.js';
import { sitemapLastmods } from '../src/data/sitemap-lastmods.js';
import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';

const sales='sales-tax-calculator', hours='hours-calculator';
const receipt=(amount,totalamount,extra={})=>calculate(sales,{mode:3,amount,totalamount,...extra});
const gap=(starthour,startminute,endhour,endminute,extra={})=>calculate(hours,{mode:1,starthour,startminute,endhour,endminute,...extra});

test('receipt rate is computed from tax divided by the pre-tax amount, not the receipt total',async()=>{
  const r=receipt(70,74.55,{preset:'TX',rate:25});
  assert.equal(r.headline,'6.50% observed tax rate');
  assert.equal(r.details[0],'Sales tax: $4.55');
  assert.match(r.details.join(' '),/not a lookup of the legal local tax rate/);
  assert.equal(receipt(100,100).headline,'0.00% observed tax rate');
  assert.equal(receipt(14.99,15.93).headline,'6.2708% observed tax rate');
  assert.equal(receipt(0.01,0.02).headline,'100.00% observed tax rate');
  assert.throws(()=>receipt(0,0),/above zero/);
  assert.throws(()=>receipt(50,49),/must not be smaller/);
  assert.throws(()=>receipt(-1,5),/zero or more/);
  assert.throws(()=>receipt(100,Infinity),/zero or more/);
  assert.throws(()=>receipt(1e15,1e15+100),/cent precision/);
  assert.deepEqual(await calculateForPage(sales,{mode:'3',amount:'70',totalamount:'74.55'}),receipt(70,74.55));
  // Original modes, preset precision and cent rounding remain unchanged.
  assert.equal(calculate(sales,{mode:1,amount:100,preset:'custom',rate:8.25}).headline,'$108.25 total');
  assert.equal(calculate(sales,{mode:2,amount:108.25,preset:'custom',rate:8.25}).headline,'$100.00 before tax');
  assert.equal(calculate(sales,{mode:1,amount:100,preset:'NJ',rate:8.25}).headline,'$106.63 total');
});

test('hours supports AM/PM, clock conversion, net break minutes and overnight spans without changing old defaults',async()=>{
  assert.equal(gap(9,15,17,45).headline,'8 hours 30 minutes');
  assert.equal(gap(22,0,6,0).headline,'8 hours 0 minutes');
  const r=gap(9,0,5,30,{clockformat:12,startperiod:1,endperiod:2,breakminutes:30});
  assert.equal(r.headline,'8 hours 0 minutes');
  assert.deepEqual(r.details.slice(0,4),['Total minutes: 480','Decimal hours: 8.0000','Net time (HH:MM): 08:00','Elapsed minutes: 510; unpaid break: 30 minutes.']);
  assert.equal(gap(10,0,6,0,{clockformat:12,startperiod:2,endperiod:1,breakminutes:30}).headline,'7 hours 30 minutes');
  assert.equal(gap(12,0,12,0,{clockformat:12,startperiod:1,endperiod:2}).headline,'12 hours 0 minutes');
  assert.equal(gap(12,0,12,0,{clockformat:12,startperiod:2,endperiod:1}).headline,'12 hours 0 minutes');
  assert.equal(gap(12,0,12,0,{clockformat:12,startperiod:1,endperiod:1}).headline,'0 hours 0 minutes');
  assert.equal(gap(9,0,9,30,{breakminutes:30}).headline,'0 hours 0 minutes');
  assert.throws(()=>gap(9,0,9,30,{breakminutes:31}),/longer than/);
  assert.throws(()=>gap(9,0,9,30,{breakminutes:-1}),/unpaid break/);
  assert.throws(()=>gap(9,0,9,30,{breakminutes:2.5}),/whole unpaid break/);
  assert.throws(()=>gap(0,0,3,0,{clockformat:12,startperiod:1,endperiod:1}),/start hour/);
  assert.throws(()=>gap(13,0,3,0,{clockformat:12,startperiod:1,endperiod:1}),/start hour/);
  assert.throws(()=>gap(9,0,5,30,{clockformat:12,startperiod:0,endperiod:2}),/AM or PM/);
  assert.equal(calculate(hours,{mode:2,starthour:22,startminute:30,addhours:3,addminutes:45,breakminutes:120}).headline,'02:15');
  assert.equal(calculate(hours,{mode:2,clockformat:12,starthour:10,startminute:30,startperiod:2,addhours:3,addminutes:45}).headline,'2:15 AM');
  assert.equal(calculate(hours,{mode:3,clockformat:12,starthour:12,startminute:30,startperiod:1,addhours:1,addminutes:0}).headline,'11:30 PM');
  assert.deepEqual(await calculateForPage(hours,{mode:'1',clockformat:'12',starthour:'9',startminute:'0',startperiod:'1',endhour:'5',endminute:'30',endperiod:'2',breakminutes:'30'}),r);
});

test('content and canonical lastmod describe the added affordances without removing existing examples',()=>{
  const s=calculatorContent[sales], h=calculatorContent[hours];
  assert.match(s.description,/observed tax rate/);
  assert.match(s.faqs.find(f=>f.q.includes('percentage from a receipt')).a,/6\.50%/);
  assert.match(h.description,/AM\/PM/);
  assert.match(h.faqs.find(f=>f.q.includes('30-minute break')).a,/8\.0000/);
  assert.equal(h.examples.length,3);
  assert.equal(sitemapLastmods[`/calculators/${sales}/`],'2026-12-29');
  assert.equal(sitemapLastmods[`/calculators/${hours}/`],'2026-12-29');
});

const built=[sales,hours].every(slug=>existsSync(`dist/calculators/${slug}/index.html`));
test('mobile forms switch receipt modes and preserve valid times across clock formats without vendor requests',{timeout:90000,skip:built||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},async()=>{
  assert.ok(built);
  const browser=await launchChrome();
  try {
    const server=await startStaticServer(distFile);
    try {
      const page=await browser.newPage();
      await page.setViewport({width:390,height:844});
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
      const go=slug=>page.goto(`${server.origin}/calculators/${slug}/`,{waitUntil:'domcontentloaded'});
      const selector=name=>`[name="${name}"]`;
      const set=(name,value)=>page.$eval(selector(name),(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},String(value));
      const select=(name,value)=>page.select(selector(name),String(value));
      const hidden=name=>page.$eval(selector(name),el=>[el.disabled,el.closest('label').hidden]);
      const value=name=>page.$eval(selector(name),el=>el.value);
      const expectResult=async(text,detail)=>{await page.click('form.calculator button[type="submit"]');await page.waitForFunction(t=>document.querySelector('#result-headline').textContent===t,{},text);if(detail)assert.match(await page.$eval('#result-details',el=>el.textContent),detail)};
      await go(sales);
      assert.deepEqual(await hidden('totalamount'),[true,true]);
      await expectResult('$108.25 total');
      await select('mode',3); await page.waitForFunction(()=>!document.querySelector('[name="totalamount"]').disabled);
      assert.deepEqual(await hidden('preset'),[true,true]);assert.deepEqual(await hidden('rate'),[true,true]);
      await set('amount',70);await set('totalamount',74.55);
      await expectResult('6.50% observed tax rate',/Sales tax: \$4\.55/);
      await select('mode',2);await set('amount',108.25);await select('preset','custom');await set('rate',8.25);
      assert.deepEqual(await hidden('totalamount'),[true,true]);
      assert.deepEqual(await hidden('rate'),[false,false]);
      await expectResult('$100.00 before tax');
      await go(hours);
      assert.deepEqual(await hidden('startperiod'),[true,true]);assert.deepEqual(await hidden('addhours'),[true,true]);
      await expectResult('8 hours 30 minutes',/Decimal hours: 8\.5000/);
      await select('clockformat',12); await page.waitForFunction(()=>!document.querySelector('[name="endperiod"]').disabled);
      assert.equal(await value('starthour'),'9');assert.equal(await value('endhour'),'5');assert.equal(await value('startperiod'),'1');assert.equal(await value('endperiod'),'2');
      await set('startminute',0);await set('endminute',30);await set('breakminutes',30);
      await expectResult('8 hours 0 minutes',/Elapsed minutes: 510; unpaid break: 30/);
      await select('clockformat',24);await page.waitForFunction(()=>document.querySelector('[name="endperiod"]').disabled);
      assert.equal(await value('endhour'),'17');
      await expectResult('8 hours 0 minutes',/Net time \(HH:MM\): 08:00/);
      await select('clockformat',12);await set('starthour',10);await select('startperiod',2);await set('endhour',6);await select('endperiod',1);await set('endminute',0);await set('breakminutes',0);
      await expectResult('8 hours 0 minutes',/crosses midnight/);
      await select('mode',2);await page.waitForFunction(()=>!document.querySelector('[name="addhours"]').disabled);
      assert.deepEqual(await hidden('endhour'),[true,true]);assert.deepEqual(await hidden('breakminutes'),[true,true]);
      await set('startminute',30);await set('addhours',3);await set('addminutes',45);
      await expectResult('2:15 AM',/one day later/);
    } finally {await server.close()}
  } finally {await browser.close()}
});
