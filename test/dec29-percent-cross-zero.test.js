import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { calculate } from '../src/lib/calculate.js';
import { calculateForPage } from '../src/lib/client-calculate.js';
import { distFile, launchChrome, startStaticServer } from '../scripts/analytics-harness.js';
import { calculatorContent } from '../src/data/calculator-content.js';
const run = values => calculate('percentage-change-calculator', values);
test('signed change can reverse below −100% for either sign of nonzero base', () => {
  for (const [old, next, pct, headline] of [
    [100,-50,-150,'100'], [-100,50,-150,'-100'],
    [200,-200,-200,'200'], [-200,200,-200,'-200'],
    [80,100,25,'80'], [100,80,-20,'100'], [-100,-50,-50,'-100'],
    [5,-.05,-101,'5'], [-5,.05,-101,'-5'],
  ]) {
    assert.equal(parseFloat(run({mode:1, old,next}).headline), pct);
    assert.equal(run({mode:3,next,percent:pct}).headline, headline);
  }
  const nearSingular = Number(run({mode:3,next:1,percent:-99.999999}).headline.replaceAll(',', ''));
  assert.ok(Math.abs(nearSingular / 100_000_000 - 1) < 1e-8); // exact decimal result 100,000,000
});
test('reverse distinguishes zero multiplier, no solution, and no unique original', () => {
  assert.throws(() => run({mode:3,next:0,percent:-100}), /infinitely many.*no unique/);
  assert.throws(() => run({mode:3,next:1,percent:-100}), /−100%.*no original/);
  assert.throws(() => run({mode:3,next:0,percent:25}), /zero new value.*−100%/);
  assert.throws(() => run({mode:3,next:0,percent:-150}), /zero new value.*−100%/);
  assert.throws(() => run({mode:3,next:Number.MAX_VALUE,percent:-50}), /supported numeric range/);
  assert.throws(() => run({mode:3,next:Number.MIN_VALUE,percent:100}), /supported numeric range/);
  assert.throws(() => run({mode:3,next:Number.MIN_VALUE,percent:50}), /accurately.*supported numeric range/);
});
test('negative original labels keep legacy headline and show directional comparison', () => {
  assert.equal(run({old:-100,next:-50}).headline,'-50.00% increase');
  assert.match(run({old:-100,next:-50}).details.join(' '), /absolute starting value: 50\.00% \(increase\)/);
  assert.match(run({old:-50,next:-100}).details.join(' '), /absolute starting value: -100\.00% \(decrease\)/);
  assert.equal(run({old:-100,next:-100}).headline, '0.00% no change');
  assert.match(run({mode:3,next:-50,percent:-50}).details.join(' '), /absolute original value: 50\.00%/);
  assert.equal(run({old:80,next:100}).headline,'25.00% increase');
  assert.equal(run({mode:2,old:-80,next:100}).headline,'200.00% difference');
  assert.throws(() => run({old:0,next:10}), /zero/);
});
test('rendered content agrees with mathematical reverse and negative-base conventions', () => {
  const c=calculatorContent['percentage-change-calculator'];
  const text=JSON.stringify(c);
  assert.match(text,/change below −100% crosses zero and is reversible/);
  assert.match(text,/infinitely many|every nonzero original/);
  assert.match(text,/directional change using the absolute starting value/);
  assert.doesNotMatch(text,/−100% or lower is rejected/);
  assert.match(c.description,/25\.00% increase/);
});

test('client calculator boundary returns the same signed and directional results', async () => {
  for (const values of [
    {mode:'1',old:'-100',next:'-50',percent:'25'},
    {mode:'2',old:'-100',next:'50',percent:'25'},
    {mode:'3',old:'0',next:'-50',percent:'-150'},
  ]) {
    const expected=run(Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)])));
    assert.deepEqual(await calculateForPage('percentage-change-calculator',values),expected);
  }
  await assert.rejects(calculateForPage('percentage-change-calculator',{mode:'3',old:'0',next:'0',percent:'-100'}),/infinitely many/);
});
const pagePath='/calculators/percentage-change-calculator/';
const built=existsSync(`dist${pagePath}index.html`);
test('real mobile form preserves regular mode and distinguishes cross-zero reverse and errors without vendor requests',{
  timeout:60000,skip:built||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'
},async()=>{
  assert.ok(built);
  const browser=await launchChrome();
  try {
    const server=await startStaticServer(distFile);
    try {
      const page=await browser.newPage();
      await page.setViewport({width:390,height:844});
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
      await page.goto(`${server.origin}${pagePath}`,{waitUntil:'domcontentloaded'});
      const set=(name,value)=>page.$eval(`input[name="${name}"]`,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},String(value));
      const submit=async(headline,detail)=>{
        await page.click('form.calculator button[type="submit"]');
        await page.waitForFunction((t,pattern,flags)=>document.querySelector('#result-headline').textContent===t && (!pattern || new RegExp(pattern,flags).test(document.querySelector('#result-details').textContent)),{},headline,detail?.source ?? '',detail?.flags ?? '');
        if(detail)assert.match(await page.$eval('#result-details',el=>el.textContent),detail);
      };
      await submit('25.00% increase');
      await set('old',-100);await set('next',-50);
      await submit('-50.00% increase',/absolute starting value: 50\.00%/);
      await page.select('select[name="mode"]','3');await set('percent',-150);
      await submit('100',/signed-base percent change.*-150\.00%/);
      await set('next',0);await set('percent',-100);
      await submit('Please check your inputs',/infinitely many.*no unique/);
      await set('next',1);
      await submit('Please check your inputs',/no original/);
      await set('next',0);await set('percent',25);
      await submit('Please check your inputs',/zero new value/);
      await set('next',100);
      await submit('80');
    } finally {await server.close()}
  } finally {await browser.close()}
});
