import {
  renderBrandedEmail,
  renderAnnouncementEmail,
} from "./email-presentation";
import { eventDetailsEmail } from "./event-details-email";
import { escapeHtml } from "./public-request";
import { TEAM_REQUIREMENT_LABELS } from "../../src/utils/team-communications";
export function renderTeamRequirementReminder(
  name: string,
  missing: string[],
  corrections = false,
) {
  return renderBrandedEmail({
    title: "Your TEDxAmman team file — next steps",
    bodyHtml: `<p>Dear ${escapeHtml(name)},</p><p>Thank you for joining the TEDxAmman team. Our records show the following items still need attention:</p><ul>${missing.map((key) => `<li>${escapeHtml(TEAM_REQUIREMENT_LABELS[key] || key)}</li>`).join("")}</ul>
<p>${corrections ? "Please follow the correction instructions and private replacement invitation already sent to you. Use that same invitation code; this reminder does not replace it." : "For a missing TED.com profile, reply with your public profile link. For documents, contact the team to arrange the secure upload or replacement invitation."}</p><p>Please do not email identity documents or signed private files. If you have already submitted an update, reply so the team can reconcile your record.</p><p>Thank you,<br>TEDxAmman Management</p>${eventDetailsEmail(true)}`,
    cta: {
      label: "Contact the onboarding team",
      url: "mailto:management@tedxamman.org",
    },
  });
}
export function renderTeamAnnouncement(
  subject: string,
  message: string,
  name: string,
) {
  return renderAnnouncementEmail(
    subject,
    `${message}\n\nTEDxAmman Management`,
    { greeting: `Dear ${name},`, organizerAudience: true },
  );
}
