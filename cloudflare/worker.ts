import {publishEmailDispatch,consumeEmailDispatch,type DispatchBatch,type EmailDispatchEnv} from './email-queue';
import { mediaSizes } from './generated/media-sizes';
import { assetRangeResponse } from './asset-response';
import { installServerAssets } from '../netlify/shared/server-assets';
import { handlers, scheduledHandlers } from './generated/handlers';
import { requestEvent, handlerResponse, RequestLimitError } from './adapter';
import { securityHeaders } from './generated/security-headers';

let serverAssetsReady:Promise<void>|null=null;
export function ensureServerAssets(){
  return serverAssetsReady ||= import('./generated/server-assets').then(module=>{installServerAssets(module.bundledServerAssets);});
}
export interface WorkerEnv extends EmailDispatchEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
  CF_PREVIEW_READ_ONLY: string;
  CF_RUN_SCHEDULES: string;
  EMAIL_JOBS_ENABLED?: string;
  TEAM_REMINDERS_ENABLED?: string;
}
interface WorkerContext { waitUntil(promise: Promise<unknown>): void }
const publicReads = new Set(['site-settings','public-site-settings','public-speakers','public-team','potential-speakers','public-ticket-inventory','cybersource-health','schedule','application-intake']);
const prefix = '/.netlify/functions/';
const bankRoutes = new Map([
  ['/webhooks/cybersource', 'cybersource-webhook'],
  ['/webhooks/health', 'cybersource-health'],
]);
const json = (status: number, value: unknown) => new Response(JSON.stringify(value), {
  status, headers: { 'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff' },
});
export default {
  async fetch(request: Request, env: WorkerEnv, context?: WorkerContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/__health') return json(200, { status:'ok',platform:'cloudflare',previewReadOnly:env.CF_PREVIEW_READ_ONLY !== 'false',scheduledJobsEnabled:env.CF_RUN_SCHEDULES === 'true' });
    const bankRoute = bankRoutes.get(url.pathname);
    if (!bankRoute && !url.pathname.startsWith(prefix)) {
      if (/^\/tedx-workshop-registration(?:\.html)?\/?$/.test(url.pathname) && ['GET','HEAD'].includes(request.method)) {
        return Response.redirect(new URL('/gathering', url.origin).href, 301);
      }
      const adminPage = /^\/admin(?:\/|$)/.test(url.pathname);
      const roleStudio = /^\/role-studio(?:\.html)?\/?$/i.test(url.pathname);
      const privatePage = roleStudio || adminPage || /^\/(?:invite|org-invite|interview)\/?$/.test(url.pathname);
      const pageRequest = adminPage && ['GET','HEAD'].includes(request.method)
        ? new Request(new URL('/admin', url.origin), request)
        : request;
      const response = assetRangeResponse(request, await env.ASSETS.fetch(pageRequest), mediaSizes[url.pathname]);
      const headers = new Headers(response.headers);
      for (const [name,value] of Object.entries(securityHeaders)) headers.set(name,value);
      if (env.CF_PREVIEW_READ_ONLY !== 'false' || privatePage) headers.set('X-Robots-Tag','noindex, nofollow');
      if (/^\/(?:assets|imgly-data)\//.test(url.pathname)) headers.set('Cache-Control','public, max-age=31536000, immutable');
      if (url.pathname.startsWith('/email/')) { headers.set('Cross-Origin-Resource-Policy','cross-origin'); headers.set('Cache-Control','public, max-age=86400, stale-while-revalidate=604800'); }
      if (headers.get('Content-Type')?.includes('text/html')) headers.set('Cache-Control','no-cache');
      if (roleStudio) headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
      if (privatePage) {
        headers.set('Cache-Control','no-store');
        headers.set('Referrer-Policy','no-referrer');
      }
      return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
    }
    const name = bankRoute || url.pathname.slice(prefix.length).split('/')[0];
    if (!(name in handlers)) return json(404,{error:'Endpoint not found.'});
    if (env.CF_PREVIEW_READ_ONLY !== 'false' && !(publicReads.has(name) && ['GET','HEAD','OPTIONS'].includes(request.method))) {
      return json(503,{error:'This migration preview is read-only. Use the live website for submissions and admin actions.'});
    }
    try {
      const event = await requestEvent(request, name === 'cybersource-webhook');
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
      if(!publicReads.has(name)&&!['role-studio','admin-role-studio','cybersource-webhook','confirm-payment-result','curation-documents','curation-outreach','admin-curation','curation-account-activate','admin-sponsorship','admin-whatsapp','whatsapp-bridge','sponsor-account-activate','admin-auth','admin-totp'].includes(name))await ensureServerAssets();
      const module = await handlers[name as keyof typeof handlers]();
      // All existing HTTP functions use the event API. Await background ticket
      // delivery here: this preserves signed-token validation and delivery errors.
      const handlerContext = name === 'cybersource-webhook' && context ? {waitUntil: context.waitUntil.bind(context)} : {};
      const result = await module.handler(event, handlerContext as never, () => {});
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
    // Apply job switches before importing their SMTP/template dependencies.
    if (controller.cron === '* * * * *' && env.EMAIL_JOBS_ENABLED !== 'true') return;
    if (controller.cron === '0 * * * *' && (env.EMAIL_JOBS_ENABLED !== 'true' || env.TEAM_REMINDERS_ENABLED !== 'true')) return;
    // Free cron invocations have a 10 ms CPU budget. Queue consumers have a
    // larger CPU allowance; SMTP/TLS and notification preparation run there.
    if(controller.cron==='* * * * *'){
      await publishEmailDispatch(env,context);return;
    }
    const task = scheduledHandlers[controller.cron as keyof typeof scheduledHandlers];
    if (!task) throw new Error('Unknown scheduled job.');
    const execution = (async()=>{if(controller.cron==='0 * * * *')await ensureServerAssets();await task();})().catch(() => {
      console.error(JSON.stringify({event:'scheduled_failure',cron:controller.cron}));
      throw new Error('Scheduled job failed; review service health.');
    });
    context.waitUntil(execution);
    await execution;
  },
  async queue(batch:DispatchBatch,env:WorkerEnv):Promise<void>{
    // The database remains authoritative for leases, eligibility and uncertain sends.
    await consumeEmailDispatch(batch,env,async()=>{await ensureServerAssets();await scheduledHandlers['* * * * *']();});
  },
};
