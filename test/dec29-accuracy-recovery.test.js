import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { calculate } from '../src/lib/calculate.js';
import { normalTwoTailLog } from '../src/lib/normal-tail.js';
import { sitemapLastmods } from '../src/data/sitemap-lastmods.js';
import { calculators } from '../src/data/calculators.js';

// Reference values independently computed using 70 decimal-place mpmath
// and present-value sums across individual scheduled payments.
test('business loan APR is not capped; zero-fee and positive-fee cash flows agree', () => {
  const cases = [
    [1000,10,1,600,'$87.92 / month',232.165180940650183],
    [1000,220,1,0,'$211.37 / month',220],
    [100000,8,5,2500,'$2,027.64 / month',9.078144650075758],
    [50000,10,3,5000,'$1,613.36 / month',17.40062363891999],
    [1000,0,1,600,'$83.33 / month',215.5698055160693],
    [1000,10,10,999,'$13.22 / month',15858.088425811399],
    [1000,220,30,1,'$183.33 / month',220.22022022022022],
    [1200,0,1,0,'$100.00 / month',0],
  ];
  for (const [amount,rate,years,fee,headline,reference] of cases) {
    const result = calculate('business-loan-calculator',{amount,rate,years,fee});
    assert.equal(result.headline,headline);
    const apr = Number(result.details[1].match(/([\d.,]+)%/)[1].replaceAll(',',''));
    assert.ok(Math.abs(apr-reference)<=0.000501,`APR ${apr} differs from ${reference}`);
    // Independently discount each payment, use the reference payment on the note,
    // and account for the 0.001 percentage-point display rounding of APR.
    let noteDiscount = 0, aprDiscount = 0;
    for (let month=1;month<=years*12;month++) {
      noteDiscount += (1+rate/1200)**(-month);
      aprDiscount += (1+apr/1200)**(-month);
    }
    const reconstructed = amount / noteDiscount * aprDiscount;
    assert.ok(Math.abs(reconstructed-(amount-fee))/(amount-fee) < 0.00005);
  }
  assert.throws(()=>calculate('business-loan-calculator',{amount:1000,rate:10,years:1,fee:1000}),/fee must be less/i);
});

test('normal probability remains accurate from zero to extreme tails, symmetric in sign', () => {
  const cases = [
    [0,0,'1.000000'],[1.96,Math.log(0.049995790296440868),'0.049996'],
    [4,Math.log(6.334248366623984e-5),'6.334248e-5'],
    [8,Math.log(1.2441921148543568e-15),'1.244192e-15'],
    [9,Math.log(2.2571768119076813e-19),'2.257177e-19'],
    [10,Math.log(1.5239706048321052e-23),'1.523971e-23'],
    [20,Math.log(5.5072482372124674e-89),'5.507248e-89'],
    [37,Math.log(1.1451142445049154e-299),'1.145114e-299'],
    [38,Math.log(5.770856720137569)-316*Math.LN10,'5.770857e-316'],
    [40,Math.log(7.311787081830059)-350*Math.LN10,'7.311787e-350']
  ];
  for(const [z,logExpected,formatted] of cases) {
    assert.ok(Math.abs(normalTwoTailLog(z)-logExpected)<2e-12,`z=${z}`);
    for(const statistic of [z,-z]) {
      const output=calculate('p-value-calculator',{distribution:1,tail:1,statistic,df:10});
      assert.equal(output.details[0],`Two-tail p: ${formatted}`);
    }
  }
  assert.equal(calculate('p-value-calculator',{distribution:1,tail:2,statistic:40,df:10}).headline,'one-tail p = 3.6559e-350');
  assert.equal(calculate('z-score-calculator',{mode:2,z:9}).headline,'two-tail p 2.2572e-19');
  assert.throws(()=>calculate('p-value-calculator',{distribution:1,tail:1,statistic:41,df:10}),/40/);
});

