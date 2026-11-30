// Exercise the website and its normal application handlers against a disposable Postgres instance.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import jwt from 'jsonwebtoken';
import type { Handler, HandlerEvent } from '@netlify/functions';
import { intakeDatabase, director, curator, restricted } from '../tests/helpers/event-intake-database';

const origin = new URL(process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4174').origin;
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname));
const databaseOrigin = 'https://fixture.invalid';
Object.assign(process.env, {
  SUPABASE_URL: databaseOrigin,
  VITE_SUPABASE_URL: databaseOrigin,
  SUPABASE_SERVICE_ROLE_KEY: 'synthetic',
  JWT_SECRET: 'local-browser-test',
  RATE_LIMIT_SECRET: 'local-limiter-test',
});
const db = await intakeDatabase();
const fetchBefore = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const request = new Request(input, options),
    url = new URL(request.url);
  assert.equal(url.origin, databaseOrigin);
  const table = url.pathname.replace('/rest/v1/', '');
  const single = async (sql: string, params: unknown[] = []) =>
    Response.json((await db.query(sql, params)).rows[0] || null);
  const rpc = async (sql: string, params: unknown[]) =>
    Response.json((await db.query<{ result: unknown }>(sql, params)).rows[0].result);
  try {
    if (table === 'rpc/consume_public_rate_limit') return Response.json(true);
    if (table === 'rpc/curation_require_member') return new Response(null, { status: 204 });
    if (table === 'admin_users')
      return Response.json(
        (await db.query('SELECT * FROM admin_users WHERE id=$1', [url.searchParams.get('id')?.slice(3)])).rows,
      );
    if (table === 'event_workshop') {
      const publicView = url.searchParams.get('select') === 'accepting,workshop_date';
      return single(
        publicView
          ? 'SELECT accepting,workshop_date::text AS workshop_date FROM event_workshop'
          : 'SELECT accepting,workshop_date::text AS workshop_date,revision FROM event_workshop',
      );
    }
    if (table === 'event_programmes') {
      const publicView = url.searchParams.get('select') === 'edition,published,published_at';
      return single(
        publicView
          ? 'SELECT edition,published,published_at FROM event_programmes'
          : 'SELECT * FROM event_programmes',
      );
    }
    if (table === 'event_applications') {
      const kind = url.searchParams.get('kind')?.slice(3) || null;
      const { rows } = await db.query(
        'SELECT id,kind,received_at,answers FROM event_applications WHERE ($1::text IS NULL OR kind=$1) ORDER BY received_at DESC',
        [kind],
      );
      return Response.json(rows, {
        headers: { 'Content-Range': '0-' + Math.max(0, rows.length - 1) + '/' + rows.length },
      });
    }
    const body = await request.json();
    switch (table) {
      case 'rpc/submit_event_application':
        return await rpc('SELECT submit_event_application($1,$2,$3) AS result', [
          body.p_request,
          body.p_kind,
          JSON.stringify(body.p_answers),
        ]);
      case 'rpc/edit_event_programme':
        return await rpc('SELECT edit_event_programme($1,$2,$3,$4,$5) AS result', [
          body.p_admin,
          body.p_edition,
          body.p_revision,
          body.p_action,
          JSON.stringify(body.p_draft),
        ]);
      case 'rpc/update_event_workshop':
        return await rpc('SELECT update_event_workshop($1,$2,$3,$4) AS result', [
          body.p_admin,
          body.p_revision,
          body.p_accepting,
          body.p_date,
        ]);
      default:
        throw Error('Unexpected fixture route ' + table);
    }
  } catch (e) {
    return Response.json({ code: (e as { code?: string }).code, message: (e as Error).message }, { status: 400 });
  }
};
const handlers: Record<string, Handler> = {};
for (const fn of ['application-intake', 'admin-applications', 'schedule', 'admin-schedule']) {
  handlers[fn] = (await import('../netlify/functions/' + fn + '.ts')).handler;
}
const signed = (id: string, username: string, role: string) =>
  jwt.sign({ id, username, role, sessionVersion: 1 }, process.env.JWT_SECRET!, {
    algorithm: 'HS256',
    expiresIn: '15m',
    issuer: 'TEDxAmman-admin',
    audience: 'TEDxAmman-admin-panel',
  });
