// ClearCalc Pages Advanced Mode. Reconstructed from the public endpoint
// contract, not recovered source. Keep imports out for Dashboard Direct Upload.
const LEGACY = 'clearcalc-tools.pages.dev';
const CANONICAL = 'https://clearcalctools.com';
const ELIGIBILITY = '/_ads/eligibility';
const PREVIEW_CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
  "connect-src 'self'", "frame-src 'none'", "font-src 'self'"
].join('; ');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = (request.headers.get('host') || url.hostname).trim().toLowerCase().replace(/:\d+$/, '');
    // Concatenate with the fixed origin: a double-slash path is still a path.
    if (host === LEGACY) {
      return Response.redirect(CANONICAL + url.pathname + url.search, 301);
    }
    const preview = url.hostname.endsWith('.' + LEGACY) || host.endsWith('.' + LEGACY);

    if (url.pathname === ELIGIBILITY) {
      const isGet = request.method === 'GET';
      const privateSignal = request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1';
      // Do not infer the old regional exemptions from one observed location.
      const mode = isGet && !privateSignal ? 'consent' : 'off';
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