test('t tails retain the known central and extreme probability cases', () => {
  const cases = [
    [0,10,'1.000000'], [1,1,'0.500000'], [2.228138851986,10,'0.050000'],
    [40,10,'2.280858e-12'],[40,1000,'1.047885e-209'],[40,100000,'4.146269e-347']
  ];
  for(const [statistic,df,formatted] of cases) {
    assert.equal(calculate('p-value-calculator',{distribution:2,tail:1,statistic,df}).details[0],`Two-tail p: ${formatted}`);
  }
});

test('sitemap modification dates are per canonical page and absent from untouched pages', () => {
  const paths = new Set(calculators.map(c=>`/calculators/${c.slug}/`));
  assert.ok(Object.keys(sitemapLastmods).length >= 14);
  for(const [path,date] of Object.entries(sitemapLastmods)) {
    assert.ok(paths.has(path));
    assert.match(date,/^2026-12-(2[4-9])$/);
  }
  assert.equal(sitemapLastmods['/calculators/business-loan-calculator/'],'2026-12-29');
  assert.equal(sitemapLastmods['/calculators/slope-calculator/'],undefined);
  // When the production-ready output exists, assert the generated result as well.
  if(existsSync('dist/sitemap-0.xml')) {
    const xml=readFileSync('dist/sitemap-0.xml','utf8');
    const found=new Map([...xml.matchAll(/<url>\s*<loc>(.*?)<\/loc>(.*?)<\/url>/gs)].map(([,url,tail])=>[new URL(url).pathname,tail.match(/<lastmod>(.*?)<\/lastmod>/)?.[1]]));
    assert.equal(found.size,318);
    assert.equal([...found.values()].filter(Boolean).length,Object.keys(sitemapLastmods).length);
    for (const [path,date] of Object.entries(sitemapLastmods)) assert.equal(found.get(path)?.slice(0,10),date);
  }
});

import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';
const builtPages=['business-loan-calculator','p-value-calculator','z-score-calculator'].every(slug=>existsSync(`dist/calculators/${slug}/index.html`));
test('built mobile forms display corrected loan APR and scientific probabilities without real vendor requests', {timeout:60000,skip:builtPages||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},async()=>{
  assert.ok(builtPages);
  const browser=await launchChrome();
  try {
    const server=await startStaticServer(distFile);
    try {
      const page=await browser.newPage();
      await page.setViewport({width:390,height:844});
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
      const goto=slug=>page.goto(`${server.origin}/calculators/${slug}/`,{waitUntil:'domcontentloaded'});
      const set=(name,value)=>page.$eval(`input[name="${name}"]`,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},String(value));
      const expectResult=async(headline,detail)=>{
        await page.click('form.calculator button[type="submit"]');
        await page.waitForFunction(text=>document.querySelector('#result-headline').textContent===text,{},headline);
        assert.match(await page.$eval('#result-details',el=>el.textContent),detail);
      };
      await goto('business-loan-calculator');
      await expectResult('$2,027.64 / month',/9\.078%/);
      for(const [name,value] of [['amount',1000],['rate',10],['years',1],['fee',600]]) await set(name,value);
      await expectResult('$87.92 / month',/232\.165%/);
      await set('rate',220);await set('fee',0);
      await expectResult('$211.37 / month',/220\.000%/);
      await goto('p-value-calculator');
      await set('statistic',9);
      await expectResult('two-tail p = 2.2572e-19',/2\.257177e-19/);
      await set('statistic',40);
      await expectResult('two-tail p = 7.3118e-350',/7\.311787e-350/);
      await page.select('select[name="tail"]','2');
      await expectResult('one-tail p = 3.6559e-350',/3\.655894e-350/);
      await page.select('select[name="distribution"]','2');await set('df',100000);
      await expectResult('one-tail p = 2.0731e-347',/4\.146269e-347/);
      await goto('z-score-calculator');
      await page.select('select[name="mode"]','2');await set('z',9);
      await expectResult('two-tail p 2.2572e-19',/1\.1286e-19/);
    } finally {await server.close()}
  } finally {await browser.close()}
});
