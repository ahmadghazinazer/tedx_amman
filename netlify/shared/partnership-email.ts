import {createHash,randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {getGoogleAccessToken,invalidateGoogleAccessToken} from './google-calendar';
import {encryptEmailPayload,type EmailDeliveryJob} from './email-jobs';
import {prepareEmailPresentation} from './email-presentation';
import {escapeHtml,publicEmail} from './public-request';
import {AdminInputError,adminId,adminText} from './admin-input';
export class PartnerInputError extends AdminInputError {constructor(message:string,status=400){super(message);this.statusCode=status;}}
export interface PartnerComposition {opening:string;focus:string;nextStep:string;subject:string;recipientNames:string;mode:'outreach'|'followup'|'test'}
export interface PartnerMeetingContext {event:{id:string;event_id?:string;calendar_id?:string;starts_at:string;ends_at:string;version:number};account:{id:string;version:number;company_name:string;contact_name:string;contact_email:string};teamEmails:string[]}
export async function partnerRpc(db:SupabaseClient,name:string,args:Record<string,unknown>){const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data;}
export function composePartnerEmail(company:string,c:PartnerComposition){
 const follow=c.mode==='followup';
 const subject=(c.subject||`TEDxAmman 2027 × ${company} — ${follow?'Thank you for meeting with us':'An invitation to partner'}`).replace(/[\r\n]+/g,' ').slice(0,180);
 const greeting=c.recipientNames||company+' team';
 const opening=c.opening||(follow?'Thank you for taking the time to meet with us and explore a potential partnership with TEDxAmman 2027. We appreciated the conversation and the opportunity to learn more about your priorities.':'I’m reaching out on behalf of the TEDxAmman 2027 organising team to explore a partnership with '+company+'. We would welcome the opportunity to discuss where our work and your priorities meet.');
 const focus=c.focus||(follow?'We look forward to continuing the conversation and exploring how we can build a thoughtful, successful partnership together.':'TEDxAmman brings people together through ideas, meaningful conversations and a shared commitment to our community. We would love to explore how your organisation could contribute to that experience.');
 const next=c.nextStep||(follow?'Please find our TEDxAmman 2027 partnership proposal attached for your review. We would be happy to answer any questions and discuss a suitable next step at your convenience.':'Our TEDxAmman 2027 partnership proposal is attached. Would you be available for a short conversation to explore the opportunity? Please reply with a time that works for you.');
 const body=[`Dear ${greeting},`,opening,focus,next,'Thank you for your time and consideration.','Warm regards,\nTEDxAmman Partnerships Team\ncommunication@tedxamman.org'];
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f3f3f5;color:#29292e;font:16px Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:white;border-radius:12px;overflow:hidden"><tr><td style="padding:28px;background:#151517;border-top:5px solid #e62b1e"><div style="font-size:30px;font-weight:800;color:white"><span style="color:#e62b1e">TEDx</span>Amman</div><div style="color:#bbb;font-size:12px;letter-spacing:2px;margin-top:12px">PARTNERSHIPS · 2027</div></td></tr><tr><td style="padding:28px"><h1 style="font-size:25px;line-height:1.35;color:#19191d;margin:0 0 24px">${follow?'Thank you for the conversation':'Let’s build something meaningful'}</h1>${body.map(p=>`<p style="margin:0 0 20px;line-height:1.8">${escapeHtml(p).replaceAll('\n','<br>')}</p>`).join('')}<div style="padding:16px;border:1px solid #e7e7eb;border-radius:8px;font-size:13px;line-height:1.7"><strong>Attached for your review</strong><br>TEDxAmman 2027 Partnership Proposal · PDF</div></td></tr></table></td></tr></table></body></html>`;
 return {subject,html:prepareEmailPresentation(html,subject).html};
}
export function cleanPartnerComposition(input:Record<string,unknown>,mode:PartnerComposition['mode']):PartnerComposition{
 return {mode,opening:adminText(input.opening,'Opening',1600),focus:adminText(input.focus,'Partnership focus',1600),nextStep:adminText(input.nextStep,'Next step',1200),subject:adminText(input.subject,'Subject',180).replace(/[\r\n]/g,' '),recipientNames:adminText(input.recipientNames,'Contact names',180)};
}
export function externalMeetingGuests(event:Record<string,unknown>,ctx:PartnerMeetingContext){
 const e=event as {id?:string;status?:string;visibility?:string;attendeesOmitted?:boolean;start?:{dateTime?:string};end?:{dateTime?:string};attendees?:Array<{email?:string;displayName?:string;responseStatus?:string;self?:boolean;resource?:boolean}>};
 if(e.id!==ctx.event.event_id||e.status==='cancelled'||['private','confidential'].includes(e.visibility||'')||e.attendeesOmitted||!Array.isArray(e.attendees)||e.attendees.length>200||Date.parse(e.start?.dateTime||'')!==Date.parse(ctx.event.starts_at)||Date.parse(e.end?.dateTime||'')!==Date.parse(ctx.event.ends_at))throw new PartnerInputError('The Google invitation changed or its guest list is incomplete. Sync the calendar and review the meeting again.',409);
 const team=new Set(ctx.teamEmails.map(v=>v.toLowerCase()));const guests=new Map<string,{email:string;name:string}>();
 for(const a of e.attendees){if(!a.email||a.self||a.resource||a.responseStatus==='declined')continue;let email;try{email=publicEmail(a.email);}catch{continue;}if(email.endsWith('@tedxamman.org')||team.has(email))continue;guests.set(email,{email,name:String(a.displayName||'').slice(0,180)});}
 return [...guests.values()];
}
export async function readPartnerGuests(ctx:PartnerMeetingContext,fetcher:typeof fetch=fetch){
 if(!ctx.event.event_id){if(!ctx.account.contact_email)return [];return [{email:publicEmail(ctx.account.contact_email),name:ctx.account.contact_name}];}
 if(!['communication@tedxamman.org','a.alnazer@tedxamman.org'].includes(ctx.event.calendar_id||''))throw new PartnerInputError('Calendar access needs management review.',409);
 const token=await getGoogleAccessToken();if(!token)throw new PartnerInputError('Google Calendar needs to be reconnected.',503);
 const response=await fetcher('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(ctx.event.calendar_id!)+'/events/'+encodeURIComponent(ctx.event.event_id),{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(8000)});
 if(response.status===401)invalidateGoogleAccessToken();
 if(!response.ok)throw new PartnerInputError('The current Google guest list could not be verified. No email was sent.',503);
 return externalMeetingGuests(await response.json(),ctx);
}
export async function partnershipDraft(db:SupabaseClient,actor:string,b:Record<string,unknown>){
 if(b.mode!==undefined&&!['outreach','followup','test'].includes(String(b.mode)))throw new PartnerInputError('Choose a valid message type.');
 const mode=b.mode==='followup'?'followup':b.mode==='test'?'test':'outreach';
 const report=await partnerRpc(db,'partner_communication_report',{p_admin:actor});
 const account=report.accounts.find((a:{id:string})=>a.id===adminId(b.sponsorId));
 if(!account)throw new PartnerInputError('Choose a partner from the directory.');
 let guests:Array<{email:string;name:string}>=[];
 if(mode==='followup'){
  if(!['calendar','meeting'].includes(String(b.source))||!Number.isSafeInteger(b.eventVersion))throw new PartnerInputError('Choose a valid completed meeting.');
  const ctx=await partnerRpc(db,'partner_meeting_context',{p_admin:actor,p_source:b.source,p_id:adminId(b.eventId),p_version:b.eventVersion}) as PartnerMeetingContext;
  if(ctx.account.id!==account.id)throw new PartnerInputError('The selected partner does not match this meeting.');
  guests=await readPartnerGuests(ctx);
 }
 const composition=cleanPartnerComposition(b,mode);const content=composePartnerEmail(account.company_name,composition);
 if(!report.proposal)throw new PartnerInputError('The partnership proposal is not available yet.',503);
 return {account,guests,composition,...content,proposal:report.proposal};
}
export async function queuePartnershipEmail(db:SupabaseClient,actor:string,b:Record<string,unknown>){
 await partnerRpc(db,'partner_require_access',{p_admin:actor});
 const request=adminId(b.requestKey);
 const fingerprint=createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(b).filter(([k])=>k!=='action').sort(([a],[c])=>a.localeCompare(c))))).digest('hex');
 const previous=await db.from('partner_email_requests').select('batch_id,fingerprint,admin_id').eq('id',request).maybeSingle();if(previous.error)throw Error('Unable to check the previous request.');
 if(previous.data){if(previous.data.admin_id!==actor||previous.data.fingerprint!==fingerprint)throw new PartnerInputError('The request changed. Start a new reviewed draft.',409);const r=await db.from('partner_email_deliveries').select('job_id',{count:'exact',head:true}).eq('request_id',request);if(r.error)throw Error('Unable to read sending status.');return {batchId:previous.data.batch_id,count:r.count,replayed:true};}
 const d=await partnershipDraft(db,actor,b);
 if(!Array.isArray(b.recipients)||b.recipients.length<1||b.recipients.length>10)throw new PartnerInputError('Choose one to ten recipients.');
 const recipients=[...new Set(b.recipients.map(publicEmail))];
 if(d.composition.mode==='followup'&&(b.meetingHeld!==true||recipients.some(email=>!d.guests.some(g=>g.email===email))))throw new PartnerInputError('Confirm the meeting took place and select current external partner guests.');
 const batch=randomUUID();const items=recipients.map(recipient=>({id:randomUUID(),recipient,payload:encryptEmailPayload({subject:d.subject,html:d.html,audience:'PARTNERSHIPS'},batch)}));
 return partnerRpc(db,'partner_queue_email',{p_admin:actor,p_request:request,p_fingerprint:fingerprint,p_batch:batch,p_subject:d.subject,p_data:{mode:d.composition.mode,sponsorId:d.account.id,accountVersion:d.account.version,proposalId:d.proposal.id,...(d.composition.mode==='followup'?{source:b.source,eventId:b.eventId,eventVersion:b.eventVersion,meetingHeld:true}:{})},p_items:items});
}
export async function partnerDeliveryAttachment(db:SupabaseClient,job:EmailDeliveryJob){
 const request=await db.from('partner_email_requests').select('*').eq('id',String(job.context?.requestId)).single();if(request.error)throw Error('Partnership sending intent unavailable.');
 if(request.data.mode==='followup'){
  const ctx=await partnerRpc(db,'partner_meeting_context',{p_admin:request.data.admin_id,p_source:request.data.entity_type,p_id:request.data.entity_id,p_version:request.data.entity_version});
  const guests=await readPartnerGuests(ctx);if(!guests.some(g=>g.email===job.recipient))return null;
 }
 const result=await db.from('partner_proposals').select('bucket,path,filename,size,sha256').eq('id',request.data.proposal_id).eq('active',true).single();if(result.error)throw Error('Proposal metadata unavailable.');
 const p=result.data;if(p.bucket!=='partnership-proposals'||p.size>18000000||p.size<1||!/^proposals\/[a-f0-9-]+\.pdf$/.test(p.path))throw Error('Invalid proposal registry entry.');
 const object=await db.storage.from(p.bucket).download(p.path);if(object.error)throw Error('Private proposal download unavailable.');
 const bytes=Buffer.from(await object.data.arrayBuffer());if(bytes.length!==p.size||bytes.subarray(0,5).toString()!=='%PDF-'||createHash('sha256').update(bytes).digest('hex')!==p.sha256)throw Error('Private proposal integrity check failed.');
 return {filename:p.filename,content:bytes,contentType:'application/pdf'};
}