const management = { id: director, username: 'ahmadnazertedxamman', role: 'Super Admin', totpEnabled: true };
const managerToken = signed(director, management.username, management.role);
async function call(
  name: string,
  method: string,
  params: Record<string, string>,
  body: string | null,
  headers: Record<string, string>,
) {
  const request = {
    httpMethod: method,
    headers,
    path: '/.netlify/functions/' + name,
    queryStringParameters: params,
    body,
    isBase64Encoded: false,
  } as HandlerEvent;
  return (await handlers[name](request, {} as never, () => {})) as { statusCode: number; body: string };
}
const browser = await chromium.launch({ channel: process.env.AUDIT_BROWSER_CHANNEL || 'chrome', headless: true });
try {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
  let dropReceipt = true;
  await context.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== origin) return route.fulfill({ status: 200, body: '' });
    if (!url.pathname.startsWith('/.netlify/functions/')) return route.continue();
    const name = url.pathname.split('/').pop()!;
    if (handlers[name]) {
      const res = await call(
        name,
        req.method(),
        Object.fromEntries(url.searchParams),
        req.postData(),
        req.headers(),
      );
      // Simulate the server committing and the browser losing the first receipt.
      if (name === 'application-intake' && req.method() === 'POST' && dropReceipt && res.statusCode === 200) {
        dropReceipt = false;
        return route.fulfill({ status: 503, json: { error: 'Receipt interrupted. Please retry.' } });
      }
      return route.fulfill({ status: res.statusCode, contentType: 'application/json', body: res.body });
    }
    if (name === 'public-site-settings' || name === 'site-settings')
      return route.fulfill({
        json: {
          source: 'database',
          settings: { activeEdition: '2027', statusVolunteerApplications: 'OPEN', comingSoonMode: false },
          pageControls: [],
        },
      });
    if (name === 'admin-totp') return route.fulfill({ json: { totpEnabled: true } });
    return route.fulfill({ json: [] });
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  page.setDefaultTimeout(12000);
  await page.goto(origin + '/publishtalk');
  for (const [label, value] of Object.entries({
    'Full Name': 'Local Speaker',
    'Email Address': 'speaker@example.org',
    'Mobile Number': '0790000000',
    'Talk Title': 'A local idea',
    'Talk Description': 'A useful idea from Amman.',
  }))
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel('English', { exact: true }).check();
  await page.getByLabel('Talk Topic').selectOption('Society');
  await page.getByLabel('I agree that this talk meets TEDx regulations and standards.').check();
  await page.getByRole('button', { name: 'Submit Talk' }).click();
  await page.getByRole('alert').filter({ hasText: 'Receipt interrupted' }).waitFor();
  await page.getByRole('button', { name: 'Submit Talk' }).click();
  await page.getByText('Your talk submission was received.', { exact: false }).waitFor();
  await page.goto(origin + '/join-team');
  await page.getByLabel(/First Name/).fill('Local');
  await page.getByLabel(/Last Name/).fill('Volunteer');
  await page.getByLabel(/Email Address/).fill('volunteer@example.org');
  await page.getByLabel(/Preferred Role/).selectOption('Other');
  await page.getByLabel(/Why do you want to join/).fill('Coordinate the arrivals.');
  await page.getByRole('button', { name: 'Submit Application' }).click();
  await page.getByRole('heading', { name: 'Application Received!' }).waitFor();
  for (const path of ['/tedx-workshop-registration', '/tedx-workshop-registration.html']) {
    await page.goto(origin + path);
    await page.waitForURL(origin + '/gathering');
  }
  await page.getByText(/Date to be announced/).waitFor();
  for (const [label, value] of Object.entries({
    'Full name': 'Regional Organizer',
    'Email address': 'organizer@example.org',
    'Phone number': '0790000000',
    'TEDx event name': 'TEDxLocal',
  }))
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel('Your event role').selectOption('Licensee');
  await page.getByLabel('Year organized').selectOption('2025');
  await page.getByRole('button', { name: 'Register for free' }).click();
  await page.getByText(/Your workshop registration was received/).waitFor();
  assert.equal((await db.query('SELECT id FROM event_applications')).rows.length, 3);
  await page.evaluate(
    ({ management, managerToken }) => {
      sessionStorage.setItem('adminToken', managerToken);
      sessionStorage.setItem('adminUser', JSON.stringify(management));
    },
    { management, managerToken },
  );
  await page.goto(origin + '/admin/contact-messages');
  await page.getByRole('button', { name: 'Applications', exact: true }).click();
  for (const name of ['Local Speaker', 'Local Volunteer', 'Regional Organizer'])
    await page.locator('summary').filter({ hasText: name }).waitFor();
  await page.getByLabel('Application type').selectOption('workshop');
  assert.equal(await page.locator('summary').filter({ hasText: 'Local Speaker' }).count(), 0);
  await page.locator('summary').filter({ hasText: 'Workshop registration settings' }).click();
  await page.getByLabel('Accept registrations').uncheck();
  await page.getByLabel('Confirmed workshop date').fill('2027-03-01');
  await page.getByRole('button', { name: 'Save workshop settings' }).click();
  await page.getByText('Workshop settings saved.').waitFor();
  await page.goto(origin + '/gathering');
  await page.getByText(/Workshop registration is currently closed/).waitFor();
  await page.getByText(/1 March 2027/).waitFor();
  const curatorHeaders = { authorization: 'Bearer ' + signed(curator, 'fixture.curator', 'Curation Team') };
  assert.equal((await call('admin-applications', 'GET', { kind: 'all' }, null, curatorHeaders)).statusCode, 403);
  assert.equal(
    (await call('admin-applications', 'GET', { kind: 'workshop' }, null, curatorHeaders)).statusCode,
    403,
  );
  assert.equal(
    JSON.parse((await call('admin-applications', 'GET', { kind: 'talk' }, null, curatorHeaders)).body).items
      .length,
    1,
  );
  const restrictedHeaders = {
    authorization: 'Bearer ' + signed(restricted, 'fixture.content', 'Content Manager'),
  };
  assert.equal(
    (await call('admin-applications', 'GET', { kind: 'talk' }, null, restrictedHeaders)).statusCode,
    403,
  );
  assert.equal(
    (await call('admin-schedule', 'GET', { edition: '2027' }, null, restrictedHeaders)).statusCode,
    403,
  );
  assert.equal((await call('admin-applications', 'GET', { kind: 'all' }, null, {})).statusCode, 401);
  await page.goto(origin + '/admin/schedule-builder');
  await page.getByRole('button', { name: 'Add Session' }).click();
  await page.getByLabel('Session title').fill('Test programme idea');
  await page.getByLabel('Time in Amman').fill('15:00–15:20');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Draft saved.').waitFor();
  await page.getByRole('button', { name: 'Preview draft' }).click();
  await page.getByRole('heading', { name: 'Test programme idea' }).waitFor();
  const publicPage = await context.newPage();
  await publicPage.goto(origin + '/schedule');
  await publicPage.getByRole('heading', { name: /Programme Coming Soon/ }).waitFor();
  assert.equal(await publicPage.getByRole('heading', { name: 'Test programme idea' }).count(), 0);
  assert.equal(
    await publicPage.getByRole('link', { name: 'Get programme updates' }).getAttribute('href'),
    '/about#waitlist',
  );
  await page.getByRole('button', { name: 'Publish 2027 programme' }).click();
  await page.getByText('The 2027 programme is now public.').waitFor();
  await publicPage.reload();
  await publicPage.getByRole('heading', { name: 'Test programme idea' }).waitFor();
  await page.getByRole('button', { name: 'Published version' }).click();
  await page.getByRole('button', { name: 'Withdraw publication' }).click();
  await page.getByText('The public programme was withdrawn. The draft is available to edit.').waitFor();
  await publicPage.reload();
  await publicPage.getByRole('heading', { name: /Programme Coming Soon/ }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    'Passed: 3 real forms, lost-receipt retry, private staff inbox, workshop settings, 5 role restrictions, 2027 draft/preview/publish/withdraw.',
  );
} finally {
  globalThis.fetch = fetchBefore;
  await browser.close();
  await db.close();
}
