import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HandlerEvent,HandlerContext } from '@netlify/functions';

process.env.VITE_SUPABASE_URL='https://settings-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only-key';

test('cacheable settings never forward admin credentials or reveal surprise dates',async () => {
  const original=globalThis.fetch;
  globalThis.fetch=(async(input:RequestInfo|URL)=>{
    const url=String(input);
    if (url.includes('/site_settings')) return Response.json({id:1,conference_date:'2027-07-10T09:00:00Z',date_surprise_mode:true});
    if (url.includes('/page_controls')) return Response.json([]);
    throw new Error('Unexpected request: '+url);
  }) as typeof fetch;
  try {
    const {handler}=await import('../netlify/functions/public-site-settings');
    const event={httpMethod:'GET',headers:{Authorization:'Bearer fake-admin-token',cookie:'private=1'},queryStringParameters:{}} as unknown as HandlerEvent;
    const result=await handler(event,{} as HandlerContext,()=>{});
    assert.ok(result);
    assert.equal(result.statusCode,200);
    assert.equal(JSON.parse(result.body!).settings.conferenceDate,undefined);
    assert.match(String(result.headers?.['Netlify-CDN-Cache-Control']),/s-maxage=15/);
    const fresh=await handler({...event,queryStringParameters:{fresh:'1'}},{} as HandlerContext,()=>{});
    assert.ok(fresh);
    assert.equal(fresh.headers?.['Netlify-CDN-Cache-Control'],'no-store');
    const denied=await handler({...event,httpMethod:'POST'},{} as HandlerContext,()=>{});
    assert.ok(denied);assert.equal(denied.statusCode,405);
  } finally {globalThis.fetch=original;}
});

test('failed public settings reads are not cached at the edge',async () => {
  const original=globalThis.fetch;
  globalThis.fetch=(async()=>Response.json({message:'Unavailable'},{status:503})) as typeof fetch;
  try {
    const {handler}=await import('../netlify/functions/public-site-settings');
    const result=await handler({httpMethod:'GET',headers:{},queryStringParameters:{}} as unknown as HandlerEvent,{} as HandlerContext,()=>{});
    assert.ok(result);assert.equal(result.headers?.['Netlify-CDN-Cache-Control'],'no-store');
  } finally {globalThis.fetch=original;}
});
