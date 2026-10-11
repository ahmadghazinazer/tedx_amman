import { EVENT_2027 } from '../../src/content/event2027';
import { escapeHtml } from './public-request';
import { organizerCommunityPanel, renderBrandedEmail } from './email-presentation';

export const ORGANIZER_REGISTRATION_SUBJECT = 'TEDxAmman 2027 — Organizer registration received';

export interface OrganizerRegistrationEmailData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  positionLabel: string;
  reference: string;
  tedProfileName: string;
  tedProfileUrl: string;
}

function registrationSummary(data: OrganizerRegistrationEmailData): string {
  const fields = [
    ['Name', `${data.firstName} ${data.lastName}`], ['Email', data.email],
    ['Phone', data.phone], ['Preferred position', data.positionLabel],
    ['Registration reference', data.reference], ['TED profile name', data.tedProfileName],
  ];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;border-top:1px solid #dddddd;border-bottom:1px solid #dddddd;font-size:14px;line-height:22px;">${fields.map(([label, value]) => `<tr><td style="padding:12px 0;border-bottom:1px solid #eeeeee;overflow-wrap:anywhere;"><span style="color:#666666;font-size:12px;">${label}</span><br><strong style="color:#222222;">${escapeHtml(value || 'Not provided')}</strong></td></tr>`).join('')}<tr><td style="padding:12px 0;overflow-wrap:anywhere;"><span style="color:#666666;font-size:12px;">TED profile</span><br><a href="${escapeHtml(data.tedProfileUrl)}" style="color:#b92016;word-break:break-word;">${escapeHtml(data.tedProfileUrl || 'Not provided')}</a></td></tr></table>`;
}

export function renderOrganizerRegistrationReceipt(data: OrganizerRegistrationEmailData): string {
  return renderBrandedEmail({
    title: `Welcome to ${EVENT_2027.theme}.`,
    preheader: `${ORGANIZER_REGISTRATION_SUBJECT}. Your registration summary, documents and full event brief are inside.`,
    bodyHtml: `<p style="margin:0 0 16px;">Dear ${escapeHtml(data.firstName)},</p>
      <p>Thank you for completing your organizer registration for <strong>${EVENT_2027.name}</strong>. We are glad to have your curiosity, care and experience with us as we build the next chapter together.</p>
      <p><strong>Your details have been received.</strong> Our team will review your submitted information and documents and contact you about the next steps. This receipt confirms submission; it does not confirm a department assignment.</p>
      ${registrationSummary(data)}
      <h2 style="font-size:20px;line-height:28px;color:#111111;">What happens next</h2>
      <p>Our team will review your registration and signed NDAs. Any required corrections, department arrangements and onboarding details will be shared directly with you.</p>
      <p><strong>Your documents:</strong> Your registration PDF and both signed NDA files are attached. Keep these for your records. The complete event brief below covers our theme, pillars and plans for 2027.</p>
      ${organizerCommunityPanel}
      <p>Need to correct something or ask a question? Reply to this email or contact <a href="mailto:team-management@tedxamman.org" style="color:#b92016;">team-management@tedxamman.org</a>, quoting your registration reference.</p>
      <p style="margin-bottom:0;">With appreciation,<br><strong>TEDxAmman Management Team</strong></p>`,
  });
}

export function renderOrganizerRegistrationAdminNotice(data: OrganizerRegistrationEmailData): string {
  return renderBrandedEmail({
    title: 'Organizer registration received',
    preheader: `${data.firstName} ${data.lastName} completed their TEDxAmman 2027 organizer registration.`,
    bodyHtml: `<p>A completed organizer registration is ready for review.</p>${registrationSummary(data)}<p>The registration PDF, spreadsheet, formal photo, CV (when provided), and both signed NDA files are attached. Review the full record and documents in the secure Organizer Registrations dashboard.</p>`,
    cta: { label: 'Review organizer registration', url: 'https://tedxamman.org/admin/organizer-registrations' },
  });
}
