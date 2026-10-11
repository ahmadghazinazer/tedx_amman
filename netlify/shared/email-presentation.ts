import { eventDetailsEmail } from './event-details-email';
import { load } from 'cheerio';
import { convert } from 'html-to-text';
import { escapeHtml } from './public-request';
import { EVENT_2027 } from '../../src/content/event2027';
import { isRetiredThemeLabel } from '../../src/content/conference2027';

export const EMAIL_SITE_URL = 'https://tedxamman.org';
export const ORGANIZER_COMMUNITY_URL = 'https://chat.whatsapp.com/HzuMl6XIMcY5j32cJV1hfa';
export const TEAM_MEMBER_CC = [
  'a.alnazer@tedxamman.org',
  't.sarayji@tedxamman.org',
  'management@tedxamman.org',
] as const;
const routeAliases: Record<string, string> = {
  '/interview-invitation': '/interview',
  '/our-team': '/ourteam',
  '/team': '/ourteam',
  '/speaker-nomination': '/nominate',
  '/invitation': '/invite',
  '/organizer-invitation': '/org-invite',
  '/chat': '/ai-agent',
  '/ai': '/ai-agent',
  '/past-talks': '/legacy',
};

/** Canonicalize our URLs without changing signed query strings or external destinations. */
export function normalizeEmailUrl(input: string, image = false): string | null {
  const value = input.trim();
  if (!value || [...value].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  if (image && /^cid:[a-z0-9._@-]+$/i.test(value)) return value;
  try {
    const url = new URL(value, EMAIL_SITE_URL);
    if (url.username || url.password) return null;
    if (!image && ['mailto:', 'tel:'].includes(url.protocol)) return value;
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (['tedxamman.org', 'www.tedxamman.org'].includes(url.hostname.toLowerCase())) {
      url.protocol = 'https:';
      url.hostname = 'tedxamman.org';
      url.port = '';
      const pathname = url.pathname.replace(/\/$/, '') || '/';
      url.pathname = routeAliases[pathname] || url.pathname;
      if (pathname === '/past-talks' && !url.hash) url.hash = 'talks';
    }
    return url.href;
  } catch { return null; }
}

const discoveryLinks = [
  ['TEDxAmman | Site', `${EMAIL_SITE_URL}/`],
  ['TEDxAmman | Pictures', `${EMAIL_SITE_URL}/media`],
  ['TEDxAmman | TED', 'https://www.ted.com/tedx/events/60867'],
  ['2025 Speakers & Talks', `${EMAIL_SITE_URL}/legacy#talks`],
  ['2027 Potential Speakers', `${EMAIL_SITE_URL}/speakers`],
  ['Global Idea Search | Amman', 'https://www.youtube.com/watch?v=zj1gx0yrz8o&t=9s'],
  ['TEDxAmman | Instagram', 'https://www.instagram.com/tedx_amman/'],
  ['TEDxAmman | LinkedIn', 'https://www.linkedin.com/company/tedxamman'],
  ['TEDxAmman | WhatsApp', 'https://api.whatsapp.com/send?phone=962790492074'],
  ['2027 Conference | TED', 'https://www.ted.com/tedx/events/70736'],
  ['Meet Nashmi | AI Agent', `${EMAIL_SITE_URL}/ai-agent`],
] as const;

const discoveryButtons = Array.from({ length: Math.ceil(discoveryLinks.length / 2) }, (_, row) => {
  const pair = discoveryLinks.slice(row * 2, row * 2 + 2);
  return `<tr>${pair.map(([label, url]) => `<td width="50%" valign="top" style="padding:5px;"><a href="${escapeHtml(url)}" style="display:block;padding:12px 10px;border:1px solid #343434;border-radius:4px;background:#171717;color:#ffffff;text-decoration:none;text-align:center;font-size:11px;line-height:16px;font-weight:800;letter-spacing:.1px;">${escapeHtml(label)} <span style="color:#e62b1e;">&rarr;</span></a></td>`).join('')}</tr>`;
}).join('');

const footerImage = `<tr><td><a href="https://www.ted.com/tedx/events/70736" style="display:block;text-decoration:none;"><img src="${EMAIL_SITE_URL}/email/footer-stage.jpg" width="640" alt="Experience TEDxAmman at the Roman Theater" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>`;

/** Universal discovery panel appended to every application-owned outbound email. */
const footer = `<table role="presentation" data-tedx-footer="true" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#0a0a0a;margin:0 auto;border-top:4px solid #e62b1e;font-family:Arial,Helvetica,sans-serif;">
  ${footerImage}
  <tr><td>${eventDetailsEmail()}</td></tr>
  <tr><td align="center" style="padding:28px 24px 16px;">
    <div style="color:#e62b1e;font-size:9px;line-height:14px;font-weight:900;letter-spacing:3px;text-transform:uppercase;">Keep the ideas moving</div>
    <a href="${EMAIL_SITE_URL}/" style="display:inline-block;margin-top:10px;text-decoration:none;font-size:27px;line-height:32px;font-weight:900;letter-spacing:-1px;"><span style="color:#e62b1e;">TEDx</span><span style="color:#ffffff;">Amman</span></a>
    <p style="margin:10px auto 0;max-width:470px;color:#a8a8a8;font-size:12px;line-height:20px;">Explore the talks, people, photographs, and next chapter of ideas from Amman.</p>
  </td></tr>
  <tr><td style="padding:0 20px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${discoveryButtons}</table></td></tr>
  <tr><td align="center" style="padding:22px 20px 26px;border-top:1px solid #242424;">
    <p style="margin:0 0 10px;color:#e6e6e6;font-family:Georgia,Times New Roman,serif;font-size:14px;font-style:italic;">Ideas change everything. Let&rsquo;s keep sharing them.</p>
    <p style="color:#777777;font-size:10px;line-height:17px;margin:0;">TEDxAmman is independently organized under license from TED.<br><a href="${EMAIL_SITE_URL}/contact" style="color:#bcbcbc;">Contact the team</a> &nbsp;&middot;&nbsp; <a href="${EMAIL_SITE_URL}/legal" style="color:#bcbcbc;">Privacy &amp; terms</a></p>
  </td></tr>
</table>`;
const compactFooter = footer.replace(footerImage, '');

export const organizerCommunityPanel = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:26px 0;background:#15100f;border:1px solid #4b211d;border-left:4px solid #e62b1e;">
  <tr><td style="padding:22px 24px;">
    <div style="color:#e62b1e;font-size:9px;line-height:14px;font-weight:900;letter-spacing:2.4px;text-transform:uppercase;">TEDxAmman 2027 Organizers Community</div>
    <p style="margin:10px 0 16px;color:#d0d0d0;font-size:13px;line-height:22px;">If you are not yet a member of the official TEDxAmman 2027 Organizers Community, please join through the private link below so you do not miss team announcements and onboarding updates.</p>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#e62b1e" style="border-radius:4px;"><a href="${ORGANIZER_COMMUNITY_URL}" style="display:inline-block;padding:13px 19px;color:#ffffff;text-decoration:none;font-size:12px;font-weight:900;">Join the Organizers Community &rarr;</a></td></tr></table>
    <p style="margin:13px 0 0;color:#737373;font-size:10px;line-height:17px;">This link is for accepted TEDxAmman organizers. Please do not publish or forward it outside the team.</p>
  </td></tr>
</table>`;

/** Shared final pass for application-owned templates, including legacy layouts. */
export function prepareEmailPresentation(html: string, subject: string): { html: string; text: string } {
  const $ = load(html);
  $('script, iframe, object, embed, form, input, button, base').remove();
  $('*').each((_, node) => {
    if (!('attribs' in node)) return;
    for (const attribute of Object.keys(node.attribs)) {
      if (/^on/i.test(attribute) || attribute === 'srcdoc') $(node).removeAttr(attribute);
    }
  });
  // Old saved application templates can still contain the former theme heading.
  // Only exact standalone headings are updated; user messages and history stay intact.
  $('h1, h2, h3, p').filter((_, node) => isRetiredThemeLabel($(node).text()))
    .text(EVENT_2027.theme);
  $('table').each((_, node) => {
    const width = $(node).attr('width') || '';
    if (/^(600|640|680)$/.test(width)) {
      const style = ($(node).attr('style') || '').replace(/(^|;)\s*width:\s*\d+px\s*;?/gi, '$1');
      $(node).attr('width', '100%').attr('style', `${style};width:100%;max-width:${width}px;`);
    }
  });
  $('a[href], area[href]').each((_, node) => {
    const url = normalizeEmailUrl($(node).attr('href') || '');
    if (url) $(node).attr('href', url).attr('rel', 'noopener noreferrer');
    else $(node).removeAttr('href');
  });
  $('img').each((_, node) => {
    const url = normalizeEmailUrl($(node).attr('src') || '', true);
    if (url) $(node).attr('src', url); else $(node).removeAttr('src');
    $(node).attr('style', `${$(node).attr('style') || ''};max-width:100%;`);
    if ($(node).attr('alt') === undefined) $(node).attr('alt', '');
  });
  $('html').attr('lang', $('html').attr('lang') || 'en');
  if (!$('meta[name="viewport"]').length) $('head').append('<meta name="viewport" content="width=device-width, initial-scale=1">');
  if (!$('[data-tedx-preheader]').length) $('body').prepend(`<div data-tedx-preheader="true" style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(subject)}</div>`);
  if (!$('[data-tedx-footer]').length) {
    // Keep the event brief within the original email column, including legacy
    // ticket templates, rather than appending a detached wider card to the body.
    const shell = $('table').filter((_, node) => {
      const width = $(node).attr('width') || '';
      const style = $(node).attr('style') || '';
      return /^(600|640|680)$/.test(width) || /max-width:\s*(600|640|680)px/i.test(style);
    }).first();
    if (shell.length) {
      const rows = shell.children('tbody').first();
      (rows.length ? rows : shell).append(`<tr><td>${footer}</td></tr>`);
    } else $('body').append(footer);
  }
  if (!$('[data-tedx-event-details]').length) $('[data-tedx-footer]').prepend(`<tr><td>${eventDetailsEmail()}</td></tr>`);
  // Refresh saved and queued marked panels as well as freshly rendered ones.
  $('[data-tedx-event-details]').first().replaceWith(eventDetailsEmail());
  $('[data-tedx-event-details]').slice(1).remove();
  const finalHtml = $.html();
  const text = convert(finalHtml, {
    wordwrap: 80,
    selectors: [
      { selector: 'h1', options: { uppercase: false } },
      { selector: 'h2', options: { uppercase: false } },
      { selector: 'h3', options: { uppercase: false } },
      { selector: 'img', format: 'skip' },
      { selector: '[data-tedx-preheader]', format: 'skip' },
      { selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
    ],
  });
  return { html: finalHtml, text };
}

/** A compact, image-independent layout for operational messages and broadcasts. */
export function renderBrandedEmail(options: { title: string; preheader?: string; bodyHtml: string; cta?: { label: string; url: string } }): string {
  const ctaUrl = options.cta ? normalizeEmailUrl(options.cta.url) : null;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>@media only screen and (max-width:480px){.email-pad{padding-left:20px!important;padding-right:20px!important}}</style></head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:Arial,Helvetica,sans-serif;">
<div data-tedx-preheader="true" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(options.preheader || options.title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#ffffff;border-top:5px solid #e62b1e;">
<tr><td class="email-pad" style="padding:28px 28px 24px;background:#101010;"><a href="${EMAIL_SITE_URL}/" style="font-size:28px;font-weight:700;text-decoration:none;"><span style="color:#e62b1e;">TEDx</span><span style="color:#ffffff;">Amman</span></a><p style="margin:10px 0 0;color:#eeeeee;font-size:12px;line-height:18px;letter-spacing:1px;">2027 / BEYOND WHY</p></td></tr>
<tr><td class="email-pad" style="padding:32px 28px;color:#222222;font-size:16px;line-height:26px;overflow-wrap:anywhere;"><h1 dir="auto" style="font-size:26px;line-height:34px;margin:0 0 24px;color:#111111;">${escapeHtml(options.title)}</h1>${options.bodyHtml}
${ctaUrl ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;"><tr><td bgcolor="#e62b1e" style="border-radius:4px;"><a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:14px 24px;color:#ffffff;text-decoration:none;font-weight:700;">${escapeHtml(options.cta!.label)}</a></td></tr></table><p style="font-size:12px;color:#555555;line-height:18px;">If the button does not open, use this link:<br/><a href="${escapeHtml(ctaUrl)}" style="color:#b92016;word-break:break-all;">${escapeHtml(ctaUrl)}</a></p>` : ''}
</td></tr><tr><td>${footer}</td></tr></table></td></tr></table></body></html>`;
  return prepareEmailPresentation(html, options.title).html;
}

/** Announcement input is plain text. Preserve literal text and link safe web URLs. */
export function renderAnnouncementEmail(subject: string, message: string, options: { organizerAudience?: boolean; greeting?: string } = {}): string {
  const linked = message.split(/(https?:\/\/[^\s<>]+)/gi).map(part => {
    if (!/^https?:\/\//i.test(part)) return escapeHtml(part);
    const address = part.replace(/[.,;!?]+$/, '');
    const suffix = part.slice(address.length);
    const url = normalizeEmailUrl(address);
    return url ? `<a href="${escapeHtml(url)}" dir="ltr" style="color:#b92016;word-break:break-word;unicode-bidi:embed;">${escapeHtml(address)}</a>${escapeHtml(suffix)}` : escapeHtml(part);
  }).join('').replace(/\r?\n/g, '<br>');
  const safeSubject = escapeHtml(subject);
  const organizerAudience = options.organizerAudience === true;
  const greeting = options.greeting?.trim();

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media only screen and (max-width:640px){.email-shell{width:100%!important}.email-pad{padding-left:22px!important;padding-right:22px!important}.email-title{font-size:27px!important;line-height:34px!important}}</style></head>
<body style="margin:0;padding:0;background:#000000;color:#d0d0d0;font-family:Arial,Helvetica,sans-serif;">
<div data-tedx-preheader="true" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${safeSubject}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#000000;"><tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="640" class="email-shell" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;background:#0b0b0b;border:1px solid #202020;">
    <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr><td class="email-pad" style="padding:28px 36px 24px;background:#080808;border-bottom:1px solid #242424;">
      <a href="${EMAIL_SITE_URL}/" style="text-decoration:none;font-size:30px;font-weight:900;letter-spacing:-1.5px;"><span style="color:#e62b1e;">TEDx</span><span style="color:#ffffff;">Amman</span></a>
      <div style="margin-top:7px;color:#696969;font-size:9px;letter-spacing:1.8px;text-transform:uppercase;">Ideas worth sharing · Amman, Jordan</div>
    </td></tr>
    <tr><td><a href="https://flic.kr/s/aHBqjCCWWc" style="display:block;text-decoration:none;"><img src="${EMAIL_SITE_URL}/email/announcement-hero.jpg" width="640" alt="TEDxAmman at the Roman Theater — view the photo album" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>
    <tr><td class="email-pad" style="padding:36px 42px 34px;">
      <div style="color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:3px;text-transform:uppercase;">${organizerAudience ? 'Official Organizers Announcement' : 'Official TEDxAmman Announcement'}</div>
      <h1 dir="auto" class="email-title" style="margin:13px 0 22px;color:#ffffff;font-size:32px;line-height:40px;font-family:Georgia,Times New Roman,serif;font-weight:700;">${safeSubject}</h1>
      <div style="width:42px;height:2px;background:#e62b1e;margin:0 0 24px;font-size:0;line-height:0;">&nbsp;</div>
      ${greeting ? `<p dir="auto" style="margin:0 0 20px;color:#ffffff;font-size:16px;line-height:26px;font-weight:800;">${escapeHtml(greeting)}</p>` : ''}
      <p dir="auto" style="margin:0;color:#c2c2c2;font-size:15px;line-height:27px;overflow-wrap:anywhere;">${linked}</p>
      ${organizerAudience ? organizerCommunityPanel : '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:30px 0 4px;"><tr><td bgcolor="#e62b1e" style="border-radius:3px;"><a href="https://tedxamman.org/" style="display:inline-block;padding:15px 25px;color:#ffffff;text-decoration:none;font-size:13px;font-weight:900;letter-spacing:.2px;">Explore TEDxAmman &rarr;</a></td></tr></table>'}
    </td></tr>
    <tr><td>${organizerAudience ? compactFooter.replace(eventDetailsEmail(),eventDetailsEmail(true)) : compactFooter}</td></tr>
  </table>
</td></tr></table></body></html>`;
  return prepareEmailPresentation(html, subject).html;
}
