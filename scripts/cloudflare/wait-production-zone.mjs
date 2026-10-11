import{readFile,writeFile}from'node:fs/promises';import{homedir}from'node:os';import{join}from'node:path';import{spawn}from'node:child_process';
const c=JSON.parse(await readFile(join(homedir(),'.config/tedx-cloudflare/credentials.json'),'utf8'));
const headers={Authorization:`Bearer ${c.api_token}`};
const deadline=Date.now()+30*60*1000;
console.log('Waiting for Cloudflare to validate the saved registrar nameservers. Production schedulers remain disabled on Cloudflare.');
async function run(file){const child=spawn(process.execPath,[file],{stdio:'inherit'});const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});if(code!==0)throw new Error('Production routing preparation failed; schedulers remain disabled.');}
while(Date.now()<deadline){
 const response=await fetch('https://api.cloudflare.com/client/v4/zones?name=tedxamman.org',{headers,signal:AbortSignal.timeout(10000)});const data=await response.json();if(!response.ok||!data.success)throw new Error('Cloudflare zone status lookup failed.');
 const zone=data.result.find(z=>z.name==='tedxamman.org'&&z.account.id===c.account_id);if(!zone||zone.plan.price!==0)throw new Error('Expected Free zone.');
 if(zone.status==='active'){
  await writeFile('.cloudflare/registrar-cutover.json',JSON.stringify({checkedAt:new Date().toISOString(),zoneStatus:zone.status,nameservers:zone.name_servers,registrarSaved:true,dnsProvider:'cloudflare',googleMailProviderPreserved:true},null,2));
  console.log('Cloudflare zone is active. Installing production Access protection and website routes.');
  await run('scripts/cloudflare/setup-production-access.mjs');await run('scripts/cloudflare/connect-production-routes.mjs');
  console.log('Production Access and both website routes connected. Verify live HTTPS before scheduler handoff.');process.exit(0);
 }
 await new Promise(resolve=>setTimeout(resolve,30000));
}
console.log('Nameservers are saved at Namecheap; Cloudflare activation is still pending. No scheduler or Netlify retirement was performed.');process.exitCode=2;
