// Final editorial pass for historically visible pages, retaining tested examples and rate scope.
export function applyDec23IntentContent(content) {
  const sales = content['sales-tax-calculator'];
  sales.title = 'Sales Tax Calculator by State: Plus Tax or Reverse | ClearCalc';
  sales.description = 'Find price plus tax or find the pre-tax amount from a receipt. Use a typed combined rate or 2026 statewide base rates. $100 at 8.25% totals $108.25.';
  sales.intro.splice(0, 4,
    'To add sales tax, multiply the pre-tax price by the rate, round to the nearest cent, and add the tax. $100 at 8.25% is $8.25 tax and $108.25 total; $130 at 7% is $9.10 tax and $139.10 total.',
    'To reverse sales tax, divide the receipt total by 1 plus the rate as a decimal. $108.25 at 8.25% gives $100.00 before tax. A $200 receipt at the same rate gives $184.76 before tax and $15.24 tax. Use the actual combined city/county rate if applicable; the state menu only provides statewide base rates as of 1 July 2026. For VAT or GST use the relevant country calculator.');
  sales.howItWorks.splice(0, 1);
  const stamp = content['england-stamp-duty-calculator'];
  stamp.description = 'Calculate Stamp Duty Land Tax in England and Northern Ireland in 2026. Compare standard, first-time buyer and second home rates, including non-UK residents.';
  const example = stamp.intro.splice(2, 1)[0];
  stamp.intro.unshift(example);
  stamp.intro[3] = 'Use the completion-period menu for previous purchases. Under the 2018 standard rates, the listed prices below £1.5 million have the same main-home SDLT as under the current rates. For an additional dwelling the surcharge was 3 percentage points in 2018 and is 5 points under the default rate card. Scotland and Wales use separate land taxes.';
  stamp.intro[2] = 'Choose standard, eligible first-time buyer or additional dwelling rates. The separate non-UK resident option adds the surcharge where it applies. The default example is a £450,000 main home purchased by a UK resident; select the completion period for historical rates.';
  const mortgage = stamp.relatedLinks.findIndex((link) => link.slug === 'uk-mortgage-calculator');
  const us = stamp.relatedLinks.findIndex((link) => link.slug === 'mortgage-calculator');
  if (mortgage > us && us !== -1) stamp.relatedLinks.splice(us, 0, ...stamp.relatedLinks.splice(mortgage, 1));
  const business = content['us-business-days-calculator'];
  const closure = 'The regular holiday calendar used here does not include one-time closures. Executive Order 14444 closed federal executive departments and agencies on 24 December 2026, with exceptions for offices that needed to remain open. If your office observed that closure, subtract one working day from any result that includes that date.';
  business.intro.push(closure);
  business.examples[0].paragraphs.push('For a covered federal office that observed the separate 24 December executive closure, the regular 250-day estimate becomes 249.');
  business.examples[2].paragraphs.push('For a covered office closed on 24 December, the 6-day regular-calendar estimate becomes 5. Other employers should use their own closure calendar.');
  business.faqs[0].a += ' A covered federal office that observed the separate 24 December closure has 249 working days instead.';
  business.sources = [...(business.sources ?? []), {label:'White House Executive Order 14444 (11 December 2026)',href:'https://www.whitehouse.gov/presidential-actions/2026/12/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on-december-24-2026/',note:'Sections 1 and 2: one-time executive closure and exceptions.'}];
  const georgia = content['georgia-paycheck-calculator'];
  georgia.intro[0] = georgia.intro[0].replace('Searchers asking for a Georgia paycheck or Georgia take-home pay want the cash left', 'Georgia take-home pay is the cash left');
}
