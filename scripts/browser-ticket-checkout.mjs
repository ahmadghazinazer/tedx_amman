import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { chromium } from 'playwright';
import { preview } from 'vite';

// The bank and ticket data are simulated. The tab-close exercise uses native HTTP to a loopback receiver.
const configuredOrigin = process.env.TICKET_TEST_ORIGIN && new URL(process.env.TICKET_TEST_ORIGIN);
if (configuredOrigin && !['localhost', '127.0.0.1', '[::1]'].includes(configuredOrigin.hostname)) throw new Error('Use a loopback website for checkout fixtures.');
const confirmationReceived = Promise.withResolvers();
const previewServer = await preview({
  configFile: false, envFile: false, logLevel: 'silent',
  build: {outDir: process.env.TICKET_TEST_DIST || 'dist'},
  preview: {host: '127.0.0.1', port: 0},
  plugins: [{name: 'tab-close-confirmation-fixture', configurePreviewServer(server) {
    server.middlewares.use('/.netlify/functions/confirm-payment-result', (request, response) => {
      confirmationReceived.resolve({request, response});
    });
  }}],
});
const localOrigin = new URL(previewServer.resolvedUrls.local[0]).origin;
const origin = configuredOrigin?.origin || localOrigin;
const sdkUrl = 'https://testup.cybersource.com/fixture-payment.js';
const signedResult = 'fixture.signed.result';
const sdk = `window.Accept = async token => {
  if (token !== 'fixture-session') throw Error('Missing bank session');
  let cancel;
  return {unifiedPayments: async () => ({
  show: async ({containers}) => {
    if (!document.querySelector(containers.paymentSelection)) throw Error('Missing bank frame container');
    if (window.fixtureWaitForCancellation) {
      document.querySelector(containers.paymentSelection).textContent = 'Fixture hosted payment form';
      return new Promise((_, reject) => { cancel = reject; });
    }
    return 'synthetic-token';
  },
  complete: async token => {
    if (token !== 'synthetic-token') throw Error('Missing transient token');
    const result = await window.fixtureComplete();
    if (result.reason) throw result;
    return result;
  },
  dispose: () => {
    if (cancel) {
      cancel(Error('Checkout closed'));
      return window.fixtureDisposed();
    }
  }
})}};`;
const digest = 'sha384-' + createHash('sha384').update(sdk).digest('base64');
const browser = await chromium.launch({ channel: process.env.AUDIT_BROWSER_CHANNEL || 'chrome' });
let checked = 0;

async function scenario(name, options, act) {
  const site = options.closeTab ? localOrigin : origin;
  const context = await browser.newContext({ viewport: options.mobile ? {width: 320, height: 700} : {width: 1366, height: 900}, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  if (options.waitForCancellation) await page.addInitScript(() => { window.fixtureWaitForCancellation = true; });
  page.setDefaultTimeout(10000);
  const events = [], orders = [], confirmations = [], errors = [];
  let failInventory = !!options.failInventory;
  const tier = {name: 'Class C Maxima', status: 'active', available: true, remaining: 2};
  page.on('pageerror', error => errors.push(error.message));
  await page.exposeFunction('fixtureDisposed', () => { events.push('dispose'); });
  await page.exposeFunction('fixtureComplete', () => {
    events.push('bank complete');
    if (options.awaitResult) return options.awaitResult();
    if (options.bankFailure) return {reason: options.bankFailure};
    return options.bankStatus ? {status: options.bankStatus} : options.result || signedResult;
  });
  const fixtureRequests = options.closeTab
    ? url => url.href !== localOrigin + '/.netlify/functions/confirm-payment-result'
    : '**/*';
  await context.route(fixtureRequests, async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.href === sdkUrl && request.method() === 'GET') return route.fulfill({body: sdk, contentType: 'text/javascript', headers: {'Access-Control-Allow-Origin': '*'}});
    if (url.origin !== site) return route.abort();
    if (!url.pathname.startsWith('/.netlify/functions/')) return request.method() === 'GET' ? route.continue() : route.abort();
    const endpoint = url.pathname.split('/').pop();
    if (endpoint === 'public-site-settings') return route.fulfill({json: {settings: {activeEdition:'2027', statusTicketSales: options.sales || 'OPEN', comingSoonMode:false,venueName:'Roman Theatre'}, pageControls:[]}});
    if (endpoint === 'public-ticket-inventory') {
      if (failInventory) return route.fulfill({status:503,json:{error:'Fixture unavailable'}});
      return route.fulfill({json:{salesOpen:options.inventoryOpen ?? true, cardPaymentsAvailable:!!options.cards, inventory: [tier,{...tier,name:'Class A Prima',remaining:0}]}});
    }
    if (endpoint === 'create-payment-session') {
      events.push('bank session');
      return route.fulfill({json:{token:'fixture-session',sessionId:'PS-FIXTURE',clientLibrary:sdkUrl,clientLibraryIntegrity:digest,pricing:{currency:'JOD',totalCost:40.49}}});
    }
    if (endpoint === 'purchase-ticket') {
      events.push('reserve');
      orders.push(request.postDataJSON());
      if (options.capacityError) return route.fulfill({status:409,json:{error:'This class is no longer available.'}});
      if (options.lostReceipt && orders.length === 1) return route.abort();
      return route.fulfill({json:{success:true,orderId:'ORD-FIXTURE',paymentStatus:'PENDING',confirmationEmailStatus:'unconfirmed',replayed:orders.length > 1 || !!options.replay}});
    }
    if (endpoint === 'confirm-payment-result') {
      events.push('verify');
      assert.equal(request.headers()['content-type'],'text/plain');
      confirmations.push(request.postDataJSON());
      if (options.lostConfirmation && confirmations.length === 1) return route.abort();
      return route.fulfill({json:{paymentStatus:options.verifiedStatus || 'PAID'}});
    }
    return request.method() === 'GET' ? route.fulfill({json:{}}) : route.abort();
  });
  try {
    await page.goto(site+'/tickets', {waitUntil:'domcontentloaded'});
    await act({page,events,orders,confirmations,restoreInventory: () => { failInventory = false; }});
    assert.deepEqual(errors, []);
    if (!options.closeTab && !options.awaitResult) assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    checked++;
    console.log('PASS', name);
  } finally { await context.close(); }
}

