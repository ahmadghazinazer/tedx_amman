import {adminFixture} from './browser-fixtures.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin=process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4174';
const browser=await chromium.launch({channel:process.env.AUDIT_BROWSER_CHANNEL || 'chrome',headless:true});
const results=[];
fs.mkdirSync('outputs/website-audit',{recursive:true});
let mode='normal', settings={comingSoonMode:false,dateSurpriseMode:true,themeName:'To Be Announced',themeTagline:'Local fixture',themeDetails:'Local fixture',conferenceDate:'2027-07-10T09:00:00+03:00',conferenceTimezone:'Asia/Amman',dateSurpriseText:'2027',venueName:'Roman Theatre',venueUrl:'https://example.org',contactEmail:'local@example.org',activeEdition:'2027',statusSpeakerNominations:'CLOSED',statusVolunteerApplications:'CLOSED',statusSponsorships:'CLOSED',statusTicketSales:'COMING_SOON',socialInstagram:'',socialX:'',socialLinkedin:'',socialFacebook:'',socialYoutube:'',socialWhatsapp:'',tedGlobalIdeaSearchVideoUrl:'',doorsOpen:'12:00 PM',doorsClose:'11:45 PM'};
let mutations=[], statsCalls=0;
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await context.route('**/*',async route=>{
  const request=route.request(),u=new URL(request.url()),method=request.method();
  if(u.origin!==origin) {await route.fulfill({status:200,body:''});return;}
  if(!u.pathname.startsWith('/.netlify/functions/')) {await route.continue();return;}
  const name=u.pathname.slice('/.netlify/functions/'.length);
  let json=[],status=200;
  if(['public-site-settings','site-settings'].includes(name)) {
    if(method==='PATCH') {
      mutations.push({method,body:request.postDataJSON()});
      if(mode==='intake-failure'){status=500;json={error:'Fixture: intake save failed'};}
      else {settings={...settings,...request.postDataJSON()};json={settings,pageControls:[]};}
    } else json={settings,pageControls:[]};
  }
  else if(name==='admin-operations' && mode==='session-expired'){status=401;json={error:'Expired'};}
  else if(name==='application-intake' && method==='POST') {
    mutations.push({name,method,body:request.postDataJSON()});
    status=mode==='form-failure'?503:200;
    json=status===503?{error:'Receipt unavailable.'}:{reference:'cccccccc-2222-4222-8222-222222222222'};
  }
  else if(name!=='admin-schedule' && adminFixture(name,u.searchParams)!==undefined)json=adminFixture(name,u.searchParams);
  else if(name==='admin-totp') {status=mode==='gate-failure'?503:200;json=status===503?{error:'Fixture: verification unavailable'}:{totpEnabled:true};}
  else if(name==='admin-api/stats') {statsCalls++;status=mode==='session-expired'?401:200;json=status===401?{error:'Expired'}:{totalRevenue:40,totalRegistrations:1,paidAttendees:1,unpaidRegistrations:0,failedPayments:0,pendingInvoices:0,totalDiscountGiven:0,scanPercentage:0,ticketsScanned:0,ticketsNotScanned:1};}
  else if(name==='verify-ticket') {mutations.push({name,body:request.postDataJSON()});status=mode==='duplicate-scan'?409:200;json=status===409?{success:false,error:'This ticket has already been checked in.'}:{success:true,ticket:{full_name:'Local guest',ticket_type:'Class C Maxima'},message:'Checked in'};}
  else if(name==='admin-schedule') {
    if(method!=='GET'){mutations.push({method,body:request.postDataJSON()});status=mode==='schedule-failure'?500:200;json=status===500?{error:'Fixture: schedule save failed'}:{id:'22222222-2222-4222-8222-222222222222'};}
    else if(u.searchParams.get('edition')==='2027')json=adminFixture(name,u.searchParams);
    else json=[{id:'22222222-2222-4222-8222-222222222222',title:'Local keynote',time_range:'12:00 PM-12:30 PM',duration:'30m',description:'Local fixture',highlight:false,order_index:0,icon:'FiClock',included:[]}];
  }
  else if(name==='page-management')json={pages:[{id:'22222222-2222-4222-8222-222222222222',page_key:'nominate',display_name:'Speaker Nominations',path:'/nominate',state:'live',state_changed_at:new Date().toISOString()}]};
  else if(name==='admin-broadcast')json={count:1,recipients:[{email:'local@example.org',name:'Local recipient'}]};
  else if(name==='admin-api/ticket-inventory'){status=mode==='inventory-failure'?503:200;json=status===503?{error:'Fixture: inventory unavailable'}:[{name:'Class C Maxima',price:40,capacity:20,sold:1,gifted:0,reserved:0,scanned:0,revenue:40,remaining:19,visibility:'public',status:'active'}];}
  else if(name==='public-ticket-inventory'){status=mode==='public-inventory-failure'?503:200;json=status===503?{error:'Fixture: availability unavailable'}:{salesOpen:true,inventory:[{name:'Class C Maxima',status:'active',remaining:mode==='sold-out'?0:3,available:true}]};}
  else if(name==='admin-api/global-search') {
    const q=u.searchParams.get('q');
    if(q==='old')await new Promise(resolve=>setTimeout(resolve,800));
    json=[{id:q,type:'registration',title:q==='old'?'Old stale result':'Newest result',subtitle:'Local fixture',url:'/admin/registrations'}];
  }
  await route.fulfill({status,json}).catch(()=>{});
});
const page=await context.newPage();page.setDefaultTimeout(10000);let errors=[];page.on('pageerror',error=>errors.push(error.message));
async function login(role='Super Admin'){
  await page.goto(origin+'/admin/login');
  await page.evaluate(role=>{
    const token='fixture.'+btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600}))+'.signature';
    sessionStorage.setItem('adminToken',token);sessionStorage.setItem('adminUser',JSON.stringify({id:'11111111-1111-4111-8111-111111111111',username:'Local admin',role,totpEnabled:true}));
  },role);
}
async function check(name,fn){
  errors=[];const started=Date.now();
  try{await fn();assert.deepEqual(errors,[]);results.push({name,passed:true,milliseconds:Date.now()-started});console.log('PASS '+name);}
  catch(error){results.push({name,passed:false,error:error.message});console.log('FAIL '+name+': '+error.message);await page.screenshot({path:'outputs/website-audit/workflow-failure-'+results.length+'.png'}).catch(()=>{});}
}
await check('2FA verification fails closed and can be retried',async()=>{
  mode='gate-failure';await login();statsCalls=0;
  await page.goto(origin+'/admin');
  await page.getByText('Fixture: verification unavailable',{exact:true}).waitFor();assert.equal(statsCalls,0);
  mode='normal';await page.getByRole('button',{name:'Retry verification'}).click();await page.getByRole('heading',{name:'Dashboard Overview',exact:true}).waitFor();
});
await check('canceling a new schedule session removes the unsaved draft',async()=>{
  mode='normal';await page.goto(origin+'/admin/schedule-builder');await page.getByText('Local keynote',{exact:true}).waitFor();
  mutations=[];await page.getByRole('button',{name:'Add Session'}).click();await page.getByLabel('Session title').waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await page.getByLabel('Session title').count(),0);assert.equal(await page.getByText('New Session',{exact:true}).count(),0);assert.equal(mutations.length,0);
});
await check('a failed schedule save keeps the draft and shows the server error',async()=>{
  mode='schedule-failure';await page.getByRole('button',{name:'Add Session'}).click();await page.getByLabel('Session title').fill('A draft to keep');await page.getByLabel('Time in Amman').fill('10:00–10:30');await page.getByRole('button',{name:'Save',exact:true}).click();
  await page.getByText('Fixture: schedule save failed',{exact:true}).waitFor();assert.equal(await page.getByLabel('Session title').inputValue(),'A draft to keep');await page.getByRole('button',{name:'Cancel',exact:true}).click();
});
await check('intake toggle uses PATCH and does not claim success after failure',async()=>{
  mode='intake-failure';await page.goto(origin+'/admin/page-controls');await page.getByRole('button',{name:'Unlock Form'}).click();await page.getByText('Fixture: intake save failed',{exact:true}).waitFor();
  assert.equal(mutations.at(-1).method,'PATCH');assert.deepEqual(mutations.at(-1).body,{statusSpeakerNominations:'OPEN'});assert.equal(await page.getByRole('button',{name:'Unlock Form'}).count(),1);
  mode='normal';await page.getByRole('button',{name:'Unlock Form'}).click();await page.getByText('Speaker nominations intake set to OPEN (Accepting).',{exact:true}).waitFor();await page.getByRole('button',{name:'Lock Form'}).waitFor();
});
await check('inventory errors remain visible until a successful retry',async()=>{
  mode='inventory-failure';await page.goto(origin+'/admin/inventory');await page.getByRole('alert').filter({hasText:'Fixture: inventory unavailable'}).waitFor();
  mode='normal';await page.getByRole('button',{name:/Retry/}).click();await page.getByText('Class C Maxima',{exact:true}).waitFor();assert.equal(await page.getByRole('alert').filter({hasText:'Fixture: inventory unavailable'}).count(),0);
  await page.getByRole('button',{name:'Edit Class C Maxima inventory'}).click();
  const capacity=page.getByRole('spinbutton',{name:'Capacity for Class C Maxima'});
  const save=page.getByRole('button',{name:'Save Class C Maxima inventory'});
  await capacity.fill('');assert.ok(await save.isDisabled());
  await capacity.fill('0');assert.ok(await save.isEnabled());
  await page.getByRole('button',{name:'Cancel inventory changes'}).click();
});
await check('rich text editor accepts and retains content without ReactQuill',async()=>{
  mode='normal';await page.goto(origin+'/admin/broadcast');const editor=page.getByRole('textbox',{name:'Message body'});await editor.fill('Local fixture message');assert.equal(await editor.innerText(),'Local fixture message');assert.equal(await page.locator('.ql-toolbar').count(),1);
});
await check('newer global searches cannot be overwritten by a slower previous response',async()=>{
  await page.keyboard.press('Control+k');const search=page.getByRole('textbox',{name:'Search admin workspaces and records'});await search.fill('old');await page.waitForTimeout(350);await search.fill('new');await page.getByText('Newest result',{exact:true}).waitFor();await page.waitForTimeout(900);assert.equal(await page.getByText('Old stale result',{exact:true}).count(),0);await page.keyboard.press('Escape');
});
await check('a read-only user cannot open ticket creation or see its quick action',async()=>{
  await login('Read-only Viewer');await page.goto(origin+'/admin/issue-ticket');await page.waitForURL(origin+'/admin');await page.getByRole('heading',{name:'Dashboard Overview',exact:true}).waitFor();assert.equal(await page.locator('a[href="/admin/issue-ticket"]').count(),0);
});
await check('authenticated 401 clears credentials and returns to login',async()=>{
  await login();mode='session-expired';await page.goto(origin+'/admin');await page.waitForURL(origin+'/admin/login');assert.equal(await page.evaluate(()=>sessionStorage.getItem('adminToken')),null);mode='normal';
});
await check('kiosk verifies paid tickets through the scanner endpoint and reports duplicates',async()=>{
  mode='normal';await login('Check-in Scanner');await page.goto(origin+'/admin/kiosk');
  await page.getByLabel('Ticket ID or QR URL').fill('22222222-2222-4222-8222-222222222222');await page.getByRole('button',{name:'Check in',exact:true}).click();await page.getByRole('heading',{name:'Welcome, Local!'}).waitFor();
  assert.equal(mutations.at(-1).name,'verify-ticket');await page.getByRole('button',{name:'Print badge'}).waitFor();
  await page.getByRole('button',{name:'Print badge'}).waitFor({state:'hidden'});mode='duplicate-scan';await page.getByLabel('Ticket ID or QR URL').fill('22222222-2222-4222-8222-222222222222');await page.getByRole('button',{name:'Check in',exact:true}).click();await page.getByText('This ticket has already been checked in.',{exact:true}).waitFor();mode='normal';
});
await check('public ticket inventory fails closed and retries, hiding nonpublic classes',async()=>{
  settings.statusTicketSales='OPEN';mode='public-inventory-failure';await page.goto(origin+'/tickets');await page.getByRole('button',{name:'Retry availability'}).waitFor();assert.equal(await page.getByRole('button',{name:/^Choose /}).count(),0);
  mode='normal';await page.getByRole('button',{name:'Retry availability'}).click();await page.getByRole('button',{name:'Choose Class C Maxima'}).waitFor();assert.equal(await page.locator('input[name="viewed-ticket-class"][value="Class B Media"], .ticket-comparison__select option[value="Class B Media"]').count(),0);
});
await check('an exhausted public class cannot open checkout',async()=>{
  mode='sold-out';await page.reload();
  const ticketClass=page.getByRole('article',{name:'Class C Maxima',exact:true});
  await ticketClass.getByText('Sold out',{exact:true}).waitFor();assert.equal(await ticketClass.getByRole('button').count(),0);mode='normal';
});
await check('talk form retains input after failure and confirms a successful retry',async()=>{
  mode='form-failure';mutations=[];await page.goto(origin+'/publishtalk');await page.getByLabel('Full Name',{exact:true}).fill('Local test');await page.getByLabel('Email Address',{exact:true}).fill('local@example.org');await page.getByLabel('Mobile Number',{exact:true}).fill('0790000000');await page.getByLabel('Talk Title',{exact:true}).fill('Local fixture');await page.getByLabel('Talk Description',{exact:true}).fill('A local fixture that is never submitted externally.');await page.getByLabel('English',{exact:true}).check();await page.getByLabel('Talk Topic',{exact:true}).selectOption('Technology');await page.getByLabel('I agree that this talk meets TEDx regulations and standards.').check();await page.getByRole('button',{name:'Submit Talk'}).click();await page.getByRole('alert').filter({hasText:'We could not submit'}).waitFor();assert.equal(await page.getByLabel('Talk Title',{exact:true}).inputValue(),'Local fixture');mode='normal';await page.getByRole('button',{name:'Submit Talk'}).click();await page.getByText('Your talk submission was received.',{exact:false}).waitFor();assert.equal(mutations.length,2);assert.equal(mutations[0].body.requestId,mutations[1].body.requestId);
});
await check('private and missing pages have noindex metadata and the social image exists',async()=>{
  await page.goto(origin+'/missing-audit-page');await page.waitForFunction(()=>document.querySelector('meta[name="robots"]')?.content?.includes('noindex'));const response=await context.request.get(origin+'/og-default.jpg');assert.equal(response.status(),200);
});
fs.mkdirSync('outputs/website-audit',{recursive:true});fs.writeFileSync('outputs/website-audit/browser-workflows.json',JSON.stringify(results,null,2));await browser.close();assert.equal(results.filter(result=>!result.passed).length,0,'Browser workflows failed. See outputs/website-audit/browser-workflows.json');
