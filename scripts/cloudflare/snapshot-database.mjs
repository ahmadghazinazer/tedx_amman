// Supplemental API snapshot, not a transactional PostgreSQL dump or Storage backup.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=fileURLToPath(new URL('../../',import.meta.url));
const env=JSON.parse(await readFile(join(root,'.cloudflare/production-secrets.json'),'utf8'));
const origin=new URL(env.SUPABASE_URL);
if(origin.protocol!=='https:'||origin.username||origin.password)throw new Error('Invalid database origin.');
const headers={apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`};
const stamp=new Date().toISOString();
const directory=join(root,'.cloudflare/backup-input','database-snapshot-'+stamp.replaceAll(':','-').replace('.','-'));
await mkdir(directory,{recursive:true,mode:0o700});
const manifest={startedAt:stamp,project:origin.hostname.split('.')[0],complete:false,transactional:false,includesStorageFiles:false,includesAuth:false,resources:[]};
const saveManifest=()=>writeFile(join(directory,'manifest.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o600});
await saveManifest();
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function request(path,extraHeaders={}){
  const response=await fetch(origin.origin+'/rest/v1/'+path,{headers:{...headers,...extraHeaders},signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!response.ok)throw new Error(`Snapshot request failed with HTTP ${response.status}; partial manifest retained.`);
  return response;
}
const schema=await(await request('',{Accept:'application/openapi+json'})).json();
await writeFile(join(directory,'api-schema.json'),JSON.stringify(schema),{mode:0o600});
const resources=Object.keys(schema.paths).filter(p=>/^\/[a-z][a-z0-9_]*$/.test(p)&&schema.definitions[p.slice(1)]).map(p=>p.slice(1)).sort();
if(!resources.length)throw new Error('No application resources discovered.');
for(const name of resources){
  const properties=schema.definitions[name].properties;
  const primaryKey=Object.keys(properties).filter(k=>properties[k].description?.includes('<pk/>'));
  const order=primaryKey.length?'&order='+primaryKey.map(k=>encodeURIComponent(k)+'.asc').join(','):'';
  const rows=[];let expected;
  do{
    const response=await request(name+'?select=*'+order,{Prefer:'count=exact',Range:`${rows.length}-${rows.length+499}`});
    const total=Number(response.headers.get('content-range')?.split('/')[1]);
    if(!Number.isInteger(total)||total<0)throw new Error('Exact snapshot count unavailable.');
    if(expected!==undefined&&total!==expected)throw new Error('Table changed during pagination; partial snapshot retained.');
    expected=total;
    const page=await response.json();
    if(!Array.isArray(page)||(!page.length&&rows.length<total))throw new Error('Incomplete snapshot page.');
    rows.push(...page);
  }while(rows.length<expected);
  if(rows.length!==expected)throw new Error('Snapshot count verification failed.');
  const file=name+'.json',bytes=Buffer.from(JSON.stringify(rows));
  await writeFile(join(directory,file),bytes,{mode:0o600});
  const copy=await readFile(join(directory,file));
  if(digest(copy)!==digest(bytes)||JSON.parse(copy.toString()).length!==expected)throw new Error('Snapshot file verification failed.');
  // All currently exposed application tables have primary keys; keyless
  // resources are kept distinct instead of reporting a view as another table.
  manifest.resources.push({name,kind:primaryKey.length?'table':'keyless-resource',primaryKey,rows:expected,file,bytes:bytes.length,sha256:digest(bytes)});
  await saveManifest();
}
manifest.complete=true;manifest.finishedAt=new Date().toISOString();
manifest.rows=manifest.resources.reduce((n,r)=>n+r.rows,0);
await saveManifest();
console.log(JSON.stringify({complete:true,project:manifest.project,tableResources:manifest.resources.filter(r=>r.kind==='table').length,keylessResources:manifest.resources.filter(r=>r.kind!=='table').map(r=>r.name),rows:manifest.rows,directory,filesVerified:true,transactional:false},null,2));
