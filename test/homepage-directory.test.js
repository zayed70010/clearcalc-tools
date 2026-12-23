import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { calculators } from '../src/data/calculators.js';
import { clusters } from '../src/data/clusters.js';

const distReady = existsSync('dist/index.html');
const links = (html) => Array.from(html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g), (match) => match[1]);
const calculatorPath = (slug) => `/calculators/${slug}/`;
const topicPath = (id) => `/topics/${id}/`;

test('the built homepage exposes every calculator via one linked topic directory', {
  skip: distReady || process.env.REQUIRE_DIST === '1' ? false : 'dist is produced by npm run build'
}, () => {
  const home = readFileSync('dist/index.html', 'utf8');
  assert.match(home, /<title>Free Online Calculators \| ClearCalc Tools<\/title>/);
  assert.match(home, /<link rel="canonical" href="https:\/\/clearcalctools\.com\/">/);
  assert.match(home, /id="calculators"/);
  assert.ok(home.length < 60_000, 'Homepage should not include the full library');
  const homepageLinks = links(home);
  assert.ok(homepageLinks.includes('#calculators'));
  const featured = homepageLinks.filter((url) => url.startsWith('/calculators/'));
  assert.equal(featured.length, 8);
  assert.equal(new Set(featured).size, featured.length);
  const topicLinks = homepageLinks.filter((url) => url.startsWith('/topics/'));
  assert.deepEqual(new Set(topicLinks), new Set(clusters.map(({ id }) => topicPath(id))));
  assert.equal(topicLinks.length, clusters.length);

  const reachable = new Set(featured);
  for (const cluster of clusters) {
    const topic = readFileSync(`dist${topicPath(cluster.id)}index.html`, 'utf8');
    const toolLinks = links(topic).filter((url) => url.startsWith('/calculators/'));
    assert.deepEqual(new Set(toolLinks), new Set(cluster.members.map(calculatorPath)), cluster.id);
    for (const url of toolLinks) reachable.add(url);
  }
  assert.deepEqual(reachable, new Set(calculators.map(({ slug }) => calculatorPath(slug))));
  for (const url of reachable) assert.ok(existsSync(`dist${url}index.html`), url);

  const jsonLd = home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/);
  assert.ok(jsonLd);
  const list = JSON.parse(jsonLd[1])['@graph'].find((node) => node['@type'] === 'ItemList');
  assert.deepEqual(list.itemListElement.map(({ url }) => new URL(url).pathname), featured);
});
