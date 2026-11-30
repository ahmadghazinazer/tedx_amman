import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { load } from 'cheerio';
import { EVENT_2027 } from '../src/content/event2027';
import { eventDetailsEmail } from '../netlify/shared/event-details-email';
import { prepareEmailPresentation, TEAM_MEMBER_CC } from '../netlify/shared/email-presentation';
import { createSecureTransporter } from '../netlify/shared/smtp-runtime';
import { renderOrganizerRegistrationReceipt } from '../netlify/shared/organizer-registration-email';
import { renderContactReply } from '../netlify/shared/community-email-templates';
import { renderPurchasedTicketEmail } from '../netlify/shared/ticket-email-templates';
import { sponsorConferenceSnapshot } from '../netlify/shared/sponsor-outreach-email';
import { emailPreviewSamples, sampleOrganizer, sampleTickets } from '../scripts/email-preview-samples';

function assertCompactEventBrief(html: string, text: string) {
  const $ = load(html);
  assert.equal($('[data-tedx-event-details]').length, 1);
  assert.equal($('[data-tedx-footer]').length, 1);
  for (const value of [EVENT_2027.name, EVENT_2027.theme, EVENT_2027.plannedDate,
    EVENT_2027.location, EVENT_2027.expectedAttendance, EVENT_2027.introduction, EVENT_2027.description,
    ...EVENT_2027.pillars.flatMap(p => [p.title, p.description])]) {
    assert.ok($.text().includes(value), `HTML missing ${value}`);
    assert.ok(text.replace(/\s+/g, ' ').includes(value.replace(/\s+/g, ' ')), `Plain text missing ${value}`);
  }
  assert.doesNotMatch($('[data-tedx-event-details]').text(), /Three planned spaces|The programme|The Afters|Content and lasting impact/);
  assert.doesNotMatch($.text(), /Theme To Be Announced|theme is being kept private|date-surprise campaign/);
}

test('all rendered email variants carry the compact current event introduction in HTML and plain text', () => {
  for (const [name, raw] of Object.entries(emailPreviewSamples)) {
    const prepared = prepareEmailPresentation(raw, name);
    assertCompactEventBrief(prepared.html, prepared.text);
    assert.ok(Buffer.byteLength(prepared.html) < 90_000, `${name} risks clipping before the event brief`);
    assert.equal(load(prepared.html)('script,iframe,[onclick]').length, 0);
  }
});

test('a compact request receives the shortened introduction and repeated preparation refreshes saved marked content', () => {
  const old = '<table data-tedx-event-details="true"><tr><td>Old compact brief</td></tr></table>';
  const first = prepareEmailPresentation(`<h1>Theme To Be Announced</h1>${old}${old}`, 'Update');
  const second = prepareEmailPresentation(first.html, 'Update');
  assertCompactEventBrief(second.html, second.text);
  assert.equal(load(second.html)('h1').text(), EVENT_2027.theme);
  assert.doesNotMatch(second.html, /Old compact brief/);
  assert.equal(eventDetailsEmail(false), eventDetailsEmail(true));
});

test('organizer receipt fixes the screenshot heading and includes submitted summary and document instructions', () => {
  const html = renderOrganizerRegistrationReceipt({...sampleOrganizer, firstName:'Sample <img src=x>', reference:'ORG-123'});
  const $ = load(html);
  assert.equal($('h1').text(), 'Welcome to Beyond Why.');
  assert.equal($('h1 img').length, 0);
  for (const detail of ['ORG-123',sampleOrganizer.email,sampleOrganizer.phone,sampleOrganizer.positionLabel,'both signed NDA files are attached','does not confirm a department assignment']) assert.ok($.text().includes(detail));
  const source = readFileSync(new URL('../netlify/functions/organizer-registration.ts', import.meta.url), 'utf8');
  assert.match(source, /subject: ORGANIZER_REGISTRATION_SUBJECT/);
  assert.match(source, /cc: \[\.\.\.TEAM_MEMBER_CC\]/);
  assert.match(source, /attachments: participantAttachments/);
  assert.match(source, /attachments: adminAttachments/);
});

