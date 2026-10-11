import { readFile, writeFile, chmod, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { resolveEnvironment, requireEnvironment } from './environment-values.mjs';

// No values are printed. Keep the source export outside this repository.
const sourcePath=join(homedir(),'.config/tedx-cloudflare/netlify-production-environment.json');
const source=JSON.parse(await readFile(sourcePath,'utf8'));
let overrides={};
try { overrides=JSON.parse(await readFile(join(homedir(),'.config/tedx-cloudflare/production-secret-overrides.json'),'utf8')); }
catch(error) { if(error.code!=='ENOENT')throw error; }
const {resolved,recovered,unresolved}=resolveEnvironment(source,overrides);
requireEnvironment(resolved,['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','VITE_SUPABASE_ANON_KEY']);
const names=['SUPABASE_URL','VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'];
const preview=Object.fromEntries(names.map(name=>[name,resolved[name]]).filter(([,value])=>typeof value==='string'&&value));
preview.VITE_SUPABASE_URL ||= preview.SUPABASE_URL;
await writeFile('.cloudflare/preview-secrets.json',JSON.stringify(preview),{mode:0o600});
await chmod('.cloudflare/preview-secrets.json',0o600);
await writeFile('.dev.vars.preview',Object.entries(preview).map(([k,v])=>`${k}=${JSON.stringify(v)}`).join('\n')+'\n',{mode:0o600});
await chmod('.dev.vars.preview',0o600);
const functionFiles=JSON.parse(await readFile('.cloudflare/manifest.json','utf8'));
const files=[...functionFiles.httpEndpoints,...functionFiles.scheduledJobs.map(j=>j.name)];
const required=new Set();
for(const filename of files){for(const match of (await readFile(`netlify/functions/${filename}.ts`,'utf8')).matchAll(/process\.env\.([A-Z_0-9]+)/g))required.add(match[1]);}
const sharedFiles=await (await import('node:fs/promises')).readdir('netlify/shared');
for(const filename of sharedFiles.filter(f=>f.endsWith('.ts'))){for(const match of (await readFile(`netlify/shared/${filename}`,'utf8')).matchAll(/process\.env\.([A-Z_0-9]+)/g))required.add(match[1]);}
const excluded=new Set(['NODE_VERSION','ALLOWED_ORIGIN','EMAIL_JOBS_ENABLED','TEAM_REMINDERS_ENABLED','CONTEXT','URL','NETLIFY_DEV','DEPLOY_URL','DEPLOY_PRIME_URL']);
const production=Object.fromEntries(Object.entries(resolved).filter(([name,value])=>!excluded.has(name)&&typeof value==='string'&&value));
production.VITE_SUPABASE_URL ||= production.SUPABASE_URL;
const incomplete=unresolved.filter(name=>!excluded.has(name));
const productionPath=incomplete.length?'.cloudflare/production-bindings.partial.json':'.cloudflare/production-secrets.json';
const obsoletePath=incomplete.length?'.cloudflare/production-secrets.json':'.cloudflare/production-bindings.partial.json';
await unlink(obsoletePath).catch(error=>{if(error.code!=='ENOENT')throw error;});
await writeFile(productionPath,JSON.stringify(production),{mode:0o600});
await chmod(productionPath,0o600);
await writeFile('.cloudflare/environment-inventory.json',JSON.stringify({productionReady:incomplete.length===0,previewNames:Object.keys(preview).sort(),productionNames:Object.keys(production).sort(),locallyRecoveredNames:recovered,unresolvedMaskedNames:incomplete,referencedNames:[...required].sort(),notInExport:[...required].filter(n=>!source[n]&&!excluded.has(n)).sort()},null,2)+'\n');
console.log(`Prepared ${Object.keys(preview).length} read-only preview bindings and ${Object.keys(production).length} usable production bindings locally. ${incomplete.length} original production keys remain unresolved. No secrets uploaded; no values printed.`);
if(incomplete.length)console.log(`Production export withheld. Original values needed: ${incomplete.join(', ')}.`);
