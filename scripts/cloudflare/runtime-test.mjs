import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFile, writeFile } from 'node:fs/promises';
import { createDecipheriv } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { bundle } from './build.mjs';

await bundle('cloudflare/runtime-audit.ts','.cloudflare/runtime-audit.mjs');
const captured=[];
const blockNetwork=async request => {
 const url=new URL(request.url);
 if(url.hostname==='synthetic.supabase.co' && request.method==='GET' && url.pathname==='/rest/v1/site_settings') {
   return Response.json({id:1,date_surprise_mode:true,conference_date:'2027-07-10'});
 }
 if(url.hostname==='synthetic.supabase.co' && request.method==='GET' && url.pathname==='/rest/v1/page_controls') return Response.json([]);
 if(url.hostname==='synthetic.supabase.co' && request.method==='GET' && ['/rest/v1/team_members','/rest/v1/speakers'].includes(url.pathname)) {
   assert.notEqual(url.searchParams.get('select'),'*');
   assert.equal(url.searchParams.get('status'),'eq.active');
   if(url.pathname.endsWith('/speakers'))assert.equal(url.searchParams.get('edition_year'),'eq.2027');
   return Response.json([]);
 }
 if(url.hostname==='synthetic.supabase.co' && request.method==='POST' && url.pathname.startsWith('/rest/v1/rpc/')) {
   const body=await request.json();captured.push({name:url.pathname.split('/').pop(),body});
   if(url.pathname.endsWith('/consume_public_rate_limit'))return Response.json(true);
   if(url.pathname.endsWith('/submit_sponsor_call_request'))return Response.json({requestId:'synthetic-request',emailStatus:'QUEUED'});
 }
 throw new Error('External network disabled in synthetic Cloudflare test.');
};
const bindings={VITE_SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'synthetic-only',JWT_SECRET:'synthetic-jwt-secret-not-for-production',SMTP_PASS:'synthetic-only',EMAIL_JOB_ENCRYPTION_KEY:'1'.repeat(64),SMTP_CONFIG_ENCRYPTION_KEY:'2'.repeat(64),RATE_LIMIT_SECRET:'synthetic-rate-limit-secret',CONTEXT:'production',CF_PREVIEW_READ_ONLY:'true',CF_RUN_SCHEDULES:'false',EMAIL_JOBS_ENABLED:'true',TEAM_REMINDERS_ENABLED:'false'};
const options={modules:true,scriptPath:'.cloudflare/runtime-audit.mjs',compatibilityDate:'2026-10-10',compatibilityFlags:['nodejs_compat'],bindings,outboundService:blockNetwork,assets:{directory:'dist',binding:'ASSETS',routerConfig:{has_user_worker:true,invoke_user_worker_ahead_of_assets:true},assetConfig:{not_found_handling:'single-page-application'}}};
const mf=new Miniflare(convertV4MiniflareOptions(options));
let checks=0;
async function fetch(path,init){return mf.dispatchFetch(`https://preview.example.test${path}`,init);}
try{
 const imports=await (await fetch('/audit/imports')).json();assert.equal(imports.length,JSON.parse(await readFile('.cloudflare/manifest.json','utf8')).httpEndpoints.length);assert.deepEqual(imports.filter(x=>!x.ok),[]);checks++;
 const compat=await (await fetch('/audit/compatibility')).json();for(const key of ['excel','bcrypt','jwt','emailHasTheme'])assert.equal(compat[key],true);assert.ok(compat.emailBytes>1000);assert.equal(compat.emailCc.length,3);checks++;
 const pdf=await fetch('/audit/pdf');if(pdf.status!==200)throw new Error(await pdf.text());const pdfBytes=Buffer.from(await pdf.arrayBuffer());assert.equal(pdfBytes.subarray(0,5).toString(),'%PDF-');assert.ok(Number(pdf.headers.get('X-QR-Bytes'))>1000);assert.ok(Number(pdf.headers.get('X-Media-Count'))>0);await writeFile('.cloudflare/runtime-synthetic-ticket.pdf',pdfBytes);checks++;
 const spoof=await (await fetch('/audit/adapter?a=1&a=2',{method:'POST',headers:{'Content-Type':'application/json','cf-connecting-ip':'203.0.113.11','x-nf-client-connection-ip':'attacker','x-forwarded-for':'attacker','client-ip':'attacker'},body:'{"synthetic":true}'})).json();assert.equal(spoof.headers['x-nf-client-connection-ip'],'203.0.113.11');assert.deepEqual(spoof.multiValueQueryStringParameters.a,['1','2']);assert.equal(spoof.body,'{"synthetic":true}');checks++;
 assert.equal((await fetch('/.netlify/functions/email-dispatch')).status,404);assert.equal((await fetch('/.netlify/functions/not-a-function')).status,404);checks++;
 assert.equal((await fetch('/.netlify/functions/sponsor-call-request',{method:'POST',body:'{}'})).status,503);assert.equal((await fetch('/.netlify/functions/admin-auth',{method:'POST',body:'{}'})).status,503);checks++;
 assert.deepEqual(await (await fetch('/audit/schedules')).json(),{started:0});assert.equal(captured.length,0);checks++;
 const health=await (await fetch('/__health')).json();assert.equal(health.previewReadOnly,true);assert.equal(health.scheduledJobsEnabled,false);checks++;
 const publicSettings=await fetch('/.netlify/functions/site-settings',{headers:{Authorization:'Bearer production-admin-session',Cookie:'admin-session=production'}});
 assert.equal(publicSettings.status,200);assert.equal((await publicSettings.json()).settings.conferenceDate,undefined);checks++;
 for(const endpoint of ['public-speakers?year=2027','public-team']) {
  const publicRead=await fetch('/.netlify/functions/'+endpoint,{headers:{Authorization:'Bearer production-admin-session'}});
  assert.equal(publicRead.status,200);assert.equal((await publicRead.json()).isAdmin,false);checks++;
 }
 const page=await fetch('/tickets',{headers:{Accept:'text/html'}});assert.equal(page.status,200);assert.ok(page.headers.get('Content-Security-Policy').includes('bankaletihad'));assert.equal(page.headers.get('X-Robots-Tag'),'noindex, nofollow');checks++;
 const video=JSON.parse(await readFile('.cloudflare/assets-manifest.json','utf8')).find(a=>a.path.includes('tedxamman_highlight-'));
 const range=await fetch('/'+video.path,{headers:{Range:'bytes=0-99'}});assert.equal(range.status,206,JSON.stringify({path:video.path,headers:[...range.headers]}));assert.equal((await range.arrayBuffer()).byteLength,100);checks++;
 // Disable the preview guard only in this synthetic, network-denied isolate.
 await mf.setOptions(convertV4MiniflareOptions({...options,bindings:{...bindings,CF_PREVIEW_READ_ONLY:'false'}}));
 assert.equal((await fetch('/.netlify/functions/admin-operations')).status,401);assert.equal((await fetch('/.netlify/functions/sponsor-call-request')).status,405);checks++;
 assert.equal((await fetch('/.netlify/functions/sponsor-call-request',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,400);checks++;
 const input={requestKey:'123e4567-e89b-42d3-a456-426614174000',name:'Synthetic Sponsor',phone:'+962790000000',email:'test@example.test',company:'Synthetic Company',position:'Synthetic Director',message:'Synthetic partnership request only'};
 const submission=await fetch('/.netlify/functions/sponsor-call-request',{method:'POST',headers:{'Content-Type':'application/json','cf-connecting-ip':'203.0.113.11'},body:JSON.stringify(input)});
 assert.equal(submission.status,200);assert.equal((await submission.json()).emailStatus,'QUEUED');
 assert.equal(captured.filter(r=>r.name==='consume_public_rate_limit').length,3);
 const queued=captured.find(r=>r.name==='submit_sponsor_call_request').body;
 for(const [field,value] of Object.entries(input))assert.equal(queued[{requestKey:'p_request',name:'p_name',phone:'p_phone',email:'p_email',company:'p_company',position:'p_position',message:'p_message'}[field]],value);
 const encrypted=queued.p_payload;const decipher=createDecipheriv('aes-256-gcm',Buffer.from(bindings.EMAIL_JOB_ENCRYPTION_KEY,'hex'),Buffer.from(encrypted.iv,'base64'));
 decipher.setAAD(Buffer.from(`tedx-email-v1:${queued.p_batch}`));decipher.setAuthTag(Buffer.from(encrypted.tag,'base64'));
 const payload=JSON.parse(Buffer.concat([decipher.update(Buffer.from(encrypted.ciphertext,'base64')),decipher.final()]).toString());
 assert.deepEqual(payload.cc,compat.emailCc);for(const value of [input.name,input.company,input.position,input.phone,input.email,input.message])assert.ok(payload.html.includes(value));checks++;
 const result={checks,handlersImported:imports.length,compatibility:compat,pdfBytes:pdfBytes.length,externalNetwork:'blocked',productionMutations:0,realEmailsSent:0};
 await writeFile('.cloudflare/runtime-verification.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
}finally{await mf.dispose();}
