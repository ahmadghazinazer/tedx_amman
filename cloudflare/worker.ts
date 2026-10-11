import { mediaSizes } from './generated/media-sizes';
import { assetRangeResponse } from './asset-response';
import { installServerAssets } from '../netlify/shared/server-assets';
import { bundledServerAssets } from './generated/server-assets';
import { handlers, scheduledHandlers } from './generated/handlers';
import { requestEvent, handlerResponse, RequestLimitError } from './adapter';
import { securityHeaders } from './generated/security-headers';

installServerAssets(bundledServerAssets);
export interface WorkerEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  CF_PREVIEW_READ_ONLY: string;
  CF_RUN_SCHEDULES: string;
}
interface WorkerContext { waitUntil(promise: Promise<unknown>): void }
const publicReads = new Set(['site-settings','public-site-settings','public-speakers','public-team','potential-speakers','public-ticket-inventory','schedule']);
const prefix = '/.netlify/functions/';
const json = (status: number, value: unknown) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff' },
});
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/__health') return json(200, { status:'ok',platform:'cloudflare',previewReadOnly:env.CF_PREVIEW_READ_ONLY !== 'false',scheduledJobsEnabled:env.CF_RUN_SCHEDULES === 'true' });
    if (!url.pathname.startsWith(prefix)) {
      const response = assetRangeResponse(request, await env.ASSETS.fetch(request), mediaSizes[url.pathname]);
      const headers = new Headers(response.headers);
      for (const [name,value] of Object.entries(securityHeaders)) headers.set(name,value);
      if (env.CF_PREVIEW_READ_ONLY !== 'false' || url.pathname.startsWith('/admin')) headers.set('X-Robots-Tag','noindex, nofollow');
      if (/^\/(?:assets|imgly-data)\//.test(url.pathname)) headers.set('Cache-Control','public, max-age=31536000, immutable');
      if (url.pathname.startsWith('/email/')) { headers.set('Cross-Origin-Resource-Policy','cross-origin'); headers.set('Cache-Control','public, max-age=86400, stale-while-revalidate=604800'); }
      if (headers.get('Content-Type')?.includes('text/html')) headers.set('Cache-Control','no-cache');
      if (url.pathname.startsWith('/admin')) headers.set('Cache-Control','no-store');
      return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
    }
    const name = url.pathname.slice(prefix.length).split('/')[0];
    if (!(name in handlers)) return json(404,{error:'Endpoint not found.'});
    if (env.CF_PREVIEW_READ_ONLY !== 'false' && !(publicReads.has(name) && ['GET','HEAD','OPTIONS'].includes(request.method))) {
      return json(503,{error:'This migration preview is read-only. Use the live website for submissions and admin actions.'});
    }
    try {
      const event = await requestEvent(request);
      // Read-only previews expose public data only, even if a visitor supplies
      // a valid production admin session to a shared settings endpoint.
      if (env.CF_PREVIEW_READ_ONLY !== 'false') {
        delete event.headers.authorization;
        delete event.headers.cookie;
        if (event.multiValueHeaders) {
          delete event.multiValueHeaders.authorization;
          delete event.multiValueHeaders.cookie;
        }
      }
      const module = await handlers[name as keyof typeof handlers]();
      // All existing HTTP functions use the event API. Await background ticket
      // delivery here: this preserves signed-token validation and delivery errors.
      const result = await module.handler(event, {} as never, () => {});
      if (!result) return json(503,{error:'Service temporarily unavailable.'});
      return handlerResponse(result,request.method);
    } catch (error) {
      if (error instanceof RequestLimitError) return json(413,{error:'Request is too large.'});
      // Avoid logging customer bodies, tokens, SMTP details, or provider errors.
      console.error(JSON.stringify({event:'api_failure',endpoint:name}));
      return json(503,{error:'Service temporarily unavailable. Please try again later.'});
    }
  },
  async scheduled(controller: { cron: string }, env: WorkerEnv, context: WorkerContext): Promise<void> {
    // Disabled on previews and until the old scheduler is stopped at cutover.
    if (env.CF_PREVIEW_READ_ONLY !== 'false' || env.CF_RUN_SCHEDULES !== 'true') return;
    const task = scheduledHandlers[controller.cron as keyof typeof scheduledHandlers];
    if (!task) throw new Error('Unknown scheduled job.');
    const execution = task().catch(() => {
      console.error(JSON.stringify({event:'scheduled_failure',cron:controller.cron}));
      throw new Error('Scheduled job failed; review service health.');
    });
    context.waitUntil(execution);
    await execution;
  },
};
