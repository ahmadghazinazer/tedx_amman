import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import ExcelJS from 'exceljs';
import { adminFixture } from './browser-fixtures.mjs';

const origin = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4174';
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));
const manifest = JSON.parse(await readFile(resolve(process.env.AUDIT_DIST || 'dist', '.vite/manifest.json'), 'utf8'));
const decoder = '/' + manifest['node_modules/html5-qrcode/esm/index.js'].file;
const charts = '/' + manifest['src/components/admin/TicketingCharts.tsx'].file;
const group = {id:'order-group', payment_status:'PAID', payment_method:'cliq', net_amount:80.835};
const registrations = ['First','Second','Refunded'].map((name,index) => ({
  id:'ticket-' + (index + 1), ticket_number:'TKT-' + index, full_name:name + ' Attendee',
  email:name + '@example.invalid', ticket_type:'Class C Maxima', created_at:'2026-11-18T10:00:00Z',
  status:'VALID', scan_status:'NOT_SCANNED', orders:index < 2 ? group : {...group,id:'order-refunded',payment_status:'REFUNDED',net_amount:10},
}));
const stats = {totalRevenue:80.835, paidAttendees:2, totalRegistrations:3, totalDiscountGiven:0, ticketsScanned:0, ticketsNotScanned:3, validAttendees:3, scanPercentage:0};
const browser = await chromium.launch({channel:process.env.AUDIT_BROWSER_CHANNEL || 'chrome',args:['--use-fake-device-for-media-stream']});
try {
  const context = await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(() => {
    sessionStorage.setItem('adminToken','fixture.' + btoa(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600})) + '.fixture');
    sessionStorage.setItem('adminUser',JSON.stringify({id:'local-test-admin',role:'Super Admin',username:'Fixture',totpEnabled:true}));
  });
  const assets = new Set();
  const checkins = [];
  let audited = 0;
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (!url.pathname.startsWith('/.netlify/functions/')) {
      assets.add(url.pathname);
      return route.continue();
    }
    const endpoint = url.pathname.slice('/.netlify/functions/'.length);
    let data = adminFixture(endpoint, url.searchParams) ?? [];
    if (endpoint === 'admin-totp') data = {totpEnabled:true};
    if (endpoint === 'site-settings' || endpoint === 'public-site-settings') data = {settings:{activeEdition:'2027', statusTicketSales:'COMING_SOON'},pageControls:[]};
    if (endpoint === 'admin-api/registrations') data = registrations;
    if (endpoint === 'admin-api/stats') data = stats;
    if (endpoint === 'public-ticket-inventory') data = {salesOpen:false,cardPaymentsAvailable:false,inventory:[]};
    if (endpoint === 'admin-api/log-export') { audited++; data = {success:true}; }
    if (endpoint === 'scanner-stats') data = {totalValid:3,totalScanned:0,scanPercentage:0,typeBreakdown:{}};
    if (endpoint === 'verify-ticket') {
      checkins.push(route.request().postDataJSON().ticketId);
      data = {success:true,ticket:{full_name:'Local Guest',ticket_type:'Class C Maxima'},message:'Checked in'};
    }
    return route.fulfill({json:data});
  });

  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(origin + '/admin/registrations');
  await page.getByText('3 matching attendees across 2 linked orders.',{exact:false}).waitFor();
  const revenue = page.getByText('Collected on matching orders').locator('..');
  assert.match(await revenue.innerText(), /80\.835/);
  await page.getByRole('button',{name:'Filters',exact:true}).click();
  const area = page.getByRole('region',{name:'Registration filters'});
  assert.ok(await area.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.getByLabel('From date').fill('2026-11-18');
  await page.getByRole('searchbox',{name:'Search registrations'}).fill('First Attendee');
  await page.getByText('1 matching attendee',{exact:false}).first().waitFor();
  assert.match(await revenue.innerText(), /80\.835/);
  await page.getByRole('button',{name:'Export',exact:true}).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button',{name:'All (Current Filter)'}).click();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(await (await downloading).path());
  const orders = workbook.getWorksheet('Orders');
  assert.deepEqual(orders.getRow(2).values.slice(1), ['order-group',1,2,'PAID',0,0,0,80.835,80.835]);
  assert.equal(orders.rowCount,2);
  assert.equal(orders.getCell('I2').numFmt,'#,##0.000');
  const attendees = workbook.getWorksheet('Attendees');
  assert.equal(attendees.rowCount,2);
  assert.equal(attendees.getCell('B2').value,'First Attendee');
  assert.ok(!attendees.getRow(1).values.some(value => /JOD/.test(String(value))));
  assert.equal(audited,1);
  await page.getByRole('searchbox',{name:'Search registrations'}).fill('Refunded');
  assert.match(await revenue.innerText(), /0\.000/);

  await page.goto(origin + '/admin#ticketing');
  const disclosure = page.getByText('Detailed ticketing reports',{exact:true});
  await disclosure.waitFor();
  assert.ok(!assets.has(charts));
  await disclosure.click();
  await page.getByText('Ticket Type Performance',{exact:true}).waitFor();
  assert.ok(assets.has(charts));

  for (const kiosk of [false,true]) {
    assets.clear();
    await page.goto(origin + (kiosk ? '/admin/kiosk' : '/admin/scan'));
    const input = page.getByRole('textbox',{name:kiosk?'Ticket ID or QR URL':'Ticket ID'});
    await input.waitFor();
    assert.equal(new URL(page.url()).pathname,kiosk?'/admin/kiosk':'/admin/scanner');
    assert.ok(!assets.has(decoder));
    await input.fill(kiosk?'kiosk-test-id':'scanner-test-id');
    await input.press('Enter');
    await page.getByText(kiosk?'Welcome, Local!':'Local Guest',{exact:true}).first().waitFor();
    assert.ok(!assets.has(decoder));
    if (!kiosk) await page.getByRole('button',{name:'Scan Next Ticket'}).click();
    await page.getByRole('button',{name:kiosk?'Start camera':'Start Scanner',exact:true}).click();
    await page.getByText('Camera unavailable.',{exact:false}).waitFor();
    assert.ok(assets.has(decoder));
    assert.ok(await input.isEnabled());
  }
  // A simulated camera exercises the decode lifecycle without opening a physical device.
  await context.grantPermissions(['camera'],{origin});
  for (const kiosk of [true,false]) {
    await page.goto(origin + (kiosk ? '/admin/kiosk' : '/admin/scanner'));
    await page.getByRole('button',{name:kiosk?'Start camera':'Start Scanner',exact:true}).click();
    const stop = page.getByRole('button',{name:'Stop camera',exact:false});
    await stop.waitFor();
    await page.waitForFunction(() => document.querySelector('video')?.srcObject?.getVideoTracks()?.[0]?.readyState === 'live');
    await stop.click();
    await page.getByRole('button',{name:kiosk?'Start camera':'Start Scanner',exact:true}).waitFor();
    assert.ok(await page.evaluate(() => !(document.querySelector('video')?.srcObject?.getVideoTracks() || []).some(track => track.readyState === 'live')));
  }
  assert.deepEqual(checkins,['scanner-test-id','kiosk-test-id']);
  console.log('Verified filtered order totals and XLSX, on-demand charts, guarded scanner alias, and manual check-in on both scanner screens.');
} finally {
  await browser.close();
}
