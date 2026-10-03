import { EMAIL_SITE_URL, organizerCommunityPanel, prepareEmailPresentation } from './email-presentation';
import { escapeHtml } from './public-request';

export function renderOrganizerCorrectionEmail(input: {
  name: string;
  reason: string;
  formattedCode: string;
  ndaEnglishStatus: string;
  ndaArabicStatus: string;
  expiresAtLabel: string;
}) {
  const firstName = escapeHtml(input.name.trim().split(/\s+/)[0] || 'Team Member');
  const reason = escapeHtml(input.reason);
  const code = escapeHtml(input.formattedCode);
  const english = input.ndaEnglishStatus === 'rejected' ? 'Needs replacement' : input.ndaEnglishStatus === 'verified' ? 'Verified' : 'Pending review';
  const arabic = input.ndaArabicStatus === 'rejected' ? 'Needs replacement' : input.ndaArabicStatus === 'verified' ? 'Verified' : 'Pending review';
  const subject = 'Action Required: Update Your TEDxAmman Organizer Registration';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media(max-width:640px){.mail-shell{width:100%!important}.mail-pad{padding-left:22px!important;padding-right:22px!important}.mail-title{font-size:28px!important;line-height:35px!important}}</style></head>
<body style="margin:0;padding:0;background:#000;color:#d4d4d4;font-family:Arial,Helvetica,sans-serif;">
<div data-tedx-preheader="true" style="display:none;max-height:0;overflow:hidden;mso-hide:all;">A corrected organizer registration is required. Your private replacement token is inside.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="640" class="mail-shell" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;background:#0b0b0b;border:1px solid #252525;">
  <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
  <tr><td class="mail-pad" style="padding:28px 38px 24px;background:#080808;border-bottom:1px solid #242424;"><a href="${EMAIL_SITE_URL}/" style="text-decoration:none;font-size:31px;font-weight:900;letter-spacing:-1.7px;"><span style="color:#e62b1e;">TEDx</span><span style="color:#fff;">Amman</span></a><div style="margin-top:7px;color:#696969;font-size:9px;letter-spacing:2px;text-transform:uppercase;">Organizer records · Private action required</div></td></tr>
  <tr><td><a href="${EMAIL_SITE_URL}/media" style="display:block;"><img src="${EMAIL_SITE_URL}/email/announcement-hero.jpg" width="640" alt="TEDxAmman at the Roman Theater" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>
  <tr><td class="mail-pad" style="padding:38px 42px 16px;">
    <span style="display:inline-block;padding:8px 13px;border-radius:999px;border:1px solid #e62b1e;color:#e62b1e;font-size:9px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Registration update required</span>
    <p style="margin:25px 0 9px;color:#a9a9a9;font-size:15px;">Dear <strong style="color:#fff;">${firstName}</strong>,</p>
    <h1 class="mail-title" style="margin:0 0 20px;color:#fff;font:700 34px/42px Georgia,Times New Roman,serif;">Please update and resubmit your organizer registration.</h1>
    <p style="margin:0;color:#c8c8c8;font-size:15px;line-height:27px;">The TEDxAmman Management Team reviewed your organizer record and needs a corrected submission before it can be verified. This is an administrative document update and does not cancel your place on the team.</p>
  </td></tr>
  <tr><td class="mail-pad" style="padding:12px 42px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#15100f;border:1px solid #4a211d;border-left:4px solid #e62b1e;"><tr><td style="padding:23px 24px;"><div style="color:#e62b1e;font-size:9px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">Reason from the review team</div><p style="margin:10px 0 0;color:#ffffff;font-size:14px;line-height:24px;">${reason}</p></td></tr></table>
  </td></tr>
  <tr><td class="mail-pad" style="padding:18px 42px 8px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#111;border:1px solid #2d2d2d;">
      <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Review summary</td></tr>
      <tr><td style="padding:14px 20px;color:#858585;font-size:12px;border-bottom:1px solid #252525;">English NDA</td><td align="right" style="padding:14px 20px;color:#fff;font-size:12px;font-weight:800;border-bottom:1px solid #252525;">${escapeHtml(english)}</td></tr>
      <tr><td style="padding:14px 20px;color:#858585;font-size:12px;">Arabic NDA</td><td align="right" style="padding:14px 20px;color:#fff;font-size:12px;font-weight:800;">${escapeHtml(arabic)}</td></tr>
    </table>
  </td></tr>
  <tr><td class="mail-pad" style="padding:20px 42px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;">
      <tr><td style="padding:14px 20px;background:#171717;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Your replacement private token</td></tr>
      <tr><td align="center" style="padding:23px 20px 12px;color:#e62b1e;font-family:Courier New,monospace;font-size:23px;font-weight:900;letter-spacing:3px;">${code}</td></tr>
      <tr><td align="center" style="padding:0 20px 20px;color:#777;font-size:11px;line-height:18px;">Valid until ${escapeHtml(input.expiresAtLabel)}. Your previous organizer token has been revoked. Use only this replacement token and do not share it.</td></tr>
    </table>
  </td></tr>
  <tr><td class="mail-pad" style="padding:18px 42px 34px;">
    <p style="margin:0 0 18px;color:#a9a9a9;font-size:13px;line-height:23px;">Open the secure form, enter the replacement token, correct the requested information or document, and submit the complete form again. Both signed NDA files and all required attachments must be included with the replacement submission.</p>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#e62b1e" style="border-radius:4px;"><a href="${EMAIL_SITE_URL}/org-invite" style="display:inline-block;padding:15px 24px;color:#fff;text-decoration:none;font-size:13px;font-weight:900;">Open the Secure Organizer Form &rarr;</a></td></tr></table>
    ${organizerCommunityPanel}
    <p style="margin:22px 0 0;color:#858585;font-size:12px;line-height:20px;">If you need clarification, reply to this email or contact <a href="mailto:management@tedxamman.org" style="color:#fff;">management@tedxamman.org</a>.</p>
    <p style="margin:18px 0 0;color:#fff;font-size:13px;line-height:21px;font-weight:800;">TEDxAmman Management Team</p>
  </td></tr>
</table></td></tr></table></body></html>`;
  return prepareEmailPresentation(html, subject).html;
}
