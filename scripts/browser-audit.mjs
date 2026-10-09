import {adminFixture} from './browser-fixtures.mjs';
import fs from 'node:fs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const origin=process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4174';
fs.mkdirSync('outputs/website-audit',{recursive:true});
const browser=await chromium.launch({channel:process.env.AUDIT_BROWSER_CHANNEL || 'chrome',headless:true});
const settings={comingSoonMode:false,conferenceDate:'2027-07-10T09:00:00+03:00',conferenceTimezone:'Asia/Amman',themeName:'To Be Announced',themeTagline:'A new idea is taking shape.',themeDetails:'Theme to be announced.',dateSurpriseMode:true,dateSurpriseText:'2027 · The Countdown Begins',venueName:'Roman Theatre, Downtown Amman',venueUrl:'https://www.google.com/maps',contactEmail:'info@tedxamman.org',activeEdition:'2027',pillarsJson:null,tedGlobalIdeaSearchLabel:null,livestreamEnabled:false,statusSpeakerNominations:'OPEN',statusSponsorships:'OPEN',statusTicketSales:'COMING_SOON',statusVolunteerApplications:'CLOSED',socialInstagram:'',socialX:'',socialLinkedin:'',socialFacebook:'',socialYoutube:'',socialWhatsapp:'',announcementEnabled:false,tedGlobalIdeaSearchVideoUrl:'https://www.youtube-nocookie.com/embed/zj1gx0yrz8o'};
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await context.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.origin!==origin){await route.fulfill({status:200,body:''});return;}
 if(!u.pathname.includes('/.netlify/functions/')){await route.continue();return;}
 const name=u.pathname.split('/.netlify/functions/')[1];
 let body=[];
 if(name==='public-site-settings'||name==='site-settings')body={settings,pageControls:[]};
 else if(adminFixture(name,u.searchParams)!==undefined)body=adminFixture(name,u.searchParams);
 else if(name==='admin-totp')body={totpEnabled:true};
 else if(name==='admin-api/stats')body={totalRevenue:0,totalRegistrations:0,paidAttendees:0,unpaidRegistrations:0,failedPayments:0,pendingInvoices:0,totalDiscountGiven:0,scanPercentage:0,ticketsScanned:0,ticketsNotScanned:0};
 else if(name==='admin-team')body={team:[]};
 else if(name==='admin-speakers')body={speakers:[]};
 else if(name==='admin-users')body={users:[],allowedRoles:['Read-only Viewer','Check-in Scanner']};
 else if(name==='invitation-management')body={tokens:[],audit:[]};
 else if(name==='page-management')body={pages:[]};
 else if(name==='interview-slots')body={slots:[]};
 else if(name==='interview-decisions')body={rounds:[],decisions:[],assignments:[],candidates:[],interviewers:[]};
 else if(name==='smtp-management')body={profiles:[],environmentFallbackConfigured:false};
 else if(name==='admin-organizer-registrations')body={registrations:[]};
 else if(name==='admin-speaker-nominations')body={nominations:[]};
 else if(name==='admin-email-jobs')body={batches:[]};
 else if(name==='admin-broadcast')body={count:0,recipients:[]};
 await route.fulfill({status:200,json:body});
});
const token='test.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.signature';
await context.addInitScript(({token})=>{sessionStorage.setItem('adminToken',token);sessionStorage.setItem('adminUser',JSON.stringify({id:'local-test-admin',username:'Local audit',role:'Super Admin',totpEnabled:true}));},{token});
const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
const routes=['/','/about','/speakers','/schedule','/tickets','/past-talks','/sponsors','/contact','/location','/join-team','/gathering','/faq','/happynewyear','/legal','/ourteam','/publishtalk','/nominate','/deadsea','/theme','/legacy','/media','/ai-agent','/coming-soon','/invite','/org-invite','/interview','/unknown-audit-page', '/admin/login','/admin/reset-password','/admin','/admin/registrations','/admin/unpaid','/admin/promo-codes','/admin/issue-ticket','/admin/broadcast','/admin/sponsor-outreach','/admin/sponsor-pipeline','/admin/invoices','/admin/email-logs','/admin/inventory','/admin/scanner','/admin/site-settings','/admin/page-controls','/admin/schedule-builder','/admin/speakers','/admin/team-registry','/admin/invitations','/admin/interview-slots','/admin/organizer-registrations','/admin/newsletter','/admin/contact-messages','/admin/webhooks','/admin/admin-users','/admin/smtp-settings','/admin/audit-logs','/admin/kiosk','/admin/operations','/admin/tasks','/admin/team-onboarding','/admin/team-communications','/admin/sponsor-call-requests'];
const out=[];for(const width of [1440,390]){await page.setViewportSize({width,height:900});for(const path of routes){errors=[];await page.goto(origin+path);await page.waitForTimeout(700);const result=await page.evaluate(()=>({title:document.title,textLength:document.body.innerText.length,overflow:document.documentElement.scrollWidth>innerWidth+2,boundary:document.body.innerText.includes('Something went wrong'),brokenImages:[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&i.src.startsWith(location.origin)).map(i=>i.src.replace(location.origin,''))}));out.push({path,width,...result,errors:[...errors]});if(errors.length||result.boundary||result.overflow||result.brokenImages.length)console.log(JSON.stringify(out.at(-1)));if(['/', '/admin','/contact','/admin/sponsor-pipeline'].includes(path))await page.screenshot({path:`outputs/website-audit/${width}-${path==='/'?'home':path.slice(1).replaceAll('/','-')}-verified.png`});}}
fs.writeFileSync('outputs/website-audit/browser-verified.json',JSON.stringify(out,null,2));const failed=out.filter(r=>r.errors.length||r.boundary||r.overflow||r.brokenImages.length);
console.log('Checked '+out.length+' route/viewport combinations; issues: '+failed.length);
await browser.close();
assert.equal(failed.length,0,JSON.stringify(failed,null,2));
