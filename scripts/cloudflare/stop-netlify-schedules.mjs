import {readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
if(!process.argv.includes('--stop')) throw new Error('Explicit --stop required after verifying the live Cloudflare site.');
const live=await fetch('https://tedxamman.org/__health',{signal:AbortSignal.timeout(15000)});const health=await live.json();
if(!live.ok||health.platform!=='cloudflare'||health.previewReadOnly||health.scheduledJobsEnabled)throw new Error('Cloudflare must serve production with schedulers disabled before handoff.');
const directory=join(homedir(),'.config/tedx-cloudflare');
const read=async name=>JSON.parse(await readFile(join(directory,name),'utf8'));
const c=JSON.parse(await readFile(join(homedir(),'Library/Preferences/netlify/config.json'),'utf8'));
const token=c.users[c.userId].auth.token;const siteId='81fb29f0-4eb1-4592-883b-ebad019f3240';
async function api(path,method='GET',body,binary=false){const response=await fetch(`https://api.netlify.com/api/v1${path}`,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':binary?'application/octet-stream':'application/json'},...(body===undefined?{}:{body:binary?body:JSON.stringify(body)}),signal:AbortSignal.timeout(60000)});if(!response.ok){await writeFile(join(directory,'scheduler-api-error.json'),await response.text(),{mode:0o600});throw new Error(`Netlify scheduler operation HTTP ${response.status}; details saved privately.`);}return response.status===204?null:response.json();}
const source=await read('recovery-published-deploy.json');const files=await read('recovery-published-files.json');
const current=await api(`/sites/${siteId}`);
if(current.published_deploy.id!==source.id) {
 if(current.published_deploy.function_schedules?.length===0){console.log('Published Netlify deployment already has no schedules.');process.exit(0);}
 throw new Error('Netlify publication changed; inspect before replacing it.');
}
const packageMap=await read('recovery-package-map.json');const packages=new Map();
for(const f of source.available_functions){const item=packageMap.find(p=>p.name===f.n);const bytes=await readFile(item.file);if(createHash('sha256').update(bytes).digest('hex')!==f.d)throw new Error('Original package digest changed.');packages.set(f.d,{bytes,name:f.n,runtime:f.r});}
const created=await api(`/sites/${siteId}/deploys?production=true&title=Cloudflare%20scheduler%20handoff`, 'POST',{
 files:Object.fromEntries(files.map(f=>[f.path,f.sha])),functions:Object.fromEntries(source.available_functions.map(f=>[f.n,f.d])),
 functions_config:Object.fromEntries(source.available_functions.map(f=>[f.n,{display_name:f.dn,generator:f.g,build_data:f.bd,priority:f.p}])),
 function_schedules:[],branch:source.branch,framework:source.framework,async:true,draft:false,
});
await writeFile(join(directory,'netlify-scheduler-handoff.json'),JSON.stringify({sourceDeployId:source.id,deployId:created.id,complete:false}),{mode:0o600});
let uploaded=false;const deadline=Date.now()+180000;
while(Date.now()<deadline){const d=await api(`/deploys/${created.id}`);if(d.state==='error')throw new Error('Scheduler handoff deploy failed. Cloudflare schedules stay disabled.');
 if(['prepared','uploading','uploaded','processing','processed','ready'].includes(d.state)){
  if(d.required?.length||d.required_functions?.some(sha=>!packages.has(sha)))throw new Error('Unverified artifact requested.');
  if(!uploaded&&d.required_functions?.length){for(const sha of d.required_functions){const p=packages.get(sha);await api(`/deploys/${d.id}/functions/${p.name}?runtime=${p.runtime}${p.name.endsWith('-background')?'&invocation_mode=background':''}`,'PUT',p.bytes,true);}uploaded=true;}
  if(d.state==='ready'){
   const s=await api(`/sites/${siteId}`);const inventory=await api(`/sites/${siteId}/functions`);
   if(s.published_deploy.id!==d.id||d.function_schedules?.length||s.published_deploy.function_schedules?.length||inventory.functions?.some(f=>f.schedule))throw new Error('Netlify scheduler stop could not be proven.');
   const receipt={checkedAt:new Date().toISOString(),sourceDeployId:source.id,deployId:d.id,complete:true,filesPreserved:files.length,functionsPreserved:source.available_functions.length,schedulesEnabled:false};
   await writeFile(join(directory,'netlify-scheduler-handoff.json'),JSON.stringify(receipt),{mode:0o600});await writeFile('.cloudflare/netlify-scheduler-handoff.json',JSON.stringify(receipt,null,2));
   console.log('Original Netlify site retained; all three schedules stopped and publication verified.');process.exit(0);
  }
 }
 await new Promise(resolve=>setTimeout(resolve,2500));
}
throw new Error('Netlify scheduler handoff timed out; Cloudflare schedules remain disabled.');