test('sponsor outreach uses announced settings rather than stale date-surprise or theme database fields', () => {
  assert.equal(sponsorConferenceSnapshot.themeName, EVENT_2027.theme);
  assert.equal(sponsorConferenceSnapshot.dateDisplay, EVENT_2027.plannedDate);
  assert.equal(sponsorConferenceSnapshot.dateIsPrivate, false);
  const source = readFileSync(new URL('../netlify/functions/sponsor-outreach.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /siteRow|date_surprise_mode|theme_name/);
  assert.match(source, /queuePartnershipEmail/);
  assert.doesNotMatch(source, /sendMail|internalCcList|dudin@/);
  const partnerSource=readFileSync(new URL('../netlify/shared/partnership-email.ts',import.meta.url),'utf8');
  assert.match(partnerSource, /communication@tedxamman.org/);
  assert.doesNotMatch(partnerSource, /date_surprise_mode|theme_name|2025.*conference date/);
});

test('legacy layout retains one aligned responsive footer, signed links and private QR references', () => {
  const raw = '<table width="100%"><tr><td align="center"><table width="600" style="width:600px;"><tr><td><h1>Ticket</h1><img src="cid:ticketQr"><a href="/invite?token=a%2Bb">RSVP</a></td></tr></table></td></tr></table>';
  const prepared = prepareEmailPresentation(raw, 'Ticket');
  const $ = load(prepared.html);
  assert.equal($('[data-tedx-footer]').closest('td').parent().parent().closest('table').attr('width'), '100%');
  assert.equal($('img').first().attr('src'), 'cid:ticketQr');
  assert.equal($('a').first().attr('href'), 'https://tedxamman.org/invite?token=a%2Bb');
  assert.doesNotMatch($('table').eq(1).attr('style')!, /(?:^|;)\s*width:600px/);
});

test('contact and ticket receipt formats escape submitted details and keep receipt totals and QR CID', () => {
  const contact = load(renderContactReply('Name <img>', '**Beyond Why**\n<script>test</script>', 'Original <b>message</b>'));
  assert.equal(contact('script').length, 0);
  assert.match(contact.text(), /Original <b>message<\/b>/);
  const ticket = load(renderPurchasedTicketEmail('Guest <script>', [{...sampleTickets[0], dbTicket:{...sampleTickets[0].dbTicket,full_name:'Name <img>'}}], 'ORDER-DEMO', true, {totalCost:50,baseCost:50,discountAmount:0,serviceCharge:0}));
  assert.equal(ticket('script').length, 0);
  assert.ok(ticket.text().includes('Name <img>'));
  assert.match(ticket.text(), /50\.00 JOD/);
  assert.ok(ticket('img[src="cid:ticketQr"]').length);
});

test('the SMTP compile hook updates both HTML and stale text without changing recipients or attachments — no network', async () => {
  const transport = createSecureTransporter({host:'smtp.invalid',port:465,secure:true,username:'sender@example.test',password:'synthetic-only'});
  let captured: any;
  // Replace the network adapter entirely. Nodemailer runs its real compile hooks
  // and then captures the message locally; no socket, database or SMTP server runs.
  (transport as any).transporter.send = (mail: any, done: (error: Error | null, result: object) => void) => {
    captured = mail.data;
    done(null, {messageId:'local-preview-only',accepted:['guest@example.test']});
  };
  await transport.sendMail({to:'guest@example.test',cc:[...TEAM_MEMBER_CC],subject:'Update',html:'<h1>Theme To Be Announced</h1>',text:'Outdated theme',attachments:[{filename:'sample.txt',content:'synthetic attachment'}]});
  transport.close();
  assertCompactEventBrief(captured.html, captured.text);
  assert.equal(captured.to,'guest@example.test');
  assert.deepEqual(captured.cc,[...TEAM_MEMBER_CC]);
  assert.equal(captured.attachments[0].filename,'sample.txt');
});

test('every application-owned SMTP send runs through the shared presentation hook', () => {
  const functions = new URL('../netlify/functions/',import.meta.url);
  for (const file of readdirSync(functions).filter(name => name.endsWith('.ts'))) {
    const source = readFileSync(new URL(file,functions),'utf8');
    assert.doesNotMatch(source, /createTransport\(/, `${file} bypasses the shared SMTP runtime`);
    if (/\.sendMail\(/.test(source)) assert.match(source, /getRawTransporter/, `${file} bypasses the presentation hook`);
  }
  for (const file of ['organizer-registration','purchase-ticket','admin-issue-ticket','admin-ticket-actions']) {
    const source = readFileSync(new URL(`../netlify/functions/${file}.ts`,import.meta.url),'utf8');
    assert.doesNotMatch(source, /Theme To Be Announced|Open at 12:00 PM|AutoStrad Band & DJ/);
  }
});
