export const TEAM_AUDIENCES = {
  all: "All accepted team members",
  verified: "Verified team members",
  unregistered: "Registration not submitted",
  incomplete: "Any missing requirement",
  ted_profile: "TED.com profile missing",
  formalPhoto: "Formal photo missing",
  cvResume: "CV missing",
  signedNdaEnglish: "English NDA missing or rejected",
  signedNdaArabic: "Arabic NDA missing or rejected",
  corrections: "Corrections requested",
} as const;
export type TeamAudience = keyof typeof TEAM_AUDIENCES;
export interface TeamContact {
  email: string;
  name: string;
  registrationId: string | null;
  candidateId: string | null;
  missing: string[];
  reviewStatus: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  ready: boolean;
  lastReminderAt: string | null;
  reminderStatus: string | null;
  reminderCount: number;
}
export function matchesTeamAudience(
  person: TeamContact,
  audience: TeamAudience,
) {
  if (audience === "all") return true;
  if (audience === "verified") return person.ready;
  if (audience === "unregistered")
    return !person.registrationId && Boolean(person.candidateId);
  if (audience === "incomplete") return person.missing.length > 0;
  if (audience === "corrections") return person.reviewStatus === "needs_update";
  return person.missing.includes(audience);
}
export function teamReminderBlock(person: TeamContact, now = Date.now()) {
  if (!person.registrationId)
    return "Use Team Onboarding to send the original registration code";
  if (!person.missing.length && person.reviewStatus !== "needs_update")
    return "No outstanding requirement";
  if (["QUEUED", "SENDING", "REVIEW"].includes(person.reminderStatus || ""))
    return "A reminder is pending or needs delivery review";
  if (
    person.lastReminderAt &&
    now - Date.parse(person.lastReminderAt) < 48 * 3600 * 1000
  )
    return "Wait 48 hours between reminders";
  return null;
}
export const TEAM_REQUIREMENT_LABELS: Record<string, string> = {
  registration: "Organizer registration",
  ted_profile: "TED.com profile",
  formalPhoto: "Formal photo",
  cvResume: "CV / résumé",
  signedNdaEnglish: "English NDA",
  signedNdaArabic: "Arabic NDA",
  corrections: "Requested corrections",
};
export const ANNOUNCEMENT_TEMPLATES = [
  {
    label: "Conference announcement",
    subject: "TEDxAmman 2027 — Beyond Why",
    message:
      "Dear TEDxAmman team,\n\nWe spent 2025 asking why. In 2027, we explore what we do with the answer. Our three pillars are Beyond YPS, Beyond Intelligence and Beyond Self.\n\nThe planned date is 10 July 2027 in Amman, Jordan, with 4,000+ people expected. Date, venues, programme, speakers and performers remain subject to confirmation.\n\nThank you for helping turn curiosity into action.",
  },
  {
    label: "Team briefing",
    subject: "TEDxAmman team briefing — please review",
    message:
      "Dear team,\n\nPlease review the following briefing:\n\n[Add the confirmed meeting date, time, agenda and link.]\n\n[Add the responsible lead and any action deadline.]\n\nThank you,\nTEDxAmman Management",
  },
  {
    label: "Operational update",
    subject: "TEDxAmman team — operational update",
    message:
      "Dear team,\n\n[Describe the update and who it affects.]\n\nAction required: [Explain the action.]\nDeadline: [Add the deadline in Amman time.]\nQuestions: [Add the responsible lead.]\n\nThank you,\nTEDxAmman Management",
  },
];
