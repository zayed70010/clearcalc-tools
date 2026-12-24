import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { launchChrome } from '../scripts/analytics-harness.js';
import { calculate } from '../src/lib/calculate.js';
import { calculatorContent } from '../src/data/calculator-content.js';

const component = readFileSync('src/components/AdsterraPreview.astro', 'utf8');
const moduleScript = component.match(/<script is:inline type="module">([\s\S]*?)<\/script>/)?.[1];
assert.ok(moduleScript);
const fixture = `<!doctype html><meta charset="utf-8"><style>[hidden]{display:none}</style>
<div data-adsterra-slot="top" data-width="320" data-height="50" data-frame-document="&lt;p&gt;Offline top fixture&lt;/p&gt;" hidden><span>Advertisement</span></div>
<div id="analytics-consent" data-ads-choice="yes"><button type="button" id="analytics-accept">Accept all</button><button type="button" id="analytics-reject">Reject all</button><button type="button" id="privacy-analytics-only">Analytics only</button><button type="button" id="privacy-ads-only">Ads only</button></div>
<div style="height:2500px"></div><div data-adsterra-slot="bottom" data-width="300" data-height="250" data-frame-document="&lt;p&gt;Offline bottom fixture&lt;/p&gt;" hidden><span>Advertisement</span></div>
<img src="/slow.png" alt=""><script type="module">${moduleScript}</script>`;
async function serverFor(mode) {
  const pending = new Set(); let eligibilityCalls = 0;
  const server = createServer((req, res) => {
    if (req.url === '/_ads/eligibility') {
      eligibilityCalls++;
      res.writeHead(200, {'Content-Type':'application/json'}); res.end(JSON.stringify({mode}));
    } else if (req.url === '/slow.png') {
      pending.add(res); res.on('close', () => pending.delete(res));
    } else {
      res.writeHead(200, {'Content-Type':'text/html'}); res.end(fixture);
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { origin:`http://127.0.0.1:${server.address().port}`, count:()=>eligibilityCalls,
    close:async()=>{ for(const r of pending) r.end(); server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); } };
}
const top = '[data-adsterra-slot="top"] iframe';
const bottom = '[data-adsterra-slot="bottom"] iframe';

test('automatic top banner initializes before window load; bottom remains lazy and hiding removes both', {timeout: 30000}, async()=>{
  const browser=await launchChrome(); const server=await serverFor('automatic');
  try {
    const page=await browser.newPage();
    await page.goto(server.origin,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(top,{visible:true,timeout:10000});
    assert.notEqual(await page.evaluate(()=>document.readyState),'complete');
    assert.equal(await page.$eval(top,e=>e.loading),'eager');
    assert.equal(await page.$eval(bottom,e=>e.loading),'lazy');
    assert.equal(await page.$eval(top,e=>e.getAttribute('sandbox')),'allow-scripts allow-popups allow-popups-to-escape-sandbox');
    assert.equal(await page.$eval(top,e=>e.referrerPolicy),'origin');
    assert.equal(server.count(),1);
    await page.click('#analytics-reject');
    assert.equal(await page.$(top),null); assert.equal(await page.$(bottom),null);
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.$(top),null); assert.equal(await page.$(bottom),null); await page.waitForFunction(()=>document.readyState!=='loading');
  } finally {await browser.close(); await server.close();}
});

test('consent mode never creates ad frames before combined consent; GPC blocks even automatic mode', {timeout:30000}, async()=>{
  const browser=await launchChrome(); const server=await serverFor('consent'); const automatic=await serverFor('automatic');
  try {
    const page=await browser.newPage(); await page.goto(server.origin,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#analytics-accept',{visible:true,timeout:10000});
    assert.equal(await page.$(top),null); assert.equal(await page.$(bottom),null);
    await page.click('#analytics-accept'); await page.waitForSelector(top,{visible:true,timeout:10000});
    assert.equal(await page.$eval(top,e=>e.loading),'eager');
    const protectedPage=await browser.newPage();
    await protectedPage.evaluateOnNewDocument(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
    await protectedPage.goto(automatic.origin,{waitUntil:'domcontentloaded'});
    assert.equal(automatic.count(),0); assert.equal(await protectedPage.$(top),null);
  } finally {await browser.close(); await server.close(); await automatic.close();}
});

test('analytics-only does not enable ads, ads-only does, and an earlier analytics acceptance is not ad consent', {timeout:30000}, async()=>{
  const browser=await launchChrome(); const server=await serverFor('consent');
  try {
    const page=await browser.newPage();
    await page.evaluateOnNewDocument(()=>localStorage.setItem('clearcalc-analytics-consent','accepted'));
    await page.goto(server.origin,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.classList.contains('analytics-consent-pending'));
    assert.equal(await page.$(top),null);
    await page.click('#privacy-analytics-only');
    assert.equal(await page.$(top),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('clearcalc-adsterra-opt-out')),'1');
    await page.click('#privacy-ads-only');
    await page.waitForSelector(top,{visible:true,timeout:10000});
    assert.equal(await page.evaluate(()=>localStorage.getItem('clearcalc-adsterra-consent-v1')),'1');
    assert.equal(await page.evaluate(()=>localStorage.getItem('clearcalc-adsterra-opt-out')),null);
  } finally {await browser.close(); await server.close();}
});

test('provider script is explicitly in the body, not the non-rendering head',()=>{
  const frameTemplate=component.match(/const frameDocument = `([^`]+)`;/)[1];
  assert.ok(frameTemplate.includes('</head><body><script>window.atOptions'));
  assert.ok(frameTemplate.includes('src="https://bauval.org/22/${unit.key}"'));
  assert.ok(frameTemplate.includes('</script></body></html>'));
});

test('seller record and reader-first worked comparisons match actual results',()=>{
  assert.equal(readFileSync('public/ads.txt','utf8'),'google.com, pub-5883602323439295, DIRECT, f08c47fec0942fa0\n');
  assert.equal(calculate('apy-calculator',{rate:5,compound:12,principal:1000}).headline,'5.1162% APY');
  assert.equal(calculate('apy-calculator',{rate:5.1,compound:1,principal:1000}).headline,'5.1000% APY');
  assert.match(calculatorContent['apy-calculator'].howItWorks[2],/\$0\.16 before fees/);
  assert.equal(calculate('rent-affordability-calculator',{incomemode:1,rent:1950,income:6000,wage:16,hours:40}).headline,'32.50% of gross income');
  assert.match(calculatorContent['rent-affordability-calculator'].examples[0].paragraphs[1],/32\.50%/);
});
