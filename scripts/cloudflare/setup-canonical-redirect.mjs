import {readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
const directory=join(homedir(),'.config/tedx-cloudflare');
const c=JSON.parse(await readFile(join(directory,'credentials.json'),'utf8'));
async function api(path,method='GET',body,missing=false){const r=await fetch('https://api.cloudflare.com/client/v4/'+path,{method,headers:{Authorization:`Bearer ${c.api_token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(missing&&r.status===404)return null;if(!r.ok||!d.success)throw new Error(`Cloudflare redirect API failed: ${r.status}`);return d.result;}
const zone=(await api('zones?name=tedxamman.org')).find(z=>z.account.id===c.account_id);
if(zone?.status!=='active'||zone.plan?.price!==0)throw new Error('Active Cloudflare Free zone required.');
const path=`zones/${zone.id}/rulesets`;
const phase='http_request_dynamic_redirect';
const before=await api(`${path}/phases/${phase}/entrypoint`,'GET',undefined,true);
await writeFile(join(directory,'redirect-rules-before.json'),JSON.stringify(before),{mode:0o600,flag:'wx'}).catch(error=>{if(error.code!=='EEXIST')throw error;});
const rule={ref:'tedxamman_canonical_www',expression:'http.host eq "www.tedxamman.org"',description:'Canonical website origin, preserving paths, query strings and HTTP methods',action:'redirect',enabled:true,action_parameters:{from_value:{target_url:{expression:'concat("https://tedxamman.org", http.request.uri.path)'},status_code:308,preserve_query_string:true}}};
const existing=before?.rules?.find(r=>r.ref===rule.ref);
if(existing){if(existing.expression!==rule.expression||!isDeepStrictEqual(existing.action_parameters,rule.action_parameters)||!existing.enabled)throw new Error('Existing canonical redirect differs; do not overwrite it.');}
else if(before)await api(`${path}/${before.id}/rules`,'POST',rule);
else await api(path,'POST',{name:'TEDxAmman canonical redirect',kind:'zone',phase,rules:[rule]});
const after=await api(`${path}/phases/${phase}/entrypoint`);
if(!after.rules.some(r=>r.ref===rule.ref&&r.enabled&&r.action_parameters?.from_value?.status_code===308))throw new Error('Canonical redirect not verified.');
const checks=[];
for(const [method,pathname] of [['GET','/tickets?migration_probe=canonical'],['POST','/__health?migration_probe=method']]){
 let response;
 for(let attempt=0;attempt<60;attempt++){response=await fetch('https://www.tedxamman.org'+pathname,{method,redirect:'manual',...(method==='POST'?{body:'synthetic-method-check'}:{})});if(response.status===308)break;await response.body.cancel();await new Promise(resolve=>setTimeout(resolve,1000));}
 if(response.status!==308||response.headers.get('location')!=='https://tedxamman.org'+pathname)throw new Error('Canonical path/query/method-preserving redirect failed.');
 checks.push({method,path:pathname,status:response.status,location:response.headers.get('location')});await response.body.cancel();
}
await writeFile('.cloudflare/canonical-redirect-verification.json',JSON.stringify({checkedAt:new Date().toISOString(),rulesetId:after.id,statusCode:308,queryStringsPreserved:true,methodsPreserved:true,checks},null,2));
console.log('Free www → apex redirect verified for GET and POST; paths and query strings preserved.');
