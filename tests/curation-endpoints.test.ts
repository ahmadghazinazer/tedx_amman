import test from'node:test';
import assert from'node:assert/strict';
import jwt from'jsonwebtoken';
const id='53000000-0000-4000-8000-000000000002';
function token(scope?:string){return jwt.sign({id,username:'fixture.curator',role:'Curation Team',sessionVersion:1,...scope?{scope}:{}},process.env.JWT_SECRET!,{algorithm:'HS256',issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel',expiresIn:'10m'});}
const event=(auth:string|undefined,body:unknown,method='POST')=>({httpMethod:method,headers:auth?{authorization:'Bearer '+auth}:{},body:JSON.stringify(body),queryStringParameters:{},isBase64Encoded:false})as never;
test('curation endpoint denies anonymous/setup-only/other roles before reading private data',async()=>{
 process.env.SUPABASE_URL='https://curation-endpoint-fixture.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-key';process.env.JWT_SECRET='synthetic-curation-session-secret';const original=globalThis.fetch;let privateReads=0;
 globalThis.fetch=async input=>{const url=String(input instanceof Request?input.url:input);if(url.includes('/admin_users'))return Response.json([{id,username:'fixture.curator',role:'Curation Team',status:'active',session_version:1,totp_enabled:false,page_access:['/admin/curation','/admin/speakers']}]);privateReads++;throw Error('Unexpected private request');};
 try{const{handler}=await import('../netlify/functions/admin-curation');for(const auth of [undefined,'invalid',token('TOTP_SETUP')]){const r=await handler(event(auth,{action:'candidate',requestKey:crypto.randomUUID(),input:{fields:{name:'Synthetic'}}}),{}as never,()=>{})as{statusCode:number};assert.ok([401,403].includes(r.statusCode));}assert.equal(privateReads,0);}finally{globalThis.fetch=original;}
});
test('curation password setup does not consume links on GET or weak input and hides internal errors',async()=>{
 process.env.SUPABASE_URL='https://curation-endpoint-fixture.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-key';const original=globalThis.fetch;let activationCalls=0;
 globalThis.fetch=async input=>{const url=String(input instanceof Request?input.url:input);if(url.includes('/rpc/enforce_public_rate_limit'))return Response.json(true);if(url.includes('/rpc/curation_activate_account')){activationCalls++;return Response.json(false);}if(url.includes('/rpc/'))return Response.json(true);throw Error('Unexpected request');};
 try{const{handler}=await import('../netlify/functions/curation-account-activate');const call=async(body:unknown,method='POST')=>await handler(event(undefined,body,method),{}as never,()=>{})as{statusCode:number;body:string};assert.equal((await call({token:'a'.repeat(64),password:'A strong synthetic phrase.'},'GET')).statusCode,405);assert.equal((await call({token:'bad',password:'A strong synthetic phrase.'})).statusCode,400);assert.equal((await call({token:'a'.repeat(64),password:'short'})).statusCode,400);assert.equal(activationCalls,0);const r=await call({token:'a'.repeat(64),password:'A strong synthetic phrase.'});assert.equal(r.statusCode,400);assert.equal(JSON.parse(r.body).code,'ACTIVATION_LINK_UNAVAILABLE');assert.equal(activationCalls,1);}finally{globalThis.fetch=original;}
});
