import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {EmailDeliveryJob} from './email-jobs';
import {escapeHtml} from './public-request';
export interface CurationOutreachDraft {subject:string;body:string;meetingId:string|null;resourceIds:string[]}
export interface CurationOutreachReview {recipient:string;html:string;meetingVersion:number|null;attachments:Array<{id:string;version:number;sha256:string;size_bytes:number;file_name:string;mime_type:string}>}
export const OUTREACH_TEMPLATES=[
 {id:'introduction',label:'Start a conversation',subject:'A conversation about your idea — TEDxAmman2027',body:'Dear {name},\n\nI hope you are well. I’m reaching out from the TEDxAmman Curation Team as we develop Beyond Why for our2027 edition. We would be pleased to learn more about the central idea you would like to share and the perspective behind it.\n\nCould you send us a short overview of the idea, the evidence or experience that supports it, and the one takeaway you would like the audience to remember? If you have a relevant talk or article, please feel free to include it.\n\nWe would welcome a conversation to explore the idea together. Thank you for your time and interest in TEDxAmman.'},
 {id:'call',label:'Invite to a curation conversation',subject:'Let’s explore your idea together — TEDxAmman2027',body:'Dear {name},\n\nThank you for sharing your idea with TEDxAmman. We would be pleased to meet online to explore its central message, supporting evidence and potential connection with Beyond Why.\n\nPlease find the confirmed meeting details below. It would be helpful to come prepared with a brief outline of the idea and the main takeaway you would like our audience to remember.\n\nWe look forward to speaking with you.'},
 {id:'thanks',label:'Thank you after a meeting',subject:'Thank you for the conversation — TEDxAmman2027',body:'Dear {name},\n\nThank you for taking the time to meet with the TEDxAmman Curation Team. We appreciated hearing your perspective and exploring the idea together.\n\nAs a next step, please share a short outline covering the central idea, the key supporting evidence and the audience takeaway. We will review it and follow up with our questions and proposed next steps.\n\nThank you again for your time and thoughtful contribution.'},
 {id:'outline',label:'Request a talk outline',subject:'Your talk outline and next steps — TEDxAmman2027',body:'Dear {name},\n\nI hope you are well. As we continue developing your idea with the Curation Team, could you please share your latest talk outline? A clear central idea, supporting evidence, story structure and intended audience takeaway will help us provide useful feedback.\n\nPlease also let us know if there are any practical questions or support needs we should discuss. We will confirm the next review step with you.\n\nThank you for the care you are putting into this process.'},
 {id:'followup',label:'A gentle follow-up',subject:'Following up on our next step — TEDxAmman2027',body:'Dear {name},\n\nI hope you are doing well. I’m following up on our recent conversation and the materials we discussed. When convenient, could you let us know where things stand and share an expected date for the next step?\n\nIf you need clarification or support from the Curation Team, please let us know. We would be happy to help.\n\nThank you, and we look forward to hearing from you.'}
].map(t=>({...t,subject:t.subject.replaceAll('TEDxAmman2027','TEDxAmman 2027'),body:t.body.replaceAll('our2027','our 2027')}));
function previewKey(){const key=process.env.JWT_SECRET;if(!key)throw Error('Preview signing is unavailable');return key;}
function fingerprint(actor:string,candidate:string,version:number,draft:CurationOutreachDraft,review?:CurationOutreachReview){return JSON.stringify({actor,candidate,version,...draft,review});}
export function signOutreachPreview(actor:string,candidate:string,version:number,draft:CurationOutreachDraft,now=Date.now(),review?:CurationOutreachReview){
 const expires=now+15*60000,payload=String(expires)+':'+fingerprint(actor,candidate,version,draft,review);return expires+'.'+createHmac('sha256',previewKey()).update(payload).digest('hex');
}
export function verifyOutreachPreview(token:string,actor:string,candidate:string,version:number,draft:CurationOutreachDraft,now=Date.now(),review?:CurationOutreachReview){
 const match=token.match(/^(\d{13})\.([a-f0-9]{64})$/);if(!match)return false;const expires=Number(match[1]);if(expires<now||expires>now+15*60000)return false;
 const expected=createHmac('sha256',previewKey()).update(match[1]+':'+fingerprint(actor,candidate,version,draft,review)).digest();return timingSafeEqual(expected,Buffer.from(match[2],'hex'));
}
export function curationOutreachEmail(name:string,body:string,meeting?:{title:string;starts_at:string;ends_at:string;meeting_url:string}){
 const paragraphs=body.split(/\n\n+/).filter(Boolean).map(p=>`<p style="line-height:1.85;margin:0 0 18px">${escapeHtml(p).replace(/\n/g,'<br>')}</p>`).join('');
 let meetingHtml='';if(meeting&&/^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(meeting.meeting_url)){
 const when=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',dateStyle:'full',timeStyle:'short'}).format(new Date(meeting.starts_at));
 meetingHtml=`<div style="border:1px solid #e9e9ed;border-left:4px solid #e62b1e;border-radius:8px;padding:20px;margin:24px 0"><strong>${escapeHtml(meeting.title)}</strong><p style="line-height:1.8">${escapeHtml(when)} · Amman time</p><a style="display:inline-block;background:#c92318;color:#fff;text-decoration:none;border-radius:6px;padding:12px 18px" href="${escapeHtml(meeting.meeting_url)}">Join Google Meet</a></div>`;}
 return `<!doctype html><html><body style="margin:0;background:#f5f5f6;color:#27272b;font-family:Arial,sans-serif"><div style="max-width:640px;margin:28px auto;background:white;border-top:5px solid #e62b1e;padding:32px"><p style="font-size:26px;font-weight:800;margin:0 0 28px"><span style="color:#e62b1e">TEDx</span>Amman</p><p style="font-size:11px;color:#777;letter-spacing:2px;margin-bottom:24px">CURATION / BEYOND WHY</p>${paragraphs}${meetingHtml}<p style="line-height:1.8;margin-top:28px">Warm regards,<br><strong>TEDxAmman Curation Team</strong><br>Ahmad Al Kayid &amp; Marah Qatouni<br><a href="mailto:communication@tedxamman.org">communication@tedxamman.org</a></p></div></body></html>`;
}
export async function curationOutreachAttachments(db:SupabaseClient,job:EmailDeliveryJob){
 const {data:request,error}=await db.from('curation_outreach_requests').select('candidate_id,attachment_snapshot').eq('job_id',job.id).maybeSingle();if(error||!request)throw Error('Outreach file context unavailable');
 const files=[];let total=0;
 for(const item of request.attachment_snapshot as Array<{id:string;version:number;sha256:string;size_bytes:number}>){
  const {data:file,error:readError}=await db.from('curation_resources').select('candidate_id,kind,status,storage_path,file_name,mime_type,size_bytes,sha256,version').eq('id',item.id).maybeSingle();
  if(readError||!file||file.candidate_id!==request.candidate_id||file.kind!=='file'||file.status!=='active'||file.version!==item.version||file.sha256!==item.sha256||file.size_bytes!==item.size_bytes)throw Error('Selected outreach file changed');
  total+=file.size_bytes;if(total>10*1024*1024)throw Error('Outreach attachment size limit');
  const {data:download,error:downloadError}=await db.storage.from('curation-documents').download(file.storage_path);if(downloadError||!download)throw Error('Private outreach file unavailable');
  const bytes=Buffer.from(await download.arrayBuffer());if(bytes.length!==file.size_bytes||createHash('sha256').update(bytes).digest('hex')!==file.sha256)throw Error('Outreach attachment verification failed');
  files.push({filename:String(file.file_name||'TEDxAmman document').replace(/[\r\n/\\]/g,'_'),content:bytes,contentType:file.mime_type});
 }
 return files;
}
