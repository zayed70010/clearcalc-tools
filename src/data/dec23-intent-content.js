// Final editorial pass for historically visible pages, retaining tested examples and rate scope.
export function applyDec23IntentContent(content) {
  const sales = content['sales-tax-calculator'];
  sales.title = 'Sales Tax Calculator by State: Plus Tax or Reverse | ClearCalc';
  sales.description = 'Add sales tax, reverse a receipt total, or find the observed tax rate from before-tax and total amounts. $100 at 8.25% totals $108.25. Includes 2026 statewide rates.';
  sales.intro.splice(0, 4,
    '6% sales tax on $10 is $0.60, making the total $10.60. To add sales tax, multiply the pre-tax price by the rate, round to the nearest cent, and add the tax. $100 at 8.25% is $8.25 tax and $108.25 total; $130 at 7% is $9.10 tax and $139.10 total.',
    'To reverse sales tax, divide the receipt total by 1 plus the rate as a decimal. $108.25 at 8.25% gives $100.00 before tax. A $200 receipt at the same rate gives $184.76 before tax and $15.24 tax. Not every receipt can be reconstructed by applying one rate to a whole-cent subtotal: $108.32 at 8.25% yields an estimated $100.06 base and $8.26 residual tax, but adding 8.25% to that base gives $108.31 after rounding. The calculator flags this gap; item rounding, different tax treatments, or non-tax fees can affect the real receipt. Use the actual combined city/county rate if applicable; the state menu only provides statewide base rates as of 1 July 2026. For VAT or GST use the relevant country calculator.');
  sales.howItWorks.splice(0, 1);
  sales.intro.splice(2, 0, 'If you know both the taxable subtotal and the total including sales tax, choose Find the rate from a receipt. For example, $70.00 before tax and $74.55 with tax gives $4.55 of tax and an observed rate of 6.50%. The state menu and typed rate are not used in that mode. A total that includes a tip, fee, discount adjustment, or exempt goods cannot reliably reveal the local legal rate.');
  sales.steps[0] = 'Choose a price before tax to add tax, a total that already includes tax to remove it, or Find the rate from a receipt when you have both amounts. The sample is $100 before tax.';
  sales.steps[1] += ' For Find the rate, enter both the taxable subtotal and the tax-inclusive total; the state and rate fields disappear.';
  sales.steps[2] += ' Finding the rate calculates (total − taxable subtotal) ÷ taxable subtotal × 100 and shows the tax paid.';
  sales.steps[3] += ' In the receipt-rate mode the result is an observed percentage after cent rounding, not a local rate lookup.';
  sales.formula += '\nObserved tax rate = (tax-inclusive total − pre-tax price) ÷ pre-tax price × 100';
  sales.faqs.push({q:'How do I find the sales tax percentage from a receipt?',a:'Subtract the taxable subtotal from the total including tax, divide by the taxable subtotal, then multiply by 100. $74.55 minus $70 is $4.55; $4.55 divided by $70 times 100 is 6.50%. This calculator accepts a positive pre-tax price and a total at least that large. Rounding or non-tax charges can make the observed rate differ from the legal rate.'});

  const stamp = content['england-stamp-duty-calculator'];
  stamp.description = 'Calculate Stamp Duty Land Tax in England and Northern Ireland in 2026. Compare standard, first-time buyer and second home rates, including non-UK residents.';
  const example = stamp.intro.splice(2, 1)[0];
  stamp.intro.unshift(example);
  stamp.intro[3] = 'Use the completion-period menu for previous purchases. Under the 2018 standard rates, the listed prices below £1.5 million have the same main-home SDLT as under the current rates. For an additional dwelling the surcharge was 3 percentage points in 2018 and is 5 points under the default rate card. Scotland and Wales use separate land taxes.';
  stamp.intro[2] = 'Choose standard, eligible first-time buyer or additional dwelling rates. The separate non-UK resident option adds the surcharge where it applies. The default example uses standard rates on a £450,000 purchase by a UK resident. If you still own your previous main home at the end of completion day, higher rates usually apply upfront. You may qualify to reclaim the extra tax after selling the old home within three years, subject to HMRC’s rules. This calculator does not determine eligibility.';
  const mortgage = stamp.relatedLinks.findIndex((link) => link.slug === 'uk-mortgage-calculator');
  const us = stamp.relatedLinks.findIndex((link) => link.slug === 'mortgage-calculator');
  if (mortgage > us && us !== -1) stamp.relatedLinks.splice(us, 0, ...stamp.relatedLinks.splice(mortgage, 1));
  const business = content['us-business-days-calculator'];
  // The 2027 calendar has 12 observed dates, including New Year's Day 2028.
  business.title = 'US Business Days Calculator (2026 & 2027) | ClearCalc';
  business.description = 'Count weekdays between dates, excluding observed US federal holidays if needed. 2026 has 250 regular business days; 2027 has 249.';
  business.intro.unshift('Planning a schedule for 2027? Enter 1 January through 31 December 2027. The year has 261 weekdays and 12 observed federal holiday dates, giving 249 business days. The extra observed date is Friday 31 December 2027 for New Year’s Day 2028, which falls on Saturday. Choose “Count every weekday” for 261. The regular 2026 count remains 250.');
  business.examples.unshift({
    title: '2027 business days and year-end holidays',
    paragraphs: [
      'The calendar dates include both ends. With regular observed holidays excluded, the 2027 total is 249 business days (365 calendar dates, 104 weekend days, 261 weekdays, 12 holidays). The official 2027 holiday calendar lists eleven named holidays; the 2028 calendar contributes an observed New Year’s Day on 31 December 2027.',
      'From Thursday 30 December through Friday 31 December 2027, there is one business day when federal holidays are excluded and two weekdays when they are counted. The period 24 December 2027 alone is also zero business days because Christmas falls on Saturday 25 December. These are standard Monday-to-Friday federal dates, not a prediction about future one-time agency closures.'
    ]
  });
  business.faqs.unshift({q:'How many US business days are in 2027?', a:'249 on the regular Monday-to-Friday federal calendar: 261 weekdays minus 12 observed dates, including the 2028 New Year holiday observed on Friday 31 December 2027. With holidays counted, there are 261 weekdays.'});
  business.sources = [...(business.sources ?? []), {label:'U.S. Office of Personnel Management federal holidays (2027 and 2028 schedules)',href:'https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/',note:'Official observed dates, including the preceding Friday for a Saturday holiday.'}];
  const closure = 'The regular holiday calendar used here does not include one-time closures. Executive Order 14444 closed federal executive departments and agencies on 24 December 2026, with exceptions for offices that needed to remain open. If your office observed that closure, subtract one working day from any result that includes that date.';
  business.intro.push(closure);
  business.examples[1].paragraphs.push('For a covered federal office that observed the separate 24 December executive closure, the regular 250-day estimate becomes 249.');
  business.examples[3].paragraphs.push('For a covered office closed on 24 December, the 6-day regular-calendar estimate becomes 5. Other employers should use their own closure calendar.');
  business.faqs[1].a += ' A covered federal office that observed the separate 24 December closure has 249 working days instead.';
  business.sources = [...(business.sources ?? []), {label:'White House Executive Order 14444 (11 December 2026)',href:'https://www.whitehouse.gov/presidential-actions/2026/12/providing-for-the-closing-of-executive-departments-and-agencies-of-the-federal-government-on-december-24-2026/',note:'Sections 1 and 2: one-time executive closure and exceptions.'}];
  business.examples[2].paragraphs[1] = '23 November through 27 November 2026 has four business days on the federal calendar. Thanksgiving is Thursday 26 November; Friday 27 November is counted. Subtract one from the total if your employer also closes on Friday.';
  business.faqs.find(faq => faq.q === 'Are state holidays or the Friday after Thanksgiving removed?').a = 'No. The regular federal dates are removed when selected. Subtract any additional qualifying weekday closures yourself, without subtracting a closure already removed by the calculator.';
  const georgia = content['georgia-paycheck-calculator'];
  georgia.intro[0] = georgia.intro[0].replace('Searchers asking for a Georgia paycheck or Georgia take-home pay want the cash left', 'Georgia take-home pay is the cash left');
  // Dec 24: remove repeated result prose and give readers a usable comparison.
  const apy = content['apy-calculator'];
  apy.howItWorks[2] = 'Compare advertised yields on the same starting balance and term, using the same assumptions about deposits, fees and rate changes. A 5% nominal rate compounded monthly yields 5.1162% APY, while a 5.10% rate compounded annually yields 5.1000% APY. On $1,000 held for one year, the monthly option earns $51.16 and the annual option earns $51.00: a difference of $0.16 before fees or tax. Even a small fee may reverse the comparison.';
  apy.formulaNotes[1] = 'Enter 5 for 5%, not 0.05 (which represents 0.05%). A zero nominal rate produces zero APY for every frequency. The calculator accepts rates up to 100%; it does not guess whether a number was meant to be a percentage or a decimal.';
  apy.examples[0].paragraphs = ['Twelve compounding periods turn a 5% nominal rate into a 5.1162% APY. Multiply $1,000 by the full yield to get $51.16 of interest and a $1,051.16 final balance.'];
  apy.examples[1].paragraphs = ['With one compounding period, the 5% nominal rate equals 5.0000% APY. A $1,000 balance becomes $1,050.00. The monthly option in the preceding example returns $1.16 more.'];
  apy.examples[2].paragraphs = ['Continuous compounding uses e^0.05 − 1, giving 5.1271% APY and a balance of $1,051.27 at one year. This is a mathematical limit, not a product a bank must offer.'];
  const rent = content['rent-affordability-calculator'];
  rent.examples[0].paragraphs[1] = 'There is no gap at the exact guideline. Raising rent by $1 puts the household $1 over it; lowering gross income by $1 reduces the guideline by $0.30. If utilities cost $150 extra, enter $1,950 as the total monthly housing cost against the same $6,000 income: that is 32.50%, or $150 over the guideline. The comparison helps you budget before signing a lease; it cannot tell you what a landlord will approve.';

}
