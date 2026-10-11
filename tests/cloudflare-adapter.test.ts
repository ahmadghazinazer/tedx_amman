import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestEvent, handlerResponse, MAX_BODY_BYTES, RequestLimitError } from '../cloudflare/adapter';

test('Cloudflare edge identity replaces spoofed proxy headers and keeps nested API paths',async()=>{
 const event=await requestEvent(new Request('https://tedxamman.org/.netlify/functions/admin-api/ticket-detail/example?q=one&q=two',{headers:{'cf-connecting-ip':'203.0.113.8','x-nf-client-connection-ip':'spoofed','client-ip':'spoofed','x-forwarded-for':'spoofed'}}));
 assert.equal(event.path,'/.netlify/functions/admin-api/ticket-detail/example');
 for(const key of ['client-ip','x-forwarded-for','x-nf-client-connection-ip'])assert.equal(event.headers[key],'203.0.113.8');
 assert.deepEqual(event.multiValueQueryStringParameters?.q,['one','two']);
});
test('Cloudflare adapter preserves binary uploads and UTF-8 JSON bodies',async()=>{
 const binary=Buffer.from([0,255,128,1]);const event=await requestEvent(new Request('https://tedxamman.org/upload',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:binary}));
 assert.equal(event.isBase64Encoded,true);assert.deepEqual(Buffer.from(event.body!,'base64'),binary);
 const json='{"name":"أحمد"}';const text=await requestEvent(new Request('https://tedxamman.org/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:json}));assert.equal(text.body,json);assert.equal(text.isBase64Encoded,false);
});
test('Cloudflare adapter bounds both declared and streamed body sizes',async()=>{
 await assert.rejects(requestEvent(new Request('https://tedxamman.org/upload',{method:'POST',headers:{'Content-Length':String(MAX_BODY_BYTES+1)},body:'x'})),RequestLimitError);
 const body=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(MAX_BODY_BYTES));controller.enqueue(new Uint8Array(1));controller.close();}});
 await assert.rejects(requestEvent(new Request('https://tedxamman.org/upload',{method:'POST',body,duplex:'half'} as RequestInit)),RequestLimitError);
});
test('Cloudflare response preserves PDF bytes, cookies, cache headers, and empty statuses',async()=>{
 const response=handlerResponse({statusCode:200,body:Buffer.from('%PDF-test').toString('base64'),isBase64Encoded:true,headers:{'Content-Type':'application/pdf','Netlify-CDN-Cache-Control':'no-store'},multiValueHeaders:{'Set-Cookie':['first=1; Secure','second=2; Secure']}});
 assert.equal(await response.text(),'%PDF-test');assert.equal(response.headers.getSetCookie().length,2);assert.equal(response.headers.get('Cloudflare-CDN-Cache-Control'),'no-store');assert.equal(response.headers.get('Netlify-CDN-Cache-Control'),null);
 assert.equal(await handlerResponse({statusCode:204,body:'ignored'}).text(),'');
 assert.equal(await handlerResponse({statusCode:200,body:'ignored'},'HEAD').text(),'');
});
