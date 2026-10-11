import crypto from 'node:crypto';
/** Isolated dashboard QA. No credentials, upstream requests, email or database writes. */
import http from 'node:http';
import path from 'node:path';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
const adminId = '11111111-1111-4111-8111-111111111111';
const roundA = '22222222-2222-4222-8222-222222222222';
const roundB = '33333333-3333-4333-8333-333333333333';
const entityId = '44444444-4444-4444-8444-444444444444';
let potentialSpeakers = JSON.parse((await readFile(path.resolve(root,'../setup_db_phase40_potential_speakers.sql'),'utf8')).match(/\$seed\$([\s\S]*?)\$seed\$/)[1]).map(row=>({...row,version:1}));
const created = '2026-10-05T09:00:00Z';
const settings = {conferenceName:'TEDxAmman',conferenceDate:'2027-07-10',activeConferenceYear:2027,conferenceTheme:'BEYOND WHY',conferenceDateStatus:'planned',venue:'Roman Theatre',expectedAttendance:4000,dateSurpriseMode:false,comingSoonMode:false,speakerNominationsOpen:true,ticketSalesStatus:'COMING_SOON',conferenceAnnouncement:{year:2027,theme:'BEYOND WHY',date:'2027-07-10',dateStatus:'planned',expectedAttendance:4000}};
Object.assign(settings,{conferenceTimezone:'Asia/Amman',themeName:'BEYOND WHY',themeTagline:'The question was only the beginning.',themeDetails:'Youth, technology and the human experience.',dateSurpriseText:'Beyond Why',venueName:'Roman Theatre',venueUrl:'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',contactEmail:'contact@tedxamman.org',activeEdition:'2027',statusTicketSales:'COMING_SOON',statusSpeakerNominations:'OPEN',statusSponsorships:'OPEN',statusVolunteerApplications:'OPEN',pillarsJson:[],livestreamEnabled:false,livestreamUrl:'',tedGlobalIdeaSearchVideoUrl:'',announcementEnabled:false,announcementText:'',announcementUrl:'',socialInstagram:'',socialX:'',socialLinkedin:'',socialFacebook:'',socialYoutube:'',socialWhatsapp:''});
let rounds = [{id:roundA,name:'Local recruitment A',status:'active'},{id:roundB,name:'Local recruitment B',status:'active'}];
let schedule = [{id:entityId,title:'Local keynote',duration:'30m',time_range:'7:00 PM–7:30 PM',description:'Fixture session',highlight:true,icon:'FiMic',included:[],order_index:0}];
let deals = [{id:entityId,company_name:'Local Partner',industry:'Education',contact_name:'Fixture Contact',contact_email:'partner@example.test',stage:'lead',expected_value:1200,confidence_percentage:50,notes:'Synthetic record',version:1,created_at:created}];
const pages = [{id:entityId,page_key:'join-team',path:'/join-team',display_name:'Join the team',title:'Join the team',state:'live',default_state:'live',custom_message:''}];
let sponsorCallRequests=[{id:roundA,name:'Synthetic Sponsor',email:'sponsor@example.test',phone:'+962790000000',company:'Example Community Studio',position:'Partnerships Director',message:'Interested in supporting youth participation and the Partners Village.',created_at:created,email_status:'QUEUED',confirmation_sent_at:null,status:'new',owner_id:null,owner_name:null,followup_date:null,internal_notes:'',version:1,pipeline_id:null}];
const catByRole={'Super Admin':['tickets','recruitment','partnerships','communications','programme','website'],'Ticketing Manager':['tickets','recruitment'],'Read-only Viewer':['tickets'],'Communications Lead':['partnerships','communications'],'Content Manager':['programme','website']};
const owner={id:adminId,name:'Local QA',categories:Object.values(catByRole)[0]};
let operationTasks=[['Confirm admission workflow','tickets','high','in_progress','2026-10-08'],['Follow up with community partners','partnerships','high','blocked','2026-10-08'],['Review speaker briefs','programme','normal','todo','2026-10-14'],['Approve the next team briefing','communications','normal','todo','2026-10-12'],['Review recruitment decisions','recruitment','normal','todo','2026-10-13'],['Check venue publication','website','normal','done','2026-10-08']].map(([title,category,priority,status,due_date],i)=>({id:`90000000-0000-4000-8000-${String(i).padStart(12,'0')}`,title,category,priority,status,due_date,description:'Synthetic conference task. Confirm the next action, coordinate the responsible team and record completion.',owner_id:adminId,owner_name:'Local QA',version:1,created_at:created,updated_at:created,completed_at:status==='done'?created:null}));
const taskHistory=[];
const taskSummary=items=>({open:items.filter(t=>!['done','archived'].includes(t.status)).length,overdue:items.filter(t=>!['done','archived'].includes(t.status)&&t.due_date&&t.due_date<'2026-10-09').length,blocked:items.filter(t=>t.status==='blocked').length,mine:items.filter(t=>t.owner_id===adminId&&!['done','archived'].includes(t.status)).length});

