import test from 'node:test';
import assert from 'node:assert/strict';
import { calculators } from '../src/data/calculators.js';
import { calculatorContent } from '../src/data/calculator-content.js';
import { clusters, clusterFor } from '../src/data/clusters.js';
import { taxHubGroups } from '../src/data/tax-hub-groups.js';
test('every calculator has a real hub for breadcrumb navigation', () => {
  for (const item of calculators) {
    const cluster = clusterFor(item.slug);
    assert.ok(cluster?.members.includes(item.slug), item.slug);
  }
});
test('tax hub country grouping preserves every link exactly once', () => {
  const hub = clusters.find(x=>x.id==='uk-canada-australia-tax');
  const groups = taxHubGroups(hub.members.map(slug=>({slug})));
  assert.deepEqual(groups.map(g=>g.title), ['United Kingdom','Canada','Australia','United States']);
  assert.deepEqual(groups.flatMap(g=>g.items.map(x=>x.slug)).sort(), [...hub.members].sort());
  assert.equal(groups[3].items.every(x=>x.slug.startsWith('us-')),true);
});
test('intent copy retains worked examples and scope', () => {
  const sale = calculatorContent['sales-tax-calculator'];
  assert.match(sale.description,/\$108.25/);
  assert.match(sale.intro.join(' '),/combined city\/county rate/);
  assert.match(sale.intro.join(' '),/\$184.76/);
  const stamp = calculatorContent['england-stamp-duty-calculator'];
  assert.match(stamp.intro[0],/£270,000.*£3,500.*£0.*£17,000/);
  assert.doesNotMatch(stamp.intro.join(' '),/Search Console/);
  const related = stamp.relatedLinks.map(x=>x.slug);
  assert.ok(related.indexOf('uk-mortgage-calculator')<related.indexOf('mortgage-calculator'));
});
