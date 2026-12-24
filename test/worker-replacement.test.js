import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../public/_worker.js';
import { readFileSync } from 'node:fs';
const live = 'https://clearcalctools.com';
const preview = 'https://worker-replacement-dec23.clearcalc-tools.pages.dev';
const legacy = 'https://clearcalc-tools.pages.dev';
const api = '/_ads/eligibility';
const env = {ASSETS: {fetch: async () => { throw Error('Unexpected asset call'); }}};

for (const [label, headers, expected] of [
  ['normal', {}, 'consent'],
  ['GPC', {'Sec-GPC':'1'}, 'off'],
  ['DNT', {'DNT':'1'}, 'off'],
  ['both signals', {'Sec-GPC':'1','DNT':'1'}, 'off'],
  ['no opt-out signal', {'DNT':'0','Sec-GPC':'0'}, 'consent'],
  ['untrusted fake geography', {'CF-IPCountry':'US'}, 'consent'],
]) {
  test('ad eligibility: ' + label, async () => {
    const r = await worker.fetch(new Request(live + api + '?x=1', {headers}),env);
    assert.equal(r.status,200);
    assert.deepEqual(await r.json(),{mode:expected});
    assert.equal(r.headers.get('cache-control'),'private, no-store');
    assert.equal(r.headers.get('x-robots-tag'),'noindex');
  });
}
for (const method of ['HEAD','OPTIONS','POST']) {
  test('eligibility rejects '+method, async () => {
    const r = await worker.fetch(new Request(live+api,{method}),env);
    assert.equal(r.status,405);
    assert.equal(r.headers.get('Allow'),'GET');
    assert.equal(await r.text(), method === 'HEAD' ? '' : '{"mode":"off"}');
  });
}
test('legacy redirect preserves path/query and cannot point to another host',async () => {
  for (const path of ['/calculators/bmi-calculator/?x=1','//example.org/a?x=1']) {
    const r=await worker.fetch(new Request(legacy+path),env);
    assert.equal(r.status,301);
    assert.equal(r.headers.get('location'),live+path);
  }
});
for (const [path,status] of [['/',200],['/sitemap-index.xml',200],['/privacy-policy/',200],['/ads.txt',200],[api+'/',404],['/missing',404]]) {
  test('asset delegation and preview isolation: '+path,async () => {
    for(const origin of [live, preview, 'https://www.clearcalctools.com']) {
      const req = new Request(origin+path);
      const old = new Response('asset',{status,headers:{'x-existing':'present'}});
      const r=await worker.fetch(req,{ASSETS:{fetch:async (request)=>{
        assert.equal(request,req);
        return old;
      }}});
      assert.equal(r.status,status);
      assert.equal(r.headers.get('x-existing'),'present');
      assert.equal(r.headers.get('x-robots-tag'), origin===preview ? 'noindex, nofollow' : null);
      if(origin===preview) assert.match(r.headers.get('content-security-policy'),/frame-src 'none'/);
      else assert.equal(r,old);
    }
  });
}
test('preview API is never indexable',async () => {
  const r=await worker.fetch(new Request(preview+api),env);
  assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
  assert.deepEqual(await r.json(),{mode:'consent'});
});

test('matches 122 country modes independently observed from production', async () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/dec24-observed-ad-modes.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(cases).length, 122);
  for (const [country, mode] of Object.entries(cases)) {
    const req = new Request(live + api);
    Object.defineProperty(req, 'cf', { value: { country } });
    const res = await worker.fetch(req, env);
    assert.deepEqual(await res.json(), { mode }, country);
  }
  for (const country of ['US', 'SA', 'DE', 'GB']) {
    for (const headers of [{ 'Sec-GPC':'1' }, { DNT:'1' }]) {
      const req = new Request(live + api, { headers });
      Object.defineProperty(req, 'cf', { value: { country } });
      assert.deepEqual(await (await worker.fetch(req, env)).json(), { mode:'off' }, country);
    }
  }
  for (const country of ['XX','T1',undefined]) {
    const req = new Request(live + api, { headers:{ 'CF-IPCountry':'US' } });
    Object.defineProperty(req, 'cf', { value:{ country } });
    assert.deepEqual(await (await worker.fetch(req, env)).json(), { mode:'consent' });
  }
});
