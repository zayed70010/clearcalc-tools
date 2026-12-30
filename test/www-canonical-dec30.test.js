import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import worker from '../public/_worker.js';
import { legacyHostRedirect } from '../src/lib/legacy-host-redirect.js';

const apex = 'https://clearcalctools.com';
const www = 'https://www.clearcalctools.com';
const failAssets = { ASSETS: { fetch() { throw new Error('redirect should not fetch assets'); } } };
const cases = ['/', '/calculators/sales-tax-calculator/?ref=qa&n=1%202', '/topics/finance/', '/about', '/privacy/', '/404.html', '/sitemap-index.xml', '/sitemap-0.xml', '//external.example/a?x=3', '/a%2Fb?next=https%3A%2F%2Fexample.com'];
for (const path of cases) {
  test(`document www 301 preserves exact origin, path and query: ${path}`, async () => {
    for (const method of ['GET','HEAD']) {
      for (const host of ['', 'WWW.ClearCalcTools.com:443']) {
        const req = new Request(www + path, { method, headers: host ? { host } : {} });
        for (const result of [legacyHostRedirect(req), await worker.fetch(req, failAssets)]) {
          assert.equal(result.status, 301);
          assert.equal(result.headers.get('location'), apex + new URL(req.url).pathname + new URL(req.url).search);
        }
      }
    }
  });
}

test('all 318 sitemap canonical documents: redirect www aliases without changing canonical paths', async t => {
  if (!existsSync('dist/sitemap-0.xml')) { if (process.env.REQUIRE_DIST === '1') assert.fail('Required build missing'); else return t.skip('Build first'); }
  const xml = readFileSync('dist/sitemap-0.xml','utf8');
  const URLs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  assert.equal(new Set(URLs).size,318);
  for (const url of URLs) {
    assert.equal(new URL(url).origin, apex);
    const from = www + new URL(url).pathname;
    const res = await worker.fetch(new Request(from), failAssets);
    assert.equal(res.status,301);
    assert.equal(res.headers.get('location'),url);
    assert.equal(legacyHostRedirect(new Request(url)), null);
  }
});

test('static resources and non-GET requests remain untouched; cached www pages retain functionality', async () => {
  const env = {ASSETS:{fetch:async()=>new Response('asset',{status:200})}};
  for (const path of ['/ads.txt','/robots.txt','/favicon.svg','/_astro/app.js','/manifest.webmanifest','/.well-known/assetlinks.json']) {
    const req = new Request(www + path);
    assert.equal(legacyHostRedirect(req),null);
    assert.equal((await worker.fetch(req,env)).status,200);
  }
  const req = new Request(www+'/about/',{method:'POST'});
  assert.equal(legacyHostRedirect(req),null);
  assert.equal((await worker.fetch(req,env)).status,200);
});

test('www eligibility remains exactly same-origin, noindex, no-store, private signals honored', async () => {
  for (const [headers, expected] of [[{},'automatic'],[{'Sec-GPC':'1'},'off'],[{DNT:'1'},'off']]) {
    for (const origin of [apex,www]) {
      const req = new Request(origin+'/_ads/eligibility',{headers});
      Object.defineProperty(req,'cf',{value:{country:'US'}});
      assert.equal(legacyHostRedirect(req),null);
      const res = await worker.fetch(req,failAssets);
      assert.equal(res.status,200);
      assert.equal(res.headers.get('x-robots-tag'),'noindex');
      assert.equal(res.headers.get('cache-control'),'private, no-store');
      assert.deepEqual(await res.json(),{mode:expected});
    }
  }
});

test('apex, preview, unrelated and lookalike domains are not redirected', async () => {
  const preview='https://feature.clearcalc-tools.pages.dev';
  for (const origin of [apex,preview,'https://www.clearcalctools.com.evil.example','https://other.example']) {
    const req=new Request(origin+'/calculators/sales-tax-calculator/');
    assert.equal(legacyHostRedirect(req),null);
    const res=await worker.fetch(req,{ASSETS:{fetch:async()=>new Response('asset')}});
    assert.equal(res.status,200);
    assert.equal(res.headers.get('x-robots-tag'), origin===preview ? 'noindex, nofollow' : null);
    if(origin===preview) assert.match(res.headers.get('content-security-policy'),/frame-src 'none'/);
  }
});
