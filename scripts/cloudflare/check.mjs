import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { homedir } from 'node:os';
import { isMaskedValue } from './environment-values.mjs';

const root='dist';
async function walk(dir){const out=[];for(const entry of await readdir(dir,{withFileTypes:true})){const p=join(dir,entry.name);out.push(...(entry.isDirectory()?await walk(p):[p]));}return out;}
const files=await walk(root);
const stagedFiles=[...await walk('.cloudflare/assets-preview'),...await walk('.cloudflare/assets-production')];
const oversized=[];const unsafe=[];
for(const path of [...files,...stagedFiles]){
 const name=relative(root,path);const size=(await stat(path)).size;
 if(size>25*1024*1024)oversized.push({name,bytes:size});
 if(/(?:^|\/)(?:\.env[^/]*|\.dev\.vars[^/]*|secrets[^/]*\.json|worker\.mjs|.*\.(?:pem|key|p12|sql))$/.test(name))unsafe.push(name);
}
if(oversized.length||unsafe.length)throw new Error(JSON.stringify({oversized,unsafe}));
const manifest=JSON.parse(await readFile('.cloudflare/manifest.json','utf8'));
const functions=(await readdir('netlify/functions')).filter(f=>f.endsWith('.ts')).map(f=>f.slice(0,-3)).sort();
const covered=[...manifest.httpEndpoints,...manifest.scheduledJobs.map(j=>j.name)].sort();
if(JSON.stringify(functions)!==JSON.stringify(covered))throw new Error('Function registry coverage is incomplete.');
const config=JSON.parse((await readFile('wrangler.jsonc','utf8')));
if(config.vars.CF_PREVIEW_READ_ONLY!=='true'||config.vars.CF_RUN_SCHEDULES!=='false'||config.env.preview.triggers?.crons?.length)throw new Error('Preview must be read-only with no schedules.');
if(JSON.stringify([...config.env.production.triggers.crons].sort())!==JSON.stringify(manifest.scheduledJobs.map(j=>j.cron).sort()))throw new Error('Cloudflare schedules differ from the source functions.');
if(manifest.workerGzipBytes>3*1024*1024)throw new Error('Worker exceeds the approved Free plan limit.');
if(config.assets.run_worker_first===true)throw new Error('Static assets must bypass the Worker to preserve free static delivery.');
const queue=config.env.production.queues;
if(queue?.producers?.length!==1||queue.producers[0].binding!=='EMAIL_DISPATCH_QUEUE'||queue.producers[0].queue!=='tedxamman-email-dispatch'||queue.consumers?.length!==1||queue.consumers[0].queue!=='tedxamman-email-dispatch'||queue.consumers[0].max_batch_size!==1||queue.consumers[0].max_concurrency!==1||queue.consumers[0].max_retries!==0||config.env.preview.queues)throw new Error('Reviewed single-consumer Free email queue configuration required.');
if(config.main.includes('audit'))throw new Error('Synthetic test endpoints must never be deployed as the website.');
if(config.find_additional_modules!==false)throw new Error('Only the checked Worker bundle may be uploaded; exclude local test bundles and staged assets.');
const privateValues=[];
for(const filename of ['.env','.env.local']){
 try{for(const line of (await readFile(filename,'utf8')).split('\n')){
  const match=line.match(/^([A-Z_0-9]+)\s*=\s*(.+)$/);
  if(match&&/SECRET|PASSWORD|TOKEN|PEPPER|ENCRYPTION|SERVICE_ROLE|SMTP_PASS|GEMINI_API_KEY|PRIVATE_KEY|SIGNATURE_KEY_B64/.test(match[1])){
   const value=match[2].replace(/^['"]|['"]$/g,'').trim();if(value.length>=12)privateValues.push(value);
  }
 }}catch(error){if(error.code!=='ENOENT')throw error;}
}
for(const filename of ['credentials.json','netlify-production-environment.json','production-secret-overrides.json']) {
 try {
  const values=JSON.parse(await readFile(join(homedir(),'.config/tedx-cloudflare',filename),'utf8'));
  for(const [key,value] of Object.entries(values)) {
   if(/SECRET|PASSWORD|TOKEN|PEPPER|ENCRYPTION|SERVICE_ROLE|SMTP_PASS|API_KEY|ACCESS_KEY/i.test(key) && typeof value==='string' && value.length>=12)privateValues.push(value);
  }
 }catch(error){if(error.code!=='ENOENT')throw error;}
}
for(const filename of ['.cloudflare/preview-secrets.json','.cloudflare/production-secrets.json','.cloudflare/production-bindings.partial.json']) {
 try {
  const values=JSON.parse(await readFile(filename,'utf8'));
  if(Object.values(values).some(isMaskedValue))throw new Error(`Masked placeholders found in ${filename}; regenerate the environment.`);
 }catch(error){if(error.code!=='ENOENT')throw error;}
}
const publicFiles=[...files,...stagedFiles].filter(p=>/\.(js|css|html|json|txt)$/.test(p)||p.endsWith('/_headers'));
const inspect=['.cloudflare/worker.mjs',...publicFiles];
for(const path of inspect){const content=await readFile(path,'utf8');if(privateValues.some(v=>content.includes(v)))throw new Error(`Private credential found in ${path}`);}
const media=[];
for(const path of files.filter(p=>/\.(mp4|webm|mov|m4v|jpg|jpeg|png|webp|avif|gif)$/i.test(p))){const bytes=await readFile(path);media.push({path:relative(root,path),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
await writeFile('.cloudflare/assets-manifest.json',JSON.stringify(media,null,2)+'\n');
console.log(`Cloudflare checks passed: ${functions.length} functions covered, ${media.length} media files below 25 MiB, ${inspect.length} outputs scanned for private values. Free-size limit passed.`);
