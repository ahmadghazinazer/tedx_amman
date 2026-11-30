import type {SupabaseClient} from '@supabase/supabase-js';
import {getGoogleAccessToken,invalidateGoogleAccessToken} from './google-calendar';

const calendarId='communication@tedxamman.org';
const base='https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(calendarId)+'/events';
export interface CurationCalendarOperation {id:string;meeting_id:string;lease:string;action:'SCHEDULE'|'UPDATE'|'CANCEL'|'SYNC';google_event_id:string;meeting_version:number;title:string;starts_at:string;ends_at:string;location:string;agenda:string;attendees:Array<{email:string;name:string}>;previous_attendee_emails:string[];members:Array<{admin_id:string;email:string}>}
export interface CurationGoogleEvent {id?:string;etag?:string;status?:string;summary?:string;description?:string;location?:string;organizer?:{email?:string};start?:{dateTime?:string};end?:{dateTime?:string};attendeesOmitted?:boolean;attendees?:Array<{email?:string;displayName?:string;responseStatus?:string}>;hangoutLink?:string;htmlLink?:string;extendedProperties?:{private?:Record<string,string>};conferenceData?:{entryPoints?:Array<{entryPointType?:string;uri?:string}>;createRequest?:{status?:{statusCode?:string}}}}
export class CurationCalendarError extends Error {constructor(public code:string){super(code);}}
function checkOwned(event:CurationGoogleEvent,operation:CurationCalendarOperation){
 if(event.id===operation.google_event_id&&event.status==='cancelled'&&['SYNC','CANCEL'].includes(operation.action))return;
 if(event.id!==operation.google_event_id||event.extendedProperties?.private?.tedxCurationMeeting!==operation.meeting_id||event.organizer?.email&&event.organizer.email.toLowerCase()!==calendarId)throw new CurationCalendarError('OWNERSHIP_MISMATCH');
}
async function checkedResponse(response:Response){
 if(response.status===401){invalidateGoogleAccessToken();throw new CurationCalendarError('AUTH_REQUIRED');}
 if(!response.ok)throw new CurationCalendarError(response.status===412?'PROVIDER_CHANGED':response.status===400||response.status===403?'GOOGLE_REJECTED':response.status===429?'RATE_LIMITED':'GOOGLE_UNAVAILABLE');
 return await response.json() as CurationGoogleEvent;
}
function desired(operation:CurationCalendarOperation,event?:CurationGoogleEvent){
 const previous=new Set(operation.previous_attendee_emails.map(e=>e.toLowerCase()));
 const attendees=new Map<string,NonNullable<CurationGoogleEvent['attendees']>[number]>();
 for(const attendee of event?.attendees||[])if(attendee.email&&!previous.has(attendee.email.toLowerCase()))attendees.set(attendee.email.toLowerCase(),attendee);
 for(const attendee of operation.attendees){const existing=event?.attendees?.find(a=>a.email?.toLowerCase()===attendee.email.toLowerCase());attendees.set(attendee.email.toLowerCase(),{email:attendee.email,displayName:attendee.name,...(existing?.responseStatus?{responseStatus:existing.responseStatus}:{})});}
 return {summary:operation.title,description:'TEDxAmman curation meeting\n\n'+operation.agenda+'\n\nTEDxAmman Management Team\ncommunication@tedxamman.org',start:{dateTime:operation.starts_at,timeZone:'Asia/Amman'},end:{dateTime:operation.ends_at,timeZone:'Asia/Amman'},location:operation.location,attendees:[...attendees.values()],extendedProperties:{private:{...event?.extendedProperties?.private,tedxCurationMeeting:operation.meeting_id,tedxCurationOperation:operation.id}},guestsCanModify:false,guestsCanInviteOthers:false};
}
function matchesDesiredUpdate(event:CurationGoogleEvent,operation:CurationCalendarOperation){
 const target=desired(operation,event);
 const emails=(rows:NonNullable<CurationGoogleEvent['attendees']>)=>[...new Set(rows.flatMap(a=>a.email?[a.email.trim().toLowerCase()]:[]))].sort();
 return event.summary===target.summary&&(event.description||'')===target.description&&(event.location||'')===target.location
  &&Date.parse(event.start?.dateTime||'')===Date.parse(target.start.dateTime)&&Date.parse(event.end?.dateTime||'')===Date.parse(target.end.dateTime)
  &&JSON.stringify(emails(event.attendees||[]))===JSON.stringify(emails(target.attendees));
}
export async function ensureCurationGoogleMeeting(operation:CurationCalendarOperation,token:string,fetcher:typeof fetch=fetch):Promise<CurationGoogleEvent>{
 if(!/^c[a-f0-9]{32}$/.test(operation.google_event_id))throw new CurationCalendarError('INVALID_EVENT_ID');
 const url=base+'/'+operation.google_event_id,headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const request=async(target:string,init?:RequestInit)=>{try{return await fetcher(target,{headers,...init,signal:AbortSignal.timeout(5000)});}catch{throw new CurationCalendarError('GOOGLE_UNAVAILABLE');}};
 let response=await request(url);let event:CurationGoogleEvent;
 if(response.status===404){
  if(operation.action==='CANCEL'||operation.action==='SYNC')return {id:operation.google_event_id,status:'cancelled',extendedProperties:{private:{tedxCurationMeeting:operation.meeting_id}}};
  if(operation.action!=='SCHEDULE')throw new CurationCalendarError('EVENT_MISSING');
  response=await request(base+'?conferenceDataVersion=1&sendUpdates=all',{method:'POST',body:JSON.stringify({...desired(operation),id:operation.google_event_id,conferenceData:{createRequest:{requestId:operation.meeting_id,conferenceSolutionKey:{type:'hangoutsMeet'}}},reminders:{useDefault:false,overrides:[{method:'popup',minutes:10}]}})});
  if(response.status===409)response=await request(url);
  event=await checkedResponse(response);checkOwned(event,operation);
 }else{event=await checkedResponse(response);checkOwned(event,operation);
  if(event.status==='cancelled'){if(operation.action==='CANCEL'||operation.action==='SYNC')return event;throw new CurationCalendarError('EVENT_CANCELLED');}
  if(event.attendeesOmitted&&operation.action!=='CANCEL')throw new CurationCalendarError('INVALID_EVENT');
  if(['UPDATE','CANCEL'].includes(operation.action)&&!event.etag)throw new CurationCalendarError('INVALID_EVENT');
  if(operation.action==='CANCEL'){
   const cancelled=await request(url+'?sendUpdates=all',{method:'DELETE',headers:{...headers,...(event.etag?{'If-Match':event.etag}:{})}});
   if(cancelled.status!==204&&cancelled.status!==404)await checkedResponse(cancelled);
   return {...event,status:'cancelled'};
  }
  if(operation.action==='UPDATE'){
   const alreadyApplied=event.extendedProperties?.private?.tedxCurationOperation===operation.id;
   const unchanged=matchesDesiredUpdate(event,operation);
   // A lost PATCH response must not send a second set of invitation updates.
   // If someone subsequently changed that applied operation, require review
   // instead of overwriting their newer Calendar edit during a retry.
   if(alreadyApplied&&!unchanged)throw new CurationCalendarError('PROVIDER_CHANGED');
   if(!unchanged){
    response=await request(url+'?conferenceDataVersion=1&sendUpdates=all',{method:'PATCH',headers:{...headers,...(event.etag?{'If-Match':event.etag}:{})},body:JSON.stringify(desired(operation,event))});
    event=await checkedResponse(response);checkOwned(event,operation);
   }
  }
 }
 if(event.conferenceData?.createRequest?.status?.statusCode==='failure')throw new CurationCalendarError('MEET_CREATION_FAILED');
 const meetingUrl=event.hangoutLink||event.conferenceData?.entryPoints?.find(p=>p.entryPointType==='video')?.uri;
 if(!meetingUrl||!/^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(meetingUrl))throw new CurationCalendarError('MEET_PENDING');
 return event;
}
function safeText(value:string|undefined,max:number){return String(value||'').replace(/<[^>]*>/g,' ').split('').filter(c=>c.charCodeAt(0)>=32||c==='\n'||c==='\t').join('').trim().slice(0,max);}
export function normalizeCurationGoogleEvent(event:CurationGoogleEvent,operation:CurationCalendarOperation){
 checkOwned(event,operation);
 if(event.status==='cancelled')return {status:'cancelled',event_id:operation.google_event_id};
 if(event.attendeesOmitted)throw new CurationCalendarError('INVALID_EVENT');
 const start=Date.parse(event.start?.dateTime||''),end=Date.parse(event.end?.dateTime||'');
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>12*3600000)throw new CurationCalendarError('INVALID_EVENT');
 const meetingUrl=event.hangoutLink||event.conferenceData?.entryPoints?.find(p=>p.entryPointType==='video')?.uri||'';
 if(!/^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(meetingUrl))throw new CurationCalendarError('MEET_PENDING');
 let googleUrl='';try{const url=new URL(event.htmlLink||'');if(url.protocol==='https:'&&['www.google.com','calendar.google.com'].includes(url.hostname))googleUrl=url.href;}catch{/* Provider URL remains optional. */}
 const responses=Object.fromEntries(operation.members.map(m=>{
  const attendee=event.attendees?.find(a=>a.email?.toLowerCase()===m.email.toLowerCase());
  const organizer=event.organizer?.email?.toLowerCase()===m.email.toLowerCase();
  return [m.admin_id,attendee?attendee.responseStatus||'needsAction':organizer?'accepted':'notInvited'];
 }));
 return {status:'scheduled',event_id:operation.google_event_id,title:safeText(event.summary,200)||operation.title,starts_at:new Date(start).toISOString(),ends_at:new Date(end).toISOString(),location:safeText(event.location,500),meeting_url:meetingUrl,google_url:googleUrl,responses};
}
export async function processCurationCalendar(db:SupabaseClient){
 const {data,error}=await db.rpc('curation_calendar_claim');if(error)throw new Error('Curation calendar queue unavailable.');let completed=0;
 for(const operation of (data||[]) as CurationCalendarOperation[]){
  try{const token=await getGoogleAccessToken();if(!token)throw new CurationCalendarError('AUTH_REQUIRED');const event=await ensureCurationGoogleMeeting(operation,token);const normalized=normalizeCurationGoogleEvent(event,operation);const saved=await db.rpc('curation_calendar_finish',{p_id:operation.id,p_lease:operation.lease,p_event:normalized,p_error:null});if(saved.error)throw new CurationCalendarError('SAVE_FAILED');completed++;}
  catch(error){const code=error instanceof CurationCalendarError?error.code:'GOOGLE_UNAVAILABLE';const failed=await db.rpc('curation_calendar_finish',{p_id:operation.id,p_lease:operation.lease,p_event:null,p_error:code});if(failed.error)throw new Error('Curation calendar result unavailable.');console.error(JSON.stringify({event:'curation_calendar_pending',code}));}
 }
 return completed;
}