async function openCheckout(page) {
  await page.getByRole('button',{name:'Choose Class C Maxima'}).click();
  const dialog = page.getByRole('dialog',{name:'Ticket checkout'});
  await dialog.waitFor();
  return dialog;
}
async function details(dialog) {
  await dialog.getByLabel('Full Name', {exact:true}).fill('Fixture Buyer');
  await dialog.getByLabel(/Email \(To receive/).fill('buyer@example.test');
  await dialog.getByLabel('Phone Number').fill('0790000000');
  await dialog.getByLabel('Age',{exact:true}).fill('25');
  await dialog.getByRole('checkbox').check();
}
function duringCheckout(promise) {
  return Promise.race([promise, new Promise((_,reject) => {
    setTimeout(() => reject(Error('Timed out waiting for checkout delivery')),10_000).unref();
  })]);
}
try {
  await scenario('Presale lists package prices and inclusions with ticket updates and closed checkout', {sales:'COMING_SOON'}, async ({page}) => {
    await page.getByRole('heading',{level:1,name:'Tickets will be available soon.'}).waitFor();
    assert.doesNotMatch(await page.locator('.tickets-hero').innerText(), /seats from .*JOD per person|get an email when booking opens/i);
    assert.equal(await page.getByRole('link',{name:'Get ticket updates'}).getAttribute('href'),'/about#waitlist');
    assert.equal(await page.getByRole('link',{name:'Explore seating'}).getAttribute('href'),'#ticket-packages');
    const packages = page.locator('#ticket-packages');
    const details = packages.locator('.ticket-option-details');
    for (const [name, price] of [
      ['Class C Maxima', '40.00'], ['Class B Media', '65.00'], ['Class A Prima', '85.00'],
      ['Orchestra Class (VIP)', '150.00'], ['Networking Class + Luxury Dinner', '177.00'],
    ]) {
      await packages.getByRole('radio',{name: name + ' ' + price + ' JOD',exact:true}).check();
      await details.getByText(price + ' JOD',{exact:true}).waitFor();
      await details.getByText('Tickets opening soon',{exact:true}).waitFor();
      const inclusions = await details.locator('p').innerText();
      if (name.startsWith('Networking')) {
        assert.match(inclusions,/all Orchestra benefits/i);
        assert.match(inclusions,/Friday, 9 July 2027/);
        assert.match(inclusions,/7:00 PM/);
        assert.match(inclusions,/The Afters/i);
      } else {
        for (const benefit of [/food/i, /snacks/i, /drinks/i, /Jordanian band/i, /violin/i, /DJ/i, /light show/i]) {
          assert.match(inclusions, benefit);
        }
        assert.doesNotMatch(inclusions,/The Afters|gala dinner/i);
      }
    }
    const guide = page.locator('#ticket-experience');
    await guide.getByRole('heading', {name: 'Special Musical Performance'}).waitFor();
    await guide.getByRole('heading', {name: 'A Night of Lights & Ideas'}).waitFor();
    const afters = page.locator('.tickets-networking');
    await afters.getByRole('heading', {name:'The Afters', exact:true}).waitFor();
    assert.match(await afters.innerText(), /Exclusive to Networking Class \+ Luxury Dinner/i);
    await guide.getByRole('heading',{name:'The day at a glance'}).waitFor();
    const day = await guide.locator('ol').innerText();
    assert.match(await guide.locator('ol li').first().innerText(), /3:00 PM\s+Doors open/i);
    assert.match(day,/11:45 PM/);
    assert.doesNotMatch(await page.locator('#terms').innerText(), /Info & general inquiries|Technical & ticketing|79 589 3434/i);
    assert.doesNotMatch(await page.locator('main').innerText(), /autostrad|signia|global idea search|special discount/i);
    await page.getByRole('radio',{name:'Class B Media'}).check();
    const mediaSeats = await page.locator('#ticket-seating-plan .ticket-map__seat').evaluateAll(seats => seats.map(seat => Number(seat.getAttribute('cx'))));
    assert.ok(mediaSeats.some(x => x < 700) && mediaSeats.some(x => x > 700), 'Media highlights should cover both side blocks');
    await page.getByRole('button',{name:'Zoom in'}).click();
    await page.getByLabel('Zoom level').getByText('150%').waitFor();
    await page.getByRole('radio',{name:'Class A Prima'}).check();
    assert.equal(await page.getByLabel('Zoom level').innerText(),'150%');
    await page.getByRole('button',{name:'Enlarge Roman Theatre seating map'}).click();
    const map = page.getByRole('dialog',{name:'Roman Theater Seating Map'});
    const classPicker = map.getByRole('combobox',{name:'Preview ticket class'});
    assert.equal(await classPicker.inputValue(),'Class A Prima');
    await classPicker.selectOption('Class C Maxima');
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('button',{name:'Enlarge Roman Theatre seating map'}).evaluate(b=>b===document.activeElement),true);
    assert.equal(await page.getByRole('radio',{name:'Class C Maxima'}).isChecked(),true);
    assert.equal(await page.getByRole('button',{name:/^Choose /}).count(),0);
    assert.doesNotMatch(await packages.innerText(),/sold out|price to be announced/i);
  });
  await scenario('Waitlist and sold-out inventory do not offer checkout', {sales:'WAITLIST'}, async ({page}) => {
    await page.getByRole('link',{name:'Join the waitlist'}).waitFor();
    assert.equal(await page.getByRole('heading',{level:1,name:'Tickets will be available soon.'}).count(),0);
    assert.equal(await page.getByRole('button',{name:/^Choose /}).count(),0);
  });
  await scenario('Inventory takes precedence when sales are paused centrally', {inventoryOpen:false}, async ({page}) => {
    await page.locator('.tickets-hero').getByText('Ticket sales are currently closed.').waitFor();
    assert.equal(await page.getByRole('button',{name:'Choose Class C Maxima'}).count(),0);
  });
  await scenario('Mobile buyer can retry availability, inspect seats, and select only available quantities', {mobile:true,failInventory:true}, async ({page,restoreInventory}) => {
    await page.getByRole('button',{name:'Retry availability'}).waitFor();
    restoreInventory();
    await page.getByRole('button',{name:'Retry availability'}).click();
    const picker = page.getByRole('combobox',{name:'Ticket class'});
    await picker.selectOption('Class A Prima');
    await page.locator('.ticket-option-details').getByText('Sold out').waitFor();
    await picker.selectOption('Class C Maxima');
    const dialog = await openCheckout(page);
    assert.equal(await page.getByRole('button',{name:'Choose Class A Prima'}).count(),0);
    assert.equal(await dialog.getByRole('button',{name:/Credit \/ Debit/}).count(),0);
    await dialog.getByRole('button',{name:'Add one ticket'}).click();
    assert.equal(await dialog.getByRole('button',{name:'Add one ticket'}).isDisabled(),true);
    await dialog.getByRole('button',{name:'Remove one ticket'}).click();
    assert.equal(await dialog.getByRole('button',{name:'Remove one ticket'}).isDisabled(),true);
    await dialog.getByRole('button',{name:'Map',exact:true}).click();
    const checkoutMap = page.getByRole('dialog',{name:'Roman Theater Seating Map'});
    await checkoutMap.getByText('Class C Maxima',{exact:true}).waitFor();
    assert.equal(await checkoutMap.getByRole('combobox').count(),0);
    await page.keyboard.press('Escape');
    await dialog.getByRole('button',{name:'TEDxAmman Terms & Conditions'}).click();
    await page.getByRole('dialog',{name:'TEDxAmman Terms & Conditions'}).getByRole('button',{name:'I Agree & Accept'}).click();
    assert.equal(await dialog.getByRole('checkbox').isChecked(),true);
    assert.equal(await dialog.evaluate(d=>d.scrollWidth<=innerWidth+1),true);
    await page.keyboard.press('Escape');
    assert.equal(await page.getByRole('button',{name:'Choose Class C Maxima'}).evaluate(b=>b===document.activeElement),true);
  });
  await scenario('Lost manual response recovers the same pending order', {lostReceipt:true}, async ({page,events,orders}) => {
    const dialog=await openCheckout(page);
    await details(dialog);
    await dialog.getByLabel('CliQ Alias',{exact:true}).fill('fixture123');
    await dialog.getByRole('button',{name:'Place order · 40.640 JOD'}).click();
    await dialog.getByRole('button',{name:'Check this order again'}).click();
    await dialog.getByText('ORD-FIXTURE',{exact:true}).waitFor();
    assert.deepEqual(events,['reserve','reserve']);
    assert.match(orders[0].checkoutRequestId, /^[a-f0-9-]{36}$/);
    assert.deepEqual(orders[0],orders[1]);
    assert.equal('paymentToken' in orders[0], false);
  });
  await scenario('Cancelling the hosted form removes the widget before a reservation', {cards:true,waitForCancellation:true}, async ({page,events,orders}) => {
    const dialog = await openCheckout(page);
    await details(dialog);
    await dialog.getByRole('button',{name:'Continue to bank · 40.490 JOD'}).click();
    await dialog.getByText('Fixture hosted payment form').waitFor();
    await dialog.getByRole('button',{name:'Cancel and Return'}).click();
    await dialog.getByRole('button',{name:'Continue to bank · 40.490 JOD'}).waitFor();
    assert.deepEqual(events,['bank session','dispose']);
    assert.deepEqual(orders,[]);
  });
  for (const [name,options,expected] of [
    ['A signed payment is confirmed after server verification',{},['bank session','reserve','bank complete','verify']],
    ['Retrying verification never charges the customer again',{lostConfirmation:true},['bank session','reserve','bank complete','verify','verify']],
    ['A signed result awaiting reconciliation stays pending',{verifiedStatus:'PENDING'},['bank session','reserve','bank complete','verify']],
    ['A verified decline retains the order reference',{verifiedStatus:'DECLINED'},['bank session','reserve','bank complete','verify']],
    ['Unsigned success cannot confirm an order',{bankStatus:'COMPLETED'},['bank session','reserve','bank complete']],
    ['3D Secure failure keeps the order reference',{bankFailure:'COMPLETE_AUTHENTICATION_FAILED'},['bank session','reserve','bank complete']],
    ['Lost bank reservation receipt recovers reference without charging',{lostReceipt:true},['bank session','reserve','reserve']],
    ['A replayed reservation never reopens bank completion',{replay:true},['bank session','reserve']],
    ['A bank decline keeps the reservation and support reference',{bankStatus:'DECLINED'},['bank session','reserve','bank complete']],
    ['Insufficient capacity stops before bank completion',{capacityError:true},['bank session','reserve']],
  ]) {
    await scenario(name,{...options,cards:true},async({page,events,orders,confirmations})=>{
      const dialog=await openCheckout(page);
      await details(dialog);
      await dialog.getByRole('button',{name:'Continue to bank · 40.490 JOD'}).click();
      if(options.lostReceipt) await dialog.getByRole('button',{name:'Check this order again'}).click();
      if(options.lostConfirmation) await dialog.getByRole('button',{name:'Check payment confirmation'}).click();
      if(options.capacityError) await dialog.getByText('This class is no longer available.').waitFor();
      else await dialog.getByText('ORD-FIXTURE',{exact:true}).waitFor();
      if (expected.includes('verify')) {
        for (const confirmation of confirmations) assert.deepEqual(confirmation, {sessionId:'PS-FIXTURE',signedResult});
        if (options.verifiedStatus === 'PENDING') await dialog.getByRole('heading',{name:'Order received'}).waitFor();
        else if (options.verifiedStatus === 'DECLINED') await dialog.getByText(/bank declined this payment/).waitFor();
        else await dialog.getByRole('heading',{name:'Payment confirmed'}).waitFor();
      }
      if (options.bankStatus === 'COMPLETED') await dialog.getByRole('heading',{name:'Check your order status'}).waitFor();
      if (options.bankFailure) await dialog.getByText(/3D Secure authentication did not complete/).waitFor();
      assert.deepEqual(events,expected);
      assert.equal('paymentToken' in orders[0], false);
      if(options.lostReceipt) assert.deepEqual(orders[0],orders[1]);
      if(!options.capacityError) assert.equal(await dialog.getByRole('button',{name:/Continue to bank|Place order/}).count(),0);
      if (options.bankStatus === 'DECLINED') {
        await dialog.getByText(/without a verified payment result/).waitFor();
        await page.reload({waitUntil:'domcontentloaded'});
        await page.getByText('ORD-FIXTURE',{exact:true}).waitFor();
        const buy = page.getByRole('button',{name:'Choose Class C Maxima'});
        await buy.waitFor();
        assert.equal(await buy.isDisabled(),true);
        await page.getByRole('button',{name:'Start a different order'}).click();
        assert.equal(await buy.isEnabled(),true);
        assert.deepEqual(events,expected);
      }
    });
  }
  await scenario('An oversized result preserves the reference for support', {cards:true,result:'header.'+'a'.repeat(66_000)+'.signature'}, async ({page,events}) => {
    const dialog=await openCheckout(page);
    await details(dialog);
    await dialog.getByRole('button',{name:'Continue to bank · 40.490 JOD'}).click();
    await dialog.getByRole('heading',{name:'Check your order status'}).waitFor();
    await dialog.getByText('ORD-FIXTURE',{exact:true}).waitFor();
    assert.deepEqual(events,['bank session','reserve','bank complete']);
  });
  const completionStarted=Promise.withResolvers();
  const bankResult=Promise.withResolvers();
  await scenario('Closing the tab before the SDK returns leaves a reservation for reconciliation', {
    cards:true, awaitResult:() => { completionStarted.resolve(); return bankResult.promise; },
  }, async ({page,events,orders,confirmations}) => {
    const dialog=await openCheckout(page);
    await details(dialog);
    await dialog.getByRole('button',{name:'Continue to bank · 40.490 JOD'}).click();
    await duringCheckout(completionStarted.promise);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('tedx-ticket-order-in-progress')),'ORD-FIXTURE');
    await page.close();
    bankResult.resolve(signedResult);
    assert.deepEqual(events,['bank session','reserve','bank complete']);
    assert.equal(orders.length,1);
    assert.deepEqual(confirmations,[]);
  });
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
  const closeResult=jwt.sign({transactionId:'fixture-closed-tab',padding:'a'.repeat(45_500)}, privateKey, {algorithm:'RS256',keyid:'fixture-close'});
  assert.ok(closeResult.length>60_000 && closeResult.length<65_000);
  await scenario('The server receives an intact signed result when the buyer closes the tab', {cards:true,closeTab:true,result:closeResult}, async ({page,events}) => {
    const dialog=await openCheckout(page);
    await details(dialog);
    const dispatched=Promise.withResolvers();
    await page.exposeFunction('fixtureConfirmationDispatched',keepalive=>dispatched.resolve(keepalive));
    await page.evaluate(() => {
      const fetchOriginal=window.fetch;
      window.fetch=(url,init) => {
        const promise=fetchOriginal.call(window,url,init);
        if (url==='/.netlify/functions/confirm-payment-result') void window.fixtureConfirmationDispatched(init?.keepalive);
        return promise;
      };
    });
    await dialog.getByRole('button',{name:'Continue to bank · 40.490 JOD'}).click();
    assert.equal(await duringCheckout(dispatched.promise),true);
    assert.deepEqual(events,['bank session','reserve','bank complete']);
    await page.close();
    const {request,response}=await duringCheckout(confirmationReceived.promise);
    assert.equal(request.method,'POST');
    assert.equal(request.headers['content-type'],'text/plain');
    const chunks=[];
    for await (const chunk of request) chunks.push(chunk);
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    assert.deepEqual(body,{sessionId:'PS-FIXTURE',signedResult:closeResult});
    assert.equal(jwt.verify(body.signedResult,publicKey,{algorithms:['RS256']}).transactionId,'fixture-closed-tab');
    response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({paymentStatus:'PENDING'}));
  });
  console.log(`${checked} ticket checkout browser scenarios passed with a simulated bank and local checkout.`);
} finally {
  await browser.close();
  await previewServer.close();
}
