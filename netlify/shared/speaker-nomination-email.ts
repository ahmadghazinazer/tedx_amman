import { renderBrandedEmail } from './email-presentation';
import { escapeHtml } from './public-request';

export function renderSpeakerNominationConfirmation(input: {
  nominatorName: string;
  nomineeName: string;
  reference: string;
  categories: string[];
  isSelfNomination: boolean;
}): string {
  const categories = input.categories.length ? input.categories.map(escapeHtml).join(' · ') : 'General';
  const relationship = input.isSelfNomination
    ? 'Your speaker nomination has been received.'
    : `Your nomination of <strong style="color:#111111;">${escapeHtml(input.nomineeName)}</strong> has been received.`;

  return renderBrandedEmail({
    title: 'Speaker nomination received',
    preheader: `TEDxAmman received nomination ${input.reference}.`,
    bodyHtml: `
      <p style="margin:0 0 18px;">Dear ${escapeHtml(input.nominatorName)},</p>
      <p style="margin:0 0 18px;">${relationship} Thank you for sharing an idea with the TEDxAmman curation team.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0;background:#f7f7f7;border-left:4px solid #e62b1e;">
        <tr><td style="padding:20px 22px;">
          <div style="font-size:11px;font-weight:800;color:#777777;text-transform:uppercase;letter-spacing:1.4px;">Nomination reference</div>
          <div style="margin-top:6px;font-size:22px;font-weight:900;color:#111111;letter-spacing:.5px;">${escapeHtml(input.reference)}</div>
          <div style="margin-top:13px;font-size:13px;color:#555555;"><strong>Nominee:</strong> ${escapeHtml(input.nomineeName)}</div>
          <div style="margin-top:5px;font-size:13px;color:#555555;"><strong>Categories:</strong> ${categories}</div>
        </td></tr>
      </table>
      <p style="margin:0 0 18px;">Our curation team reviews every eligible submission carefully. This receipt confirms that we received the nomination; it does not confirm selection as a TEDxAmman speaker.</p>
      <p style="margin:0;">Please keep the reference above for future correspondence. If the team needs more information, we will contact the nominator or nominee using the details provided in the form.</p>
    `,
    cta: { label: 'Explore TEDxAmman', url: 'https://tedxamman.org/' },
  });
}
