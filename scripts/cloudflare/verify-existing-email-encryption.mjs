import {readFile,writeFile} from 'node:fs/promises';
import {createDecipheriv} from 'node:crypto';
const env=JSON.parse(await readFile('.cloudflare/production-secrets.json','utf8'));
const headers={apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`};
async function read(path){const r=await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`,{headers,signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error('Read-only email encryption check HTTP '+r.status);return r.json();}
const raw=env.EMAIL_JOB_ENCRYPTION_KEY;const key=Buffer.from(raw,/^[a-f0-9]{64}$/i.test(raw)?'hex':'base64');
if(key.length!==32)throw new Error('Invalid original email encryption key.');
let checked=0;let historicalFailures=0;let pendingFailures=0;let pendingChecked=0;
function verify(payload,batchId){if(!payload)return;const d=createDecipheriv('aes-256-gcm',key,Buffer.from(payload.iv,'base64'));d.setAAD(Buffer.from(`tedx-email-v1:${batchId}`));d.setAuthTag(Buffer.from(payload.tag,'base64'));const bytes=Buffer.concat([d.update(Buffer.from(payload.ciphertext,'base64')),d.final()]);try{const content=JSON.parse(bytes.toString('utf8'));if(typeof content.html!=='string'||typeof content.subject!=='string')throw new Error('Unexpected original encrypted content.');checked++;}finally{bytes.fill(0);}}
try{
 const batches=await read('email_delivery_batches?select=id,payload&payload=not.is.null&order=created_at.desc&limit=10');
 const jobs=await read('email_delivery_jobs?select=batch_id,payload&payload=not.is.null&limit=10');
 for(const b of batches){try{verify(b.payload,b.id);}catch{historicalFailures++;}}for(const j of jobs){try{verify(j.payload,j.batch_id);}catch{historicalFailures++;}}
 const pending=await read('email_delivery_jobs?select=batch_id,payload,status&status=in.(QUEUED,SENDING)&limit=1000');
 for(const job of pending){let payload=job.payload;if(!payload){const batch=await read(`email_delivery_batches?select=payload&id=eq.${job.batch_id}&limit=1`);payload=batch[0]?.payload;}try{if(!payload)throw new Error('Missing content');verify(payload,job.batch_id);pendingChecked++;}catch{pendingFailures++;}}
 const receipt={checkedAt:new Date().toISOString(),originalEncryptedPayloadsVerified:checked,historicalFailures,pendingPayloadsVerified:pendingChecked,pendingFailures,decryptionPassed:pendingFailures===0,productionMutations:0,customerEmailsSent:0};
 await writeFile('.cloudflare/existing-email-encryption-verification.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));
}finally{key.fill(0);}
