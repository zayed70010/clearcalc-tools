import { LEGACY_PAGES_HOST, SITE_ORIGIN } from '../data/site.js';

const WWW_HOST = 'www.clearcalctools.com';

export function legacyHostname(hostHeader) {
  return String(hostHeader || '').trim().toLowerCase().replace(/:\d+$/, '');
}

// Keep this predicate synchronized with the standalone Direct Upload worker.
function wwwDocumentPath(pathname) {
  if (/^\/(?:_ads|_astro|\.well-known)(?:\/|$)/.test(pathname)) return false;
  return !/\.[^/]+$/.test(pathname) || /\.html$/i.test(pathname) || /^\/sitemap(?:-index|-\d+)?\.xml$/.test(pathname);
}

export function legacyHostRedirect(request) {
  const url = new URL(request.url);
  const host = legacyHostname(request.headers.get('host') || url.hostname);
  if (host !== LEGACY_PAGES_HOST && !(host === WWW_HOST && ['GET', 'HEAD'].includes(request.method) && wwwDocumentPath(url.pathname))) return null;
  // Fixed origin concatenation avoids a network-path open redirect (//host).
  return Response.redirect(SITE_ORIGIN + url.pathname + url.search, 301);
}
