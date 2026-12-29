import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {calculate} from '../src/lib/calculate.js';
import {calculateForPage} from '../src/lib/client-calculate.js';
import {calculatorContent} from '../src/data/calculator-content.js';
import {SALES_TAX_PRESETS} from '../src/lib/sales-tax-presets.js';
import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';

const slug='sales-tax-calculator';
const run=(mode,amount,rate=8.25,preset='custom')=>calculate(slug,{mode,amount,rate,preset});
const diagnostics=r=>r.details.filter(s=>s.startsWith('Rounded estimate:'));
test('one-cent receipt gap is identified without changing the existing estimate or legal-rate claim',async()=>{
  const result=run(2,108.32);
  assert.equal(result.headline,'$100.06 before tax');
  assert.equal(result.details[0],'Sales tax inside the total: $8.26');
  assert.match(diagnostics(result)[0],/\$8\.25 tax.*\$100\.06.*\$108\.31, not the entered \$108\.32.*\$8\.26.*residual/);
  assert.match(result.details.at(-1),/does not identify a legal tax rate/);
  assert.equal(run(1,100.06).headline,'$108.31 total');
  assert.equal(run(1,100.07).headline,'$108.33 total');
  const missouri=run(2,62.53,4.225,'MO');
  assert.equal(missouri.headline,'$60.00 before tax');
  assert.match(diagnostics(missouri)[0],/\$2\.54 tax.*\$62\.54, not the entered \$62\.53/);
  assert.deepEqual(await calculateForPage(slug,{mode:'2',amount:'108.32',rate:'8.25',preset:'custom'}),result);
});
test('exact legacy reverse, zero rate, observed receipt rate and forward examples unchanged',()=>{
  const exact=run(2,108.25);
  assert.equal(exact.headline,'$100.00 before tax');
  assert.equal(exact.details[0],'Sales tax inside the total: $8.25');
  assert.equal(diagnostics(exact).length,0);
  assert.equal(run(2,200).headline,'$184.76 before tax');
  assert.equal(diagnostics(run(2,200)).length,0);
  assert.equal(run(2,0).headline,'$0.00 before tax');
  assert.equal(diagnostics(run(2,10,0)).length,0);
  assert.equal(run(1,10,6).headline,'$10.60 total');
  assert.equal(run(1,10,6).details[0],'Sales tax: $0.60');
  assert.equal(calculate(slug,{mode:3,amount:70,totalamount:74.55}).headline,'6.50% observed tax rate');
  assert.equal(run(1,100,0,'NJ').headline,'$106.63 total');
  assert.equal(run(1,60,0,'MO').headline,'$62.54 total');
  assert.equal(run(1,60,4.225).details[0],'Sales tax: $2.54');
  assert.equal(run(2,62.54,4.225).headline,'$60.00 before tax');
  assert.equal(diagnostics(run(2,62.54,4.225)).length,0);
  assert.equal(run(1,1.005,0).headline,'$1.01 total');
  assert.equal(run(1,1000000,.00012345).details[0],'Sales tax: $1.23');
  assert.match(run(1,1000000,.00012345).details[2],/0\.00012345%/);
  assert.equal(run(1,1e12,0).headline,'$1,000,000,000,000.00 total');
  assert.throws(()=>run(1,1e14,8.25),/supported cent precision/);
  assert.throws(()=>run(2,1e14,8.25),/supported cent precision/);
  assert.throws(()=>run(1,8e13,30),/supported cent precision/);
  assert.equal(SALES_TAX_PRESETS.filter(([code])=>code!=='custom').length,51);
  assert.throws(()=>run(2,-1),/zero or more/);
  assert.throws(()=>run(2,100,31),/0 to 30/);
});
test('independent exact rational cent oracle classifies exact and non-reconstructable totals',()=>{
  let checked=0,gaps=0,exact=0,above=0,below=0;
  // rate is in basis points; round nonnegative rational amounts to cents.
  for(const [rate,bps] of [[0,0],[4.225,4225],[6.875,6875],[8.25,8250],[30,30000]]){
    const denominator=100000n; // 8.25%=8250/100000
    for(let total=0;total<=20000;total+=37){
      const t=BigInt(total),r=BigInt(bps),d=denominator+r;
      const base=(t*denominator+d/2n)/d;
      const forward=base+(base*r+denominator/2n)/denominator;
      const result=run(2,total/100,rate);
      const reported=Number(result.headline.split(' ')[0].replace(/[$,]/g,''))*100;
      assert.equal(Math.round(reported),Number(base));
      assert.equal(diagnostics(result).length,forward===t?0:1,`total=${total} rate=${rate}`);
      checked++;
      if(forward===t)exact++;else{
        gaps++;
        if(forward>t)above++;else below++;
        // The strictly increasing forward rule skips this entered total.
        const f=n=>n+(n*r+denominator/2n)/denominator;
        if(forward>t)assert.ok(base>0n && f(base-1n)<t);
        else assert.ok(f(base+1n)>t);
      }
    }
  }
  assert.ok(checked>2500 && exact>0 && gaps>0 && above>0 && below>0);
});
test('every one of the 51 actual statewide presets matches the exact scaled-integer rounding',()=>{
  let checked=0;
  for(const [code,,rate] of SALES_TAX_PRESETS) {
    if(code==='custom') continue;
    const r=BigInt(Math.round(rate*1000)); // all actual state rates have <=3 decimal digits
    const d=100000n;
    for(const cents of [0n,1n,10n,100n,6000n,123456n,1000000n]) {
      const expected=(cents*r+d/2n)/d;
      const result=run(1,Number(cents)/100,0,code);
      assert.equal(Math.round(Number(result.headline.split(' ')[0].replace(/[$,]/g,''))*100),Number(cents+expected));
      const reversed=run(2,Number(cents+expected)/100,0,code);
      assert.equal(Math.round(Number(reversed.headline.split(' ')[0].replace(/[$,]/g,''))*100),Number(cents));
      assert.equal(diagnostics(reversed).length,0);
      checked++;
    }
  }
  assert.equal(checked,357);
});
test('answer-first and reverse gap examples agree with engine and preserve metadata',()=>{
  const c=calculatorContent[slug];
  assert.match(c.intro[0],/^6% sales tax on \$10 is \$0\.60, making the total \$10\.60/);
  assert.match(c.intro[1],/\$108\.32.*\$100\.06.*\$8\.26.*\$108\.31/);
  assert.equal(c.title,'Sales Tax Calculator by State: Plus Tax or Reverse | ClearCalc');
  assert.match(c.description,/observed tax rate/);
});
const pagePath='/calculators/sales-tax-calculator/';
const built=existsSync(`dist${pagePath}index.html`);
test('real mobile receipt reverse displays the gap only for non-reconstructable total without vendor requests',{
  timeout:60000,skip:built||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'
},async()=>{
  assert.ok(built);
  const browser=await launchChrome();
  try{
    const server=await startStaticServer(distFile);
    try{
      const page=await browser.newPage();
      await page.setViewport({width:390,height:844});
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
      await page.goto(`${server.origin}${pagePath}`,{waitUntil:'domcontentloaded'});
      const set=(name,value)=>page.$eval(`input[name="${name}"]`,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},String(value));
      const submit=async headline=>{
        await page.click('form.calculator button[type="submit"]');
        await page.waitForFunction(t=>document.querySelector('#result-headline').textContent===t,{},headline);
        return page.$eval('#result-details',el=>el.textContent);
      };
      await page.select('select[name="mode"]','2');await page.select('select[name="preset"]','custom');
      await set('amount',108.32);await set('rate',8.25);
      assert.match(await submit('$100.06 before tax'),/Rounded estimate:.*\$108\.31.*\$108\.32/);
      await set('amount',108.25);
      assert.doesNotMatch(await submit('$100.00 before tax'),/Rounded estimate:/);
      await page.select('select[name="mode"]','1');await set('amount',10);await set('rate',6);
      assert.match(await submit('$10.60 total'),/Sales tax: \$0\.60/);
    }finally{await server.close()}
  }finally{await browser.close()}
});
