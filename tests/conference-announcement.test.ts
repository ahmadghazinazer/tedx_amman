import assert from 'node:assert/strict';
import test from 'node:test';
import { getConferenceResponse, generateResponse, type ChatbotSiteContext } from '../src/utils/chatbotUtils';

const site: ChatbotSiteContext = {
  conferenceYear: 2027,
  conferenceDateLabel: 'Planned: July 10, 2027',
  themeName: 'BEYOND WHY',
  themeDetails: 'BEYOND YPS, BEYOND INTELLIGENCE, BEYOND SELF. Programme proposed.',
  venueName: 'Roman Theatre, Odeon Theatre & Hashemite Square',
  ticketSalesStatus: 'COMING_SOON',
};

test('conference answers use current public settings and identify planning status', () => {
  const response = generateResponse('What is the conference theme and venue?', site);
  assert.match(response.content, /BEYOND INTELLIGENCE/);
  assert.match(response.content, /Planned: July 10, 2027/);
  assert.match(response.content, /subject to confirmation/);
  assert.match(response.content, /4,000\+ expected/);
  const changed = getConferenceResponse('When is the conference?', { ...site, conferenceDateLabel: 'Planned: August 2, 2027', venueName: 'Updated venue' });
  assert.match(changed!.content, /August 2, 2027/);
  assert.doesNotMatch(changed!.content, /July 10/);
  assert.match(changed!.content, /Updated venue/);
});

test('dynamic chat copy is escaped and Arabic answers use the current date and venue', () => {
  const dangerous = { ...site, themeDetails: '<img src=x onerror=alert(1)>', venueName: '<script>bad</script>' };
  const response = getConferenceResponse('What are the pillars?', dangerous)!;
  assert.doesNotMatch(response.content, /<img|<script>/);
  assert.match(response.content, /&lt;script&gt;/);
  const arabic = getConferenceResponse('ما موعد المؤتمر؟', { ...site, conferenceDateLabel: 'Updated public date', venueName: 'Updated public venue' })!;
  assert.match(arabic.content, /Updated public date/);
  assert.match(arabic.content, /Updated public venue/);
});

test('conference routing preserves human escalation and unrelated workflows', () => {
  assert.equal(getConferenceResponse('Transfer my conversation to management about the theme', site), null);
  assert.equal(generateResponse('Transfer my conversation to management about the theme', site).autoEscalate, true);
  assert.equal(getConferenceResponse('How do I apply to join the team?', site), null);
  assert.equal(getConferenceResponse('What is the theme?'), null);
});

test('a dinner question uses the dinner date and keeps the named 2025 hotel in the archive', () => {
  for (const context of [site, undefined]) {
    const answer = generateResponse('When is the TEDxAmman networking dinner?', context).content;
    assert.match(answer, /9 July 2027/);
    assert.match(answer, /7:00 PM/);
    assert.match(answer, /Networking Class/);
    assert.doesNotMatch(answer, /Signia/);
  }
  assert.match(generateResponse('Where was the 2025 gala dinner?', site).content, /Signia/);
});
