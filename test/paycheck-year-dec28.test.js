import {test} from 'node:test';
import assert from 'node:assert/strict';
import {calculate} from '../src/lib/calculate.js';
import {calculators} from '../src/data/calculators.js';
import {extraCalculatorContent} from '../src/data/extra-calculator-content.js';
import {clusterCalculatorContent} from '../src/data/cluster-calculator-content.js';

const tx = 'texas-paycheck-calculator', wa = 'washington-paycheck-calculator';
const base = {salary:65000,status:1,periods:26,deferral:0,cover:1};
const calc = (slug,options={})=>calculate(slug,{...base,...options});
const detail = (r,label,value)=>assert.ok(r.details.includes(`${label}: ${value}`),JSON.stringify(r.details));

test('TX and WA 2026 remains default and 2027 updated rates are restricted to these two calculators',()=>{
  for(const slug of [tx,wa]) {
    assert.deepEqual(calc(slug),calc(slug,{year:2026}));
    const year = calculators.find(x=>x.slug===slug).fields.find(x=>x[0]==='year');
    assert.deepEqual(year,['year','Tax year','select','2026','',[['2026','2026'],['2027','2027']]]);
    assert.throws(()=>calc(slug,{year:2028}),/tax year/);
    assert.throws(()=>calc(slug,{year:'invalid'}),/tax year/);
  }
  assert.deepEqual(calc('florida-paycheck-calculator'),calc('florida-paycheck-calculator',{year:2027}));
  assert.deepEqual(calc('california-paycheck-calculator'),calc('california-paycheck-calculator',{year:2027}));
});

test('2027 TX and WA low-wage federal and premium fixture',()=>{
  for(const [slug,net,head] of [[tx,'$54,475.50','$2,095.21 / two weeks'],[wa,'$53,547.04','$2,059.50 / two weeks']]){
    const r=calc(slug,{year:2027});
    detail(r,'Federal income tax','$5,552.00'); detail(r,'Social Security','$4,030.00');
    detail(r,'Medicare','$942.50'); detail(r,'Additional Medicare Tax','$0.00');
    detail(r,'Annual take-home',net); detail(r,'Standard deduction applied','$16,600.00');
    assert.equal(r.headline,head);
  }
  const r=calc(wa,{year:2027});detail(r,'Paid Leave employee premium','$551.46');detail(r,'WA Cares','$377.00');
});

test('high-wage 2027 fixture separates capped Social Security/Paid Leave, uncapped WA Cares and fixed Additional Medicare threshold',()=>{
 for(const [slug,net,head] of [[tx,'$156,167.40','$6,006.44 / two weeks'],[wa,'$153,317.93','$5,896.84 / two weeks']]){
  const r=calc(slug,{year:2027,salary:210000});
  detail(r,'Federal income tax','$38,775.00'); detail(r,'Social Security','$11,922.60');
  detail(r,'Medicare','$3,045.00'); detail(r,'Additional Medicare Tax','$90.00');detail(r,'Annual take-home',net);assert.equal(r.headline,head);
 }
 const r=calc(wa,{year:2027,salary:210000});detail(r,'Paid Leave employee premium','$1,631.47');detail(r,'WA Cares','$1,218.00');
 assert.equal(calc(tx,{year:2026,salary:210000}).headline,'$6,011.23 / two weeks');
 assert.equal(calc(wa,{year:2026,salary:210000}).headline,'$5,907.11 / two weeks');
 detail(calc(tx,{year:2027,salary:200000}),'Additional Medicare Tax','$0.00');
 detail(calc(tx,{year:2027,salary:200100}),'Additional Medicare Tax','$0.90');
});

test('Washington all four cash deduction choices preserve existing keys, and new Paid Leave-only works in both years',()=>{
 const values=calculators.find(x=>x.slug===wa).fields.find(x=>x[0]==='cover')[5];
 assert.deepEqual(values,[['1','Paid Leave and WA Cares'],['2','WA Cares only'],['3','Neither premium withheld'],['4','Paid Leave only']]);
 for (const [cover,paid,cares,net,head] of [
  [1,'$1,631.47','$1,218.00','$153,317.93','$5,896.84 / two weeks'],
  [2,'$0.00','$1,218.00','$154,949.40','$5,959.59 / two weeks'],
  [3,'$0.00','$0.00','$156,167.40','$6,006.44 / two weeks'],
  [4,'$1,631.47','$0.00','$154,535.93','$5,943.69 / two weeks']]){
   const r=calc(wa,{year:2027,salary:210000,cover});detail(r,'Paid Leave employee premium',paid);detail(r,'WA Cares',cares);detail(r,'Annual take-home',net);assert.equal(r.headline,head);
 }
 const r=calc(wa,{year:2026,cover:4});detail(r,'Paid Leave employee premium','$524.65');detail(r,'WA Cares','$0.00');
 detail(calc(wa,{year:2026,cover:3}),'Annual take-home','$54,407.50');
 detail(calc(wa,{year:2026,cover:2}),'Annual take-home','$54,030.50');
});