let contactMessages=[{id:entityId,name:'Local Visitor',email:'visitor@example.test',subject:'Local question',message:'Can I volunteer?',status:'new',created_at:created}];
const counts = {}; const unexpected = []; const mutations = []; let failure = ''; let delayRound = '';
const requestBody = async req => {let text=''; for await (const part of req) text+=part; return text ? JSON.parse(text) : {};};
const json = (res,code,data) => {res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(data));};
const jwt = (role,pageAccess=null) => `fixture.${Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,role,pageAccess})).toString('base64url')}.signature`;
const roles = {'restricted':'Communications Lead','viewer':'Read-only Viewer','ticketing':'Ticketing Manager','communications':'Communications Lead','content':'Content Manager','scanner':'Check-in Scanner'};
const candidate = round => ({id:round,interview_round_id:round,name:round===roundA?'Local Candidate A':'Local Candidate B',email:round===roundA?'candidate-a@example.test':'candidate-b@example.test',meeting_status:'not_scheduled',decision_status:'pending',decision_notes:'',notification_status:'not_sent',invitation_delivery_status:'sent',meeting:null});
const slot = round => ({id:round,interview_round_id:round,datetime:'2026-10-12T16:00:00Z',duration_minutes:10,meet_link:'https://meet.google.com/fixture-room',label:round===roundA?'Round A interview':'Round B interview',status:'available',interview_outcome:'pending'});
const batch = {id:entityId,subject:'Local Phase 2 invitations',created_at:created,email_type:'INTERVIEW_PHASE2_BULK',counts:{QUEUED:2,SENT:3,FAILED:1,REVIEW:1},issues:[{id:entityId,recipient:'candidate@example.test',status:'FAILED',last_error:'Synthetic SMTP failure'}]};

const onboardingBase={round_id:roundA,decided_at:'2026-10-01T12:00:00Z',token_id:entityId,token_last4:'TEST',token_status:'active',token_expires_at:'2026-10-20T12:00:00Z',token_use_count:0,token_max_uses:1,delivery_status:'SENT',invitation_job_id:entityId,reminder_status:null,last_reminded_at:null,registration_id:null,review_status:null,submitted_at:null,nda_english_status:null,nda_arabic_status:null,preferred_position:null,followup_owner:null,followup_team:null,followup_due_date:null,followup_notes:null,followup_updated_at:null};
let onboarding=[
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000001',name:'Local Candidate — awaiting registration',email:'awaiting@example.test',followup_owner:'Volunteer lead',followup_team:'Event operations',followup_due_date:'2026-10-08'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000002',name:'Local Candidate — invitation needed',email:'invite@example.test',token_id:null,token_last4:null,token_status:null,delivery_status:'NOT_SENT'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000003',name:'Local Candidate — review file',email:'review@example.test',registration_id:entityId,review_status:'submitted',nda_english_status:'pending',nda_arabic_status:'pending',preferred_position:'Program team'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000004',name:'Local Candidate — ready for assignment',email:'ready@example.test',registration_id:roundA,review_status:'verified',nda_english_status:'verified',nda_arabic_status:'verified',preferred_position:'Operations'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000005',name:'Local Candidate — expired invitation',email:'expired@example.test',token_expires_at:'2026-09-30T12:00:00Z'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000006',name:'Local Candidate — email needs review',email:'delivery@example.test',delivery_status:'REVIEW'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000007',name:'Local Candidate — corrections requested',email:'correction@example.test',registration_id:roundB,review_status:'needs_update',nda_english_status:'rejected',nda_arabic_status:'verified'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000008',name:'Local Candidate — recent reminder',email:'cooldown@example.test',last_reminded_at:new Date().toISOString(),reminder_status:'QUEUED'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000009',name:'Local Candidate — archived file',email:'archived@example.test',registration_id:roundB,review_status:'archived'},
  {...onboardingBase,id:'10000000-0000-4000-8000-000000000010',round_id:roundB,name:'Local Candidate — second round',email:'round-b@example.test'},
];

