import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {calendarFixture,manager,member} from './helpers/curation-calendar-fixture';
import {ensureCurationGoogleMeeting,normalizeCurationGoogleEvent,type CurationCalendarOperation,type CurationGoogleEvent} from '../netlify/shared/curation-calendar';
import {curationEmail} from '../netlify/shared/curation-notifications';
const operation:CurationCalendarOperation={id:randomUUID(),meeting_id:'54000000-0000-4000-8000-000000000010',lease:randomUUID(),action:'SCHEDULE',google_event_id:'c54000000000040008000000000000010',meeting_version:2,title:'Curation discussion',starts_at:'2026-12-10T09:00:00Z',ends_at:'2026-12-10T10:00:00Z',location:'Online',agenda:'Review the core idea and next steps.',attendees:[{email:'curator@example.test',name:'Curator'},{email:'speaker@example.test',name:'Speaker'}],previous_attendee_emails:[],members:[{admin_id:member,email:'curator@example.test'}]};
const provider=(o=operation):CurationGoogleEvent=>({id:o.google_event_id,etag:'fixture-etag',summary:o.title,organizer:{email:'communication@tedxamman.org'},start:{dateTime:o.starts_at},end:{dateTime:o.ends_at},attendees:[{email:'curator@example.test',responseStatus:'accepted'}],hangoutLink:'https://meet.google.com/abc-defg-hij',htmlLink:'https://calendar.google.com/calendar/event?eid=fixture',extendedProperties:{private:{tedxCurationMeeting:o.meeting_id}}});
test('curation creates one deterministic owned Meet invitation on the communication calendar',async()=>{let posts=0,gets=0;const fetcher=(async(url:unknown,init?:RequestInit)=>{assert.match(String(url),/calendars\/communication%40tedxamman\.org\/events/);if(init?.method==='POST'){posts++;const body=JSON.parse(String(init.body));assert.equal(body.id,operation.google_event_id);assert.equal(body.extendedProperties.private.tedxCurationMeeting,operation.meeting_id);assert.equal(body.attendees[0].responseStatus,undefined);assert.equal(body.conferenceData.createRequest.requestId,operation.meeting_id);assert.match(String(url),/sendUpdates=all/);return Response.json(provider());}gets++;return new Response('{}',{status:404});})as typeof fetch;await ensureCurationGoogleMeeting(operation,'fixture-token',fetcher);assert.equal(posts,1);assert.equal(gets,1);});
test('provider retries use GET and recover409 without creating a different event',async()=>{let posts=0,gets=0;await ensureCurationGoogleMeeting(operation,'fixture-token',async()=>Response.json(provider()));const fetcher=(async(_url:unknown,init?:RequestInit)=>{if(init?.method==='POST'){posts++;return new Response('{}',{status:409});}gets++;return gets===1?new Response('{}',{status:404}):Response.json(provider());})as typeof fetch;await ensureCurationGoogleMeeting(operation,'fixture-token',fetcher);assert.equal(posts,1);assert.equal(gets,2);});
test('updates preserve unrelated attendees, current RSVPs and ownership while usingIfMatch',async()=>{const op={...operation,action:'UPDATE' as const,previous_attendee_emails:['curator@example.test','old-speaker@example.test']};const existing={...provider(op),attendees:[{email:'curator@example.test',responseStatus:'accepted'},{email:'old-speaker@example.test',responseStatus:'needsAction'},{email:'manual-guest@example.test',responseStatus:'tentative'}]};let patches=0;await ensureCurationGoogleMeeting(op,'fixture-token',(async(_url:unknown,init?:RequestInit)=>{if(init?.method==='PATCH'){patches++;const body=JSON.parse(String(init.body));assert.equal((init.headers as Record<string,string>)['If-Match'],'fixture-etag');assert.equal(body.attendees.some((a:{email:string})=>a.email==='old-speaker@example.test'),false);assert.equal(body.attendees.find((a:{email:string})=>a.email==='manual-guest@example.test').responseStatus,'tentative');assert.equal(body.attendees.find((a:{email:string})=>a.email==='curator@example.test').responseStatus,'accepted');return Response.json(existing);}return Response.json(existing);})as typeof fetch);assert.equal(patches,1);});
test('unowned events and invalid IDs are rejected before any provider modification',async()=>{let changes=0;const unowned=(async(_url:unknown,init?:RequestInit)=>{if(init?.method)changes++;return Response.json({...provider(),extendedProperties:{}});})as typeof fetch;await assert.rejects(ensureCurationGoogleMeeting({...operation,action:'CANCEL'},'fixture',unowned),/OWNERSHIP_MISMATCH/);assert.equal(changes,0);await assert.rejects(ensureCurationGoogleMeeting({...operation,google_event_id:'untrusted-id'},'fixture',unowned),/INVALID_EVENT_ID/);});
test('cancellation deletes only a verified owned event and handles deleted tombstones',async()=>{let deletes=0;const op={...operation,action:'CANCEL' as const};const result=await ensureCurationGoogleMeeting(op,'fixture',(async(url:unknown,init?:RequestInit)=>{if(init?.method==='DELETE'){deletes++;assert.match(String(url),/sendUpdates=all/);return new Response(null,{status:204});}return Response.json(provider(op));})as typeof fetch);assert.equal(result.status,'cancelled');assert.equal(deletes,1);const tombstone=await ensureCurationGoogleMeeting({...op,action:'SYNC'},'fixture',async()=>Response.json({id:op.google_event_id,status:'cancelled'}));assert.equal(normalizeCurationGoogleEvent(tombstone,{...op,action:'SYNC'}).status,'cancelled');});
test('normalization rejects missing Meet links and preserves declined RSVP state',async()=>{await assert.rejects(ensureCurationGoogleMeeting(operation,'fixture',async()=>Response.json({...provider(),hangoutLink:undefined})),/MEET_PENDING/);const normalized=normalizeCurationGoogleEvent({...provider(),attendees:[{email:'curator@example.test',responseStatus:'declined'}]},operation);assert.equal(normalized.responses?.[member],'declined');assert.equal(normalized.meeting_url,'https://meet.google.com/abc-defg-hij');assert.throws(()=>normalizeCurationGoogleEvent({...provider(),start:{dateTime:'invalid'}},operation),/INVALID_EVENT/);});
test('an accepted update with a lost response is recovered without duplicate invitation emails',async()=>{
 const op={...operation,id:randomUUID(),action:'UPDATE' as const,previous_attendee_emails:['curator@example.test','old-speaker@example.test']};
 let saved:CurationGoogleEvent={...provider(op),attendees:[{email:'curator@example.test',responseStatus:'accepted'},{email:'old-speaker@example.test',responseStatus:'needsAction'},{email:'manual-guest@example.test',responseStatus:'tentative'}]},patches=0;
 const fetcher=(async(_url:unknown,init?:RequestInit)=>{
  if(init?.method==='PATCH'){
   patches++;saved={...saved,...JSON.parse(String(init.body)),etag:'accepted-etag'};
   throw Error('Provider accepted PATCH, but the response was lost');
  }
  return Response.json(saved);
 })as typeof fetch;
 await assert.rejects(ensureCurationGoogleMeeting(op,'fixture',fetcher),/GOOGLE_UNAVAILABLE/);
 const recovered=await ensureCurationGoogleMeeting(op,'fixture',fetcher);
 assert.equal(patches,1);
 assert.equal(recovered.extendedProperties?.private?.tedxCurationOperation,op.id);
 assert.equal(recovered.attendees?.find(a=>a.email==='manual-guest@example.test')?.responseStatus,'tentative');
 assert.equal(recovered.attendees?.find(a=>a.email==='curator@example.test')?.responseStatus,'accepted');
 assert.equal(recovered.attendees?.some(a=>a.email==='old-speaker@example.test'),false);
 saved={...saved,summary:'A newer manual Google Calendar edit'};
 await assert.rejects(ensureCurationGoogleMeeting(op,'fixture',fetcher),/PROVIDER_CHANGED/);
 assert.equal(patches,1,'A retry must not overwrite a subsequent manual provider edit');
});
test('unchanged provider state and equivalent timezone offsets do not send invitation updates',async()=>{
 const op={...operation,action:'UPDATE' as const};
 let event:CurationGoogleEvent=provider(op),patches=0;
 const fetcher=(async(_url:unknown,init?:RequestInit)=>{
  if(init?.method==='PATCH'){patches++;event={...event,...JSON.parse(String(init.body))};}
  return Response.json(event);
 })as typeof fetch;
 await ensureCurationGoogleMeeting(op,'fixture',fetcher);
 event={...event,start:{dateTime:'2026-12-10T12:00:00+03:00'},end:{dateTime:'2026-12-10T13:00:00+03:00'},extendedProperties:{private:{tedxCurationMeeting:op.meeting_id}}};
 await ensureCurationGoogleMeeting({...op,id:randomUUID()},'fixture',fetcher);
 assert.equal(patches,1);
});
test('removed Google invitees are not invited and incomplete attendee responses fail closed',async()=>{
 const absent=normalizeCurationGoogleEvent({...provider(),attendees:[]},operation);
 assert.equal(absent.responses?.[member],'notInvited');
 const organizer=normalizeCurationGoogleEvent({...provider(),attendees:[]},{...operation,members:[{admin_id:manager,email:'communication@tedxamman.org'}]});
 assert.equal(organizer.responses?.[manager],'accepted','An organizer need not also appear in the Google attendees list');
 const awaiting=normalizeCurationGoogleEvent({...provider(),attendees:[{email:'curator@example.test'}]},operation);
 assert.equal(awaiting.responses?.[member],'needsAction');
 assert.throws(()=>normalizeCurationGoogleEvent({...provider(),attendeesOmitted:true},operation),/INVALID_EVENT/);
 let patches=0;
 await assert.rejects(ensureCurationGoogleMeeting({...operation,action:'UPDATE'},'fixture',(async(_url:unknown,init?:RequestInit)=>{if(init?.method)patches++;return Response.json({...provider(),attendeesOmitted:true});})as typeof fetch),/INVALID_EVENT/);
 assert.equal(patches,0,'Incomplete Google attendee lists must not replace the full invite list');
});
async function draft(db:Awaited<ReturnType<typeof calendarFixture>>,overrides:Record<string,unknown>={}){const id=randomUUID(),start=new Date(Date.now()+3*3600000).toISOString(),end=new Date(Date.now()+4*3600000).toISOString();await db.query('INSERT INTO curation_meetings(id,title,starts_at,ends_at,participant_ids,guests,created_by) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,'Fixture curation',start,end,[member],JSON.stringify([{email:'speaker@example.test',name:'Speaker'}]),manager]);if(Object.keys(overrides).length)await db.query('UPDATE curation_meetings SET status=$2,meeting_url=$3,last_synced_at=now(),google_event_id=$4 WHERE id=$1',[id,overrides.status||'scheduled','https://meet.google.com/abc-defg-hij','c'+id.replaceAll('-','')]);return id;}
const action=(db:Awaited<ReturnType<typeof calendarFixture>>,id:string,kind='calendar_schedule',key=randomUUID(),fields:Record<string,unknown>={},version=1)=>db.query<{r:Record<string,unknown>}>('SELECT curation_calendar_action($1,$2,$3,$4) r',[member,key,kind,JSON.stringify({id,version,fields})]);
test('calendar requests are scoped,versionchecked,idempotent and audited without sending',async()=>{const db=await calendarFixture();try{const id=await draft(db),key=randomUUID();const first=(await action(db,id,'calendar_schedule',key)).rows[0].r;assert.equal(first.status,'scheduling');assert.equal((await action(db,id,'calendar_schedule',key)).rows[0].r.replayed,true);await assert.rejects(action(db,id,'calendar_schedule',randomUUID(),{},1));assert.equal((await db.query('SELECT * FROM curation_calendar_operations')).rows.length,1);assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);assert.equal((await db.query('SELECT * FROM audit_logs')).rows.length,1);for(const role of ['anon','authenticated']){await db.exec('SET ROLE '+role);await assert.rejects(db.query('SELECT * FROM curation_calendar_operations'));await assert.rejects(action(db,id));await db.exec('RESET ROLE');}}finally{await db.close();}});
test('audit failure rolls back reservations and inactive attendees are never invited',async()=>{const db=await calendarFixture();try{const id=await draft(db);await db.exec("CREATE FUNCTION reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'audit unavailable';END$$;CREATE TRIGGER no_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_audit()");await assert.rejects(action(db,id),/audit unavailable/);assert.equal((await db.query('SELECT * FROM curation_calendar_operations')).rows.length,0);assert.equal((await db.query<{s:string}>('SELECT status s FROM curation_meetings WHERE id=$1',[id])).rows[0].s,'draft');await db.exec('DROP TRIGGER no_audit ON audit_logs');await action(db,id);await db.query('UPDATE curation_members SET active=false WHERE admin_id=$1',[member]);assert.deepEqual((await db.query<{r:unknown[]}>('SELECT curation_calendar_claim() r')).rows[0].r,[]);assert.equal((await db.query<{s:string}>('SELECT status s FROM curation_calendar_operations')).rows[0].s,'REVIEW');}finally{await db.close();}});
test('provider results commit once and Google RSVP sync does not advance version unnecessarily',async()=>{const db=await calendarFixture();try{const id=await draft(db);await action(db,id);const op=(await db.query<{r:CurationCalendarOperation[]}>('SELECT curation_calendar_claim() r')).rows[0].r[0];const event=normalizeCurationGoogleEvent(provider(op),op);const finish=()=>db.query<{r:boolean}>('SELECT curation_calendar_finish($1,$2,$3,NULL) r',[op.id,op.lease,JSON.stringify(event)]);assert.equal((await finish()).rows[0].r,true);assert.equal((await finish()).rows[0].r,false);const row=(await db.query<{s:string;v:number}>('SELECT status s,version v FROM curation_meetings WHERE id=$1',[id])).rows[0];assert.equal(row.s,'scheduled');assert.equal(row.v,2);assert.equal((await db.query('SELECT * FROM curation_activity')).rows.length,2);assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);}finally{await db.close();}});
test('queued reminders deduplicate and recheck ownership,RSVP,version and opt-out before delivery',async()=>{const db=await calendarFixture();try{const id=await draft(db,{status:'scheduled'});const key=randomUUID();const first=(await action(db,id,'calendar_remind',key,{channels:['email','whatsapp']})).rows[0].r;assert.equal(first.queued,1);assert.equal((await action(db,id,'calendar_remind',key,{channels:['email','whatsapp']})).rows[0].r.replayed,true);await assert.rejects(action(db,id,'calendar_remind',randomUUID(),{channels:['email']}));const note=(await db.query<{id:string}>('SELECT id FROM curation_notifications')).rows[0];assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[note.id])).rows[0].ok,true);await db.query('UPDATE curation_meetings SET responses=$2 WHERE id=$1',[id,JSON.stringify({[member]:'declined'})]);assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[note.id])).rows[0].ok,false);assert.equal((await db.query<{ok:boolean}>('SELECT curation_commit_notification($1,$2,$3) ok',[note.id,randomUUID(),JSON.stringify({version:1,ciphertext:'fixture'})])).rows[0].ok,false);assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);}finally{await db.close();}});
test('due notifications skip completed work and encrypted delivery links have fresh eligibility',async()=>{const db=await calendarFixture();try{const task=randomUUID();await db.query('INSERT INTO curation_tasks(id,owner_id,title) VALUES($1,$2,$3)',[task,member,'Review speaker idea']);await db.query('SELECT curation_emit($1,$2,$3,$4,$5,$6,NULL,$7)',[task+':update','task_update','Task assigned','Review the idea',[member],1,task]);const note=(await db.query<{id:string}>('SELECT id FROM curation_notifications')).rows[0];assert.equal((await db.query<{ok:boolean}>('SELECT curation_commit_notification($1,$2,$3) ok',[note.id,randomUUID(),JSON.stringify({version:1,ciphertext:'fixture'})])).rows[0].ok,true);const job=(await db.query<{id:string}>('SELECT id FROM email_delivery_jobs')).rows[0];assert.equal((await db.query<{ok:boolean}>('SELECT curation_email_eligible($1) ok',[job.id])).rows[0].ok,true);await db.query("UPDATE curation_tasks SET status='done',version=version+1 WHERE id=$1",[task]);assert.equal((await db.query<{ok:boolean}>('SELECT curation_email_eligible($1) ok',[job.id])).rows[0].ok,false);await db.query("UPDATE email_delivery_jobs SET status='SENDING' WHERE id=$1",[job.id]);assert.equal((await db.query<{ok:boolean}>('SELECT finish_email_job($1,$2,$3,NULL) ok',[job.id,randomUUID(),'SKIPPED'])).rows[0].ok,true);assert.equal((await db.query<{status:string}>('SELECT status FROM curation_notifications WHERE id=$1',[note.id])).rows[0].status,'CANCELLED');}finally{await db.close();}});
test('email templates escape private notes and do not turn untrusted links into actions',()=>{const html=curationEmail({title:'Meeting <script>',name:'<b>Curator</b>',body:'Hello <script>alert(1)</script>',meetingUrl:'https://evil.example/link'});assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('https://evil.example'));assert.ok(html.includes('Ahmad Al-Nazer &amp; Tareq Sarayji'));});
test('curation emails check fresh eligibility and suppress archivecopies',async()=>{process.env.EMAIL_JOB_ENCRYPTION_KEY='a'.repeat(64);const {encryptEmailPayload,processEmailJob}=await import('../netlify/shared/email-jobs');const batch='curation-fixture-batch',payload=encryptEmailPayload({subject:'Curation fixture',html:'Fixture',audience:'CURATION_TEAM'},batch);let eligible=true,sends=0,status='';const db={from:()=>({select:()=>({eq:()=>({single:async()=>({data:{payload,requested_by:manager,email_type:'CURATION_NOTIFICATION'}})})})}),rpc:async(name:string,args:Record<string,unknown>)=>name==='curation_email_eligible'?{data:eligible}:(status=String(args.p_status),{data:true})}as unknown as import('@supabase/supabase-js').SupabaseClient;const job={id:randomUUID(),batch_id:batch,recipient:'curator@example.test',lease_token:randomUUID(),attempts:1,context:{kind:'CURATION_NOTIFICATION',notificationId:randomUUID()}};await processEmailJob(db,job,async options=>{sends++;assert.equal(options.skipBcc,true);return {success:true,deliveryStatus:'SENT',attempts:1};});assert.equal(sends,1);assert.equal(status,'SENT');eligible=false;await processEmailJob(db,job,async()=>{throw Error('Must not send revoked Curation email');});assert.equal(status,'SKIPPED');assert.equal(sends,1);});

