import { handler as participant } from '../netlify/functions/role-studio';
import { handler as administrator } from '../netlify/functions/admin-role-studio';
import { pruneStudioUploads, studioDb } from '../netlify/shared/role-studio-service';
import { handlerResponse, requestEvent, RequestLimitError } from './adapter';
import { assetRangeResponse } from './asset-response';

interface StudioEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}
const endpoints = new Map([
  ['/.netlify/functions/role-studio', participant],
  ['/.netlify/functions/admin-role-studio', administrator],
]);
const pagePaths = new Set(['/role-studio', '/role-studio/', '/admin/role-studio', '/admin/role-studio/']);
const contentPolicy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:", "img-src 'self' data: blob: https://*.supabase.co",
  "media-src 'self' blob: data: https://*.supabase.co", "connect-src 'self' https://*.supabase.co",
  "worker-src 'self' blob:", "frame-src 'none'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'",
].join('; ');

function protect(response: Response, camera: boolean, immutable = false) {
  const headers = new Headers(response.headers);
  headers.set('Content-Security-Policy', contentPolicy);
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  headers.set('Cache-Control', immutable && response.ok ? 'public, max-age=31536000, immutable' : 'no-store');
  headers.set('Permissions-Policy', camera ? 'camera=(self), microphone=(self), geolocation=()' : 'camera=(), microphone=(), geolocation=()');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  return new Response(response.body, { status: response.status, headers });
}

export default {
  async fetch(request: Request, env: StudioEnv): Promise<Response> {
    const url = new URL(request.url);
    const handler = endpoints.get(url.pathname);
    if (handler) {
      try {
        const event = await requestEvent(request);
        const result = await handler(event, {} as never, () => {});
        if (result) return protect(handlerResponse(result, request.method), false);
      } catch (error) {
        if (error instanceof RequestLimitError) return protect(Response.json({ error: 'Request is too large.' }, { status: 413 }), false);
        console.error('Role Studio request failed');
      }
      return protect(Response.json({ error: 'Role Studio is temporarily unavailable.' }, { status: 503 }), false);
    }
    const asset = url.pathname.startsWith('/role-studio/assets/');
    if (!asset && !pagePaths.has(url.pathname)) return protect(new Response(null, { status: 404 }), false);
    if (request.method !== 'GET' && request.method !== 'HEAD') return protect(new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } }), false);
    const file = new URL(asset ? url.pathname.slice('/role-studio'.length) : '/role-studio-release.html', url.origin);
    let response = await env.ASSETS.fetch(new Request(file, request));
    if (asset && request.method === 'GET' && request.headers.has('Range') && response.status === 200 &&
        /^(audio|video)\//.test(response.headers.get('Content-Type') || '')) {
      const manifest = await env.ASSETS.fetch(new Request(new URL('/studio-media-sizes.json', url.origin)));
      const sizes: Record<string, number> = manifest.ok ? await manifest.json() : {};
      response = assetRangeResponse(request, response, sizes[file.pathname]);
    }
    return protect(response, url.pathname === '/role-studio' || url.pathname === '/role-studio/', asset);
  },
  async scheduled(): Promise<void> {
    try {
      await pruneStudioUploads(studioDb());
    } catch {
      console.error('Role Studio media retention failed');
      throw new Error('Role Studio media retention failed');
    }
  },
};
