import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = new URL(process.env.TEDX_PUBLIC_ORIGIN || 'http://127.0.0.1:4178').origin;
if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname)) throw new Error('Use a local website for these fixtures.');
const browser = await chromium.launch({ channel:'chrome' });
const team = [
  { id:'founder-a', name:'First Founder', tier:0, role:'Managing Director & Founder' },
  { id:'founder-b', name:'Second Founder', tier:0, role:'Executive Director & Founder' },
  { id:'curation-a', name:'Ari Sample', tier:2, role:'Curation Co-Lead', department:'Curation' },
  { id:'curation-b', name:'Mara Sample', tier:2, role:'Curation Co-Lead', department:'Curation' },
  { id:'operations', name:'Team Example', tier:4, role:'Operations crew', department:'Operations' },
];
let sale = 'COMING_SOON';
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({viewport:{width,height:844},deviceScaleFactor:width===390?2:1, reducedMotion:'reduce',serviceWorkers:'block'});
    const page = await context.newPage();
    const errors = [];
    page.setDefaultTimeout(9000);
    page.on('pageerror', e => errors.push(e.message));
    let releaseRoster;
    let roster = team;
    const requests = [];
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin || !['GET','HEAD'].includes(request.method())) return route.abort();
      if (url.pathname.endsWith('/public-site-settings')) return route.fulfill({json:{settings:{activeEdition:'2027',venueName:'Roman Theatre',dateSurpriseMode:false,statusTicketSales:sale},pageControls:[]}});
      if (url.pathname.endsWith('/public-team')) {
        if (releaseRoster) await releaseRoster;
        return roster === null ? route.fulfill({status:503,json:{error:'Fixture unavailable'}}) : route.fulfill({json:{team:roster}});
      }
      if (url.pathname.includes('/.netlify/functions/')) return route.fulfill({json:{speakers:[]}});
      if (/\.mp4$/.test(url.pathname)) requests.push(url.pathname);
      return route.continue();
    });

    for (const path of ['/speakers','/location']) {
      if (width === 390) await page.emulateMedia({reducedMotion:'no-preference'});
      requests.length = 0;
      await page.goto(origin+path);
      const play = page.getByRole('button',{name:'Play video',exact:true});
      await play.waitFor();
      await page.waitForTimeout(400);
      assert.deepEqual(requests, [], 'The poster must not load video before a request on phones or with reduced motion.');
      await play.click();
      await page.getByRole('button',{name:'Pause video',exact:true}).click();
      await play.waitFor();
      assert.ok(requests.some(url=>url.includes(width===390?'mobile':'desktop')));
      assert.ok(await page.locator('video').first().evaluate(v=>v.paused));
    }
    await page.emulateMedia({reducedMotion:'reduce'});

    let resolveRoster;
    releaseRoster = new Promise(resolve=>{resolveRoster=resolve});
    await page.goto(origin+'/ourteam');
    const title = page.locator('h1');
    await page.getByText('Loading the team directory…').waitFor();
    const before = await title.boundingBox();
    resolveRoster();
    releaseRoster = undefined;
    await page.getByRole('searchbox',{name:'Find a teammate'}).waitFor();
    const after = await title.boundingBox();
    assert.ok(Math.abs(before.y-after.y)<2, `Roster moved heading ${before.y} → ${after.y}`);
    await page.getByLabel('Department',{exact:true}).selectOption('Curation');
    const section = page.locator('#organizing-team');
    assert.equal(await section.getByRole('article').count(),2);
    await section.getByRole('searchbox').fill('Mara');
    await section.getByRole('heading',{name:'Mara Sample'}).waitFor();
    assert.equal(await section.getByRole('article').count(),1);
    await section.getByRole('searchbox').fill('Nonsense');
    await section.getByText(/No matching team members/).waitFor();
    await section.getByRole('button',{name:'Clear filters'}).click();
    await section.getByRole('searchbox').fill('First Founder');
    assert.equal(await section.getByRole('article').count(),1);
    roster = null;
    await page.reload();
    await page.getByRole('alert').getByText(/temporarily unavailable/).waitFor();
    roster = [];
    await page.getByRole('button',{name:'Try again'}).click();
    await page.getByText('Team profiles will appear here as they are published.').waitFor();
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Passed gallery-independent video and directory checks at',width,'px.');
  }
  for (const [status,label,href] of [['COMING_SOON','Get ticket updates','/about#waitlist'],['WAITLIST','Join the waitlist','/about#waitlist'],['OPEN','Choose tickets','/tickets#ticket-packages'],['SOLD_OUT','View ticket status','/tickets#ticket-packages']]) {
    sale=status;
    const page=await browser.newPage();
    await page.route('**/*', route => {
      const url=new URL(route.request().url());
      if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
      if(url.pathname.endsWith('/public-site-settings'))return route.fulfill({json:{settings:{statusTicketSales:status},pageControls:[]}});
      return route.continue();
    });
    for(const path of ['/happynewyear','/not-found-fixture']) {
      await page.goto(origin+path);
      const action=page.locator('main').getByRole('link',{name:label,exact:true});
      await action.waitFor();assert.equal(await action.getAttribute('href'),href);
    }
    await page.close();
  }
  console.log('All four ticket states point to the expected action.');
} finally { await browser.close(); }