test('actual phase53 workspace integrates with calendar reservation,confirmation,reminders and scoped dashboard',async()=>{
 const {fixture,manager:liveManager,member:liveMember,other:liveOther}=await import('./helpers/curation-fixture');
 const {readFile}=await import('node:fs/promises');const db=await fixture();
 try{
  await db.exec(await readFile('setup_db_phase54_curation_calendar.sql','utf8'));
  await db.exec(await readFile('setup_db_phase57_curation_notification_body_limit.sql','utf8'));
  await db.exec(await readFile('setup_db_phase60_curation_calendar_delivery_safety.sql','utf8'));
  const id=randomUUID(),start=new Date(Date.now()+30*60000).toISOString(),end=new Date(Date.now()+60*60000).toISOString();
  await db.query('SELECT curation_mutate($1,$2,$3,$4)',[liveMember,randomUUID(),'meeting',JSON.stringify({id,version:0,fields:{title:'Speaker idea review',starts_at:start,ends_at:end,participant_ids:[liveMember,liveOther],guests:[{name:'Speaker Guest',email:'speaker@example.test'}]}})]);
  const requested=(await db.query<{r:{version:number}}>('SELECT curation_calendar_action($1,$2,$3,$4) r',[liveMember,randomUUID(),'calendar_schedule',JSON.stringify({id,version:1,fields:{}})])).rows[0].r;assert.equal(requested.version,2);
  const op=(await db.query<{r:CurationCalendarOperation[]}>('SELECT curation_calendar_claim() r')).rows[0].r[0];
  const normalized=normalizeCurationGoogleEvent({...provider(op),attendees:[{email:'curator@example.test',responseStatus:'accepted'},{email:'other@example.test',responseStatus:'declined'}]},op);
  await db.query('SELECT curation_calendar_finish($1,$2,$3,NULL)',[op.id,op.lease,JSON.stringify(normalized)]);
  await db.query('SELECT curation_notification_tick()');await db.query('SELECT curation_notification_tick()');
  const notes=(await db.query<{member_id:string;kind:string;channel:string}>('SELECT member_id,kind,channel FROM curation_notifications')).rows;
  assert.ok(notes.some(n=>n.member_id===liveMember&&n.kind==='meeting_1h'&&n.channel==='email'));
  assert.equal(notes.some(n=>n.member_id===liveOther&&n.channel==='email'&&n.kind==='meeting_1h'),true,'A declined recipient may retain a cancelled audit row');
  const eligible=(await db.query<{member_id:string}>('SELECT member_id FROM curation_notifications WHERE curation_notification_eligible(id)')).rows;assert.ok(eligible.every(n=>n.member_id===liveMember));
  const dashboard=(await db.query<{r:{calendar:{available:boolean};meetings:unknown[]}}>('SELECT curation_dashboard($1) r',[liveManager])).rows[0].r;assert.equal(dashboard.calendar.available,true);assert.equal(dashboard.meetings.length,1);
  assert.equal((await db.query('SELECT * FROM curation_calendar_operations')).rows.length,1);
  assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);
 }finally{await db.close();}
});