test('2027 joint brackets and regular traditional 401(k) caps do not reduce FICA or WA premiums',()=>{
 const joint=calc(tx,{year:2027,salary:120000,status:2,periods:12});
 detail(joint,'Federal income tax','$9,904.00'); detail(joint,'Standard deduction applied','$33,200.00');
 for(const slug of [tx,wa]) for(const [year,limit] of [[2026,'$24,500.00'],[2027,'$25,500.00']]) {
  const r=calc(slug,{year,deferral:30000});detail(r,'401(k) deferred',limit);detail(r,'Social Security','$4,030.00');detail(r,'Medicare','$942.50');
  assert.match(r.details.at(-1),new RegExp(String(year)));
  if(slug===wa){detail(r,'Paid Leave employee premium',year===2026?'$524.65':'$551.46');detail(r,'WA Cares','$377.00');}
 }
});

test('TX and WA page copy distinguishes annual averages, Roth deductions, and employee premium exemptions',()=>{
 const txCopy=JSON.stringify(extraCalculatorContent[tx]),waCopy=JSON.stringify(clusterCalculatorContent[wa]);
 for(const s of [txCopy,waCopy]){assert.match(s,/2026 and 2027/);assert.match(s,/Entering Roth as zero omits its cash deduction/);assert.match(s,/actual pay stubs/);assert.match(s,/2026-48_irb/);}
 assert.match(waCopy,/approved WA Cares exemption with Paid Leave withheld, choose “Paid Leave only./);
 assert.match(waCopy,/employer-paid employee premiums can be federal taxable wages/);
 assert.doesNotMatch(waCopy,/“Employer pays both”/);
});

import {existsSync} from 'node:fs';
import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';
const builtPaycheckPages=[tx,wa].every(slug=>existsSync(`dist/calculators/${slug}/index.html`));
test('built mobile paycheck forms switch years and employee premium choices without real vendor requests', {timeout:60000,skip:builtPaycheckPages||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},async()=>{
 assert.ok(builtPaycheckPages);
 const browser=await launchChrome();
 try {
  const server=await startStaticServer(distFile);
  try {
   const page=await browser.newPage();
   await page.setViewport({width:390,height:844});
   await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
   const yr='select[name="year"]',cover='select[name="cover"]',button='form.calculator button[type="submit"]';
   const expect=async(value)=>{await page.click(button);await page.waitForFunction(text=>document.querySelector('#result-headline').textContent===text,{},value)};
   await page.goto(`${server.origin}/calculators/${tx}/`,{waitUntil:'domcontentloaded'});
   assert.equal(await page.$eval(yr,el=>el.value),'2026');
   await expect('$2,092.60 / two weeks');
   await page.select(yr,'2027');await expect('$2,095.21 / two weeks');
   await page.select(yr,'2026');await expect('$2,092.60 / two weeks');
   await page.goto(`${server.origin}/calculators/${wa}/`,{waitUntil:'domcontentloaded'});
   assert.equal(await page.$eval(yr,el=>el.value),'2026');
   assert.equal(await page.$eval(cover,el=>el.value),'1');
   await expect('$2,057.92 / two weeks');
   await page.select(yr,'2027');await expect('$2,059.50 / two weeks');
   for(const [key,value] of [['2','$2,080.71 / two weeks'],['3','$2,095.21 / two weeks'],['4','$2,074.00 / two weeks']]) {await page.select(cover,key);await expect(value)}
   assert.match(await page.$eval('#result-details',el=>el.textContent),/Paid Leave employee premium: \$551\.46/);
   assert.match(await page.$eval('#result-details',el=>el.textContent),/WA Cares: \$0\.00/);
  }finally{await server.close()}
 }finally{await browser.close()}
});
