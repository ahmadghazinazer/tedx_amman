import {readFile,writeFile} from 'node:fs/promises';import {homedir} from 'node:os';import {join} from 'node:path';
if(!process.argv.includes('--create'))throw Error('Explicit --create required.');
const credentials=JSON.parse(await readFile(join(homedir(),'.config/tedx-cloudflare/credentials.json'),'utf8'));
const base='https://api.cloudflare.com/client/v4/accounts/'+credentials.account_id,headers={Authorization:'Bearer '+credentials.api_token,'Content-Type':'application/json'};
async function api(route,body){const res=await fetch(base+route,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});const data=await res.json();if(!res.ok||!data.success)throw Error('Queue provisioning failed: HTTP '+res.status);return data.result;}
const subscriptions=await api('/subscriptions');if(!subscriptions.some(s=>s.rate_plan?.id==='free'&&s.price===0))throw Error('Cloudflare Free could not be verified.');
const name='tedxamman-email-dispatch',queues=await api('/queues');let queue=queues.find(q=>q.queue_name===name);if(!queue)queue=await api('/queues',{queue_name:name});
await writeFile('.cloudflare/email-queue-provisioning.json',JSON.stringify({checkedAt:new Date().toISOString(),id:queue.queue_id,name,freePlan:true,expectedDailySignals:1440,expectedDailyOperations:4320,createsScheduler:false},null,2),{mode:0o600});
console.log('Free email dispatch queue is ready. No new cron or messages created.');
