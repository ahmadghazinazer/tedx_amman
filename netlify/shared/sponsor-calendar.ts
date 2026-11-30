import type {SupabaseClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {getGoogleAccessToken,invalidateGoogleAccessToken} from './google-calendar';

export interface CalendarMember {admin_id:string;email:string;role:string}
export interface CalendarSponsor {id:string;contact_email:string;company_name?:string}
export interface GoogleEvent {
 extendedProperties?:{private?:Record<string,string>};
 iCalUID?:string;originalStartTime?:{dateTime?:string;date?:string};id?:string;summary?:string;description?:string;status?:string;visibility?:string;eventType?:string;attendeesOmitted?:boolean;guestsCanInviteOthers?:boolean;locked?:boolean;
 start?:{dateTime?:string;date?:string};end?:{dateTime?:string;date?:string};
 attendees?:Array<{email?:string;responseStatus?:string;self?:boolean}>;organizer?:{email?:string;self?:boolean};
 location?:string;hangoutLink?:string;htmlLink?:string;conferenceData?:{entryPoints?:Array<{entryPointType:string;uri:string}>};
}
const email=(s:string|undefined)=>(s||'').trim().toLowerCase();
const text=(s:string|undefined,max=1000)=>(s||'').replace(/<[^>]*>/g,' ').split('').filter(c=>c.charCodeAt(0)>=32||c==='\n'||c==='\t').join('').trim().slice(0,max);
function https(s:string|undefined){try{const u=new URL(s||'');return u.protocol==='https:'&&!u.username&&!u.password?u.href.slice(0,1000):'';}catch{return '';}}
export function normalizeSponsorCalendarEvent(event:GoogleEvent,members:CalendarMember[],sponsors:CalendarSponsor[],calendarId?:string){
 if(event.extendedProperties?.private?.tedxCurationMeeting)return null;
 if(!event.id||event.visibility==='private'||event.visibility==='confidential'||event.attendeesOmitted||event.status==='cancelled'||event.eventType&&event.eventType!=='default')return null;
 const allDay=!!event.start?.date&&!event.start.dateTime;
 const start=Date.parse(event.start?.dateTime||(calendarId&&event.start?.date?event.start.date+'T00:00:00+03:00':'')),end=Date.parse(event.end?.dateTime||(calendarId&&event.end?.date?event.end.date+'T00:00:00+03:00':''));
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>(allDay?7*86400000:8*3600000))return null;
 const attendees=event.attendees||[],emails=new Set(attendees.map(a=>email(a.email)));if(event.organizer?.email)emails.add(email(event.organizer.email));
 const invited=members.filter(m=>emails.has(email(m.email))).sort((a,b)=>a.admin_id.localeCompare(b.admin_id));
 if(!invited.length&&calendarId!=='communication@tedxamman.org')return null;
 const matches=sponsors.filter(s=>s.contact_email&&emails.has(email(s.contact_email)));
 const normalizedTitle=' '+(event.summary||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()+' ';
 const titleMatches=sponsors.filter(s=>{const name=(s.company_name||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();return name.length>=3&&normalizedTitle.includes(' '+name+' ');});
 const suggested=matches.length===1?matches[0]:matches.length===0&&titleMatches.length===1?titleMatches[0]:null;
 const autoLink=!!suggested&&invited.length>0&&(matches.length===1||titleMatches.length===1&&/tedx/i.test(event.summary||''));
 const tagged=/\[sponsor\]|\[sponsorship\]|\bsponsor(?:ship)?\b|رعاي|شراكات/i.test(event.summary||'');
 // Directors alone are present on unrelated interviews: require a sponsor signal.
 if(calendarId!=='communication@tedxamman.org'&&!matches.length&&!titleMatches.length&&!tagged&&!invited.some(m=>m.role==='Sponsorship Team'))return null;
 if(calendarId==='a.alnazer@tedxamman.org'&&/interview|مقابل/i.test(event.summary||'')&&!matches.length&&!titleMatches.length&&!tagged)return null;
 const responses=Object.fromEntries(invited.map(m=>[m.admin_id,attendees.find(a=>email(a.email)===email(m.email))?.responseStatus||(email(event.organizer?.email)===email(m.email)?'accepted':'needsAction')]));
 return {...(calendarId?{calendar_id:calendarId,all_day:allDay,team_invites_allowed:!event.locked&&(event.organizer?.self===true||event.guestsCanInviteOthers!==false),provider_key:(event.iCalUID||event.id)+':'+(event.originalStartTime?.dateTime||event.originalStartTime?.date||'single'),guest_hashes:attendees.filter(a=>a.email&&a.responseStatus!=='declined').map(a=>createHash('sha256').update(email(a.email)).digest('hex'))}:{}),event_id:event.id,title:text(event.summary,300)||'Sponsorship meeting',starts_at:new Date(start).toISOString(),ends_at:new Date(end).toISOString(),participant_ids:invited.map(m=>m.admin_id),responses,location:text(event.location),meeting_url:https(event.hangoutLink||event.conferenceData?.entryPoints?.find(e=>e.entryPointType==='video')?.uri),google_url:https(event.htmlLink),agenda:text(event.description,2000),auto_link:autoLink,suggested_sponsor_id:suggested?.id||null,match_reason:matches.length===1?'Exact sponsor contact and team invitee':matches.length>1?'Multiple sponsor contacts — review required':suggested?'Sponsor name in TEDx meeting title':tagged?'Sponsorship title and team invitee':'Sponsorship team invitee — confirm relevance'};
}
export class CalendarSyncError extends Error {constructor(public code:string){super(code);}}
export async function readSponsorCalendar(calendarId:string,now=Date.now(),fetcher:typeof fetch=fetch){
 const token=await getGoogleAccessToken();if(!token)throw new CalendarSyncError('AUTH_REQUIRED');
 const from=new Date(now-90*86400000).toISOString(),to=new Date(now+365*86400000).toISOString();
 const events:GoogleEvent[]=[];let page='';
 for(let i=0;i<4;i++){
  const url=new URL('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(calendarId)+'/events');
  url.search=new URLSearchParams({singleEvents:'true',showDeleted:'false',timeMin:from,timeMax:to,maxResults:'250',timeZone:'Asia/Amman',fields:'nextPageToken,items(id,iCalUID,extendedProperties,originalStartTime,summary,description,status,visibility,eventType,attendeesOmitted,guestsCanInviteOthers,locked,start,end,attendees(email,responseStatus,self),organizer(email,self),location,hangoutLink,htmlLink,conferenceData(entryPoints(entryPointType,uri)))',...(page?{pageToken:page}:{})}).toString();
  let response:Response;try{response=await fetcher(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});}catch{throw new CalendarSyncError('GOOGLE_UNAVAILABLE');}
  if(response.status===401)invalidateGoogleAccessToken();
  if(!response.ok)throw new CalendarSyncError(response.status===401?'AUTH_REQUIRED':response.status===403||response.status===404?'CALENDAR_ACCESS':response.status===429?'RATE_LIMITED':'GOOGLE_UNAVAILABLE');
  const data=await response.json() as {items?:GoogleEvent[];nextPageToken?:string};
  if(data.items!==undefined&&!Array.isArray(data.items))throw new CalendarSyncError('INVALID_RESPONSE');events.push(...(data.items||[]));page=data.nextPageToken||'';if(!page)return {events,from,to};
 }
 // Never reconcile deletions from an incomplete/over-limit snapshot.
 throw new CalendarSyncError('CALENDAR_TOO_LARGE');
}
export async function syncSponsorshipCalendar(db:SupabaseClient){
 const {data:claim,error}=await db.rpc('sponsor_calendar_claim');if(error)throw new Error('Calendar sync lease unavailable.');if(!claim)return {skipped:true};
 try{
  const snapshots=[];for(const id of claim.calendar_ids||[claim.calendar_id])snapshots.push({id,...await readSponsorCalendar(id)});
  const normalized=[],seen=new Set<string>();let scanned=0;for(const snapshot of snapshots){scanned+=snapshot.events.length;for(const event of snapshot.events){const e=normalizeSponsorCalendarEvent(event,claim.members,claim.sponsors,snapshot.id);if(e&&!seen.has(e.provider_key||e.event_id)){seen.add(e.provider_key||e.event_id);normalized.push(e);}}}
  const {from,to}=snapshots[0];
  const {data,error:commitError}=await db.rpc('sponsor_calendar_commit',{p_lease:claim.lease,p_events:normalized,p_from:from,p_to:to,p_scanned:scanned,p_error:null});if(commitError)throw new CalendarSyncError('SAVE_FAILED');return data;
 }catch(error){const code=error instanceof CalendarSyncError?error.code:'SYNC_FAILED';await db.rpc('sponsor_calendar_commit',{p_lease:claim.lease,p_events:[],p_from:null,p_to:null,p_scanned:0,p_error:code});console.error(JSON.stringify({event:'sponsorship_calendar_sync_failed',code}));return {error:code};}
}
