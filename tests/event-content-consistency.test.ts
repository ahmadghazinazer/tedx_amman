import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { CONFERENCE_2027_DRAFT, CONFERENCE_2027_PILLARS, isRetiredThemeLabel, withPublished2027Content } from '../src/content/conference2027';
import { EVENT_2027 } from '../src/content/event2027';
import { getConferenceResponse } from '../src/utils/chatbotUtils';
import { prepareEmailPresentation } from '../netlify/shared/email-presentation';

test('stale settings and cached placeholders resolve to published content without enabling intake or changing a private date', () => {
  for (const themeName of ['', 'To Be Announced', 'Theme To Be Announced', 'TBA', 'Coming Soon', 'Beyond Why Coming Soon']) {
    const settings = withPublished2027Content({ activeEdition: '2027', themeName, themeTagline: 'Old', themeDetails: 'Old', pillarsJson: null,
      dateSurpriseMode: true, conferenceDate: undefined, comingSoonMode: true, statusTicketSales: 'SOLD_OUT', statusSpeakerNominations: 'CLOSED' });
    assert.equal(settings.themeName, CONFERENCE_2027_DRAFT.themeName);
    assert.equal(settings.themeDetails, CONFERENCE_2027_DRAFT.themeDetails);
    assert.deepEqual(settings.pillarsJson, CONFERENCE_2027_PILLARS);
    assert.equal(settings.dateSurpriseMode, true);
    assert.equal(settings.conferenceDate, undefined);
    assert.equal(settings.comingSoonMode, true);
    assert.equal(settings.statusTicketSales, 'SOLD_OUT');
    assert.equal(settings.statusSpeakerNominations, 'CLOSED');
  }
});

test('historical 2025 and deliberate custom editorial settings remain intact', () => {
  const archive = { activeEdition: '2025', themeName: 'The Power of Why?', themeDetails: 'Historic programme', pillarsJson: null };
  assert.equal(withPublished2027Content(archive), archive);
  const custom = { activeEdition: '2027', themeName: 'BEYOND WHY', themeTagline: 'Custom tagline', themeDetails: 'Custom current description', pillarsJson: [{ id: 'yps', title: 'Custom pillar' }] };
  assert.deepEqual(withPublished2027Content(custom), custom);
  const staleDescription = withPublished2027Content({ ...custom, themeDetails: 'The TEDxAmman conference theme will be announced soon.' });
  assert.equal(staleDescription.themeDetails, CONFERENCE_2027_DRAFT.themeDetails);
  assert.equal(isRetiredThemeLabel('The Power of Why?'), false);
});

test('chatbot repairs obsolete theme settings while respecting current dates, venues and escalation', () => {
  const settings = { conferenceYear: 2027, conferenceDateLabel: 'Planned: August 2, 2027', venueName: 'Updated planned venue', themeName: 'To Be Announced', themeDetails: 'Theme to be announced.', ticketSalesStatus: 'COMING_SOON' as const };
  const reply = getConferenceResponse('What is the theme and pillars?', settings)!;
  assert.match(reply.content, /BEYOND WHY/);
  assert.match(reply.content, /BEYOND INTELLIGENCE/);
  assert.match(reply.content, /August 2, 2027/);
  assert.match(reply.content, /Updated planned venue/);
  assert.doesNotMatch(reply.content, /to be announced/i);
  assert.equal(getConferenceResponse('Transfer my conversation to management about the theme', settings), null);
});

test('queued legacy standalone theme labels are refreshed without rewriting submitted messages', () => {
  for (const old of ['To Be Announced', 'Theme To Be Announced', 'TBA', 'Beyond Why Coming Soon']) {
    const prepared = prepareEmailPresentation(`<h2>${old}</h2><p>A guest wrote: the theme will be announced soon.</p>`, 'Receipt');
    assert.match(prepared.html, new RegExp(`<h2>${EVENT_2027.theme}</h2>`));
    assert.match(prepared.text, /A guest wrote: the theme will be announced soon/);
    assert.equal((prepared.html.match(/data-tedx-event-details=/g) || []).length, 1);
  }
});

test('published calendar defaults agree with canonical event content and have no invented opening hour', () => {
  assert.ok(CONFERENCE_2027_DRAFT.conferenceDate.startsWith(`${EVENT_2027.dateISO}T00:00:00`));
  assert.equal(CONFERENCE_2027_DRAFT.conferenceTimezone, EVENT_2027.timezone);
  assert.equal(CONFERENCE_2027_DRAFT.themeName, EVENT_2027.theme.toUpperCase());
  for (const pillar of EVENT_2027.pillars) assert.ok(CONFERENCE_2027_PILLARS.some(p => pillar.title.startsWith(p.title)));
});

test('build always runs the content guard and admin no longer offers the obsolete private-theme shortcut', async () => {
  const pkg = JSON.parse(await readFile('package.json', 'utf8'));
  assert.ok(pkg.scripts.build.startsWith('npm run check:event-content &&'));
  const admin = await readFile('src/pages/admin/SiteSettings.tsx', 'utf8');
  assert.doesNotMatch(admin, /keepThemePrivate|Keep 2027 theme private|T09:00:00|9:00 AM default start time/);
  const context = await readFile('src/context/SiteSettingsContext.tsx', 'utf8');
  assert.match(context, /normalizeSettings[^\n]+withPublished2027Content/);
});
