import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import sharp from 'sharp';
import {execFileSync} from 'node:child_process';
import {calculate} from '../src/lib/calculate.js';
import {calculateForPage} from '../src/lib/client-calculate.js';
import {calculatorContent} from '../src/data/calculator-content.js';
import {sitemapLastmods} from '../src/data/sitemap-lastmods.js';
import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';

const date='add-days-calculator', stamp='england-stamp-duty-calculator';
const add=(startdate,days)=>calculate(date,{startdate,days});
const cases=[
  ['2026-01-01',90,'1 April 2026','Wednesday'],
  ['2026-12-31',1,'1 January 2027','Friday'],
  ['2024-02-28',1,'29 February 2024','Thursday'],
  ['2026-03-01',-1,'28 February 2026','Saturday'],
  ['2024-03-01',-1,'29 February 2024','Thursday'],
  ['2024-01-01',8,'9 January 2024','Tuesday'],
  ['2011-12-29',1,'30 December 2011','Friday'],
  ['2011-12-30',0,'30 December 2011','Friday'],
  ['0100-01-01',-1,'31 December 99','Thursday'],
  ['0099-12-31',1,'1 January 100','Friday'],
  ['0001-01-01',0,'1 January 1','Monday'],
  ['9999-12-31',0,'31 December 9999','Friday'],
  ['2026-01-01',36500,'8 December 2125','Saturday'],
  ['2026-01-01',-36500,'26 January 1926','Tuesday'],
  ['2026-03-07',2,'9 March 2026','Monday'],
  ['2026-10-31',2,'2 November 2026','Monday'],
];

test('add-days signed civil arithmetic preserves old defaults, leap days, and weekday',async()=>{
  for(const [start,count,headline,weekday] of cases){
    const result=add(start,count);
    assert.equal(result.headline,headline,`${start} + ${count}`);
    assert.equal(result.details[2],`Elapsed days from the start to the result: ${count}`);
    assert.equal(result.details[3],`Result weekday: ${weekday}`);
  }
  assert.deepEqual(await calculateForPage(date,{startdate:'2026-03-01',days:'-1'}),add('2026-03-01',-1));
  for(const d of ['2026-02-29','2026-04-31','2026-13-01','2026-01-00','0000-01-01']) assert.throws(()=>add(d,0),/real start date/);
  assert.throws(()=>add('2026-1-01',0),/start date/);
  for(const days of [36501,-36501,1.5,NaN,Infinity,-Infinity]) assert.throws(()=>add('2026-01-01',days),/whole number of days/);
  assert.throws(()=>add('0001-01-01',-1),/between years 0001 and 9999/);
  assert.throws(()=>add('9999-12-31',1),/between years 0001 and 9999/);
});

test('civil dates remain identical in five time zones including skipped-day Samoa and DST transitions',()=>{
  const pairs=cases.map(([start,count])=>[start,count]);
  const source=`import {calculate} from './src/lib/calculate.js';console.log(JSON.stringify(${JSON.stringify(pairs)}.map(([startdate,days])=>calculate('${date}',{startdate,days}))))`;
  const reference=JSON.stringify(pairs.map(([start,count])=>add(start,count)));
  for(const TZ of ['UTC','Pacific/Apia','America/New_York','Asia/Yekaterinburg','Pacific/Kiritimati']) {
    const output=execFileSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8',env:{...process.env,TZ}}).trim();
    assert.equal(output,reference,TZ);
  }
});

test('SDLT distinguishes sole purchaser, joint ownership and higher-rate spouse tests with HMRC sources',()=>{
  const c=calculatorContent[stamp];
  assert.match(c.limits.join(' '),/If only one spouse or civil partner is purchasing, the other person’s past ownership alone does not disqualify/);
  assert.match(c.limits.join(' '),/ownership of a non-purchasing spouse or civil partner may count, unless the couple is legally or permanently separated/);
  assert.match(c.limits.join(' '),/higher-rates transaction, first-time buyer relief is unavailable/);
  for(const manual of ['sdltm29845','sdltm09820','sdltm29811']) assert.ok(c.sources.some(s=>s.href.endsWith(manual)));
  const sdlt=(price,buyer=1,residence=1,period=1)=>calculate(stamp,{price,buyer,residence,period}).headline;
  assert.deepEqual([sdlt(450000),sdlt(450000,2),sdlt(450000,3)],['£12,500.00','£7,500.00','£35,000.00']);
  assert.equal(sdlt(430000,3,1,8),'£24,400.00');
  assert.equal(sdlt(250019),'£2,500.00');
  assert.equal(sdlt(500001,2),'£15,000.00');
  assert.equal(sitemapLastmods[`/calculators/${stamp}/`],'2026-12-29');
  assert.equal(sitemapLastmods[`/calculators/${date}/`],'2026-12-29');
});

