import test from 'node:test';
import assert from 'node:assert/strict';
import {canAccessAdminRoute,canAccessAdminApi,adminLandingPage,rolePages}from'../src/utils/admin-permissions';
import{adminWorkspaces}from'../src/utils/admin-workspaces';
const pages=['/admin/curation','/admin/speakers'];
test('Curation accounts land in their dedicated workspace and have only curation/speaker routes',()=>{
 assert.equal(adminLandingPage('Curation Team',pages),'/admin/curation');
 assert.deepEqual(rolePages('Curation Team').sort(),[...pages].sort());
 for(const path of pages)assert.equal(canAccessAdminRoute('Curation Team',path,pages),true);
 for(const path of ['/admin','/admin/tasks','/admin/sponsorship','/admin/organizer-registrations','/admin/registrations','/admin/admin-users','/admin/whatsapp','/admin/site-settings','/admin/email-logs'])assert.equal(canAccessAdminRoute('Curation Team',path,pages),false);
 assert.equal(canAccessAdminRoute('Curation Team','/admin/speakers',['/admin/curation']),false);
 for(const action of ['global-search','registrations','email-logs','payment-status','organizer-registrations'])assert.equal(canAccessAdminApi('Curation Team',action==='payment-status'?'POST':'GET',action,pages),false);
 const workspaces=adminWorkspaces('Curation Team',pages);assert.deepEqual(workspaces.map(w=>w.path),['/admin/curation']);
});
test('Curation membership does not grant partner or content accounts access to its private workspace',()=>{
 for(const role of ['Content Manager','Sponsorship Team','Read-only Viewer','Communications Lead','Check-in Scanner'])assert.equal(canAccessAdminRoute(role,'/admin/curation'),false);
 assert.equal(canAccessAdminRoute('Super Admin','/admin/curation'),true);
 assert.equal(canAccessAdminRoute('Content Manager','/admin/site-settings'),true);
 assert.equal(canAccessAdminRoute('Sponsorship Team','/admin/sponsorship'),true);
});

test('private Curation calendar meetings are excluded from the broad partnerships calendar sync',async()=>{
 const{normalizeSponsorCalendarEvent}=await import('../netlify/shared/sponsor-calendar');
 const event={id:'curation-event',summary:'Private speaker research',description:'Private Curation agenda',start:{dateTime:'2027-01-10T12:00:00+03:00'},end:{dateTime:'2027-01-10T12:30:00+03:00'},extendedProperties:{private:{tedxCurationMeeting:'curation-meeting'}}};
 assert.equal(normalizeSponsorCalendarEvent(event,[],[],'communication@tedxamman.org'),null);
 assert.ok(normalizeSponsorCalendarEvent({...event,extendedProperties:undefined},[],[],'communication@tedxamman.org'));
});

test('shared server authorization rechecks Curation membership for speaker and nomination reads',async()=>{
 const jwt=(await import('jsonwebtoken')).default;
 const{verifyAdminRequest}=await import('../netlify/shared/admin-security');
 process.env.JWT_SECRET='synthetic-curation-membership-session-secret';
 const id='53000000-0000-4000-8000-000000000002';
 const token=jwt.sign({id,username:'fixture.curator',role:'Curation Team',sessionVersion:1},process.env.JWT_SECRET,{algorithm:'HS256',issuer:'TEDxAmman-admin',audience:'TEDxAmman-admin-panel'});
 let active=true,checks=0;
 const db={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id,username:'fixture.curator',role:'Curation Team',status:'active',session_version:1,totp_enabled:true,page_access:pages}})})})}),rpc:async(name:string,args:{p_admin:string})=>{checks++;assert.equal(name,'curation_require_member');assert.equal(args.p_admin,id);return{error:active?null:{code:'42501'}};}}as unknown as import('@supabase/supabase-js').SupabaseClient;
 assert.equal((await verifyAdminRequest('Bearer '+token,db,['Curation Team'],{pages:['/admin/speakers']})).id,id);
 active=false;await assert.rejects(verifyAdminRequest('Bearer '+token,db,['Curation Team'],{pages:['/admin/speakers']}),/no longer active/);assert.equal(checks,2);
});
