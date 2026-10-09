import fs from 'node:fs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:4174';
const output = process.env.AUDIT_OUTPUT_DIR || 'outputs/conference-announcement-2026-10-05';
fs.mkdirSync(output, { recursive: true });
const settings = {
  comingSoonMode: false, activeEdition: '2027', conferenceDate: '2027-07-10T00:00:00+03:00', conferenceTimezone: 'Asia/Amman',
  themeName: 'BEYOND WHY', themeTagline: 'The question was only the beginning.',
  themeDetails: 'In 2025, we asked why. In 2027, we explore what comes next. BEYOND YPS, BEYOND INTELLIGENCE, BEYOND SELF.',
  dateSurpriseMode: false, venueName: 'Roman Theatre, Odeon Theatre & Hashemite Square, downtown Amman', venueUrl: 'https://maps.google.com/?q=Roman+Theatre+Amman+Jordan',
  contactEmail: 'info@tedxamman.org', livestreamEnabled: false, livestreamUrl: '', announcementEnabled: false,
  statusSpeakerNominations: 'CLOSED', statusSponsorships: 'CLOSED', statusTicketSales: 'COMING_SOON', statusVolunteerApplications: 'CLOSED',
  pillarsJson: null, tedGlobalIdeaSearchVideoUrl: '',
};
if (process.env.AUDIT_PRE_REVEAL_FIXTURE === 'true') {
  settings.themeName = 'To Be Announced';
  settings.dateSurpriseMode = true;
  settings.venueName = 'Roman Theatre, Downtown Amman';
}
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ reducedMotion: 'reduce' });
let writes = [];
await context.route('**/*', async route => {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.fulfill({ status: 200, body: '' });
  if (!url.pathname.includes('/.netlify/functions/')) return route.continue();
  if (route.request().method() !== 'GET') writes.push(url.pathname);
  const body = url.pathname.endsWith('/public-site-settings') ? { settings, pageControls: [] } : [];
  return route.fulfill({ status: 200, json: body });
});
const page = await context.newPage();
let errors = [];
page.on('pageerror', error => errors.push(error.message));
const checks = [];
for (const width of [1440, 390]) {
  await page.setViewportSize({ width, height: 1000 });
  for (const path of ['/', '/theme', '/location', '/sponsors', '/faq', '/legacy', '/tickets', '/ai-agent']) {
    errors = [];
    await page.goto(origin + path);
    await page.waitForTimeout(900);
    const result = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 2,
      brokenImages: [...document.images].filter(image => image.complete && !image.naturalWidth && image.src.startsWith(location.origin)).map(image => image.src),
      text: document.body.innerText,
    }));
    assert.equal(result.overflow, false, `${path} ${width}: overflow`);
    assert.deepEqual(result.brokenImages, [], `${path}: broken images`);
    assert.deepEqual(errors, [], `${path}: runtime errors`);
    if (path === '/') {
      assert.equal(await page.locator('h1').count(), 1);
      assert.doesNotMatch(result.text, /Is Coming Back|The Countdown Begins|New Conference Announced/);
      assert.deepEqual(await page.locator('#pillars h3').allTextContents(), ['BEYOND YPS', 'BEYOND INTELLIGENCE', 'BEYOND SELF']);
      assert.match(result.text, /Planned date/i);
      assert.match(result.text, /Expected attendance/i);
      assert.equal(await page.locator('script[type="application/ld+json"]').filter({ hasText: 'EventScheduled' }).count(), 0);
      await page.getByRole('link', { name: 'Explore the pillars', exact: false }).click();
      await page.waitForTimeout(700);
      assert.match(page.url(), /#pillars$/);
      const section = await page.locator('#pillars').boundingBox();
      assert.ok(section && section.y < 150 && section.y > -10, 'Pillar anchor must reach the section');
      await page.locator('#pillars').getByRole('link', { name: 'Explore this pillar' }).first().click();
      await page.locator('#pillar-yps').waitFor();
      await page.waitForTimeout(400);
      const detail = await page.locator('#pillar-yps').boundingBox();
      assert.ok(detail && detail.y < 150 && detail.y > -10, 'Cross-route pillar link must reach its section');
      await page.goto(origin + '/');
      await page.locator('h1').waitFor();
    }
    if (path === '/theme') {
      assert.match(result.text, /Primary pillar/i);
      assert.match(result.text, /Proposed experiences/);
      assert.match(result.text, /Potential collaborators/);
    }
    if (path === '/location') assert.match(result.text, /Date and venues|date and venues/);
    if (path === '/sponsors') {
      assert.doesNotMatch(result.text, /UNESCO|Partnerships Open|Partnership Tiers/);
      assert.match(result.text, /expected attendees/);
    }
    if (path === '/ai-agent') {
      await page.getByPlaceholder('Ask about TEDxAmman 2027, applying to join team, speaking, sponsorship...').fill('What is the conference theme and venue?');
      await page.getByPlaceholder('Ask about TEDxAmman 2027, applying to join team, speaking, sponsorship...').press('Enter');
      await page.getByText('Explore the theme', { exact: true }).first().waitFor();
      assert.match(await page.locator('body').innerText(), /subject to confirmation/);
    }
    checks.push({ path, width, runtimeErrors: errors, overflow: result.overflow, brokenImages: result.brokenImages });
    if (['/', '/theme', '/location'].includes(path)) await page.screenshot({ path: `${output}/${width}-${path === '/' ? 'home' : path.slice(1)}.png`, fullPage: path === '/theme' });
  }
}
assert.deepEqual(writes, [], 'Announcement navigation and fact answers must not trigger API mutations');
fs.writeFileSync(`${output}/browser-checks.json`, JSON.stringify(checks, null, 2));
console.log(`Passed ${checks.length} announcement route/viewport checks; no API mutations.`);
await browser.close();