test('phase60 blocks reminder delivery to missing or removed Google attendees and stale calendar snapshots',async()=>{
 const {readFile}=await import('node:fs/promises');const db=await calendarFixture();
 try{
  await db.exec(await readFile('setup_db_phase60_curation_calendar_delivery_safety.sql','utf8'));
  assert.equal((await db.query<{version:number}>('SELECT curation_delivery_safety_version() version')).rows[0].version,60);
  const id=await draft(db,{status:'scheduled'});
  await db.query('SELECT curation_emit($1,$2,$3,$4,$5,$6,$7,NULL,NULL,$8)',[randomUUID(),'meeting_manual','Meeting reminder','Fixture reminder',[member],1,id,['email']]);
  const note=(await db.query<{id:string}>('SELECT id FROM curation_notifications')).rows[0];
  const eligible=async()=>(await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[note.id])).rows[0].ok;
  assert.equal(await eligible(),false,'An unknown RSVP must not imply that the member is still invited');
  for(const response of ['notInvited','declined','unrecognized']){
   await db.query('UPDATE curation_meetings SET responses=$2 WHERE id=$1',[id,JSON.stringify({[member]:response})]);
   assert.equal(await eligible(),false,response);
  }
  for(const response of ['accepted','tentative','needsAction']){
   await db.query('UPDATE curation_meetings SET responses=$2 WHERE id=$1',[id,JSON.stringify({[member]:response})]);
   assert.equal(await eligible(),true,response);
  }
  await db.query("UPDATE curation_meetings SET last_synced_at=now()-interval '16 minutes' WHERE id=$1",[id]);
  assert.equal(await eligible(),false,'RSVP eligibility must be checked against a recent Google sync');
  await db.query("UPDATE curation_meetings SET last_synced_at=now(),responses=$2 WHERE id=$1",[id,JSON.stringify({[member]:'notInvited'})]);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_commit_notification($1,$2,$3) ok',[note.id,randomUUID(),JSON.stringify({version:1,ciphertext:'fixture'})])).rows[0].ok,false);
  assert.equal((await db.query('SELECT * FROM email_delivery_jobs')).rows.length,0);
  for(const role of ['anon','authenticated']){
   await db.exec('SET ROLE '+role);
   await assert.rejects(db.query('SELECT curation_notification_eligible($1)',[note.id]));
   await assert.rejects(db.query('SELECT curation_delivery_safety_version()'));
   await db.exec('RESET ROLE');
  }
 }finally{await db.close();}
});

