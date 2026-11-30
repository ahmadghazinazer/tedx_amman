import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import jwt from 'jsonwebtoken';
import type {SupabaseClient} from '@supabase/supabase-js';
import {curationOutreachAttachments} from '../netlify/shared/curation-outreach';

const actor='59000000-0000-4000-8000-000000000001',candidate='59000000-0000-4000-8000-000000000002',resource='59000000-0000-4000-8000-000000000003',meeting='59000000-0000-4000-8000-000000000004';
function configure(){process.env.SUPABASE_URL='https://curation-outreach-fixture.supabase.co';process.env.SUPABASE_SERVICE_ROLE_KEY='synthetic-service-key';process.env.JWT_SECRET='synthetic-outreach-session-secret';process.env.EMAIL_JOB_ENCRYPTION_KEY='a'.repeat(64);}
function session(){return jwt.sign({id:actor,username:'fixture.curator',role:'Curation Team',sessionVersion:1},process.env.JWT_SECRET!,{algorithm:'HS256',issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel'});}
function event(body:unknown){return {httpMethod:'POST',headers:{authorization:'Bearer '+session()},body:JSON.stringify(body),isBase64Encoded:false} as never;}
async function endpoint(){configure();const{handler}=await import('../netlify/functions/curation-outreach');return async(body:unknown)=>{const response=await handler(event(body),{}as never,()=>{})as{statusCode:number;body:string};return{status:response.statusCode,data:JSON.parse(response.body)};};}
function provider(){
 const state={active:true,candidate:{id:candidate,name:'Synthetic Speaker',email:'speaker@example.test',stage:'new',version:1},files:[]as Array<Record<string,unknown>>,meetings:[]as Array<Record<string,unknown>>,receipt:null as Record<string,unknown>|null,queued:[]as Array<Record<string,unknown>>,reads:0};
 const fetcher=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  const url=new URL(String(input instanceof Request?input.url:input));
  if(url.pathname.endsWith('/admin_users'))return Response.json([{id:actor,username:'fixture.curator',role:'Curation Team',status:'active',session_version:1,totp_enabled:true,page_access:['/admin/curation','/admin/speakers']}]);
  if(url.pathname.endsWith('/curation_require_member'))return state.active?Response.json(null):Response.json({code:'42501',message:'Sensitive provider detail'},{status:403});
  if(url.pathname.endsWith('/curation_outreach_receipt'))return Response.json(state.receipt);
  if(url.pathname.endsWith('/curation_candidates')){state.reads++;return Response.json([state.candidate]);}
  if(url.pathname.endsWith('/curation_resources'))return Response.json(state.files);
  if(url.pathname.endsWith('/curation_meetings'))return Response.json(state.meetings);
  if(url.pathname.endsWith('/curation_outreach_requests'))return Response.json([]);
  if(url.pathname.endsWith('/curation_queue_outreach')){state.queued.push(JSON.parse(String(init?.body)));return Response.json({id:randomUUID(),jobId:randomUUID(),replayed:false,status:'QUEUED'});}
  throw Error('Unexpected synthetic provider request');
 })as typeof fetch;
 return{state,fetcher};
}
const draft=()=>({candidateId:candidate,version:1,subject:'A speaker conversation',body:'Dear Speaker,\n\nWe would value a conversation about your central idea.',meetingId:null,resourceIds:[]as string[]});

test('the outreach endpoint requires active membership and a review of the exact current attachments and meeting',async()=>{
 const original=globalThis.fetch,{state,fetcher}=provider();globalThis.fetch=fetcher;
 try{
  const call=await endpoint(),input=draft();
  assert.equal((await call({action:'send',...input,requestKey:randomUUID(),confirmSend:true})).status,400);assert.equal(state.queued.length,0);
  const file={id:resource,title:'Speaker outline',file_name:'outline.pdf',size_bytes:50,mime_type:'application/pdf',sha256:'a'.repeat(64),version:1};state.files=[file];input.resourceIds=[resource];
  const preview=await call({action:'preview',...input});assert.equal(preview.status,200);assert.equal(preview.data.recipient,'speaker@example.test');
  state.files=[{...file,version:2,sha256:'b'.repeat(64)}];
  const changed=await call({action:'send',...input,requestKey:randomUUID(),confirmSend:true,previewToken:preview.data.previewToken});assert.equal(changed.status,400);assert.equal(state.queued.length,0);
  const fresh=await call({action:'preview',...input});
  const queued=await call({action:'send',...input,requestKey:randomUUID(),confirmSend:true,previewToken:fresh.data.previewToken});assert.equal(queued.status,200);assert.equal(queued.data.status,'QUEUED');assert.deepEqual(state.queued[0].p_review,{meetingVersion:null,attachments:[{id:resource,version:2,sha256:'b'.repeat(64),size_bytes:50}]});
  assert.ok(!JSON.stringify(state.queued[0].p_payload).includes(input.body),'Queued email content must be encrypted');
  const meetingRow={id:meeting,title:'Speaker conversation',starts_at:new Date(Date.now()+3600000).toISOString(),ends_at:new Date(Date.now()+7200000).toISOString(),meeting_url:'https://meet.google.com/abc-defg-hij',version:2};state.meetings=[meetingRow];
  const meetingDraft={...draft(),meetingId:meeting};const meetingPreview=await call({action:'preview',...meetingDraft});assert.equal(meetingPreview.status,200);
  state.meetings=[{...meetingRow,version:3,starts_at:new Date(Date.now()+10800000).toISOString()}];
  assert.equal((await call({action:'send',...meetingDraft,requestKey:randomUUID(),confirmSend:true,previewToken:meetingPreview.data.previewToken})).status,400);assert.equal(state.queued.length,1);
  state.active=false;const revoked=await call({action:'preview',...draft()});assert.equal(revoked.status,403);assert.ok(!JSON.stringify(revoked.data).includes('Sensitive provider detail'));
 }finally{globalThis.fetch=original;}
});

test('a replay after delivery or cancellation returns its receipt before stale preview and candidate checks',async()=>{
 const original=globalThis.fetch,{state,fetcher}=provider();globalThis.fetch=fetcher;
 try{
  const call=await endpoint(),input={action:'send',...draft(),requestKey:randomUUID(),confirmSend:true,previewToken:'expired-preview'};
  state.candidate.version=2;state.candidate.stage='contacted';
  for(const status of ['SENT','CANCELLED','REVIEW']){
   state.receipt={id:input.requestKey,jobId:randomUUID(),replayed:true,status};
   const response=await call(input);assert.equal(response.status,200);assert.equal(response.data.status,status);assert.equal(response.data.replayed,true);
  }
  assert.equal(state.queued.length,0);assert.equal(state.reads,0,'A durable completed receipt must not depend on mutable candidate context');
 }finally{globalThis.fetch=original;}
});

function attachmentDb(options:{bytes?:Buffer;file?:Record<string,unknown>;snapshot?:Record<string,unknown>}={}){
 const bytes=options.bytes||Buffer.from('%PDF-1.7\nSynthetic private outline\n%%EOF'),sha256=createHash('sha256').update(bytes).digest('hex');let downloads=0;
 const snapshot={id:resource,version:1,sha256,size_bytes:bytes.length,...options.snapshot};
 const file={candidate_id:candidate,kind:'file',status:'active',storage_path:candidate+'/immutable.pdf',file_name:'outline.pdf',mime_type:'application/pdf',size_bytes:bytes.length,sha256,version:1,...options.file};
 const db={from:(table:string)=>({select(){return this;},eq(){return this;},maybeSingle:async()=>({data:table==='curation_outreach_requests'?{candidate_id:candidate,attachment_snapshot:[snapshot]}:file,error:null})}),storage:{from:(bucket:string)=>({download:async()=>{downloads++;assert.equal(bucket,'curation-documents');return{data:new Blob([bytes]),error:null};}})}}as unknown as SupabaseClient;
 return{db,bytes,get downloads(){return downloads;}};
}
test('outreach attachments verify private ownership, immutable version, size and actual SHA256 before delivery',async()=>{
 const job={id:randomUUID()} as import('../netlify/shared/email-jobs').EmailDeliveryJob;
 const good=attachmentDb({file:{file_name:'../private\r\noutline.pdf'}}),files=await curationOutreachAttachments(good.db,job);assert.equal(good.downloads,1);assert.equal(files.length,1);assert.deepEqual(files[0].content,good.bytes);assert.ok(!/[\r\n/\\]/.test(files[0].filename));
 for(const patch of [{candidate_id:randomUUID()},{status:'archived'},{version:2},{sha256:'b'.repeat(64)},{size_bytes:42}]){
  const bad=attachmentDb({file:patch});await assert.rejects(curationOutreachAttachments(bad.db,job),/changed/);assert.equal(bad.downloads,0);
 }
 const tampered=attachmentDb({file:{sha256:'b'.repeat(64)},snapshot:{sha256:'b'.repeat(64)}});await assert.rejects(curationOutreachAttachments(tampered.db,job),/verification failed/);assert.equal(tampered.downloads,1);
 const oversize=attachmentDb({file:{size_bytes:11*1024*1024},snapshot:{size_bytes:11*1024*1024}});await assert.rejects(curationOutreachAttachments(oversize.db,job),/size limit/);assert.equal(oversize.downloads,0);
});

test('outreach delivery uses the communication identity, excludes archive BCC and rechecks current eligibility',async()=>{
 configure();const {encryptEmailPayload,processEmailJob}=await import('../netlify/shared/email-jobs');
 const fixture=attachmentDb(),batch=randomUUID(),payload=encryptEmailPayload({subject:'Synthetic speaker conversation',html:'Synthetic message',audience:'CURATION_OUTREACH'},batch);let eligible=true,sends=0,status='';
 const db={...fixture.db,from:(table:string)=>table==='email_delivery_batches'?{select:()=>({eq:()=>({single:async()=>({data:{payload,requested_by:actor,email_type:'CURATION_OUTREACH'}})})})}:fixture.db.from(table),storage:fixture.db.storage,rpc:async(name:string,args:Record<string,unknown>)=>name==='curation_outreach_eligible'?{data:eligible}:(status=String(args.p_status),{data:true})} as unknown as SupabaseClient;
 const job={id:randomUUID(),batch_id:batch,recipient:'speaker@example.test',lease_token:randomUUID(),attempts:1,context:{kind:'CURATION_OUTREACH',requestId:randomUUID()}};
 await processEmailJob(db,job,async options=>{sends++;assert.equal(options.from,'"TEDxAmman Curation" <communication@tedxamman.org>');assert.equal(options.replyTo,'communication@tedxamman.org');assert.equal(options.skipBcc,true);assert.equal(options.attachments?.length,1);return{success:true,deliveryStatus:'SENT',attempts:1};});assert.equal(sends,1);assert.equal(status,'SENT');
 eligible=false;await processEmailJob(db,job,async()=>{throw Error('A revoked outreach must not reach SMTP');});assert.equal(status,'SKIPPED');assert.equal(sends,1);
});
