import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon'
};

export function chromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/usr/local/bin/google-chrome'
  ].filter(Boolean);
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error(`Chrome not found. Set CHROME_PATH. Tried ${candidates.join(', ')}`);
  return found;
}

const ADSENSE_LOADER = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';

// Deterministic vendor fixture. Never transmit test hits to the user's GA property
// or request real ads. The app still has to queue and sanitize the measurement
// fields, allow a single event and stop collection on withdrawal.
const GTAG_FIXTURE = `(() => {
  const layer = window.dataLayer || [];
  const send = (args) => {
    const [command, event, fields = {}] = Array.from(args);
    if (command !== 'event' || event !== 'page_view') return;
    const url = new URL('https://www.google-analytics.com/g/collect');
    url.searchParams.set('en', event);
    if (fields.page_location) url.searchParams.set('dl', fields.page_location);
    if (fields.page_referrer) url.searchParams.set('dr', fields.page_referrer);
    void window.fetch(url.href, { mode: 'no-cors', keepalive: true });
  };
  for (const args of layer) send(args);
  const push = layer.push.bind(layer);
  layer.push = (...args) => { const length = push(...args); for (const item of args) send(item); return length; };
})();`;

async function abortAdsenseLoader(page) {
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.protocol === 'data:' || url.protocol === 'about:') {
      request.continue().catch(() => {});
    } else if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      request.respond({status:200, contentType:'application/javascript', body:GTAG_FIXTURE}).catch(() => {});
    } else if (url.hostname === 'www.google-analytics.com' && url.pathname === '/g/collect') {
      request.respond({status:204, headers:{'Access-Control-Allow-Origin':'*'}}).catch(() => {});
    } else {
      request.abort('blockedbyclient').catch(() => {});
    }
  });
  return page;
}

function interceptPages(target) {
  const native = target.newPage.bind(target);
  target.newPage = async (...args) => abortAdsenseLoader(await native(...args));
}

export async function launchChrome() {
  const browser = await puppeteer.launch({
    executablePath: chromeExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  interceptPages(browser);
  const nativeContext = browser.createBrowserContext.bind(browser);
  browser.createBrowserContext = async (...args) => {
    const context = await nativeContext(...args);
    interceptPages(context);
    return context;
  };
  return browser;
}

function contained(root, candidate) {
  const base = path.resolve(root);
  const file = path.resolve(candidate);
  if (file !== base && !file.startsWith(base + path.sep)) return null;
  return existsSync(file) ? file : null;
}

export function startStaticServer(resolveFile) {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const file = await resolveFile(decodeURIComponent(url.pathname));
      if (!file) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, {
        'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
        'cache-control': 'no-store'
      });
      res.end(body);
    } catch {
      res.writeHead(500);
      res.end('error');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve({
        origin: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((done) => server.close(done))
      });
    });
  });
}

export function fixtureFile(pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  if (rel.startsWith('lib/')) return contained('src/lib', path.join('src/lib', rel.slice('lib/'.length)));
  return contained('fixtures/analytics', path.join('fixtures/analytics', rel));
}

export function distFile(pathname) {
  let rel = pathname.replace(/^\/+/, '');
  if (rel.endsWith('/')) rel += 'index.html';
  let file = contained('dist', path.join('dist', rel));
  if (file) return file;
  file = contained('dist', path.join('dist', `${rel}.html`));
  if (file) return file;
  return contained('dist', path.join('dist', rel, 'index.html'));
}

export function trackRequests(page) {
  const requests = [];
  page.on('request', (request) => {
    requests.push({
      url: request.url(),
      method: request.method(),
      post: request.postData() || '',
      type: request.resourceType()
    });
  });
  return requests;
}

export function isGoogleAnalytics(url) {
  return /google-analytics\.com|analytics\.google\.com|googletagmanager\.com|doubleclick\.net|googleadservices\.com|googlesyndication\.com/i.test(url);
}

export function googleRequests(requests) {
  return requests.filter((entry) => isGoogleAnalytics(entry.url));
}

export function decodedHit(entry) {
  const blob = `${entry.url}\n${entry.post}`;
  try {
    return decodeURIComponent(blob);
  } catch {
    return blob;
  }
}

export function countEvent(requests, name) {
  return googleRequests(requests).filter((entry) => new RegExp(`(?:^|[?&\\n])en=${name}(?:&|\\n|$)`).test(`${entry.url}&${entry.post}`)).length;
}

export function explainHits(requests) {
  return googleRequests(requests).map((entry) => `${entry.type} ${entry.method} ${entry.url.slice(0, 400)}`).join('\n') || '(no Google requests)';
}

export function assertNoSecrets(assert, requests, secrets) {
  for (const entry of googleRequests(requests)) {
    const blob = decodedHit(entry);
    for (const secret of secrets) {
      assert.equal(blob.includes(secret), false, `${secret} leaked in ${entry.url.slice(0, 500)}\n${entry.post.slice(0, 300)}`);
    }
  }
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
