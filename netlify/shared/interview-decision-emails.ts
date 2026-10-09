import { eventDetailsEmail } from './event-details-email';
import { organizerCommunityPanel, prepareEmailPresentation } from './email-presentation';

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;').replace(/'/g,'&#039;');

function shell(options: { name: string; eyebrow: string; title: string; intro: string; body: string; ctaLabel: string; ctaUrl: string; tone: 'accepted' | 'refused' }) {
  const success = options.tone === 'accepted';
  const accent = success ? '#27d17f' : '#e62b1e';
  const subject = success
    ? `Welcome to the TEDxAmman Team, ${options.name}`
    : `Your TEDxAmman Team Application Update`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media(max-width:640px){.mail-shell{width:100%!important}.mail-pad{padding-left:22px!important;padding-right:22px!important}.mail-title{font-size:30px!important;line-height:37px!important}}</style></head>
<body style="margin:0;padding:0;background:#000;color:#d4d4d4;font-family:Arial,Helvetica,sans-serif;">
<div data-tedx-preheader="true" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(options.intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="640" class="mail-shell" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;background:#0b0b0b;border:1px solid #252525;">
  <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td class="mail-pad" style="padding:28px 38px 24px;background:#080808;border-bottom:1px solid #242424;">
    <a href="https://tedxamman.org/" style="text-decoration:none;font-size:31px;font-weight:900;letter-spacing:-1.7px;"><span style="color:#e62b1e;">TEDx</span><span style="color:#fff;">Amman</span></a>
    <div style="margin-top:7px;color:#696969;font-size:9px;letter-spacing:2px;text-transform:uppercase;">Ideas worth sharing &middot; Amman, Jordan</div>
  </td></tr>
  <tr><td><a href="https://tedxamman.org/media" style="display:block;"><img src="https://tedxamman.org/email/announcement-hero.jpg" width="640" alt="TEDxAmman at the Roman Theater" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>
  <tr><td class="mail-pad" style="padding:38px 42px 18px;">
    <span style="display:inline-block;padding:8px 13px;border-radius:999px;border:1px solid ${accent};color:${accent};font-size:9px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">${escapeHtml(options.eyebrow)}</span>
    <div style="margin-top:26px;color:#a9a9a9;font-size:15px;">Dear <strong style="color:#fff;">${escapeHtml(options.name)}</strong>,</div>
    <h1 class="mail-title" style="margin:13px 0 20px;color:#fff;font:700 36px/43px Georgia,Times New Roman,serif;">${escapeHtml(options.title)}</h1>
    <div style="width:48px;height:3px;background:${accent};margin-bottom:24px;font-size:0;">&nbsp;</div>
    <p style="margin:0;color:#c8c8c8;font-size:15px;line-height:27px;">${escapeHtml(options.intro)}</p>
  </td></tr>
  <tr><td class="mail-pad" style="padding:10px 42px 34px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#121212;border:1px solid #292929;border-left:4px solid ${accent};"><tr><td style="padding:24px 26px;color:#c4c4c4;font-size:14px;line-height:25px;">${options.body}</td></tr></table>
    ${success ? organizerCommunityPanel : ''}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;"><tr><td bgcolor="#e62b1e" style="border-radius:4px;"><a href="${options.ctaUrl}" style="display:inline-block;padding:15px 25px;color:#fff;text-decoration:none;font-size:13px;font-weight:900;">${escapeHtml(options.ctaLabel)} &rarr;</a></td></tr></table>
    <p style="margin:18px 0 0;color:#858585;font-size:12px;line-height:20px;">With appreciation,<br><strong style="color:#fff;">TEDxAmman Management Team</strong></p>
  </td></tr>
</table></td></tr></table></body></html>`;
  return prepareEmailPresentation(html,subject).html;
}

/** Compact event details panel — embedded in the acceptance email body. */
const eventDetailsPanel = eventDetailsEmail(true);

export function buildInterviewAcceptanceEmail(name: string, formattedCode?: string) {
  const firstName = name.trim().split(/\s+/)[0] || 'Team Member';
  return shell({
    name,
    eyebrow: 'Official Team Acceptance · TEDxAmman 2027',
    title: `Welcome to the TEDxAmman team, ${firstName}.`,
    intro: 'We are delighted to officially welcome you to the TEDxAmman 2027 organizing team. Your interview showed the energy, commitment, and collaborative spirit we look for in every team member.',
    body: `<div style="color:#fff;font-size:16px;font-weight:800;margin-bottom:11px;">Your journey starts now &mdash; Beyond Why.</div>
      <div style="margin-bottom:10px;">You are now part of the team building one of the most anticipated events in the MENA region. Our management team will reach out shortly with your onboarding details, team assignment, and first meeting schedule.</div>
      <div style="color:#9b9b9b;margin-bottom:6px;">Please complete your organizer registration using the button below. It helps us assign your role, review your NDA, and finalize the team roster.</div>
      ${formattedCode ? `<div style="padding:18px;background:#090909;text-align:center;color:#fff;">Your private organizer code<br><strong style="font:700 24px/40px monospace;color:#e62b1e;">${escapeHtml(formattedCode)}</strong><br><span style="font-size:12px;color:#999;">Use this code only at tedxamman.org/org-invite. Do not share it.</span></div>` : '<div style="color:#bbb;font-size:13px;">Use the organizer code from your original invitation email. Your existing code has not changed. If you cannot find that email, reply to our management team for help.</div>'}
      <div style="color:#9b9b9b;"></div>
      ${eventDetailsPanel}
      <div style="color:#9b9b9b;font-size:13px;margin-top:4px;">TEDxAmman is built by people who care deeply about ideas, community, and impact. We are genuinely excited to see what you bring.</div>`,
    ctaLabel: 'Complete My Team Registration',
    ctaUrl: 'https://tedxamman.org/org-invite',
    tone: 'accepted',
  });
}

export function buildInterviewRefusalEmail(name: string) {
  return shell({
    name,
    eyebrow: 'Application Update',
    title: 'Thank you for the time, care, and ideas you shared with us.',
    intro: 'After careful consideration, we are sorry to let you know that your application has not been selected for the TEDxAmman 2027 team at this time.',
    body: `<div style="margin-bottom:12px;">We sincerely appreciate the time you invested in the application and interview process. This decision reflects the specific needs and available roles in this recruitment round — it does not diminish the value of your experience or capabilities.</div>
      <div style="color:#9b9b9b;">We hope you will stay connected with TEDxAmman. Consider joining us as an audience member at <strong style="color:#c0c0c0;">TEDxAmman 2027</strong> planned for <strong style="color:#c0c0c0;">10 July 2027</strong>, Amman, Jordan &mdash; themed <em>Beyond Why</em>. We wish you every success in what comes next.</div>`,
    ctaLabel: 'Stay Connected',
    ctaUrl: 'https://tedxamman.org/media',
    tone: 'refused',
  });
}
