import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const origin = process.env.TEDX_ADMIN_ORIGIN || 'http://127.0.0.1:4177';
const output = '.cloudflare/admin-overview-verification';
await mkdir(output, { recursive: true, mode: 0o700 });
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
const roles = ['Super Admin', 'Content Manager', 'Communications Lead', 'Ticketing Manager', 'Read-only Viewer'];
const signals = [
  { key: 'review', title: 'Organizer files to review', count: 3, path: '/admin/organizer-registrations', detail: 'Review the uploaded CVs and NDAs.', severity: 'urgent' },
  { key: 'team', title: 'Team onboarding incomplete', count: 5, path: '/admin/team-onboarding', detail: 'Check the missing requirements.', severity: 'attention' },
  { key: 'partners', title: 'New partnership enquiries', count: 2, path: '/admin/sponsor-call-requests', detail: 'Assign an owner and arrange a conversation.', severity: 'attention' },
  { key: 'payments', title: 'Unpaid registrations', count: 4, path: '/admin/unpaid', detail: 'Review the pending payment records.', severity: 'attention' },
  { key: 'contacts', title: 'New contact messages', count: 2, path: '/admin/contact-messages', detail: 'Read the latest website enquiries.', severity: 'attention' },
  { key: 'content', title: 'Website pages need review', count: 40, path: '/admin/page-controls', detail: 'Review public page readiness.', severity: 'info' },
];
const taskSummary = { open: 7, overdue: 2, blocked: 1, mine: 3 };
const taskFilters = ['mine=true', 'status=active', 'status=overdue', 'status=blocked'];
try {
  for (const [device, options] of [['desktop', { viewport: { width: 1440, height: 1000 } }], ['mobile', devices['Pixel 7']], ['compact-phone', { ...devices['Pixel 7'], viewport: { width: 320, height: 740 } }]]) {
    for (const role of device === 'compact-phone' ? ['Super Admin'] : roles) {
      const context = await browser.newContext({ ...options, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      let statsRequests = 0, writes = 0, statsFailed = false, operationsFailed = false;
      let currentSignals = signals, unavailableSignals = [];
      const user = { id: 'overview-fixture-'+role, username: 'Fixture administrator', role, totpEnabled: true,
        pageAccess: role === 'Content Manager' ? ['/admin', '/admin/page-controls', '/admin/speakers'] : null };
      await context.addInitScript(user => {
        sessionStorage.setItem('adminToken', 'fixture.'+btoa(JSON.stringify({ exp: Math.floor(Date.now()/1000)+3600 }))+'.signature');
        sessionStorage.setItem('adminUser', JSON.stringify(user));
      }, user);
      await context.route('**/*', async route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin !== origin) return route.abort();
        if (!url.pathname.startsWith('/.netlify/functions/')) return route.continue();
        if (request.method() !== 'GET') { writes++; return route.abort(); }
        const name = url.pathname.split('/.netlify/functions/')[1];
        let json = {}, status = 200;
        if (name === 'public-site-settings' || name === 'site-settings') json = { settings: { activeEdition: '2027', conferenceTimezone: 'Asia/Amman', dateSurpriseMode: true }, pageControls: [] };
        if (name === 'admin-totp') json = { totpEnabled: true, pageAccess: user.pageAccess };
        if (name === 'admin-api/global-search') json = [];
        if (name === 'admin-operations' && url.searchParams.get('view') === 'tasks') {
          json = { items: [], total: 0, summary: taskSummary, owners: [], categories: [], writable: false };
        } else if (name === 'admin-operations') {
          json = operationsFailed ? { error: 'Fixture priorities unavailable' } : {
            tasks: taskSummary, signals: currentSignals, unavailableSignals, generatedAt: new Date().toISOString(),
            readiness: [{ label: 'Speaker page', value: 'under_review', path: '/admin/page-controls' }],
            queue: null, rules: [], health: [], runtime: null,
          };
          status = operationsFailed ? 503 : 200;
        }
        if (name === 'admin-api/stats') {
          statsRequests++;
          status = statsFailed ? 503 : 200;
          json = statsFailed ? { error: 'Fixture statistics unavailable' } : { totalRevenue: 1200, totalRegistrations: 24, paidAttendees: 20, validAttendees: 22, unpaidRegistrations: 4, failedPayments: 0, pendingInvoices: 1, totalDiscountGiven: 0, ticketsScanned: 0, ticketsNotScanned: 22, scanPercentage: 0, ticketTypeBreakdown: {}, dailyRegistrations: {}, revenueByTicketType: {}, ticketValueByType: {}, revenueByPaymentMethod: {} };
        }
        return route.fulfill({ status, json });
      });
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(origin+'/admin', { waitUntil: 'domcontentloaded' });
      await page.getByRole('heading', { name: 'Your priorities', exact: true }).waitFor();
      await page.getByRole('region', { name: 'Your shortcuts' }).waitFor();
      assert.equal(statsRequests, 0, 'Today must not load ticketing statistics');
      assert.equal(await page.getByText('Paid Revenue', { exact: true }).count(), 0);
      const shown = page.getByRole('region', { name: 'Your shortcuts' }).locator('article');
      assert.ok(await shown.count() <= 4);
      const overview = page.getByRole('region', { name: 'Conference operations' });
      await overview.getByRole('link', { name: role === 'Content Manager' ? /Website pages need review/ : /./ }).first().waitFor();
      for (const filter of taskFilters) {
        const link = overview.locator(`a[href="/admin/tasks?${filter}"]`);
        assert.equal(await link.count(), role === 'Content Manager' ? 0 : 1, `${role} task link: ${filter}`);
      }
      if (role === 'Content Manager') {
        assert.equal(await page.getByText('Tasks & deadlines', { exact: true }).count(), 0);
        assert.equal(await page.getByText('New partnership enquiries', { exact: true }).count(), 0);
        assert.equal(await overview.locator('a[href^="/admin/operations"]').count(), 0);
        assert.equal(await overview.getByRole('link', { name: /Organizer files to review/ }).count(), 0);
      }
      if (role === 'Super Admin') {
        const mineResult = page.waitForResponse(response => {
          const url = new URL(response.url());
          return url.pathname.endsWith('/admin-operations') && url.searchParams.get('view') === 'tasks'
            && url.searchParams.get('mine') === 'true' && url.searchParams.get('status') === 'active';
        });
        await overview.locator('a[href="/admin/tasks?mine=true"]').click();
        await mineResult;
        await page.getByText('No tasks match this view. Adjust your filters.').waitFor();
        assert.equal(await page.getByRole('checkbox', { name: 'Mine only' }).isChecked(), true);
        await page.goBack();
        const readiness = overview.locator('a[href="/admin/operations#readiness"]');
        await readiness.click();
        await page.getByRole('tabpanel', { name: 'Readiness' }).getByText('Speaker page', { exact: true }).waitFor();
        assert.equal(await page.getByRole('tab', { name: 'Readiness' }).getAttribute('aria-selected'), 'true');
        await page.goBack();
        await page.keyboard.press('Control+k');
        const search = page.getByRole('dialog', { name: 'Search admin workspaces and records' });
        await search.waitFor();
        assert.ok(await search.locator('[data-result-index]').count() <= 8);
        await search.getByRole('textbox', { name: 'Search admin workspaces and records' }).fill('NDA');
        await search.getByRole('button', { name: /Private organizer files/ }).waitFor();
        await page.keyboard.press('Escape');
        const priorityFilter = overview.getByRole('combobox', { name: 'Filter priorities' });
        const priorityLink = title => overview.getByRole('link', { name: new RegExp(title) });
        await priorityFilter.waitFor();
        assert.deepEqual(await priorityFilter.locator('option').evaluateAll(options => options.map(option => option.value)), ['all', 'urgent', 'attention', 'info']);
        await priorityLink('Organizer files to review').waitFor();
        assert.equal(await priorityLink('Website pages need review').count(), 0, 'A high informational count must not displace urgent or attention items');
        await page.getByRole('button', { name: 'Show all 6 priorities', exact: true }).click();
        assert.equal(await page.getByRole('link', { name: /New partnership enquiries/ }).getAttribute('href'), '/admin/sponsorship#enquiries');
        const signalLinks = overview.getByRole('link').filter({ hasText: new RegExp(signals.map(signal => signal.title).join('|')) });
        assert.match(await signalLinks.first().innerText(), /Organizer files to review/);
        assert.match(await signalLinks.last().innerText(), /Website pages need review/);
        await page.getByRole('button', { name: 'Show fewer priorities', exact: true }).click();
        await priorityFilter.selectOption('attention');
        await priorityLink('Team onboarding incomplete').waitFor();
        assert.equal(await signalLinks.count(), 4);
        assert.equal(await priorityLink('Organizer files to review').count(), 0);
        await priorityFilter.selectOption('info');
        await priorityLink('Website pages need review').waitFor();
        assert.equal(await signalLinks.count(), 1);
        await priorityFilter.selectOption('urgent');
        await priorityLink('Organizer files to review').waitFor();
        currentSignals = signals.filter(signal => signal.severity !== 'urgent');
        await overview.getByRole('button', { name: 'Refresh priorities' }).click();
        const resetPriorities = overview.getByRole('button', { name: 'Show all priorities', exact: true });
        await resetPriorities.waitFor();
        assert.equal(await priorityFilter.inputValue(), 'urgent');
        assert.equal(await signalLinks.count(), 0);
        await resetPriorities.click();
        await priorityLink('Team onboarding incomplete').waitFor();
        assert.equal(await priorityFilter.inputValue(), 'all');
        currentSignals = signals;
        await overview.getByRole('button', { name: 'Refresh priorities' }).click();
        await priorityLink('Organizer files to review').waitFor();
        currentSignals = [];
        unavailableSignals = ['payments'];
        await overview.getByRole('button', { name: 'Refresh priorities' }).click();
        await overview.getByText('Unpaid registration count unavailable.', { exact: true }).waitFor();
        assert.equal(await overview.getByText(/No outstanding items/).count(), 0);
        currentSignals = signals;
        unavailableSignals = [];
        await overview.getByRole('button', { name: 'Retry count', exact: true }).click();
        await priorityLink('Organizer files to review').waitFor();
        assert.equal(await overview.getByText('Unpaid registration count unavailable.', { exact: true }).count(), 0);
      }
      await page.locator('#admin-main').evaluate(main => { main.scrollTop = 0; main.scrollLeft = 0; });
      await page.screenshot({ path: `${output}/${device}-${role.replaceAll(' ', '-')}-today.png`, fullPage: true });
      await page.getByRole('button', { name: 'Edit shortcuts', exact: true }).click();
      const directory = page.getByRole('region', { name: 'Workspace directory' });
      await directory.getByRole('heading', { name: 'Find a workspace' }).waitFor();
      const directorySearch = directory.getByRole('searchbox', { name: 'Search workspaces' });
      const directoryArea = directory.getByRole('combobox', { name: 'Workspace area' });
      const pinnedOnly = directory.getByRole('button', { name: 'Pinned only', exact: true });
      const defaultPins = await directory.getByRole('button', { name: /^Unpin / }).count();
      assert.equal(await pinnedOnly.getAttribute('aria-pressed'), 'false');
      await pinnedOnly.click();
      assert.equal(await pinnedOnly.getAttribute('aria-pressed'), 'true');
      assert.equal(await directory.locator('article').count(), defaultPins);
      await directoryArea.selectOption({ index: 1 });
      await directorySearch.fill('no-matching-workspace');
      await directory.getByText('No workspaces match these filters.', { exact: true }).waitFor();
      await directory.getByRole('button', { name: 'Reset workspace filters' }).click();
      assert.equal(await directorySearch.inputValue(), '');
      assert.equal(await directoryArea.inputValue(), 'all');
      assert.equal(await pinnedOnly.getAttribute('aria-pressed'), 'false');
      const areas = await directory.getByRole('combobox', { name: 'Workspace area' }).locator('option').allTextContents();
      assert.ok(areas.length > 1);
      if (role === 'Super Admin') {
        await directory.getByRole('combobox', { name: 'Workspace area' }).selectOption('partners');
        assert.equal(await directory.locator('article').count(), 1, 'Partnership tools must not be duplicated');
        await directory.getByRole('combobox', { name: 'Workspace area' }).selectOption('all');
        await directory.getByRole('button', { name: 'Pin WhatsApp workspace', exact: true }).click();
        await directory.getByRole('button', { name: 'Pin Conference settings', exact: true }).click();
        await directory.getByRole('button', { name: 'Pin Website pages', exact: true }).click();
        await directory.getByText('You can pin up to six shortcuts. Unpin one to make room.', { exact: true }).waitFor();
        await page.reload({ waitUntil: 'domcontentloaded' });
        await directory.getByRole('heading', { name: 'Find a workspace' }).waitFor();
        assert.equal(await directory.getByRole('button', { name: /^Unpin / }).count(), 6);
        await page.getByRole('tab', { name: 'Today', exact: true }).click();
        await page.getByRole('region', { name: 'Your shortcuts' }).waitFor();
        assert.equal(await page.getByRole('region', { name: 'Your shortcuts' }).locator('article').count(), 6);
        await page.getByRole('tab', { name: 'Workspaces', exact: true }).click();
      }
      await page.locator('#admin-main').evaluate(main => { main.scrollTop = 0; main.scrollLeft = 0; });
      await page.screenshot({ path: `${output}/${device}-${role.replaceAll(' ', '-')}-directory.png`, fullPage: true });
      statsFailed = true;
      await page.getByRole('tab', { name: 'Ticketing reports', exact: true }).click();
      await page.getByRole('button', { name: 'Retry', exact: true }).waitFor();
      statsFailed = false;
      await page.getByRole('button', { name: 'Retry', exact: true }).click();
      await page.getByRole('heading', { name: 'Ticketing & revenue', exact: true }).waitFor();
      assert.equal(await page.getByText('Check-in Status', { exact: true }).isVisible(), false);
      await page.getByText('Detailed ticketing reports', { exact: true }).click();
      await page.getByText('Check-in Status', { exact: true }).waitFor();
      await page.goBack();
      await page.getByRole('heading', { name: 'Find a workspace' }).waitFor();
      if (device === 'desktop' && role === 'Super Admin') {
        await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).click();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.getByRole('button', { name: 'Open admin navigation' }).click();
        const navigation = page.getByRole('navigation');
        await navigation.getByRole('link', { name: 'Overview', exact: true }).waitFor();
        await navigation.getByRole('searchbox', { name: 'Find an admin workspace' }).fill('no-workspace');
        await navigation.getByText('No matching workspaces.', { exact: true }).waitFor();
        await navigation.getByRole('button', { name: 'Clear search' }).click();
        await page.keyboard.press('Escape');
        assert.equal(await page.getByRole('button', { name: 'Open admin navigation' }).getAttribute('aria-expanded'), 'false');
      }
      operationsFailed = true;
      await page.goto(origin+'/admin', { waitUntil: 'domcontentloaded' });
      await page.getByRole('alert').filter({ hasText: 'Fixture priorities unavailable' }).waitFor();
      assert.ok(await page.getByRole('region', { name: 'Your shortcuts' }).locator('article').count() > 0, 'Shortcuts remain usable when priorities fail');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2), false);
      assert.deepEqual(errors, []);
      assert.equal(writes, 0);
      results.push({ device, role, priorities: 'passed', directory: 'passed', reports: 'passed', errorRecovery: 'passed', writes });
      await context.close();
    }
  }
} finally { await browser.close(); }
await writeFile(`${output}/results.json`, JSON.stringify({ origin, checkedAt: new Date().toISOString(), results }, null, 2), { mode: 0o600 });
console.log(`Admin overview: ${results.length} role/device scenarios passed; no production writes.`);
