import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { distFile, launchChrome, startStaticServer } from '../scripts/analytics-harness.js';

const pagePath = '/calculators/sales-tax-calculator/';
const distReady = existsSync(`dist${pagePath}index.html`);

test('the built Sales Tax calculator uses the selected state without a typed rate', {
  timeout: 60000,
  skip: distReady || process.env.REQUIRE_DIST === '1' ? false : 'dist is produced by npm run build'
}, async () => {
  assert.ok(distReady);
  const browser = await launchChrome();
  try {
    const server = await startStaticServer(distFile);
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 390, height: 844 });
      await page.evaluateOnNewDocument(() => localStorage.setItem('clearcalc-analytics-consent', 'rejected'));
      await page.goto(`${server.origin}${pagePath}`, { waitUntil: 'domcontentloaded' });
      const amount = 'input[name="amount"]';
      const rate = 'input[name="rate"]';
      const preset = 'select[name="preset"]';
      const button = 'form.calculator button[type="submit"]';
      const set = (selector, value) => page.$eval(selector, (element, val) => {
        element.value = val;
        element.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
      const headline = () => page.$eval('#result-headline', el => el.textContent);
      const expectResult = (expected) => page.waitForFunction(
        (text) => document.querySelector('#result-headline').textContent === text, {}, expected
      );

      await page.click(button);
      await expectResult('$108.25 total');
      await set(amount, '200');
      await set(rate, '');
      assert.equal(await headline(), 'Inputs changed');

      await page.select(preset, 'NJ');
      assert.deepEqual(await page.$eval(rate, el => [el.disabled, el.required]), [true, false]);
      await page.click(button);
      await expectResult('$213.25 total');
      assert.match(await page.$eval('#result-details', el => el.textContent), /Sales tax: \$13\.25/);

      await page.select(preset, 'custom');
      assert.equal(await headline(), 'Inputs changed');
      assert.deepEqual(await page.$eval(rate, el => [el.disabled, el.required, el.validity.valueMissing]), [false, true, true]);
      await page.click(button);
      assert.equal(await headline(), 'Inputs changed');

      await page.select('select[name="mode"]', '2');
      await set(amount, '108.25');
      await set(rate, '8.25');
      await page.click(button);
      await expectResult('$100.00 before tax');
    } finally {
      await server.close();
    }
  } finally {
    await browser.close();
  }
});
