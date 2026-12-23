import assert from 'node:assert/strict';
import test from 'node:test';
import { calculatorContent } from '../src/data/calculator-content.js';

test('England Stamp Duty explains HMRC residence tests without assigning the determination to an employer or lender', () => {
  const page = calculatorContent['england-stamp-duty-calculator'];
  const explanation = page.howItWorks.find((paragraph) => paragraph.includes('183 days'));
  assert.ok(explanation);
  assert.match(explanation, /HMRC.*183 days.*12 months/);
  assert.match(explanation, /Joint buyers/);
  assert.match(explanation, /not the residence test/);
  assert.doesNotMatch(explanation, /the employer|the lender/i);
  assert.ok(page.sources.some(({ href }) =>
    href === 'https://www.gov.uk/guidance/rates-of-stamp-duty-land-tax-for-non-uk-residents#stamp-duty-land-tax-residence-tests'));
  assert.ok(page.relatedLinks.some(({ slug }) => slug === 'uk-mortgage-calculator'));
});
