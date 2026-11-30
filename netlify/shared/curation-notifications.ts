import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {escapeHtml} from './public-request';

export interface CurationNotification {id:string;channel:'email'|'whatsapp';name:string;email:string;kind:string;subject:string;body:string}
export function curationEmail(input:{title:string;name:string;body:string;meetingUrl?:string;calendarUrl?:string}){
 const safeLink=(value:string|undefined,host:string)=>{try{const url=new URL(value||'');return url.protocol==='https:'&&url.hostname===host&&!url.username&&!url.password?url.href:'';}catch{return '';}};
 const meeting=safeLink(input.meetingUrl,'meet.google.com'),calendar=safeLink(input.calendarUrl,'www.google.com')||safeLink(input.calendarUrl,'calendar.google.com');
 const paragraphs=input.body.split(/\n\n+/).filter(Boolean).map(p=>`<p style="line-height:1.8;color:#444">${escapeHtml(p).replace(/\n/g,'<br>')}</p>`).join('');
 return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b"><div style="max-width:620px;margin:28px auto;background:#fff;border-top:5px solid #e62b1e;padding:32px"><p style="font-size:24px;font-weight:800"><span style="color:#e62b1e">TEDx</span>Amman</p><p style="font-size:11px;color:#777;letter-spacing:2px">CURATION TEAM · BEYOND WHY</p><h1 style="font-size:24px;line-height:1.4">${escapeHtml(input.title)}</h1><p>Hello ${escapeHtml(input.name)},</p>${paragraphs}${meeting?`<p><a href="${escapeHtml(meeting)}" style="display:inline-block;background:#c92318;color:#fff;padding:13px 20px;text-decoration:none;border-radius:6px">Join Google Meet</a></p>`:''}${calendar?`<p><a href="${escapeHtml(calendar)}">Open calendar invitation</a></p>`:''}<p><a href="https://tedxamman.org/admin/curation">Open your Curation workspace →</a></p><p style="line-height:1.8">Thank you for the care you bring to TEDxAmman.<br><strong>Ahmad Al-Nazer &amp; Tareq Sarayji</strong><br>TEDxAmman Management Team</p><p style="font-size:11px;color:#777">All meeting times use Amman time. Notification preferences are available in your Curation workspace.</p></div></body></html>`;
}

export async function prepareCurationNotifications(db:SupabaseClient){
 const {data,error}=await db.rpc('curation_notification_tick');if(error)throw new Error('Curation notification preparation unavailable.');
 let queued=0;
 for(const notification of (data||[]) as CurationNotification[]){
  const batch=randomUUID();let payload=null;
  if(notification.channel==='email'){
   const {encryptEmailPayload}=await import('./email-jobs');
   const meetingUrl=notification.body.match(/https:\/\/meet\.google\.com\/[a-z0-9-]+/i)?.[0];
   payload=encryptEmailPayload({subject:'TEDxAmman — '+notification.subject,html:curationEmail({title:notification.subject,name:notification.name,body:notification.body,meetingUrl}),audience:'CURATION_TEAM'},batch);
  }
  const result=await db.rpc('curation_commit_notification',{p_id:notification.id,p_batch:batch,p_payload:payload});if(result.error)throw new Error('Curation notification queue unavailable.');if(result.data===true)queued++;
 }
 return queued;
}