let teamContacts=[
 {email:'awaiting@example.test',name:'Local Candidate — registration missing',registrationId:null,candidateId:roundA,missing:['registration'],reviewStatus:null,submittedAt:null,decidedAt:created,ready:false,lastReminderAt:null,reminderStatus:null,reminderCount:0},
 {email:'profile@example.test',name:'Local Member — TED profile needed',registrationId:entityId,candidateId:null,missing:['ted_profile'],reviewStatus:'under_review',submittedAt:created,decidedAt:created,ready:false,lastReminderAt:null,reminderStatus:null,reminderCount:0},
 {email:'files@example.test',name:'Local Member — files needed',registrationId:roundB,candidateId:null,missing:['cvResume','signedNdaEnglish'],reviewStatus:'submitted',submittedAt:created,decidedAt:created,ready:false,lastReminderAt:null,reminderStatus:null,reminderCount:0},
 {email:'ready@example.test',name:'Local Member — ready for assignment',registrationId:roundA,candidateId:null,missing:[],reviewStatus:'verified',submittedAt:created,decidedAt:created,ready:true,lastReminderAt:null,reminderStatus:null,reminderCount:0},
 {email:'correction@example.test',name:'Local Member — corrections needed',registrationId:roundB,candidateId:null,missing:['signedNdaArabic'],reviewStatus:'needs_update',submittedAt:created,decidedAt:created,ready:false,lastReminderAt:null,reminderStatus:null,reminderCount:0},
];
let reminderRules=[{id:entityId,name:'Missing team requirements',audience:'incomplete',enabled:false,minimum_age_days:2,daily_limit:20,max_reminders:3,updated_at:created,last_run_at:null,last_result:null}];
let managedUsers=[{id:adminId,username:'local.qa',display_name:'Local QA',email:'admin@example.test',role:'Super Admin',status:'active',totp_enabled:true,session_version:1,page_access:null,created_at:created},{id:entityId,username:'local.communications',display_name:'Local Communications',email:'communications@example.test',role:'Communications Lead',status:'active',totp_enabled:true,session_version:1,page_access:['/admin/team-communications'],created_at:created}];
const matchAudience=(p,a)=>a==='all'||a==='verified'&&p.ready||a==='unregistered'&&!p.registrationId||a==='incomplete'&&p.missing.length>0||a==='corrections'&&p.reviewStatus==='needs_update'||p.missing.includes(a);
const localPreview='<html><body style="background:#111;color:#eee;font:15px Arial;padding:32px"><h1 style="color:#e62b1e">TEDxAmman 2027 — Beyond Why</h1><p>Local synthetic email preview</p><p>We spent 2025 asking why. In 2027, we explore what we do with the answer.</p><p>BEYOND YPS · BEYOND INTELLIGENCE · BEYOND SELF</p><p>Planned: 10 July 2027, Amman, Jordan · 4,000+ expected</p><p>Programme, venues, speakers and the proposed gala remain subject to confirmation.</p></body></html>';

