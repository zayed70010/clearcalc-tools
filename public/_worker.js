// ClearCalc Pages Advanced Mode. Reconstructed from the public endpoint
// contract, not recovered source. Keep imports out for Dashboard Direct Upload.
const LEGACY = 'clearcalc-tools.pages.dev';
const CANONICAL = 'https://clearcalctools.com';
const WWW = 'www.clearcalctools.com';
const ELIGIBILITY = '/_ads/eligibility';
// Country decisions observed directly at the existing production endpoint on 24 Dec 2026.
// Unverified/missing geolocation remains consent-first; no geographic blocking.
const AUTOMATIC_COUNTRIES = new Set('AD AE AL AM AO AR AU AZ BA BD BF BH BJ BO BY CG CL CN CO CR CW EC EG FO GE GH GT GU HK ID IL IM IN IR JP KE KG KH KN KR KW KZ LA LB LK MA MK MM MO MV MX MY NA NC NG NP NZ OM PA PE PF PH PK PY QA RE RS RU SA SB SC SG SL SY TH TJ TN TR TT TW UA UG US UY VE VN XK ZA'.split(' '));
const PREVIEW_CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "connect-src 'self'", "frame-src 'none'", "font-src 'self'"
].join('; ');

// Redirect document aliases, not legacy cached subresources or the private
// same-origin eligibility endpoint. No changes to canonical URLs or ad mode.
function wwwDocumentPath(pathname) {
  if (/^\/(?:_ads|_astro|\.well-known)(?:\/|$)/.test(pathname)) return false;
  return !/\.[^/]+$/.test(pathname) || /\.html$/i.test(pathname) || /^\/sitemap(?:-index|-\d+)?\.xml$/.test(pathname);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = (request.headers.get('host') || url.hostname).trim().toLowerCase().replace(/:\d+$/, '');
    // Concatenate with the fixed origin: a double-slash path is still a path.
    if (host === LEGACY || (host === WWW && ['GET', 'HEAD'].includes(request.method) && wwwDocumentPath(url.pathname))) {
      return Response.redirect(CANONICAL + url.pathname + url.search, 301);
    }
    const preview = url.hostname.endsWith('.' + LEGACY) || host.endsWith('.' + LEGACY);

    if (url.pathname === ELIGIBILITY) {
      const isGet = request.method === 'GET';
      const privateSignal = request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1';
      // Cloudflare-provided country is trusted; a client-supplied header is not.
      const country = request.cf?.country;
      const mode = !isGet || privateSignal ? 'off' : AUTOMATIC_COUNTRIES.has(country) ? 'automatic' : 'consent';
      return new Response(request.method === 'HEAD' ? null : JSON.stringify({mode}), {
        status: isGet ? 200 : 405,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
          'X-Robots-Tag': preview ? 'noindex, nofollow' : 'noindex',
          ...(isGet ? {} : {Allow: 'GET'})
        }
      });
    }
    const asset = await env.ASSETS.fetch(request);
    if (!preview) return asset;
    const isolated = new Response(asset.body, asset);
    isolated.headers.set('X-Robots-Tag', 'noindex, nofollow');
    isolated.headers.set('Content-Security-Policy', PREVIEW_CSP);
    return isolated;
  }
};
