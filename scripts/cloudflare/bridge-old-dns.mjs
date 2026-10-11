import {readFile,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {isIP} from 'node:net';
if(!process.argv.includes('--bridge'))throw new Error('Explicit --bridge required.');
const directory=join(homedir(),'.config/tedx-cloudflare');
const c=JSON.parse(await readFile(join(homedir(),'Library/Preferences/netlify/config.json'),'utf8'));
const token=c.users[c.userId].auth.token;
async function api(path,method='GET',body){const r=await fetch('https://api.netlify.com/api/v1'+path,{method,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error(`Netlify DNS ${method} failed: ${r.status}`);return r.status===204?null:r.json();}
const verification=JSON.parse(await readFile('.cloudflare/remote-production-verification.json','utf8'));
if(verification.checks!==36||Date.now()-Date.parse(verification.checkedAt)>1800000)throw new Error('Recent production verification required.');
const health=await(await fetch('https://tedxamman.org/__health')).json();
if(health.platform!=='cloudflare'||health.previewReadOnly||health.scheduledJobsEnabled)throw new Error('Production must be healthy before DNS bridge.');
const zone=(await api('/dns_zones')).find(z=>z.name==='tedxamman.org');
const path=`/dns_zones/${zone.id}/dns_records`;const before=await api(path);
const mail=records=>JSON.stringify(records.filter(r=>['MX','TXT'].includes(r.type)).map(r=>({type:r.type,hostname:r.hostname,value:r.value,priority:r.priority})).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
if(before.filter(r=>r.type==='MX').length!==5||!before.some(r=>r.type==='TXT'&&r.value==='v=spf1 include:_spf.google.com ~all'))throw new Error('Original Google mail DNS must be present.');
await writeFile(join(directory,'netlify-dns-before-bridge.json'),JSON.stringify({zone,before}),{mode:0o600,flag:'wx'}).catch(error=>{if(error.code!=='EEXIST')throw error;});
const desired=[];
for(const hostname of ['tedxamman.org','www.tedxamman.org'])for(const type of ['A','AAAA']){
 const {stdout}=await promisify(execFile)('/usr/bin/dig',['@katelyn.ns.cloudflare.com',hostname,type,'+short','+time=2','+tries=1']);
 const values=stdout.trim().split('\n').filter(Boolean);
 if(!values.length||values.some(v=>isIP(v)!==(type==='A'?4:6)))throw new Error('Cloudflare authoritative address lookup failed.');
 for(const value of values)desired.push({type,hostname,value,ttl:120});
}
// Add replacement addresses first, then remove only the four original website
// records. Mail/verification records and the old DNS zone are never removed.
for(const record of desired)if(!before.some(r=>r.type===record.type&&r.hostname===record.hostname&&r.value===record.value))await api(path,'POST',record);
for(const record of before.filter(r=>['NETLIFY','NETLIFYv6'].includes(r.type)&&['tedxamman.org','www.tedxamman.org'].includes(r.hostname)))await api(path+'/'+record.id,'DELETE');
const after=await api(path);
if(mail(before)!==mail(after)||after.some(r=>['NETLIFY','NETLIFYv6'].includes(r.type))||desired.some(d=>!after.some(r=>r.type===d.type&&r.hostname===d.hostname&&r.value===d.value)))throw new Error('DNS bridge verification failed. Leave Netlify enabled.');
await writeFile('.cloudflare/old-dns-bridge.json',JSON.stringify({checkedAt:new Date().toISOString(),zoneId:zone.id,records:desired,googleMailPreserved:true,temporaryDuringPropagation:true},null,2));
console.log('Old Netlify DNS now points both website hosts to Cloudflare; five Google MX and SPF unchanged.');
