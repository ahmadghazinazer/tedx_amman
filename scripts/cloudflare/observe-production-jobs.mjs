import {readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import WebSocket from 'ws';
const c=JSON.parse(await readFile(join(homedir(),'.config/tedx-cloudflare/credentials.json'),'utf8'));
const secrets=JSON.parse(await readFile('.cloudflare/production-secrets.json','utf8'));
const endpoint=`https://api.cloudflare.com/client/v4/accounts/${c.account_id}/workers/scripts/tedxamman`;
const headers={Authorization:`Bearer ${c.api_token}`};
const health=await(await fetch('https://tedxamman.org/__health')).json();
if(!health.scheduledJobsEnabled||health.previewReadOnly)throw new Error('Activate production schedules before observing them.');
const startedAt=new Date().toISOString(),events=[];
const r=await fetch(endpoint+'/tails',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:'{}'});
const data=await r.json();if(!r.ok||!data.success)throw new Error(`Read-only tail subscription failed: ${r.status}`);
const tail=data.result;const socket=new WebSocket(tail.url,'trace-v1');
try{
 socket.on('message',bytes=>{
  const trace=JSON.parse(bytes.toString());
  // Retain only scheduler metadata: no request URLs, tokens, client IPs,
  // provider logs, submission bodies, or customer details.
  if(trace.event?.cron)events.push({cron:trace.event.cron,outcome:trace.outcome,cpuTimeMs:trace.cpuTimeMs,wallTimeMs:trace.wallTimeMs});
 });
 await new Promise((resolve,reject)=>{socket.once('open',resolve);socket.once('error',reject);});
 socket.send(JSON.stringify({debug:false}),{binary:false,compress:false,mask:false,fin:true});
 console.log('Observing natural Cloudflare scheduled invocations for two minutes; no manual dispatch or test emails.');
 await new Promise(resolve=>setTimeout(resolve,130000));
 const db=await fetch((secrets.SUPABASE_URL||secrets.VITE_SUPABASE_URL)+'/rest/v1/admin_service_health?select=service,status,started_at,finished_at,processed',{headers:{apikey:secrets.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${secrets.SUPABASE_SERVICE_ROLE_KEY}`}});
 if(!db.ok)throw new Error(`Read-only service health query failed: ${db.status}`);
 const services=await db.json();
 const dispatcher=services.find(s=>s.service==='email-dispatch');
 const observed=events.some(e=>e.cron==='* * * * *'&&e.outcome==='ok');
 const succeeded=dispatcher?.status==='succeeded'&&Date.parse(dispatcher.started_at)>=Date.parse(startedAt);
 await writeFile('.cloudflare/production-jobs-observation.json',JSON.stringify({startedAt,checkedAt:new Date().toISOString(),events,services,dispatcherObserved:observed,dispatcherSucceeded:succeeded,manualDispatches:0,manualTestEmailsSent:0},null,2));
 console.log(JSON.stringify({scheduledEvents:events.length,outcomes:events.map(e=>e.outcome),dispatcherSucceeded:succeeded,services}));
 if(!observed||!succeeded)throw new Error('A successful natural Cloudflare email dispatcher run was not confirmed. Inspect preserved health and tail metadata.');
}finally{
 socket.close();
 const removed=await fetch(endpoint+'/tails/'+tail.id,{method:'DELETE',headers});
 if(!removed.ok)throw new Error('Temporary observation tail cleanup failed.');
}
