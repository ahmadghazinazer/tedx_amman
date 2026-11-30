// Read-only operational checks. Never dispatch, retry or send an email here.
import {readFile,writeFile,mkdir,chmod} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=async name=>JSON.parse(await readFile(join(root,name),'utf8'));
const [credentials,environment,inventory,deployment]=await Promise.all([
  readFile(join(homedir(),'.config/tedx-cloudflare/credentials.json'),'utf8').then(JSON.parse),
  read('.cloudflare/production-secrets.json'),read('.cloudflare/environment-inventory.json'),
  read('.cloudflare/production-deployment.json'),
]);
const checkedAt=new Date();
// Exclude older releases from the default window; cap the query at 24 hours.
const deployedAt=Date.parse(deployment.checkedAt);
if(!Number.isFinite(deployedAt)||deployedAt>checkedAt.getTime())throw new Error('Invalid deployment receipt.');
const from=new Date(Math.max(deployedAt,checkedAt.getTime()-86400000)).toISOString();
const cfHeaders={Authorization:`Bearer ${credentials.api_token}`};
const dbHeaders={apikey:environment.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${environment.SUPABASE_SERVICE_ROLE_KEY}`};
const cf=`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}`;
const httpsOnly=value=>{
  const url=new URL(value);
  if(url.protocol!=='https:'||url.username||url.password)throw new Error('Invalid service origin.');
  return url.origin;
};
const dbOrigin=httpsOnly(environment.SUPABASE_URL);
async function json(url,options={}){
  const response=await fetch(url,{...options,signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  return response.json();
}
async function api(path,options={}){
  const data=await json(cf+path,{...options,headers:{...cfHeaders,...options.headers}});
  if(!data.success)throw new Error('Cloudflare API did not confirm success.');
  return data.result;
}
const problems=[];
const warnings=[];
const receipt={checkedAt:checkedAt.toISOString(),from,worker:'tedxamman',checks:{},problems,warnings,remoteMutations:0};
async function check(name,action){
  try{receipt.checks[name]=await action();}
  catch(error){problems.push(`${name}: ${/^HTTP \d+$/.test(error.message)?error.message:'check unavailable or expected guard failed'}`);}
}
const expect=(condition)=>{if(!condition)throw new Error('Expected guard failed.');};
const equal=(a,b)=>JSON.stringify([...a].sort())===JSON.stringify([...b].sort());
await Promise.all([
  check('production',async()=>{
    const data=await json('https://tedxamman.org/__health');
    expect(data.status==='ok'&&data.platform==='cloudflare'&&data.previewReadOnly===false&&data.scheduledJobsEnabled===true);
    return {healthy:true,schedulesEnabled:true};
  }),
  check('preview',async()=>{
    const data=await json('https://tedxamman-preview.ahmadghazinazer.workers.dev/__health');
    expect(data.status==='ok'&&data.previewReadOnly===true&&data.scheduledJobsEnabled===false);
    const schedules=await api('/workers/scripts/tedxamman-preview/schedules');
    expect(schedules.schedules.length===0);
    return {healthy:true,readOnly:true,schedulesEnabled:false,cronRegistrations:0};
  }),
  check('plan',async()=>{
    const data=await api('/subscriptions');
    expect(data.some(s=>s.rate_plan?.id==='free'&&s.price===0));
    return {freePlanVerified:true};
  }),
  check('configuration',async()=>{
    const data=await api('/workers/scripts/tedxamman/settings');
    const vars=Object.fromEntries(data.bindings.filter(b=>b.type==='plain_text').map(b=>[b.name,b.text]));
    expect(vars.CF_RUN_SCHEDULES==='true'&&vars.CF_PREVIEW_READ_ONLY==='false'&&vars.EMAIL_JOBS_ENABLED==='true'&&vars.TEAM_REMINDERS_ENABLED==='false');
    const names=data.bindings.filter(b=>b.type==='secret_text').map(b=>b.name);
    expect(equal(names,inventory.productionNames));
    const schedules=await api('/workers/scripts/tedxamman/schedules');
    const config=await read('wrangler.jsonc');
    expect(equal(schedules.schedules.map(s=>s.cron),config.env.production.triggers.crons));
    return {secretNamesVerified:names.length,expectedCronRegistrations:true,teamRemindersDisabled:true};
  }),
  check('dispatcher',async()=>{
    const rows=await json(dbOrigin+'/rest/v1/admin_service_health?select=service,status,processed,started_at,finished_at&service=eq.email-dispatch',{headers:dbHeaders});
    const row=rows[0];expect(row);
    const ageSeconds=Math.round((checkedAt-Date.parse(row.finished_at))/1000);
    const finishedRecently=Number.isFinite(ageSeconds)&&ageSeconds>=-5&&ageSeconds<=300;
    const startedAge=(checkedAt-Date.parse(row.started_at))/1000;
    const currentlyRunning=row.status==='running'&&Number.isFinite(startedAge)&&startedAge>=-5&&startedAge<=90;
    expect((row.status==='succeeded'&&finishedRecently)||currentlyRunning);
    if(currentlyRunning)warnings.push('Dispatcher is currently running; its final outcome is not yet available.');
    return {status:row.status,processed:row.processed,finishedAt:row.finished_at,ageSeconds};
  }),
  check('sponsorshipCalendar',async()=>{
    const rows=await json(dbOrigin+'/rest/v1/sponsor_calendar_state?select=calendar_id,enabled,last_success_at,error_code,matched',{headers:dbHeaders});
    const row=rows[0];expect(row&&row.calendar_id==='communication@tedxamman.org');
    const ageSeconds=Math.round((checkedAt-Date.parse(row.last_success_at))/1000);
    if(row.enabled)expect(!row.error_code&&Number.isFinite(ageSeconds)&&ageSeconds>=-5&&ageSeconds<=900);
    if(!row.enabled)warnings.push('Sponsorship calendar sync is paused by management.');
    return {enabled:row.enabled,lastSuccess:row.last_success_at,ageSeconds,matched:row.matched,errorCode:row.error_code};
  }),
  check('emailDispatchQueue',async()=>{
    const queues=await api('/queues');const queue=queues.find(q=>q.queue_name==='tedxamman-email-dispatch');expect(Boolean(queue));
    const detail=await api('/queues/'+queue.queue_id);const consumer=detail.consumers?.find(c=>c.type==='worker'&&c.script==='tedxamman');
    expect(detail.producers?.some(p=>p.script==='tedxamman')&&detail.consumers.length===1&&consumer?.settings?.batch_size===1&&consumer.settings.max_concurrency===1&&consumer.settings.max_retries===0);
    return {registered:true,consumer:'tedxamman',concurrency:1,signalRetries:0,expectedOperationsPerDay:4320,freeOperationsPerDay:10000};
  }),
  check('emailQueue',async()=>{
    const counts={};
    for(const status of ['QUEUED','SENDING','REVIEW','FAILED']){
      const response=await fetch(dbOrigin+'/rest/v1/email_delivery_jobs?select=id&status=eq.'+status,{method:'HEAD',headers:{...dbHeaders,Prefer:'count=exact'},signal:AbortSignal.timeout(15000),redirect:'error'});
      const count=Number(response.headers.get('content-range')?.split('/')[1]);
      expect(response.ok&&Number.isFinite(count));counts[status]=count;
    }
    if(counts.REVIEW)problems.push('emailQueue: delivery reconciliation required; no automatic retries performed');
    if(counts.FAILED)warnings.push(`Email queue contains ${counts.FAILED} failed jobs; inspect their dates before attributing them to this release.`);
    return counts;
  }),
  check('executionAnalytics',async()=>{
    const query=`query {viewer {accounts(filter:{accountTag:${JSON.stringify(credentials.account_id)}}) {workersInvocationsAdaptive(limit:100,filter:{scriptName:"tedxamman",datetime_geq:${JSON.stringify(from)},datetime_leq:${JSON.stringify(checkedAt.toISOString())}}) {dimensions {status} sum {requests errors} quantiles {cpuTimeP50 cpuTimeP99}}}}}`;
    const result=await json('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{...cfHeaders,'Content-Type':'application/json'},body:JSON.stringify({query})});
    expect(!result.errors?.length&&result.data?.viewer?.accounts?.length===1);
    const groups=result.data.viewer.accounts[0].workersInvocationsAdaptive;
    const totals=groups.reduce((t,g)=>({executions:t.executions+g.sum.requests,errors:t.errors+g.sum.errors}),{executions:0,errors:0});
    if(totals.errors)problems.push(`executionAnalytics: ${totals.errors} errors in the queried release window`);
    if(!totals.executions)warnings.push('No execution analytics available yet; do not interpret this as zero failures.');
    return {...totals,outcomes:groups.map(g=>({status:g.dimensions.status,executions:g.sum.requests,errors:g.sum.errors,medianCpuMs:g.quantiles.cpuTimeP50/1000,p99CpuMs:g.quantiles.cpuTimeP99/1000}))};
  }),
  check('schedulerLogs',async()=>{
    const data=await api('/workers/observability/telemetry/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({queryId:'tedx-readonly-health',timeframe:{from:Date.parse(from),to:checkedAt.getTime()},view:'events',limit:200,dry:true,parameters:{filterCombination:'and',filters:[{key:'$metadata.service',operation:'eq',type:'string',value:'tedxamman'},{key:'$metadata.origin',operation:'eq',type:'string',value:'scheduled'}]}})});
    const events=Array.isArray(data.events)?data.events:data.events?.events;
    expect(Array.isArray(events));
    const runs=events.filter(e=>e.$workers?.eventType==='scheduled').map(e=>({at:new Date(e.timestamp).toISOString(),cron:e.$workers.event?.cron,outcome:e.$workers.outcome,cpuMs:e.$workers.cpuTimeMs}));
    if(runs.some(e=>e.outcome!=='ok'))problems.push('schedulerLogs: a retained scheduler invocation did not succeed');
    const over=runs.filter(e=>Number.isFinite(e.cpuMs)&&e.cpuMs>10).length;
    if(over)warnings.push(`${over} retained scheduler runs used more than 10 ms CPU; successful outcomes do not prove future Free-plan headroom.`);
    if(!runs.length)warnings.push('No retained scheduler invocations available; log retention/sampling may limit evidence.');
    return {retainedRuns:runs.length,cpuAbove10ms:over,truncated:runs.length===200,runs};
  }),
  check('errorLogs',async()=>{
    const data=await api('/workers/observability/telemetry/query',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({queryId:'tedx-readonly-errors',timeframe:{from:Date.parse(from),to:checkedAt.getTime()},view:'events',limit:200,dry:true,parameters:{filterCombination:'and',filters:[{key:'$metadata.service',operation:'eq',type:'string',value:'tedxamman'},{kind:'group',filterCombination:'or',filters:[{key:'$metadata.level',operation:'eq',type:'string',value:'error'},{key:'$workers.outcome',operation:'in',type:'string',value:'exception,exceededCpu,exceededMemory'},{key:'$workers.event.response.status',operation:'gte',type:'number',value:500}]}]}})});
    const events=Array.isArray(data.events)?data.events:data.events?.events;
    expect(Array.isArray(events));
    // Deliberately omit request bodies, query strings, error messages, logs,
    // IPs and customer identifiers from every persisted record.
    const failures=events.map(e=>({at:new Date(e.timestamp).toISOString(),origin:e.$metadata?.origin,outcome:e.$workers?.outcome,eventType:e.$workers?.eventType,httpStatus:e.$workers?.event?.response?.status,cron:e.$workers?.event?.cron}));
    if(failures.length)problems.push(`errorLogs: ${failures.length} retained error/HTTP 5xx records; inspect before attributing cause`);
    return {retainedFailures:failures.length,truncated:failures.length===200,failures};
  }),
]);
receipt.status=problems.length?'needs-attention':warnings.length?'healthy-with-notes':'healthy';
const directory=join(root,'.cloudflare');
await mkdir(directory,{recursive:true});
const output=join(directory,'health-latest.json');
await writeFile(output,JSON.stringify(receipt,null,2)+'\n',{mode:0o600});await chmod(output,0o600);
console.log(JSON.stringify(receipt,null,2));
if(problems.length)process.exitCode=1;
