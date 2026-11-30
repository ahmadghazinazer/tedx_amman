import type {SupabaseClient} from '@supabase/supabase-js';
import {getGoogleAccessToken,invalidateGoogleAccessToken} from './google-calendar';
import {normalizeSponsorCalendarEvent,type GoogleEvent,type CalendarMember} from './sponsor-calendar';
export interface TeamInviteOperation {id:string;lease:string;event_id:string;calendar_id:string;starts_at:string;ends_at:string;attendees:Array<{email:string;name:string}>;members:CalendarMember[]}
type Attendee=NonNullable<GoogleEvent['attendees']>[number]&{displayName?:string;optional?:boolean;organizer?:boolean;resource?:boolean;comment?:string;additionalGuests?:number};
interface ProviderEvent extends Omit<GoogleEvent,'attendees'>{etag?:string;locked?:boolean;attendees?:Attendee[]}
export class TeamInviteError extends Error{constructor(public code:string){super(code);}}
export async function addGoogleMeetingTeam(o:TeamInviteOperation,token:string,fetcher:typeof fetch=fetch):Promise<GoogleEvent>{
 if(!['communication@tedxamman.org','a.alnazer@tedxamman.org'].includes(o.calendar_id))throw new TeamInviteError('GOOGLE_REJECTED');
 const url='https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(o.calendar_id)+'/events/'+encodeURIComponent(o.event_id);
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const parse=async(response:Response)=>{
  if(response.status===401){invalidateGoogleAccessToken();throw new TeamInviteError('AUTH_REQUIRED');}
  if(!response.ok)throw new TeamInviteError([400,403,404,410].includes(response.status)?'GOOGLE_REJECTED':'GOOGLE_UNAVAILABLE');
  const e=await response.json() as ProviderEvent;
  if(e.id!==o.event_id||e.status==='cancelled'||e.visibility==='private'||e.visibility==='confidential'||e.locked||e.eventType&&e.eventType!=='default'||Date.parse(e.start?.dateTime||'')!==Date.parse(o.starts_at)||Date.parse(e.end?.dateTime||'')!==Date.parse(o.ends_at))throw new TeamInviteError('EVENT_CHANGED');
  if(e.attendeesOmitted||!Array.isArray(e.attendees)||e.attendees.length>200)throw new TeamInviteError('INCOMPLETE_GUESTS');
  return e;
 };
 try{
  // Always read the full current attendee list before PATCH, including recovery
  // after an uncertain previous update. Never recreate the event or its Meet.
  for(let attempt=0;attempt<2;attempt++){
   const e=await parse(await fetcher(url,{headers,signal:AbortSignal.timeout(5000)}));
   const existing=new Set(e.attendees!.map(a=>a.email?.trim().toLowerCase()));
   const added=o.attendees.filter(a=>!existing.has(a.email.toLowerCase()));
   if(!added.length)return e;
   if(e.organizer?.self!==true&&e.guestsCanInviteOthers===false)throw new TeamInviteError('GOOGLE_REJECTED');
   if(!e.etag)throw new TeamInviteError('INCOMPLETE_GUESTS');
   const attendees=[...e.attendees!.map(a=>{const {email,displayName,optional,resource,responseStatus,comment,additionalGuests}=a;return {email,displayName,optional,resource,responseStatus,comment,additionalGuests};}),...added.map(a=>({email:a.email,displayName:a.name}))];
   const response=await fetcher(url+'?sendUpdates=all&conferenceDataVersion=1',{method:'PATCH',headers:{...headers,'If-Match':e.etag},body:JSON.stringify({attendees}),signal:AbortSignal.timeout(5000)});
   if(response.status===412)continue;
   const updated=await parse(response),emails=new Set(updated.attendees!.map(a=>a.email?.toLowerCase()));
   if(!o.attendees.every(a=>emails.has(a.email.toLowerCase()))||!e.attendees!.every(a=>emails.has(a.email?.toLowerCase())))throw new TeamInviteError('INCOMPLETE_GUESTS');
   return updated;
  }
  throw new TeamInviteError('EVENT_CHANGED');
 }catch(error){if(error instanceof TeamInviteError)throw error;throw new TeamInviteError('GOOGLE_UNAVAILABLE');}
}
export async function processSponsorTeamInvitations(db:SupabaseClient){
 const {data,error}=await db.rpc('sponsor_calendar_claim_team_updates');if(error)throw Error('Team invitation queue unavailable.');let completed=0;
 for(const o of (data||[]) as TeamInviteOperation[]){try{
  const token=await getGoogleAccessToken();if(!token)throw new TeamInviteError('AUTH_REQUIRED');
  const provider=await addGoogleMeetingTeam(o,token);
  const event=normalizeSponsorCalendarEvent(provider,o.members,[],o.calendar_id);if(!event)throw new TeamInviteError('EVENT_CHANGED');
  const result=await db.rpc('sponsor_calendar_finish_team_update',{p_id:o.id,p_lease:o.lease,p_event:event,p_error:null});if(result.error)throw Error('Invitation result not saved');completed++;
 }catch(error){const code=error instanceof TeamInviteError?error.code:'GOOGLE_UNAVAILABLE';await db.rpc('sponsor_calendar_finish_team_update',{p_id:o.id,p_lease:o.lease,p_event:null,p_error:code});console.error(JSON.stringify({event:'sponsorship_team_invitation_pending',code}));}}
 return completed;
}
