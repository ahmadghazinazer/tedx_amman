import { eventDetailsEmail } from './event-details-email';
import { organizerCommunityPanel, prepareEmailPresentation } from './email-presentation';

interface InvitationEmailTemplateInput {
  invitationType: 'free_ticket' | 'organizer' | 'interview';
  inviteeName: string;
  inviteeEmail: string;
  formattedCode: string;
  ticketType?: string | null;
  expiresAtLabel: string;
  invitationUrl: string;
  hasHero: boolean;
}

interface InvitationTicketEmailTemplateInput {
  firstName: string;
  fullName: string;
  ticketType: string;
  ticketNumber: string;
  hasHero: boolean;
}

const escapeHtml = (value: unknown) => String(value || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const ticketExperience: Record<string, string> = {
  'Class C Maxima': 'Upper-level conference seating with food, refreshments, live entertainment, and the complete TEDxAmman conference experience.',
  'Class B Media': 'Middle-section conference seating with food, refreshments, live entertainment, and the complete TEDxAmman conference experience.',
  'Class A Prima': 'Premium middle-section seating with food, refreshments, live entertainment, and the complete TEDxAmman conference experience.',
  'Orchestra Class (VIP)': 'Front and central orchestra seating with premium access, hospitality, live entertainment, and the complete TEDxAmman conference experience.',
  'Networking Class + Luxury Dinner': 'Orchestra-level conference access plus the exclusive TEDxAmman networking dinner experience. Confirmed dinner details will be shared directly with ticket holders.',
};

const wordmark = (size = 31) => `
  <span style="font-family:Arial,Helvetica,sans-serif;font-size:${size}px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#e62b1e;">TEDx</span><span style="font-family:Arial,Helvetica,sans-serif;font-size:${size}px;line-height:1;font-weight:900;letter-spacing:-1.8px;color:#ffffff;">Amman</span>
`;

const emailShellStart = (preheader: string, label: string, hasHero: boolean) => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#050505;color:#d8d8d8;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;background:#050505;">
    <tr><td align="center" style="padding:32px 12px;">
      <table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:#111111;border:1px solid #2a2a2a;border-radius:18px;overflow:hidden;">
        <tr><td style="height:6px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td style="padding:26px 34px 22px;background:#090909;border-bottom:1px solid #242424;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">${wordmark()}<div style="margin-top:7px;color:#707070;font-size:9px;line-height:1.4;letter-spacing:2.1px;text-transform:uppercase;">x = independently organized TED event</div></td>
            <td valign="middle" align="right"><span style="display:inline-block;padding:8px 11px;border:1px solid #4b1a17;border-radius:999px;color:#e62b1e;font-size:9px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;">${escapeHtml(label)}</span></td>
          </tr></table>
        </td></tr>
        ${hasHero ? '<tr><td><img src="cid:invitationHero" alt="TEDxAmman conference" width="640" style="display:block;width:100%;height:auto;max-height:245px;object-fit:cover;border:0;"></td></tr>' : ''}
`;

const emailShellEnd = `
        <tr><td style="padding:25px 34px;background:#090909;border-top:1px solid #242424;text-align:center;">
          ${wordmark(22)}
          <p style="margin:12px 0 5px;color:#b8b8b8;font-size:12px;font-weight:700;">TEDxAmman Management Team</p>
          <p style="margin:0;color:#626262;font-size:10px;line-height:1.7;">This invitation is personal and securely archived.<br>TEDxAmman is independently organized under license from TED.</p>
        </td></tr>
        <tr><td style="height:5px;background:#e62b1e;font-size:0;line-height:0;">&nbsp;</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

export const renderInvitationEmail = (input: InvitationEmailTemplateInput) => {
  const isFreeTicket = input.invitationType === 'free_ticket';
  const isInterview = input.invitationType === 'interview';
  const safeName = escapeHtml(input.inviteeName || 'Guest');
  const safeEmail = escapeHtml(input.inviteeEmail);
  const safeCode = escapeHtml(input.formattedCode);
  const safeTicketType = escapeHtml(input.ticketType || (isInterview ? 'Interview Invitation' : 'Organizer invitation'));
  const safeExpiry = escapeHtml(input.expiresAtLabel);
  const safeUrl = escapeHtml(input.invitationUrl);
  const experience = escapeHtml(ticketExperience[input.ticketType || ''] || (isInterview
    ? 'A private, personal invitation to interview for a role on the TEDxAmman organizing team. Your interview time and Google Meet link will be available when you access the scheduling page.'
    : 'A personal invitation to take part in the TEDxAmman 2027 conference journey.'));

  const headline = isFreeTicket
    ? 'A place has been reserved especially for you.'
    : isInterview
      ? 'You have been personally invited to interview with TEDxAmman.'
      : 'You are invited to take the next step with TEDxAmman.';

  const bodyLine1 = isFreeTicket
    ? 'The TEDxAmman Management Team is delighted to extend this personal complimentary invitation. We would be honored to welcome you into a conference built around bold thinking, meaningful connection, and ideas worth sharing.'
    : isInterview
      ? 'The TEDxAmman Management Team has selected you for a private interview. This is your opportunity to meet the team, share your experience, and discuss how you could contribute to the largest independently organized TEDx event in the MENA region.'
      : 'The TEDxAmman Management Team is pleased to invite you to complete our private organizer registration. This is your opportunity to tell us how your experience, perspective, and energy could contribute to the conference team.';

  const bodyLine2 = isFreeTicket
    ? experience
    : isInterview
      ? 'Your invitation code gives you access to our private scheduling page, where you can select a time that works for you. A Google Meet link and calendar invite will be sent to you by email immediately after you confirm your slot.'
      : 'Your registration will be reviewed privately by the TEDxAmman Management Team. Completing the form does not publish your information or make it visible on the public website.';

  const step3Text = isFreeTicket
    ? 'Complete the RSVP. Your named official ticket and private QR entry pass will then be issued by email.'
    : isInterview
      ? 'Select your preferred interview time. You will immediately receive a Google Meet link and a calendar invitation by email.'
      : 'Complete and submit the private form for Management Team review.';

  const ctaLabel = isFreeTicket
    ? 'Confirm My Invitation'
    : isInterview
      ? 'Schedule My Interview'
      : 'Open Organizer Registration';

  const typeLabel = isFreeTicket
    ? 'Private invitation · 2027'
    : isInterview
      ? 'Interview invitation · 2027'
      : 'Organizer invitation · 2027';

  const preheader = isFreeTicket
    ? `Your personal TEDxAmman ${input.ticketType || 'conference'} invitation is ready.`
    : isInterview
      ? 'Your private TEDxAmman interview invitation is ready. Select your slot now.'
      : 'Your private TEDxAmman organizer invitation is ready.';

  const html = `${emailShellStart(preheader, typeLabel, input.hasHero)}
        <tr><td style="padding:40px 38px 36px;">
          <p style="margin:0 0 10px;color:#9a9a9a;font-size:15px;">Dear ${safeName},</p>
          <h1 style="margin:0 0 18px;color:#ffffff;font-size:30px;line-height:1.22;letter-spacing:-0.6px;">${headline}</h1>
          <p style="margin:0 0 18px;color:#b4b4b4;font-size:15px;line-height:1.85;">${bodyLine1}</p>
          <p style="margin:0 0 28px;color:#8b8b8b;font-size:14px;line-height:1.8;">${bodyLine2}</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Your private access</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">${isFreeTicket ? 'Reserved access' : 'Invitation type'}</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeTicketType}</td></tr>
            <tr><td style="padding:18px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Invitation code</td><td align="right" style="padding:18px 20px;color:#e62b1e;font-family:Courier New,monospace;font-size:21px;font-weight:900;letter-spacing:2.2px;border-bottom:1px solid #252525;">${safeCode}</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;">Valid until</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:12px;font-weight:700;">${safeExpiry}</td></tr>
          </table>

          <div style="margin:28px 0 0;padding:23px;background:#0b0b0b;border:1px solid #262626;border-left:4px solid #e62b1e;border-radius:12px;">
            <p style="margin:0 0 15px;color:#ffffff;font-size:14px;font-weight:800;">How to confirm your place</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr><td width="32" valign="top"><span style="display:inline-block;width:23px;height:23px;line-height:23px;text-align:center;border-radius:50%;background:#e62b1e;color:#ffffff;font-size:11px;font-weight:900;">1</span></td><td style="padding:2px 0 13px;color:#a8a8a8;font-size:13px;line-height:1.55;">Open the secure ${isFreeTicket ? 'RSVP' : isInterview ? 'interview scheduling' : 'organizer registration'} page.</td></tr>
              <tr><td width="32" valign="top"><span style="display:inline-block;width:23px;height:23px;line-height:23px;text-align:center;border-radius:50%;background:#e62b1e;color:#ffffff;font-size:11px;font-weight:900;">2</span></td><td style="padding:2px 0 13px;color:#a8a8a8;font-size:13px;line-height:1.55;">Enter the invitation code exactly as shown above.</td></tr>
              <tr><td width="32" valign="top"><span style="display:inline-block;width:23px;height:23px;line-height:23px;text-align:center;border-radius:50%;background:#e62b1e;color:#ffffff;font-size:11px;font-weight:900;">3</span></td><td style="padding:2px 0;color:#a8a8a8;font-size:13px;line-height:1.55;">${step3Text}</td></tr>
            </table>
          </div>

          <div style="text-align:center;margin:30px 0 22px;"><a href="${safeUrl}" style="display:inline-block;padding:16px 34px;background:#e62b1e;color:#ffffff;text-decoration:none;border-radius:9px;font-size:14px;font-weight:900;letter-spacing:.2px;">${ctaLabel}</a></div>
          <p style="margin:0 0 7px;color:#737373;font-size:11px;line-height:1.75;text-align:center;">This invitation is assigned to <strong style="color:#9a9a9a;">${safeEmail}</strong>.</p>
          <p style="margin:0 0 20px;color:#5f5f5f;font-size:11px;line-height:1.75;text-align:center;">Please do not forward or share your private code. It is personal and securely archived.</p>
          ${eventDetailsEmail(!isFreeTicket)}
          ${!isFreeTicket && !isInterview ? organizerCommunityPanel : ''}
        </td></tr>
  ${emailShellEnd}`;
  return prepareEmailPresentation(html, preheader).html;
};

export const renderInvitationTicketEmail = (input: InvitationTicketEmailTemplateInput) => {
  const safeFirstName = escapeHtml(input.firstName);
  const safeFullName = escapeHtml(input.fullName);
  const safeTicketType = escapeHtml(input.ticketType);
  const safeTicketNumber = escapeHtml(input.ticketNumber);
  const experience = escapeHtml(ticketExperience[input.ticketType] || 'Your confirmed access to the TEDxAmman 2027 conference experience.');

  const preheader = `Your official TEDxAmman ticket ${input.ticketNumber} is ready.`;
  const html = `${emailShellStart(
    preheader,
    'Official ticket · confirmed',
    input.hasHero,
  )}
        <tr><td style="padding:40px 38px 36px;">
          <div style="display:inline-block;margin-bottom:16px;padding:7px 11px;background:#102016;border:1px solid #245b35;border-radius:999px;color:#67d58b;font-size:10px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;">RSVP confirmed</div>
          <p style="margin:0 0 8px;color:#999999;font-size:15px;">Dear ${safeFirstName},</p>
          <h1 style="margin:0 0 16px;color:#ffffff;font-size:30px;line-height:1.2;letter-spacing:-0.6px;">Your official TEDxAmman ticket is ready.</h1>
          <p style="margin:0 0 25px;color:#b1b1b1;font-size:15px;line-height:1.85;">Your RSVP has been confirmed and your complimentary invitation has now been converted into an official, named ticket. We are genuinely pleased to welcome you to TEDxAmman 2027.</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#090909;border:1px solid #303030;border-radius:14px;overflow:hidden;">
            <tr><td colspan="2" style="padding:14px 20px;background:#171717;border-bottom:1px solid #303030;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.8px;text-transform:uppercase;">Confirmed ticket record</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Ticket holder</td><td align="right" style="padding:15px 20px;color:#ffffff;font-size:13px;font-weight:800;border-bottom:1px solid #252525;">${safeFullName}</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;border-bottom:1px solid #252525;">Ticket class</td><td align="right" style="padding:15px 20px;color:#e62b1e;font-size:13px;font-weight:900;border-bottom:1px solid #252525;">${safeTicketType}</td></tr>
            <tr><td style="padding:15px 20px;color:#777777;font-size:12px;">Ticket number</td><td align="right" style="padding:15px 20px;color:#ffffff;font-family:Courier New,monospace;font-size:13px;font-weight:800;">${safeTicketNumber}</td></tr>
          </table>

          <div style="margin:24px 0;padding:20px;background:#16100f;border:1px solid #4a211d;border-radius:12px;">
            <p style="margin:0 0 7px;color:#e62b1e;font-size:10px;font-weight:900;letter-spacing:1.6px;text-transform:uppercase;">Your conference access</p>
            <p style="margin:0;color:#c3c3c3;font-size:13px;line-height:1.75;">${experience}</p>
          </div>

          <div style="text-align:center;margin:30px 0 16px;">
            <p style="margin:0 0 15px;color:#ffffff;font-size:17px;font-weight:900;">Your private entry pass</p>
            <div style="display:inline-block;padding:17px;background:#ffffff;border:5px solid #ececec;border-radius:17px;"><img src="cid:ticketQr" alt="TEDxAmman ticket QR code" width="232" style="display:block;width:232px;max-width:100%;height:auto;border:0;"></div>
            <p style="margin:13px 0 0;color:#707070;font-size:11px;line-height:1.65;">This QR code admits one guest and is linked to your ticket record.<br>Do not forward it, publish it, or share it on social media.</p>
          </div>

          <div style="margin-top:28px;padding:23px;background:#0b0b0b;border:1px solid #282828;border-left:4px solid #e62b1e;border-radius:12px;">
            <p style="margin:0 0 13px;color:#ffffff;font-size:14px;font-weight:900;">Before arriving</p>
            <p style="margin:0 0 8px;color:#a6a6a6;font-size:13px;line-height:1.65;">• Keep this email available on your phone and save the QR code for offline access.</p>
            <p style="margin:0 0 8px;color:#a6a6a6;font-size:13px;line-height:1.65;">• Bring a valid photo ID matching the name on this ticket.</p>
            <p style="margin:0 0 8px;color:#a6a6a6;font-size:13px;line-height:1.65;">• Arrive early enough for security and check-in.</p>
            <p style="margin:0;color:#a6a6a6;font-size:13px;line-height:1.65;">• Watch official TEDxAmman communications for the date, program, access gate, and arrival instructions.</p>
          </div>

          <p style="margin:26px 0 0;color:#656565;font-size:11px;line-height:1.75;text-align:center;">Your ticket remains recorded in the TEDxAmman ticketing dashboard. If this email is misplaced, contact the TEDxAmman Management Team and provide your ticket number.</p>
        </td></tr>
  ${emailShellEnd}`;
  return prepareEmailPresentation(html, preheader).html;
};
