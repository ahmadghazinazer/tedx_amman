import {createHash,randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {getGoogleAccessToken,invalidateGoogleAccessToken} from './google-calendar';
import {normalizeSponsorCalendarEvent,type GoogleEvent,type CalendarMember} from './sponsor-calendar';
import {sponsorshipEmail} from './sponsor-meeting-email';
export interface CalendarOperation {id:string;lease:string;google_event_id:string;title:string;starts_at:string;ends_at:string;location:string;agenda:string;company_name:string;attendees:Array<{email:string;name:string}>;members:CalendarMember[]}
export class MeetingOperationError extends Error{constructor(public code:string){super(code);}}
type ProviderEvent=GoogleEvent&{extendedProperties?:{private?:{tedxSponsorOperation?:string}};conferenceData?:NonNullable<GoogleEvent['conferenceData']>&{createRequest?:{status?:{statusCode?:string}}}};
export async function ensureGoogleSponsorMeeting(o:CalendarOperation,token:string,fetcher:typeof fetch=fetch):Promise<ProviderEvent>{
 const base='https://www.googleapis.com/calendar/v3/calendars/communication%40tedxamman.org/events',eventUrl=base+'/'+encodeURIComponent(o.google_event_id);
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const get=()=>fetcher(eventUrl,{headers,signal:AbortSignal.timeout(5000)});
 let response:Response;try{response=await get();if(response.status===404){response=await fetcher(base+'?conferenceDataVersion=1&sendUpdates=all',{method:'POST',headers,signal:AbortSignal.timeout(5000),body:JSON.stringify({id:o.google_event_id,summary:o.title,description:'TEDxAmman partnership meeting\n\n'+o.agenda+'\n\nTEDxAmman Management Team\ncommunication@tedxamman.org',start:{dateTime:o.starts_at,timeZone:'Asia/Amman'},end:{dateTime:o.ends_at,timeZone:'Asia/Amman'},location:o.location,attendees:o.attendees.map(a=>({email:a.email,displayName:a.name})),conferenceData:{createRequest:{requestId:o.id,conferenceSolutionKey:{type:'hangoutsMeet'}}},extendedProperties:{private:{tedxSponsorOperation:o.id}},guestsCanModify:false,guestsCanInviteOthers:false,reminders:{useDefault:false,overrides:[{method:'popup',minutes:10}]}})});if(response.status===409)response=await get();}}catch{throw new MeetingOperationError('GOOGLE_UNAVAILABLE');}
 if(response.status===401){invalidateGoogleAccessToken();throw new MeetingOperationError('AUTH_REQUIRED');}
 if(!response.ok)throw new MeetingOperationError(response.status===400||response.status===403?'GOOGLE_REJECTED':'GOOGLE_UNAVAILABLE');
 const event=await response.json() as ProviderEvent;
 if(event.id!==o.google_event_id||event.extendedProperties?.private?.tedxSponsorOperation!==o.id)throw new MeetingOperationError('OWNERSHIP_MISMATCH');
 if(event.status==='cancelled'||event.conferenceData?.createRequest?.status?.statusCode==='failure')throw new MeetingOperationError('MEET_CREATION_FAILED');
 if(!event.hangoutLink&&!event.conferenceData?.entryPoints?.some(e=>e.entryPointType==='video'&&e.uri.startsWith('https://meet.google.com/')))throw new MeetingOperationError('MEET_PENDING');
 return event;
}
export async function processSponsorMeetingOperations(db:SupabaseClient){
 const {data,error}=await db.rpc('sponsor_calendar_claim_operations');if(error)throw Error('Meeting request queue unavailable.');let completed=0;
 for(const o of (data||[]) as CalendarOperation[]){try{
  const token=await getGoogleAccessToken();if(!token)throw new MeetingOperationError('AUTH_REQUIRED');const event=await ensureGoogleSponsorMeeting(o,token);
  const normalized=normalizeSponsorCalendarEvent(event,o.members,[],'communication@tedxamman.org');if(!normalized||!normalized.meeting_url.startsWith('https://meet.google.com/'))throw new MeetingOperationError('MEET_CREATION_FAILED');
  const batch=randomUUID(),{encryptEmailPayload}=await import('./email-jobs');
  const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',dateStyle:'full',timeStyle:'short'}).format(new Date(normalized.starts_at));
  const body=`Thank you for making time to explore a partnership with TEDxAmman. Your meeting is confirmed below.\n\n${normalized.title}\nPartner: ${o.company_name}\nWhen: ${date} (Amman)\n${normalized.location?'Location: '+normalized.location:'Online via Google Meet'}\n\n${o.agenda?'Agenda:\n'+o.agenda+'\n\n':''}Please accept the separate Google Calendar invitation to add this meeting to your schedule. If you need to change the time, simply reply to this email.`;
  const items=o.attendees.filter(a=>normalized.guest_hashes?.includes(createHash('sha256').update(a.email.toLowerCase()).digest('hex'))).map(a=>({recipient:a.email,payload:encryptEmailPayload({subject:'TEDxAmman meeting invitation — '+normalized.title,html:sponsorshipEmail({title:"You're invited to a TEDxAmman partnership meeting",name:a.name,body,joinUrl:normalized.meeting_url,calendarUrl:normalized.google_url,external:true}),audience:'SPONSORSHIP_MEETING'},batch)}));
  if(!items.length)throw new MeetingOperationError('MEET_PENDING');
  const finish=await db.rpc('sponsor_calendar_finish_operation',{p_id:o.id,p_lease:o.lease,p_event:normalized,p_batch:batch,p_items:items,p_error:null});if(finish.error)throw Error('Meeting save unavailable.');completed++;
 }catch(error){const code=error instanceof MeetingOperationError?error.code:'GOOGLE_UNAVAILABLE';await db.rpc('sponsor_calendar_finish_operation',{p_id:o.id,p_lease:o.lease,p_event:null,p_batch:null,p_items:null,p_error:code});console.error(JSON.stringify({event:'sponsorship_meeting_request_pending',code}));}}
 return completed;
}