const server = http.createServer(async(req,res) => {
  try {
    const url = new URL(req.url,'http://127.0.0.1');
    if (url.pathname==='/__fixture') {
      if (req.method==='POST') {const body=await requestBody(req); failure=body.failure || ''; delayRound=body.delayRound || '';}
      return json(res,200,{counts,unexpected,mutations,failure});
    }
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const name=url.pathname.replace('/.netlify/functions/',''); counts[name]=(counts[name]||0)+1;
      if (failure && name.startsWith(failure)) return json(res,503,{error:'Synthetic failure: retry is safe in this local fixture'});
      const body = req.method==='GET' ? {} : await requestBody(req);
      if (!['GET','HEAD'].includes(req.method)) mutations.push({name,method:req.method,body});
      // Public forms are simulated entirely in memory; no external providers are called.
      if (name==='sponsor-call-request') {
        if(!sponsorCallRequests.some(row=>row.id===body.requestKey))sponsorCallRequests.unshift({...body,id:body.requestKey,created_at:new Date().toISOString(),email_status:'QUEUED',confirmation_sent_at:null,status:'new',owner_id:null,owner_name:null,followup_date:null,internal_notes:'',version:1,pipeline_id:null});
        return json(res,200,{success:true,requestId:body.requestKey,emailStatus:'QUEUED'});
      }
      if (name==='admin-sponsor-call-requests') {
        if(!req.headers.authorization)return json(res,401,{error:'Sign in required'});
        const payload=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url').toString());
        if(!['Super Admin','Communications Lead'].includes(payload.role) || (payload.role!=='Super Admin' && payload.pageAccess!=null && !payload.pageAccess.includes('/admin/sponsor-call-requests')))return json(res,403,{error:'Forbidden'});
        if(req.method==='PATCH'){
          const item=sponsorCallRequests.find(i=>i.id===body.id);if(!item)return json(res,404,{error:'Not found'});if(item.version!==body.version)return json(res,409,{error:'This enquiry changed. Close and refresh before saving.'});
          if(body.convert&&!item.pipeline_id){item.pipeline_id=crypto.randomUUID();deals.unshift({id:item.pipeline_id,company_name:item.company,industry:'',contact_name:item.name,contact_email:item.email,stage:'lead',expected_value:0,confidence_percentage:50,notes:item.message,version:1,created_at:created});}
          Object.assign(item,{status:body.status,owner_id:body.ownerId||null,owner_name:body.ownerId?'Local QA':null,followup_date:body.dueDate||null,internal_notes:body.notes,version:item.version+1});return json(res,200,{success:true,pipelineId:item.pipeline_id});
        }
        const search=(url.searchParams.get('search')||'').toLowerCase(),status=url.searchParams.get('status')||'all';
        const rows=sponsorCallRequests.filter(row=>[row.name,row.email,row.company].join(' ').toLowerCase().includes(search)&&(status==='all'||row.status===status||status==='overdue'&&row.followup_date<'2026-10-09'&&row.status!=='closed'));
        const offset=(Number(url.searchParams.get('page')||1)-1)*25;
        return json(res,200,{items:rows.slice(offset,offset+25),total:rows.length,pageSize:25,owners:[owner],summary:{new:sponsorCallRequests.filter(i=>i.status==='new').length,open:sponsorCallRequests.filter(i=>i.status!=='closed').length,overdue:sponsorCallRequests.filter(i=>i.status!=='closed'&&i.followup_date&&i.followup_date<'2026-10-09').length,unassigned:sponsorCallRequests.filter(i=>i.status!=='closed'&&!i.owner_id).length}});
      }
      if(name==='admin-operations'){
        let actor;try{actor=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url').toString());}catch{return json(res,401,{error:'Sign in required'});}
        const cats=catByRole[actor.role]||[],view=url.searchParams.get('view')||'snapshot';
        if(!cats.length||actor.role!=='Super Admin'&&actor.pageAccess!=null&&!actor.pageAccess.includes(view==='snapshot'?'/admin/operations':'/admin/tasks'))return json(res,403,{error:'Forbidden'});
        const accessible=operationTasks.filter(t=>cats.includes(t.category));
        if(view==='tasks'&&req.method==='POST'){
          if(actor.role==='Read-only Viewer'||!cats.includes(body.category))return json(res,403,{error:'Forbidden'});
          const old=operationTasks.find(t=>t.id===body.id);if(old&&old.version!==body.version)return json(res,409,{error:'This task changed. Refresh before saving.'});
          const task={...body,owner_id:body.ownerId||null,owner_name:body.ownerId?'Local QA':null,due_date:body.dueDate||null,version:body.version+1,created_at:old?.created_at||new Date().toISOString(),updated_at:new Date().toISOString()};operationTasks=[...operationTasks.filter(t=>t.id!==body.id),task];taskHistory.push({id:task.id,actor:'Local QA',status:task.status,action:old?'TASK_UPDATED':'TASK_CREATED',created_at:new Date().toISOString()});return json(res,200,{task});
        }
        if(view==='activity')return json(res,200,{activity:taskHistory.filter(t=>t.id===url.searchParams.get('id'))});
        if(view==='tasks'){
          const status=url.searchParams.get('status')||'active',category=url.searchParams.get('category'),search=(url.searchParams.get('search')||'').toLowerCase(),mine=url.searchParams.get('mine')==='true';
          const rows=accessible.filter(t=>(!category||t.category===category)&&(!mine||t.owner_id===adminId)&&`${t.title} ${t.description}`.toLowerCase().includes(search)&&(status==='all'||status===t.status||status==='active'&&!['done','archived'].includes(t.status)||status==='overdue'&&!['done','archived'].includes(t.status)&&t.due_date&&t.due_date<'2026-10-09'));
          const offset=(Number(url.searchParams.get('page')||1)-1)*25;return json(res,200,{items:rows.slice(offset,offset+25),total:rows.length,summary:taskSummary(accessible),owners:[{...owner,categories:cats}],categories:cats,writable:actor.role!=='Read-only Viewer'});
        }
        return json(res,200,{tasks:taskSummary(accessible),signals:[{key:'calls',title:'New partnership enquiries',count:sponsorCallRequests.filter(i=>i.status==='new').length,path:'/admin/sponsor-call-requests',detail:'Assign an owner and arrange the next conversation.',severity:'attention'},{key:'payments',title:'Payments to review',count:4,path:'/admin/unpaid',detail:'Reconcile with the payment provider.',severity:'attention'},{key:'decisions',title:'Recruitment decisions pending',count:6,path:'/admin/interview-slots',detail:'Review the next recruitment round.',severity:'info'}].filter(i=>actor.role==='Super Admin'||i.key==='calls'&&actor.role==='Communications Lead'||(i.key==='payments'&&['Ticketing Manager','Read-only Viewer'].includes(actor.role)||i.key==='decisions'&&actor.role==='Ticketing Manager')),readiness:actor.role==='Super Admin'||actor.role==='Content Manager'?[{label:'Conference theme',value:'BEYOND WHY',path:'/admin/site-settings'},{label:'Ticket sales',value:'COMING_SOON',path:'/admin/site-settings'},{label:'Speaker nominations',value:'OPEN',path:'/admin/site-settings'},{label:'Speakers page',value:'live',path:'/admin/page-controls'}]:[],queue:actor.role==='Super Admin'?{queued:2,failed:1,review:1,sending:0,oldestDue:created}:null,rules:actor.role==='Super Admin'?[{id:entityId,name:'Missing team requirements',enabled:false,minimumAgeDays:2,dailyLimit:20,maxReminders:3,lastRun:null,lastStatus:null}]:[],health:[],runtime:actor.role==='Super Admin'?{emailQueueEnabled:false,teamRemindersEnabled:false,emailEncryptionConfigured:false,calendarConfigured:false,environment:'isolated local fixture'}:null,generatedAt:new Date().toISOString()});
      }
      if (name==='contact-message') {
        if (!String(body.name || '').trim() || !String(body.email || '').includes('@') || !String(body.message || '').trim()) return json(res,400,{error:'Required fields are missing'});
        contactMessages.push({id:crypto.randomUUID(),...body,status:'new',created_at:new Date().toISOString()});
        return json(res,200,{success:true});
      }
      if (name==='ai-chat') return json(res,200,{success:true,reply:'This is a local preview response from **Nashmi**. Explore the [Beyond Why theme](/theme), or ask the TEDxAmman team for help.'});
      if (name==='newsletter-subscribe') return json(res,String(body.email || '').includes('@')?200:400,{success:String(body.email || '').includes('@')});
      if (name==='admin-auth') return json(res,200,{requires2FA:true,tempToken:String(body.username)});
      if (name==='admin-totp') {
        if (body.action==='verify-login') {const role=roles[body.tempToken] || 'Super Admin'; const pageAccess=body.tempToken==='restricted'?['/admin/team-communications']:null; return json(res,200,{token:jwt(role,pageAccess),user:{id:adminId,username:'Local QA',role,totpEnabled:true,pageAccess}});}
        let pageAccess=null;try{pageAccess=JSON.parse(Buffer.from(String(req.headers.authorization).split('.')[1],'base64url').toString()).pageAccess ?? null;}catch{}return json(res,200,{totpEnabled:true,pageAccess});
      }
      if (name==='public-site-settings' || name==='site-settings') return json(res,200,{settings,pageControls:{}});
      if (name==='page-management') return json(res,200,{pages});
      if (name==='admin-email-jobs') return json(res,200,req.method==='GET'?{batches:[url.searchParams.get('scope')==='onboarding'?{...batch,subject:'Local organizer onboarding emails',email_type:'TEAM_ONBOARDING'}:url.searchParams.get('scope')==='team'?{...batch,subject:'Local team communications',email_type:'TEAM_REQUIREMENT_REMINDER'}:batch],enabled:true}:{success:true});
      if (name==='admin-team-onboarding') {
        const round=url.searchParams.get('roundId');
        const candidates=onboarding.filter(c=>!round || c.round_id===round);
        if(body.action==='log-export')return json(res,200,{success:true});
        if(body.action==='save-followup') {onboarding=onboarding.map(c=>c.id===body.candidateId?{...c,followup_owner:body.owner,followup_team:body.team,followup_due_date:body.dueDate,followup_notes:body.notes,followup_updated_at:new Date().toISOString()}:c);return json(res,200,{success:true});}
        if(body.action==='preview-reminder') return json(res,200,{subject:'Organizer registration reminder',html:'<html><body style="background:#090909;color:#eee;font-family:Arial;padding:32px"><h1><span style="color:#e62b1e">TEDx</span>Amman</h1><h2>Complete your organizer registration</h2><p>Use your original organizer code at tedxamman.org/org-invite.</p><p>Beyond Why · Planned date: 10 July 2027</p><p>Your private code is hidden in this local preview.</p></body></html>'});
        if(body.action==='remind') {onboarding=onboarding.map(c=>body.candidateIds.includes(c.id)?{...c,reminder_status:'QUEUED',last_reminded_at:new Date().toISOString()}:c);return json(res,202,{emailQueued:body.candidateIds.length,skipped:0});}
        if(body.action==='prepare') {onboarding=onboarding.map(c=>body.candidateIds.includes(c.id)?{...c,token_id:entityId,token_status:'active',delivery_status:'QUEUED'}:c);return json(res,202,{emailQueued:body.candidateIds.length,skipped:0});}
        return json(res,200,{candidates,rounds,queueEnabled:true});
      }
      if(name==='admin-team-communications') {
        if(body.action==='export')return json(res,200,{contacts:teamContacts.filter(p=>matchAudience(p,body.audience)&&`${p.name} ${p.email}`.toLowerCase().includes((body.query||'').toLowerCase())&&(!body.emails||body.emails.includes(p.email)))});
        if(body.action==='preview')return json(res,200,{subject:body.subject || 'Your team file — next steps',html:localPreview});
        if(body.action==='send'){if(body.mode==='reminder')teamContacts=teamContacts.map(p=>body.emails.includes(p.email)?{...p,reminderStatus:'QUEUED',lastReminderAt:new Date().toISOString(),reminderCount:p.reminderCount+1}:p);return json(res,202,{batchId:entityId,count:body.emails.length,replayed:false});}
        if(body.action==='save-rule'){const entry={id:body.id,name:body.name,audience:body.audience,enabled:body.enabled,minimum_age_days:body.minimumAgeDays,daily_limit:body.dailyLimit,max_reminders:body.maxReminders,updated_at:new Date().toISOString(),last_run_at:null,last_result:null};reminderRules=[...reminderRules.filter(r=>r.id!==entry.id),entry];return json(res,200,{rule:entry});}
        return json(res,200,{contacts:teamContacts,rules:reminderRules,queueEnabled:true,automationEnabled:false});
      }
      if (name==='interview-decisions') {
        const round=url.searchParams.get('roundId');
        if (round===delayRound) await new Promise(resolve=>setTimeout(resolve,1500));
        if (body.action==='create-round') {const round={id:entityId,name:body.name,status:'active'};rounds=[...rounds,round]; return json(res,200,{round});}
        return json(res,200,{rounds,candidates:round ? [candidate(round)] : [],updated:1,emailQueued:1});
      }
      if (name==='interview-slots') {
        const round=url.searchParams.get('roundId') || body.roundId || roundA;
        if (round===delayRound) await new Promise(resolve=>setTimeout(resolve,1500));
        if (body.action==='list-invitations') return json(res,200,{invitations:[{id:round,invitee_name:candidate(round).name,invitee_email:candidate(round).email,invitee_status:'pending',token_last4:'TEST',created_at:created,status:'active',use_count:0,max_uses:1,metadata:{}}]});
        if (body.action==='cancel-date') return json(res,200,{success:true,date:body.date,totalSlots:1,bookedCancelled:0,unbookedCancelled:1,emailsSent:0,emailsFailed:0,results:[]});
        return json(res,200,{slots:[slot(round)],success:true});
      }
      if (name==='sponsor-pipeline') {
        if (req.method==='POST') {const deal={...body,id:body.requestKey,version:1,created_at:created};deals=[...deals,deal];return json(res,201,deal);}
        if (req.method==='PATCH') {const prior=deals.find(d=>d.id===body.id);if(prior?.version!==body.version)return json(res,409,{error:'This deal changed. Refresh before saving.'});deals=deals.map(deal=>deal.id===body.id?{...deal,...body,version:deal.version+1}:deal);return json(res,200,deals.find(deal=>deal.id===body.id));}
        if (req.method==='DELETE') {deals=deals.filter(deal=>deal.id!==url.searchParams.get('id'));return json(res,200,{success:true});}
        return json(res,200,deals);
      }
      if (name==='admin-schedule') {
        if (req.method==='POST') {schedule=[...schedule,{...body,id:roundB}];return json(res,201,schedule.at(-1));}
        return json(res,200,schedule);
      }
      if (name==='admin-schedule/bulk-reorder') return json(res,200,{success:true});
      if (name==='admin-team') return json(res,200,{team:[]});
      if (name==='potential-speakers') {
        let actor;try{actor=JSON.parse(Buffer.from(req.headers.authorization.split('.')[1],'base64url').toString());}catch{actor={role:'anonymous'};}
        if(req.method==='GET')return json(res,200,{speakers:potentialSpeakers.filter(row=>req.headers.authorization||row.is_visible).sort((a,b)=>a.display_order-b.display_order)});
        if(!['Super Admin','Content Manager'].includes(actor.role))return json(res,403,{error:'Forbidden'});
        const old=potentialSpeakers.find(row=>row.id===body.id);
        if((old?.version||0)!==body.version)return json(res,409,{error:'This profile changed. Refresh before saving again.'});
        const row=body.action==='visibility'?{...old,is_visible:body.is_visible,version:old.version+1}:{...body,version:body.version+1};
        potentialSpeakers=[...potentialSpeakers.filter(row=>row.id!==body.id),row];
        return json(res,200,{speaker:row});
      }
      if (name==='admin-speakers') return json(res,200,{speakers:[]});
      if (name==='admin-speaker-nominations') return json(res,200,{nominations:[]});
      if(name==='admin-users') {
        if(req.method==='POST'){const u={id:body.newUserId,username:body.username,display_name:body.displayName,email:body.email,role:body.role,page_access:body.pages,status:'active',session_version:1,totp_enabled:false,created_at:new Date().toISOString()};managedUsers.push(u);return json(res,201,{user:u,notificationSent:false});}
        if(req.method==='PUT'){managedUsers=managedUsers.map(u=>u.id===body.userId?{...u,...(body.action==='set_access'?{role:body.role,page_access:body.pages}:body.action==='set_status'?{status:body.status}:{}),session_version:u.session_version+1}:u);return json(res,200,{user:managedUsers.find(u=>u.id===body.userId),notificationSent:false});}
        return json(res,200,{users:managedUsers,allowedRoles:Object.values(roles)});
      }
      if (name==='smtp-management') return json(res,200,{profiles:[{id:entityId,label:'Local SMTP preview',username:'mail@example.test',status:'active',host:'smtp.example.test',port:465,secure:true,from_name:'Local QA',created_at:created}],environmentFallbackConfigured:false});
      if (name==='invitation-management') return json(res,200,{tokens:[]});
      if (name==='admin-organizer-registrations') return json(res,200,{registrations:[]});
      if (name==='admin-webhooks') return json(res,200,req.method==='GET'?[]:{success:true});
      if (name==='admin-broadcast') return json(res,200,{recipients:[],count:0});
      if (name==='sponsor-outreach') return json(res,200,{previewHtml:'<p>Local email preview</p>',success:true});
      if (name==='scanner-stats') return json(res,200,{total:1,scanned:0,remaining:1});
      if (name==='verify-ticket') return json(res,409,{error:'This local ticket has already been scanned'});
      if (name.startsWith('admin-api/')) {
        const action=name.split('/')[1];
        if (action==='stats') return json(res,200,{totalRevenue:1200,totalRegistrations:24,paidAttendees:18,unpaidRegistrations:4,failedPayments:0,pendingInvoices:1,ticketsScanned:6,ticketsNotScanned:14,scanPercentage:30,validAttendees:20,dailyRegistrations:{'2026-10-05':24},ticketTypeBreakdown:{Standard:24}});
        if (action==='ticket-inventory') return json(res,200,[{name:'Standard',price:30,capacity:100,sold:18,gifted:2,reserved:4,scanned:6,revenue:540,remaining:76,visibility:'public',status:'active'}]);
        if (action==='contact-messages') {if(req.method==='PATCH'){contactMessages=contactMessages.map(row=>({...row,status:body.status}));return json(res,200,contactMessages[0]);} return json(res,200,contactMessages);}
        if (action==='newsletter-subscribers') return json(res,200,[{id:entityId,email:'reader@example.test',status:'active',created_at:created}]);
        if (action==='email-logs') {const recipient=url.searchParams.get('recipient');return json(res,200,recipient && !'reader@example.test'.includes(recipient)?[]:[{id:entityId,sent_to:'reader@example.test',email_type:'BROADCAST',delivery_status:'SENT',created_at:created}]);}
        if (['registrations','invoices','audit-logs','promo-codes','promo-usage'].includes(action)) return json(res,200,[]);
        if (action==='global-search') return json(res,200,[]);
      }
      unexpected.push({name,method:req.method}); return json(res,503,{error:`Unmapped local fixture: ${name}. External access is blocked.`});
    }
    let file=path.resolve(root,`.${decodeURIComponent(url.pathname)}`);
    if (!file.startsWith(root+path.sep) && file!==root) return json(res,403,{error:'Forbidden'});
    try {if (!(await stat(file)).isFile()) file=path.join(root,'index.html');} catch {file=path.join(root,'index.html');}
    const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'}[path.extname(file)] || 'application/octet-stream';
    let content=await readFile(file);
    if (path.extname(file)==='.html') content=Buffer.from(content.toString().replace('</body>','<div style="position:fixed;bottom:6px;left:6px;z-index:99999;background:#18181b;color:#fbbf24;border:1px solid #52525b;padding:4px 8px;font:11px Arial;pointer-events:none">LOCAL QA · Synthetic data · No real emails or database writes</div></body>'));
    res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self' https://www.openstreetmap.org; worker-src 'self' blob:"});res.end(content);
  } catch(error) {json(res,500,{error:error.message});}
});
server.listen(Number(process.env.PREVIEW_PORT || 8892),'127.0.0.1',()=>console.log(`Isolated admin fixture: http://127.0.0.1:${process.env.PREVIEW_PORT||8892}/admin/login · local / preview-only`));
