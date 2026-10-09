import { randomUUID, createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { encryptEmailPayload } from "./email-jobs";
import {
  renderTeamAnnouncement,
  renderTeamRequirementReminder,
} from "./team-communication-emails";
import {
  type TeamContact,
  type TeamAudience,
  matchesTeamAudience,
  teamReminderBlock,
} from "../../src/utils/team-communications";
export async function teamCommunicationReport(
  db: SupabaseClient,
  adminId: string,
): Promise<TeamContact[]> {
  const { data, error } = await db.rpc("admin_team_communication_report", {
    p_admin: adminId,
  });
  if (error || !Array.isArray(data))
    throw new Error(
      "Team communication data is unavailable. Apply the prepared phase 34 migration.",
    );
  return data;
}
export function campaignFingerprint(input: {
  audience: TeamAudience;
  mode: string;
  subject: string;
  message: string;
  scheduledAt?: string;
  emails: string[];
}) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        audience: input.audience,
        mode: input.mode,
        subject: input.subject,
        message: input.message,
        scheduledAt: input.scheduledAt || "",
        emails: [...input.emails].sort(),
      }),
    )
    .digest("hex");
}
export async function queueTeamCampaign(
  db: SupabaseClient,
  input: {
    adminId: string;
    requestKey: string;
    audience: TeamAudience;
    mode: "announcement" | "reminder";
    subject: string;
    message: string;
    scheduledAt?: string;
    contacts: TeamContact[];
    ruleId?: string;
  },
) {
  const batchId = randomUUID();
  const jobs = input.contacts.map((person) => ({
    id: randomUUID(),
    recipient: person.email,
    payload: encryptEmailPayload(
      {
        subject: input.subject,
        html:
          input.mode === "reminder"
            ? renderTeamRequirementReminder(
                person.name,
                person.missing,
                person.reviewStatus === "needs_update",
              )
            : renderTeamAnnouncement(input.subject, input.message, person.name),
        audience: "TEAM_COMMUNICATION",
      },
      batchId,
    ),
  }));
  const fingerprint = campaignFingerprint({
    ...input,
    emails: input.contacts.map((c) => c.email),
  });
  const { data, error } = await db.rpc("admin_queue_team_communication", {
    p_admin: input.adminId,
    p_request: input.requestKey,
    p_fingerprint: fingerprint,
    p_batch: batchId,
    p_subject: input.subject,
    p_audience: input.audience,
    p_mode: input.mode,
    p_scheduled: input.scheduledAt || null,
    p_jobs: jobs,
    p_rule: input.ruleId || null,
  });
  if (error)
    throw new Error(
      "Campaign was not committed. Refresh to check recipient eligibility, delivery configuration and the phase 34 migration.",
    );
  return data as { batchId: string; count: number; replayed: boolean };
}
export function campaignSelection(
  rows: TeamContact[],
  emails: string[],
  audience: TeamAudience,
  mode: "announcement" | "reminder",
) {
  const selected = emails.map((email) => rows.find((p) => p.email === email));
  if (
    selected.some((person) => !person || !matchesTeamAudience(person, audience))
  )
    throw new Error("Recipient eligibility changed. Refresh before sending.");
  if (
    mode === "reminder" &&
    selected.some((person) => teamReminderBlock(person!))
  )
    throw new Error(
      "One or more recipients cannot receive a requirements reminder. Review the status, or use Team Onboarding for registration codes.",
    );
  return selected as TeamContact[];
}
