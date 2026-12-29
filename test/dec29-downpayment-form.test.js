import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {calculate} from '../src/lib/calculate.js';
import {calculateForPage} from '../src/lib/client-calculate.js';
import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';

const slug='down-payment-calculator';
const run=values=>calculate(slug,values);
test('Down Payment retains both modes, valid zero and full-down boundaries, and exact old examples',async()=>{
  assert.equal(run({mode:1,price:400000,percent:20}).headline,'$80,000.00 down');
  assert.equal(run({mode:1,price:13450,percent:15}).headline,'$2,017.50 down');
  assert.equal(run({mode:2,price:120000,cash:36000}).headline,'30.00% of the purchase price');
  assert.equal(run({mode:1,price:100,percent:0}).headline,'$0.00 down');
  assert.equal(run({mode:1,price:100,percent:100}).details[2],'Loan amount: $0.00');
  assert.equal(run({mode:2,price:100,cash:0}).headline,'0.00% of the purchase price');
  assert.equal(run({mode:2,price:100,cash:100}).headline,'100.00% of the purchase price');
  assert.throws(()=>run({mode:1,price:0,percent:20}),/above zero/);
  assert.throws(()=>run({mode:1,price:100,percent:-1}),/0 to 100/);
  assert.throws(()=>run({mode:1,price:100,percent:101}),/0 to 100/);
  assert.throws(()=>run({mode:2,price:100,cash:-1}),/zero or more/);
  assert.throws(()=>run({mode:2,price:100,cash:101}),/cannot be larger/);
  assert.equal((await calculateForPage(slug,{mode:'1',price:'13450',percent:'15'})).headline,'$2,017.50 down');
  assert.equal((await calculateForPage(slug,{mode:'2',price:'120000',cash:'36000'})).headline,'30.00% of the purchase price');
});
const pagePath='/calculators/down-payment-calculator/';
const filename=`dist${pagePath}index.html`;
const built=existsSync(filename);
test('initial static form enables only the input used by default mode, keeps labels and canonical', {skip:built||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},()=>{
  assert.ok(built);
  const html=readFileSync(filename,'utf8');
  assert.match(html,/<link rel="canonical" href="https:\/\/clearcalctools\.com\/calculators\/down-payment-calculator\/">/);
  const form=html.match(/<form class="calculator".*?<\/form>/s)?.[0];
  assert.ok(form);
  const field=name=>form.match(new RegExp(`<label[^>]*data-field="${name}"[^>]*>.*?<\\/label>`,'s'))?.[0];
  for(const name of ['price','percent','cash','mode']) assert.ok(field(name));
  const price=field('price'), percent=field('percent'), cash=field('cash');
  assert.match(price,/<input[^>]*name="price"[^>]*required/);
  assert.match(percent,/<input[^>]*name="percent"[^>]*required/);
  assert.doesNotMatch(percent,/<input[^>]*disabled/);
  assert.match(cash,/<label[^>]*hidden/);
  assert.match(cash,/<input[^>]*name="cash"[^>]*disabled/);
  assert.doesNotMatch(cash,/<input[^>]*required/);
  assert.match(html,/class="result" aria-live="polite"/);
});
test('real mobile and keyboard flow switches modes, excludes blank inactive fields, and marks stale values',{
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
      const selector=name=>`[name="${name}"]`;
      const set=(name,value)=>page.$eval(selector(name),(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},String(value));
      const flags=name=>page.$eval(selector(name),el=>[el.disabled,el.required,el.closest('label').hidden]);
      const submit=async(headline,detail)=>{
        await page.click('form.calculator button[type="submit"]');
        await page.waitForFunction(t=>document.querySelector('#result-headline').textContent===t,{},headline);
        if(detail)assert.match(await page.$eval('#result-details',el=>el.textContent),detail);
      };
      const headline=()=>page.$eval('#result-headline',el=>el.textContent);
      const values=()=>page.$eval('form.calculator',el=>Object.fromEntries(new FormData(el)));
      assert.deepEqual(await flags('cash'),[true,false,true]);
      assert.deepEqual(await flags('percent'),[false,true,false]);
      await submit('$80,000.00 down');
      await set('price',13450);await set('percent',15);await set('cash','');
      assert.equal(await headline(),'Inputs changed');
      assert.equal(await page.$eval('form.calculator',el=>el.checkValidity()),true);
      assert.equal('cash' in await values(),false);
      await page.focus(selector('percent'));
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement?.type),'submit');
      await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.querySelector('#result-headline').textContent==='$2,017.50 down');
      await page.select(selector('mode'),'2');
      await page.waitForFunction(()=>document.querySelector('[name="cash"]').required);
      assert.deepEqual(await flags('percent'),[true,false,true]);
      assert.deepEqual(await flags('cash'),[false,true,false]);
      assert.equal(await headline(),'Inputs changed');
      assert.equal(await page.$eval('form.calculator',el=>el.checkValidity()),false);
      await set('price',120000);await set('cash',36000);await set('percent','');
      assert.equal(await page.$eval('form.calculator',el=>el.checkValidity()),true);
      assert.equal('percent' in await values(),false);
      await page.focus(selector('cash'));await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement?.type),'submit');
      await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.querySelector('#result-headline').textContent==='30.00% of the purchase price');
      await set('cash',0);await submit('0.00% of the purchase price');
      await set('cash',120001);await submit('Please check your inputs',/cannot be larger/);
      await page.select(selector('mode'),'1');await set('percent',100);await set('price',100);
      assert.deepEqual(await flags('cash'),[true,false,true]);
      await submit('$100.00 down',/Loan amount: \$0\.00/);
      await set('price',0);await submit('Please check your inputs',/above zero/);
      await set('price',100);await set('percent',101);await submit('Please check your inputs',/0 to 100/);
    }finally{await server.close()}
  }finally{await browser.close()}
});