test('favicon.ico is a valid multi-resolution lossless icon matching the existing brand and static declaration',async()=>{
  const ico=readFileSync('public/favicon.ico');
  assert.equal(ico.readUInt16LE(0),0);assert.equal(ico.readUInt16LE(2),1);assert.equal(ico.readUInt16LE(4),4);
  let offset=70;
  for(const [index,size] of [16,32,64,128].entries()) {
    const at=6+index*16;
    assert.equal(ico[at],size);assert.equal(ico[at+1],size);assert.equal(ico.readUInt16LE(at+4),1);assert.equal(ico.readUInt16LE(at+6),32);
    const len=ico.readUInt32LE(at+8);assert.equal(ico.readUInt32LE(at+12),offset);
    const image=ico.subarray(offset,offset+len);assert.equal(image.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const meta=await sharp(image).metadata();assert.equal(meta.width,size);assert.equal(meta.height,size);
    const actual=await sharp(image).raw().toBuffer();const expected=await sharp('public/logo-source.svg').resize(size,size).ensureAlpha().raw().toBuffer();assert.deepEqual(actual,expected);
    offset+=len;
  }
  assert.equal(offset,ico.length);
  if(existsSync('dist/index.html')){
    assert.deepEqual(readFileSync('dist/favicon.ico'),ico);
    const home=readFileSync('dist/index.html','utf8');
    assert.match(home,/<link rel="icon" type="image\/x-icon" sizes="16x16 32x32 64x64 128x128" href="\/favicon.ico">/);
    assert.match(home,/<link rel="icon" type="image\/png" sizes="32x32" href="\/favicon-32.png">/);
    assert.match(home,/<link rel="icon" type="image\/svg\+xml" href="\/favicon.svg">/);
  }
});

const built=[date,stamp].every(slug=>existsSync(`dist/calculators/${slug}/index.html`));
test('mobile Add Days shortcuts use local Today, keep manual signed counts and show correct weekdays; SDLT guidance links work',{timeout:90000,skip:built||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},async()=>{
  assert.ok(built);
  const browser=await launchChrome();
  try {
    const server=await startStaticServer(distFile);
    try {
      const page=await browser.newPage();
      await page.setViewport({width:390,height:844});
      await page.emulateTimezone('Pacific/Kiritimati');
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected');const RealDate=Date; const instant=RealDate.parse('2026-12-29T23:59:00Z');window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[instant]))}static now(){return instant}};});
      await page.goto(`${server.origin}/calculators/${date}/`,{waitUntil:'domcontentloaded'});
      const value=name=>page.$eval(`[name="${name}"]`,el=>el.value);
      const set=(name,value)=>page.$eval(`[name="${name}"]`,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},String(value));
      const result=async(headline,weekday)=>{await page.click('form.calculator button[type="submit"]');await page.waitForFunction(t=>document.querySelector('#result-headline').textContent===t,{},headline);assert.match(await page.$eval('#result-details',el=>el.textContent),new RegExp(`Result weekday: ${weekday}`))};
      assert.equal(await value('startdate'),'2026-01-01');assert.equal(await value('days'),'90');
      await result('1 April 2026','Wednesday');
      await page.click('[data-calendar-today]');assert.equal(await value('startdate'),'2026-12-30');assert.equal(await page.$eval('#result-headline',el=>el.textContent),'Inputs changed');
      await page.click('[data-calendar-days="7"]');assert.equal(await value('days'),'7');
      await result('6 January 2027','Wednesday');
      await page.click('[data-calendar-reverse]');assert.equal(await value('days'),'-7');
      await result('23 December 2026','Wednesday');
      await page.click('[data-calendar-days="-30"]');assert.equal(await value('days'),'-30');
      await result('30 November 2026','Monday');
      await set('startdate','2024-03-01');await set('days',-1);await result('29 February 2024','Thursday');
      await set('days',1.5);assert.equal(await page.$eval('[name="days"]',el=>el.validity.stepMismatch),true);
      await set('days',36501);assert.equal(await page.$eval('[name="days"]',el=>el.validity.rangeOverflow),true);
      await page.emulateTimezone('Pacific/Apia');await set('startdate','2011-12-29');await set('days',1);await result('30 December 2011','Friday');
      await page.goto(`${server.origin}/calculators/${stamp}/?price=430000`,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.querySelector('#result-headline').textContent==='£11,500.00');
      assert.equal(await page.$eval('[name="buyer"]',el=>el.getAttribute('aria-describedby')),'sdlt-buyer-note');
      const hrefs=await page.$$eval('form.calculator a',els=>els.map(e=>e.getAttribute('href')));
      assert.ok(hrefs.includes('/calculators/scotland-lbtt-calculator/'));assert.ok(hrefs.includes('/calculators/wales-land-transaction-tax-calculator/'));
      for(const manual of ['sdltm29845','sdltm09820','sdltm29811']) assert.ok(hrefs.some(h=>h.endsWith(manual)));
      await page.click('summary#sdlt-buyer-note');assert.equal(await page.$eval('.sdlt-decision',el=>el.open),true);
      await page.select('[name="buyer"]','2');await page.click('form.calculator button[type="submit"]');await page.waitForFunction(()=>document.querySelector('#result-headline').textContent==='£6,500.00');
    } finally {await server.close()}
  } finally {await browser.close()}
});
