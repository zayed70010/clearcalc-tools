import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/lib/calculate.js';
import { calculatorContent } from '../src/data/calculator-content.js';
const get = (formula) => calculate('formula-weight-calculator', { formula });

test('preserves neutral formulas and adds mass contributions for hydrates', () => {
  for (const [value, expected] of [
    ['H2O', '18.015'], ['Ca(OH)2', '74.092'], ['NaCl','58.44'], ['CO','28.01'], ['Ag', '107.868'],
    ['CuSO4·5H2O','249.677'], ['CuSO₄·5H₂O','249.677'], ['MgSO4·7H2O','246.466'], 
    ['CuSO4·H2O','177.617'], ['CuSO4·2H2O·3H2O','249.677'],
    ['Ca(NO3)2','164.086'], ['((OH)2)3','102.042']
  ]) assert.equal(get(value).headline, expected + ' g/mol', value);
  const c = get('CuSO4·5H2O');
  assert.match(c.details.join('\n'), /Cu: 1 × 63\.546 = 63\.546 g\/mol \(25\.45%\)/);
  assert.match(c.details.join('\n'), /S: 1 × 32\.06 = 32\.06 g\/mol \(12\.84%\)/);
  assert.match(c.details.join('\n'), /O: 9 × 15\.999 = 143\.991 g\/mol \(57\.67%\)/);
  assert.match(c.details.join('\n'), /H: 10 × 1\.008 = 10\.08 g\/mol \(4\.04%\)/);
  assert.ok(calculatorContent['formula-weight-calculator'].sources?.some(s => s.href.includes('ciaaw.org')));
});

test('rejects unsupported, ambiguous and nonpositive formula syntax', () => {
  for (const invalid of ['', 'Co','h2O','NACl','Ca2+','CuSO4.5H2O','CuSO4·','·H2O','CuSO4··H2O','CuSO4·0H2O','H0','()', 'H()O','Ca(OH)0','(OH', 'OH)', '2H2O','H2 O','H1000001','(H1000000)2','H1000000H','D2O','[NaCl]','H'.repeat(257)]) {
    assert.throws(() => get(invalid), undefined, invalid);
  }
  assert.equal(get('H1000000').headline,'1,008,000 g/mol');
});

test('500 independently expanded positive integer hydrate and group checks', () => {
  for(let i=1;i<=500;i++){
    const ca = (i%7)+1, groups=(i%11)+1, water=(i%13)+1;
    const formula = `Ca${ca}(OH)${groups}·${water}H2O`;
    const milli = 40078*ca + 15999*(groups+water) + 1008*(groups+2*water);
    const expected = new Intl.NumberFormat('en-US',{maximumFractionDigits:3}).format(milli/1000)+' g/mol';
    assert.equal(get(formula).headline, expected, formula);
  }
});

import {existsSync} from 'node:fs';
import {distFile,launchChrome,startStaticServer} from '../scripts/analytics-harness.js';
const built = existsSync('dist/calculators/formula-weight-calculator/index.html');
test('mobile formula input displays hydrate mass and rejects invalid formulas without real external traffic',
  {timeout: 90000,skip:built||process.env.REQUIRE_DIST==='1'?false:'dist is produced by npm run build'},async()=>{
  assert.ok(built);
  const browser=await launchChrome();
  try {
    const server=await startStaticServer(distFile);
    try {
      const page=await browser.newPage();
      await page.setViewport({width:390,height:844});
      await page.evaluateOnNewDocument(()=>{localStorage.setItem('clearcalc-analytics-consent','rejected')});
      await page.goto(server.origin+'/calculators/formula-weight-calculator/',{waitUntil:'domcontentloaded'});
      const set = value => page.$eval('[name="formula"]',(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));},value);
      const expectResult = async (value,headline,detail) => {
        await set(value);
        await page.click('form.calculator button[type="submit"]');
        await page.waitForFunction(t=>document.querySelector('#result-headline').textContent===t,{},headline);
        if(detail) assert.match(await page.$eval('#result-details',el=>el.textContent),detail);
      };
      await expectResult('CuSO₄·5H₂O','249.677 g/mol',/57\.67%/);
      await expectResult('H0','Please check your inputs',/positive integers/);
      await expectResult('Ca(OH)2','74.092 g/mol',/54\.09%/);
      const geometry=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert.ok(geometry[0]<=geometry[1]+1, 'no horizontal overflow');
    } finally {await server.close()}
  } finally {await browser.close()}
});
