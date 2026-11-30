import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const local = new URL(process.env.TEDX_SHELL_ORIGIN || 'http://127.0.0.1:49831');
if (!['127.0.0.1', 'localhost'].includes(local.hostname)) throw new Error('Use a local build for these fixtures.');
const site = 'https://tedxamman.org';
const browser = await chromium.launch({channel:'chrome'});
const context = await browser.newContext({viewport:{width:1720,height:980},reducedMotion:'reduce',serviceWorkers:'block'});
const requests = [];
let slotAttempt = 0;
let validInvitation = false;
const page = await context.newPage();
page.setDefaultTimeout(9000);
await context.route('**/*', async route => {
  const request = route.request(), url = new URL(request.url());
  if (url.origin !== site) {
    if (url.hostname === 'www.googletagmanager.com' || url.hostname === 'connect.facebook.net') {
      requests.push({page:new URL(page.url()).pathname,host:url.hostname});
      return route.fulfill({contentType:'application/javascript',body:'/* intercepted vendor script */'});
    }
    return route.abort();
  }
  if (url.pathname.includes('/.netlify/functions/')) {
    const name = url.pathname.split('/').pop();
    if (name === 'public-site-settings') return route.fulfill({json:{settings:{activeEdition:'2027',statusTicketSales:'COMING_SOON'},pageControls:[]}});
    if (name === 'invitation-access') return route.fulfill(validInvitation
      ? {json:{accessToken:'local-session',invitation:{inviteeName:'Example Tester'}}}
      : {status:410,json:{error:'This invitation has expired.'}});
    if (name === 'interview-slots') {
      slotAttempt++;
      return route.fulfill(slotAttempt===1 ? {status:503,json:{error:'Local test'}} : {json:{slots:slotAttempt===2 ? [] : [{id:'slot-1',status:'available',datetime:new Date(Date.now()+86400000).toISOString(),duration_minutes:15}]}});
    }
    return request.method() === 'GET' ? route.fulfill({json:[]}) : route.abort();
  }
  if (request.method() !== 'GET') return route.abort();
  // The browser sees the production origin. Every byte actually comes from loopback.
  const response = await context.request.get(new URL(url.pathname+url.search,local).href);
  return route.fulfill({response});
});
try {
  await page.goto(site+'/theme');
  await page.waitForFunction(()=>document.querySelector('script[src="/analytics.js"]') && document.querySelector('script[src*="googletagmanager"]'));
  await page.waitForTimeout(100);
  assert.deepEqual(new Set(requests.map(r=>r.host)),new Set(['connect.facebook.net','www.googletagmanager.com']));
  const chatOnInfoPage=page.getByRole('link',{name:'Open TEDxAmman AI chat'});
  await chatOnInfoPage.click();
  await page.waitForURL(site+'/ai-agent');
  await page.locator('main').waitFor();
  assert.equal(await page.locator('script[src="/analytics.js"]').count(),0);
  assert.equal(await page.evaluate(()=>document.referrer),site+'/');
  await page.goBack();
  await chatOnInfoPage.waitFor();

  // A public URL with a query must not become the next document's referrer.
  await page.goto(site+'/speakers?from=local-example');
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Theme',exact:true}).click();
  await page.waitForURL(site+'/theme');
  await page.waitForFunction(()=>document.querySelector('script[src="/analytics.js"]'));
  assert.equal(await page.evaluate(()=>document.referrer),'');
  await page.evaluate(()=>{window.publicDocumentSentinel=true; history.pushState({},'', '/admin/login');});
  await page.waitForURL(site+'/admin/login');
  await page.getByRole('heading').first().waitFor();
  assert.equal(await page.evaluate(()=>window.publicDocumentSentinel),undefined);
  const measured=requests.length;
  for(const path of ['/admin/curation/activate','/invite','/org-invite','/interview','/','/sponsors','/about','/tickets']){
    await page.goto(site+path);
    await page.locator('main').first().waitFor();
    assert.equal(await page.locator('script[src="/analytics.js"],script[src*="googletagmanager"]').count(),0);
    assert.equal(await page.locator('meta[name="referrer"]').first().getAttribute('content'),path==='/tickets'?'strict-origin':'no-referrer');
    if(path==='/') await page.locator('#home-newsletter-email').waitFor({state:'attached'});
    if(path==='/sponsors'){
      await page.getByRole('button',{name:'Start a conversation'}).click();
      await page.getByRole('textbox',{name:'Phone number'}).fill('+962000000000');
      await page.getByRole('button',{name:'Close call request'}).click();
    }
  }
  assert.equal(requests.length,measured);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Skip to content');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'main-content');
  const launcher=page.getByRole('button',{name:'Open TEDxAmman AI chat'});
  await launcher.focus();await page.keyboard.press('Enter');
  const dialog=page.getByRole('dialog',{name:'TEDxAmman AI Chat Assistant'});
  await dialog.waitFor();
  assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true);
  await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert.equal(await launcher.evaluate(el=>document.activeElement===el),true);

  for(const path of ['/invite','/org-invite','/interview']){
    await page.goto(site+path);
    await page.locator('main input:visible').first().fill('XXXX-XXXX-XXXX');
    await page.getByRole('button',{name:'Verify Invitation'}).click();
    await page.getByText('This invitation has expired.',{exact:false}).first().waitFor();
    const support = page.getByRole('link',{name:'Contact the organizing team'});
    assert.equal(await support.getAttribute('href'),'mailto:communication@tedxamman.org?subject=TEDxAmman%20invitation%20support');
  }
  validInvitation=true;
  await page.getByRole('button',{name:'Verify Invitation'}).click();
  await page.locator('#iv-proceed-btn').click();
  await page.getByRole('button',{name:'Try again'}).click();
  await page.getByText('No slots currently available',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Check again'}).click();
  await page.locator('#iv-slot-slot-1').waitFor();
  assert.equal(slotAttempt,3);
  await page.goto(site+'/org-invite');
  await page.locator('main input:visible').first().fill('XXXX-XXXX-XXXX');
  await page.getByRole('button',{name:'Verify Invitation'}).click();
  await page.locator('#org-accept-role-btn').click();
  const sections=page.getByRole('navigation',{name:'Registration sections'});
  await sections.getByRole('link',{name:'Photo & Documents'}).click();
  await page.waitForURL('**/org-invite#org-section-documents');
  assert.equal(new URL(page.url()).hash,'#org-section-documents');
  assert.equal(await page.locator('#org-section-documents').evaluate(el=>document.activeElement===el),true);
  console.log('Public measurement boundary, private entry pages, keyboard navigation, invitation recovery, slot retry and organizer checklist passed.');
} finally { await browser.close(); }