test('phase60 drops accumulated daily reminders and old update notices after an outage',async()=>{
 const {readFile}=await import('node:fs/promises');const db=await calendarFixture();
 try{
  await db.exec(await readFile('setup_db_phase60_curation_calendar_delivery_safety.sql','utf8'));
  const task=randomUUID(),candidate=randomUUID();
  await db.query("INSERT INTO curation_tasks(id,owner_id,title,due_at) VALUES($1,$2,'Review speaker idea',now()-interval '1 day')",[task,member]);
  await db.query("INSERT INTO curation_candidates(id,owner_id,next_followup_at) VALUES($1,$2,now()-interval '1 day')",[candidate,member]);
  const emit=async(kind:string,taskId:string|null,candidateId:string|null)=>{
   const key=randomUUID();
   await db.query('SELECT curation_emit($1,$2,$3,$4,$5,$6,NULL,$7,$8,$9)',[key,kind,'Fixture notice','Review the current workspace',[member],1,taskId,candidateId,['email']]);
   return (await db.query<{id:string}>('SELECT id FROM curation_notifications WHERE dedupe_key=$1',[key+':'+member+':email'])).rows[0]?.id;
  };
  const notes=[await emit('task_due',task,null),await emit('followup_due',null,candidate),await emit('task_update',task,null),await emit('candidate_update',null,candidate)];
  for(const id of notes){assert.ok(id);assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[id])).rows[0].ok,true);}
  for(const id of notes){await db.query("UPDATE curation_notifications SET created_at=now()-interval '5 days' WHERE id=$1",[id]);assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[id])).rows[0].ok,false);}
  await db.query('UPDATE curation_notifications SET created_at=now() WHERE id=$1',[notes[0]]);
  await db.query("UPDATE curation_tasks SET due_at=((date_trunc('day',now() AT TIME ZONE 'Asia/Amman')+interval '1 day') AT TIME ZONE 'Asia/Amman') WHERE id=$1",[task]);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[notes[0]])).rows[0].ok,false,'Tomorrow midnight belongs to tomorrow’s Amman daily reminder');
  await db.query("UPDATE curation_tasks SET due_at=((date_trunc('day',now() AT TIME ZONE 'Asia/Amman')+interval '1 day') AT TIME ZONE 'Asia/Amman')-interval '1 millisecond' WHERE id=$1",[task]);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[notes[0]])).rows[0].ok,true);
  await db.query("UPDATE curation_notifications SET created_at=((date_trunc('day',now() AT TIME ZONE 'Asia/Amman')) AT TIME ZONE 'Asia/Amman')-interval '1 millisecond' WHERE id=$1",[notes[0]]);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[notes[0]])).rows[0].ok,false,'A previous Amman day must not join today’s retry backlog');
 }finally{await db.close();}
});

