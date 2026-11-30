import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';

import {sponsorshipEmail} from './sponsor-meeting-email';
interface Notification {id:string;channel:string;name:string;email:string;kind:string;body:string}
export async function prepareSponsorshipNotifications(db:SupabaseClient){
 const {data,error}=await db.rpc('sponsor_notification_tick');if(error)throw new Error('Sponsorship notification preparation failed.');
 let queued=0;
 for(const notification of (data||[]) as Notification[]){
  const batchId=randomUUID();let payload=null;
  if(notification.channel==='email'){const {encryptEmailPayload}=await import('./email-jobs');const title=notification.kind==='meeting_manual'?'A kind reminder about your upcoming meeting':notification.kind==='meeting_invited'?"You're invited to a TEDxAmman meeting":notification.kind==='meeting_morning'?"A friendly reminder about today's meeting":notification.kind==='meeting_1h'?'Your meeting begins in one hour':notification.kind==='meeting_updated'?'Your meeting details have changed':'Your TEDxAmman sponsorship update';const body=notification.body.replace(/^Hello[^,\n]{0,100},\s*/,'').replace(/\n\nhttps:\/\/tedxamman\.org\/admin\/sponsorship\nTEDxAmman Management Team$/,'');const joinUrl=body.match(/https:\/\/meet\.google\.com\/[^\s]+/)?.[0]||'';payload=encryptEmailPayload({subject:'TEDxAmman — '+title,html:sponsorshipEmail({title,body,name:notification.name,joinUrl}),audience:'SPONSORSHIP_TEAM'},batchId);}
  const result=await db.rpc('sponsor_commit_notification',{p_id:notification.id,p_batch:batchId,p_payload:payload});if(result.error)throw new Error('Sponsorship notification could not be linked to its delivery queue.');if(result.data===true)queued++;
 }
 return queued;
}
