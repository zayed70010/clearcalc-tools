// Keep concise, complete introductory sentences near the controls; move only
// long examples/details below the calculator. Preserve the exact full description
// for the meta tags and make every word visible in the ordinary page content.
export function splitCalculatorDescription(description) {
  if (description.length <= 165) return {lead: description, continuation: ''};
  const first = new Intl.Segmenter('en', {granularity: 'sentence'}).segment(description).containing(0)?.segment.trimEnd() || '';
  // ICU may keep a following numeric/currency example in the same segment.
  // In that case prefer a complete sentence ending before the example.
  const exampleBoundary = description.match(/^(.+?[.!?])\s+(?=[0-9$£€¥])/u)?.[1] || '';
  const lead = [first, exampleBoundary].filter(x => x.length > 10 && x.length <= 165).sort((a,b)=>a.length-b.length)[0] || '';
  return {lead, continuation: description.slice(lead.length).trimStart()};
}
