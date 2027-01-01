import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {launchChrome,startStaticServer,distFile} from '../scripts/analytics-harness.js';
import {calculatorContent} from '../src/data/calculator-content.js';

const slugs=['compound-interest-calculator','alberta-take-home-pay-calculator','va-loan-calculator','us-tax-balance-calculator','dew-point-calculator','exponent-calculator','debt-payoff-calculator','number-sequence-calculator','australia-superannuation-guarantee-calculator','british-columbia-take-home-pay-calculator','sales-tax-calculator','hours-calculator','england-stamp-duty-calculator','uk-take-home-pay-calculator','mortgage-calculator','down-payment-calculator','newfoundland-and-labrador-take-home-pay-calculator'];
const allSlugs=Object.keys(calculatorContent);
// Exhaustive phone scan is opt-in during local release QA; CI exercises the
// highest-risk representative set to avoid competing with existing browser tests.
const deep=process.env.CLEARCALC_QA_ALL==='1';
const ready=allSlugs.every(s=>existsSync(`dist/calculators/${s}/index.html`));
const cases=[{width:320,height:700},{width:390,height:844},{width:412,height:823},{width:1366,height:900}];

test('calculator first input is visible within the viewport with a reserved 320×50 offline banner; title and mobile page remain readable',{timeout:150000,skip:ready||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},async()=>{
  assert.ok(ready);
  const browser=await launchChrome();const server=await startStaticServer(distFile);
  try{
    for(const viewport of cases){
      const page=await browser.newPage();
      await page.setViewport({...viewport,isMobile:viewport.width<761,hasTouch:viewport.width<761});
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
      for(const slug of (deep&&viewport.width===320?allSlugs:slugs)){
        const response=await page.goto(`${server.origin}/calculators/${slug}/`,{waitUntil:'load'});
        assert.equal(response.status(),200,slug);
        const state=await page.evaluate(()=>{
          const slot=document.querySelector('[data-adsterra-slot="top"]');
          // Local-only inert frame: matches the reserved dimensions without requesting, displaying, or counting a real ad.
          if(slot){slot.hidden=false;slot.querySelector('iframe')?.remove();const frame=document.createElement('iframe');frame.width=320;frame.height=50;frame.srcdoc='<!doctype html><meta charset="utf-8"><p>Offline test space</p>';frame.title='Offline ad-size fixture';slot.appendChild(frame)}
          const form=document.querySelector('form.calculator');
          const first=form.querySelector('label:not([hidden]) input:not([disabled]),label:not([hidden]) select:not([disabled])');
          const bounds=first.getBoundingClientRect();const hero=document.querySelector('.calculator-hero');
          return {top:bounds.top,bottom:bounds.bottom,view:innerHeight,w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,hero:hero?.textContent.trim(),font:parseFloat(getComputedStyle(hero.querySelector('h1')).fontSize),first:!!first,adSlots:document.querySelectorAll('[data-adsterra-slot]').length};
        });
        const label=`${slug} ${viewport.width} ${JSON.stringify(state)}`;
        assert.ok(state.first&&state.top>=0&&state.bottom<=state.view,label);
        assert.ok(state.scroll<=state.w,label);
        assert.ok(state.hero.length>20&&state.font>=26,label);
        if(process.env.CLEARCALC_ADSTERRA_PILOT==='1')assert.equal(state.adSlots,2,label);
      }
      await page.close();
    }
  }finally{await browser.close();await server.close()}
});

test('all descriptions remain readable and intact; only complete opening sentences stay above the calculator',async()=>{
  const {calculatorContent}=await import('../src/data/calculator-content.js');
  const {splitCalculatorDescription}=await import('../src/lib/calculator-description.js');
  let moved=0;const norm=s=>s.replace(/\s+/g,' ').trim();
  for(const [slug,content] of Object.entries(calculatorContent)){
    const {lead,continuation}=splitCalculatorDescription(content.description);
    assert.equal(norm([lead,continuation].filter(Boolean).join(' ')),norm(content.description),slug);
    assert.ok(lead.length<=165,slug);
    if(continuation){moved++;assert.ok(!lead||/[.!?]$/.test(lead),slug)}
  }
  assert.ok(moved>0);
});
