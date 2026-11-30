import type{Handler}from'@netlify/functions';
import{randomUUID}from'node:crypto';
import{createClient}from'@supabase/supabase-js';
import{verifyAdminRequest,AdminAuthorizationError,getCorsHeaders}from'../shared/admin-security';
import{adminId,adminRecord,AdminInputError,parseAdminBody}from'../shared/admin-input';
import{curationOutreachEmail,OUTREACH_TEMPLATES,signOutreachPreview,verifyOutreachPreview,type CurationOutreachDraft,type CurationOutreachReview}from'../shared/curation-outreach';
class OutreachInputError extends AdminInputError { constructor(message:string,status:number){super(message);this.statusCode=status;} }
const db=createClient(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'',process.env.SUPABASE_SERVICE_ROLE_KEY||'',{db:{retry:false}});
function fields(input:Record<string,unknown>):CurationOutreachDraft{
 const subject=String(input.subject||'').trim(),body=String(input.body||'').trim();if(!subject||subject.length>180||/[\r\n]/.test(subject)||!body||body.length>6000)throw new AdminInputError('Use a subject of at most 180 characters and a message of at most 6,000 characters.');
 const resources=input.resourceIds??[];if(!Array.isArray(resources)||resources.length>2)throw new AdminInputError('Choose at most two files.');
 return{subject,body,meetingId:input.meetingId?adminId(input.meetingId):null,resourceIds:[...new Set(resources.map(adminId))].sort()};
}
async function context(candidateId:string){
 const{data:c,error}=await db.from('curation_candidates').select('id,name,email,stage,version').eq('id',candidateId).maybeSingle();if(error)throw error;if(!c)throw new OutreachInputError('Speaker prospect not found.',404);
 const[resources,meetings,history]=await Promise.all([
  db.from('curation_resources').select('id,title,file_name,size_bytes,mime_type,sha256,version').eq('candidate_id',candidateId).eq('kind','file').eq('status','active'),
  db.from('curation_meetings').select('id,title,starts_at,ends_at,meeting_url,version').eq('candidate_id',candidateId).eq('status','scheduled').gt('starts_at',new Date().toISOString()).gt('last_synced_at',new Date(Date.now()-15*60000).toISOString()).is('error_code',null),
  db.from('curation_outreach_requests').select('request_id,subject,message_text,recipient,created_at,completed_at,delivery_status,job_id').eq('candidate_id',candidateId).order('created_at',{ascending:false}).limit(30)
 ]);if(resources.error||meetings.error||history.error)throw Error('Outreach context unavailable');
 let items=history.data||[];if(items.length){const jobs=await db.from('email_delivery_jobs').select('id,status,completed_at').in('id',items.map(i=>i.job_id));if(jobs.error)throw Error('Delivery history unavailable');items=items.map(i=>({...i,delivery_status:jobs.data?.find(j=>j.id===i.job_id)?.status||i.delivery_status,completed_at:jobs.data?.find(j=>j.id===i.job_id)?.completed_at||i.completed_at}));}
 return{candidate:c,resources:resources.data||[],meetings:meetings.data||[],history:items,templates:OUTREACH_TEMPLATES};
}
export const handler:Handler=async event=>{
 const headers=getCorsHeaders(event,'GET, POST, OPTIONS'),reply=(statusCode:number,data:unknown)=>({statusCode,headers,body:JSON.stringify(data)});
 if(event.httpMethod==='OPTIONS')return reply(204,{});if(!['GET','POST'].includes(event.httpMethod))return reply(405,{error:'Method not allowed.'});
 try{
  const admin=await verifyAdminRequest(event.headers.authorization||event.headers.Authorization,db,['Super Admin','Curation Team'],{pages:['/admin/curation']});
  // Super-admin identity and active Curation membership are enforced in SQL
  // even when the operation is a read or a preview rather than a queued send.
  const access=await db.rpc('curation_require_member',{p_admin:admin.id});if(access.error)throw new AdminAuthorizationError('Curation access is unavailable.',403);
  if(event.httpMethod==='GET')return reply(200,await context(adminId(event.queryStringParameters?.candidate)));
  const input=adminRecord(parseAdminBody(event.body,event.isBase64Encoded)),action=String(input.action||'');
  if(action==='cancel'){
   const{data,error}=await db.rpc('curation_cancel_outreach',{p_admin:admin.id,p_request:adminId(input.id)});if(error)throw error;return reply(200,data);
  }
  if(!['preview','send'].includes(action))throw new AdminInputError('Choose preview or send.');
  const candidateId=adminId(input.candidateId),draft=fields(input);
  if(!Number.isSafeInteger(input.version))throw new AdminInputError('Choose a current speaker record and preview the message.');
  const requestKey=action==='send'?adminId(input.requestKey):null;
  if(action==='send'){
   if(input.confirmSend!==true)throw new AdminInputError('Preview this exact message and confirm its recipient before sending.');
   // Recover an earlier request before checking a now-expired preview or a
   // candidate version advanced by successful delivery. This never sends again.
   const receipt=await db.rpc('curation_outreach_receipt',{p_admin:admin.id,p_request:requestKey,p_input:{candidate:candidateId,version:input.version,subject:draft.subject,body:draft.body,meeting:draft.meetingId,resources:draft.resourceIds}});
   if(receipt.error)throw receipt.error;if(receipt.data)return reply(200,receipt.data);
  }
  const snapshot=await context(candidateId),c=snapshot.candidate;
  if(!Number.isSafeInteger(input.version)||Number(input.version)!==c.version)throw new OutreachInputError('The speaker record changed. Refresh and preview again.',409);
  if(['declined','withdrawn'].includes(c.stage)||!/^\S+@\S+\.\S+$/.test(c.email))throw new AdminInputError('Save a current email on an active speaker prospect before composing outreach.');
  const selected=snapshot.resources.filter(r=>draft.resourceIds.includes(r.id));if(selected.length!==draft.resourceIds.length||selected.reduce((n,r)=>n+Number(r.size_bytes),0)>10*1024*1024)throw new AdminInputError('Choose this speaker’s current files, totaling at most 10 MB.');
  const meeting=draft.meetingId?snapshot.meetings.find(m=>m.id===draft.meetingId):undefined;if(draft.meetingId&&!meeting)throw new AdminInputError('Choose a confirmed, recently synced future meeting for this speaker.');
  const{prepareEmailPresentation}=await import('../shared/email-presentation');const html=prepareEmailPresentation(curationOutreachEmail(c.name,draft.body,meeting),draft.subject).html;
  const review:CurationOutreachReview={recipient:c.email.toLowerCase(),html,meetingVersion:meeting?.version??null,attachments:selected.map(r=>({id:r.id,version:r.version,sha256:r.sha256,size_bytes:Number(r.size_bytes),file_name:r.file_name,mime_type:r.mime_type})).sort((a,b)=>a.id.localeCompare(b.id))};
  if(action==='preview')return reply(200,{html,subject:draft.subject,recipient:c.email,attachments:selected.map(r=>({id:r.id,name:r.file_name,size:r.size_bytes})),previewToken:signOutreachPreview(admin.id,c.id,c.version,draft,Date.now(),review)});
  if(!verifyOutreachPreview(String(input.previewToken||''),admin.id,c.id,c.version,draft,Date.now(),review))throw new AdminInputError('The message, meeting or selected files changed. Preview the exact message again before sending.');
  const{encryptEmailPayload}=await import('../shared/email-jobs');const batch=randomUUID();const payload=encryptEmailPayload({subject:draft.subject,html,audience:'CURATION_OUTREACH'},batch);
  const{data,error}=await db.rpc('curation_queue_outreach',{p_admin:admin.id,p_request:requestKey,p_candidate:c.id,p_version:c.version,p_subject:draft.subject,p_body:draft.body,p_meeting:draft.meetingId,p_resources:draft.resourceIds,p_batch:batch,p_payload:payload,p_review:{meetingVersion:review.meetingVersion,attachments:review.attachments.map(({id,version,sha256,size_bytes})=>({id,version,sha256,size_bytes}))}});if(error)throw error;
  return reply(200,data);
 }catch(error){if(error instanceof AdminAuthorizationError||error instanceof AdminInputError)return reply(error.statusCode,{error:error.message});const code=(error as{code?:string}).code;const status=code==='42501'?403:['40001','55P03','54000','23505'].includes(code||'')?409:code==='22023'?400:503;return reply(status,{error:status===409?'This message or speaker changed, or an earlier message is pending. Refresh the history and preview again.':status===403?'Curation access is unavailable.':status===400?'Check the recipient, message, meeting and selected files.':'Outreach is temporarily unavailable. Check delivery history before trying again.'});}
};
