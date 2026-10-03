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
    <div style="margin-top:7px;color:#696969;font-size:9px;letter-spacing:2px;text-transform:uppercase;">Ideas worth sharing · Amman, Jordan</div>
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

export function buildInterviewAcceptanceEmail(name: string) {
  const firstName = name.trim().split(/\s+/)[0] || 'Team Member';
  return shell({
    name,
    eyebrow:'Official Team Acceptance',
    title:`Welcome to the TEDxAmman team, ${firstName}.`,
    intro:'We are delighted to officially welcome you to the TEDxAmman organizing team. Your interview showed the energy, commitment, and collaborative spirit we look for.',
    body:`<div style="color:#fff;font-size:17px;font-weight:800;margin-bottom:13px;">Your next chapter starts here.</div>
      <div style="margin-bottom:10px;">Our management team will contact you with your onboarding details, team assignment, and next meeting information.</div>
      <div style="color:#9b9b9b;">TEDxAmman is built by people who care deeply about ideas and community. We are excited to see what you will bring to the team.</div>`,
    ctaLabel:'Explore TEDxAmman',ctaUrl:'https://tedxamman.org/',tone:'accepted',
  });
}

export function buildInterviewRefusalEmail(name: string) {
  return shell({
    name,
    eyebrow:'Application Update',
    title:'Thank you for the time, care, and ideas you shared with us.',
    intro:'After careful consideration, we are sorry to let you know that your application has not been selected for the TEDxAmman team at this time.',
    body:`<div style="margin-bottom:12px;">We sincerely appreciate the time you invested in the application and interview process. This decision reflects the needs and available roles in this recruitment round and does not diminish the value of your experience.</div>
      <div style="color:#9b9b9b;">We hope you will stay connected with TEDxAmman and consider future opportunities. We wish you every success in what comes next.</div>`,
    ctaLabel:'Stay Connected',ctaUrl:'https://tedxamman.org/media',tone:'refused',
  });
}