test('phase60 cancels a queued WhatsApp reminder when the member’s verified contact is corrected',async()=>{
 const {readFile}=await import('node:fs/promises');const db=await calendarFixture();
 try{
  await db.exec(await readFile('setup_db_phase60_curation_calendar_delivery_safety.sql','utf8'));
  const task=randomUUID();
  await db.query('UPDATE curation_members SET whatsapp_enabled=true WHERE admin_id=$1',[member]);
  await db.query('INSERT INTO curation_tasks(id,owner_id) VALUES($1,$2)',[task,member]);
  await db.query('SELECT curation_emit($1,$2,$3,$4,$5,$6,NULL,$7,NULL,$8)',[randomUUID(),'task_update','Task update','Review the speaker file',[member],1,task,['whatsapp']]);
  const note=(await db.query<{id:string}>('SELECT id FROM curation_notifications')).rows[0];
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_commit_notification($1,$2,NULL) ok',[note.id,randomUUID()])).rows[0].ok,true);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[note.id])).rows[0].ok,true);
  const replacement=randomUUID();
  await db.query('INSERT INTO whatsapp_contacts(id,phone) VALUES($1,$2)',[replacement,'962790000002']);
  await db.query('UPDATE curation_members SET whatsapp_contact_id=$2 WHERE admin_id=$1',[member,replacement]);
  assert.equal((await db.query<{ok:boolean}>('SELECT curation_notification_eligible($1) ok',[note.id])).rows[0].ok,false);
  await db.query("INSERT INTO whatsapp_devices(token_hash,enabled) VALUES('fixture-device',true)");
  await db.query("SELECT whatsapp_bridge_exchange('fixture-device','poll','{}')");
  assert.equal((await db.query<{status:string}>('SELECT status FROM whatsapp_messages')).rows[0].status,'CANCELLED');
  assert.equal((await db.query<{status:string}>('SELECT status FROM curation_notifications WHERE id=$1',[note.id])).rows[0].status,'CANCELLED');
 }finally{await db.close();}
});

test('long internal agendas remain inside the existing WhatsApp queue body limit',async()=>{
 const db=await calendarFixture();try{
  const{readFile}=await import('node:fs/promises');await db.exec(await readFile('setup_db_phase57_curation_notification_body_limit.sql','utf8'));
  await db.query('update curation_members set whatsapp_enabled=true where admin_id=$1',[member]);
  const task=randomUUID();await db.query('insert into curation_tasks(id,owner_id,title) values($1,$2,$3)',[task,member,'Review a detailed idea']);
  await db.query('select curation_emit($1,$2,$3,$4,$5,$6,NULL,$7,NULL,$8)',[task+':long','task_update','Detailed task','A'.repeat(6000),[member],1,task,['whatsapp']]);
  const note=(await db.query<{id:string}>('select id from curation_notifications')).rows[0];await db.query('select curation_commit_notification($1,$2,NULL)',[note.id,randomUUID()]);
  const queued=(await db.query<{body:string}>('select body from whatsapp_messages')).rows[0];assert.ok(queued.body.length<=4000);assert.ok(queued.body.includes('https://tedxamman.org/admin/curation'));
 }finally{await db.close();}
});
