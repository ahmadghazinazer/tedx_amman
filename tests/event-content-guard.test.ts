import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectEventHtml, inspectEventSource } from '../scripts/check-event-content';

test('initial HTML guard rejects retired titles and preview descriptions before React can replace them', () => {
  for (const html of [
    '<title>TEDxAmman 2027 | Conference Theme Coming Soon</title>',
    '<meta name="description" content="The conference date and new theme will be revealed through official channels.">',
    '<meta property="og:title" content="Theme To Be Announced">',
  ]) assert.ok(inspectEventHtml('index.html', html).length);
  assert.deepEqual(inspectEventHtml('index.html', '<!-- Theme To Be Announced was retired --><title>TEDxAmman 2027 | Beyond Why</title>'), []);
});

test('release guard rejects retired theme literals in defaults, JSX and template strings', () => {
  for (const content of [
    'const defaults = { themeName: "TBA" };',
    'const defaults = { "theme_name": "Coming Soon" };',
    'const heading = <h1>Theme To Be Announced</h1>;',
    'const html = `<h1>${name}</h1><p>The conference theme will be announced soon.</p>`;',
  ]) assert.ok(inspectEventSource('src/example.tsx', content).some(issue => issue.includes('Retired theme')), content);
});

test('release guard detects direct SMTP bypasses and limits transport creation to the shared runtime', () => {
  for (const content of ['nodemailer.createTransport(config);', 'transport.sendMail(message);', 'transport["sendMail"](message);', 'sendMail(message);']) {
    assert.ok(inspectEventSource('netlify/functions/new-email.ts', content).some(issue => issue.includes('SMTP bypass')), content);
  }
  assert.equal(inspectEventSource('netlify/shared/smtp-runtime.ts', 'nodemailer.createTransport(config);').length, 0);
  assert.equal(inspectEventSource('netlify/shared/email-utils.ts', 'transport.sendMail(message);').length, 0);
  assert.equal(inspectEventSource('netlify/functions/sponsor-outreach.ts', 'transport.sendMail(message);').length, 0);
  assert.equal(inspectEventSource('netlify/shared/email-utils.ts', 'nodemailer.createTransport(config);').length, 1);
  assert.equal(inspectEventSource('netlify/functions/sponsor-outreach.ts', 'nodemailer.createTransport(config);').length, 1);
});

test('release guard preserves historical content, legitimate programme placeholders and repair recognizers', () => {
  const content = '// Theme To Be Announced was retired\nconst old = /theme to be announced/i; const archive = "TEDxAmman 2025: The Power of Why?"; const programme = "Schedule to be announced"; const settings = { themeName: "BEYOND WHY" };';
  assert.deepEqual(inspectEventSource('src/example.ts', content), []);
});
