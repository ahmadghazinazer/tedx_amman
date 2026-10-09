import {monitoredService} from '../shared/service-health';
import type { Config } from "@netlify/functions";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import {
  teamCommunicationReport,
  queueTeamCampaign,
} from "../shared/team-communications";
import { applyOnboarding, onboardingReport } from "../shared/team-onboarding";
import { onboardingAge, reminderBlock } from "../../src/utils/team-onboarding";
import {
  matchesTeamAudience,
  teamReminderBlock,
  type TeamAudience,
} from "../../src/utils/team-communications";
import { verifyRuntimeSmtp } from "../shared/smtp-runtime";
export interface ReminderRule {
  id: string;
  name: string;
  audience: TeamAudience;
  enabled: boolean;
  minimum_age_days: number;
  daily_limit: number;
  max_reminders: number;
  created_by: string;
  lease_token: string;
}
export async function runReminderRule(db: SupabaseClient, rule: ReminderRule) {
  const { data: daily, error: dailyError } = await db.rpc(
    "team_reminder_daily_count",
    { p_rule: rule.id },
  );
  if (dailyError) throw new Error("Unable to verify daily reminder limit.");
  let remaining = Math.max(0, rule.daily_limit - Number(daily));
  let queued = 0;
  if (!remaining) return { queued, limited: true };
  if (rule.audience === "unregistered") {
    const candidates = (await onboardingReport(db, rule.created_by))
      .filter(
        (c) =>
          !reminderBlock(c) &&
          onboardingAge(c) >= rule.minimum_age_days &&
          (c.reminder_count || 0) < rule.max_reminders,
      )
      .slice(0, remaining);
    if (candidates.length) {
      const result = await applyOnboarding(db, {
        adminId: rule.created_by,
        requestKey: randomUUID(),
        action: "remind",
        sendEmail: true,
        ruleId: rule.id,
        decisions: candidates.map((c) => ({
          candidateId: c.id,
          name: c.name,
          email: c.email,
          status: "approved",
          notes: "",
          expectedStatus: "approved",
        })),
      });
      queued = result.emailQueued;
      remaining -= result.emailQueued;
    }
  } else {
    const contacts = (await teamCommunicationReport(db, rule.created_by))
      .filter(
        (c) =>
          matchesTeamAudience(c, rule.audience) &&
          !teamReminderBlock(c) &&
          c.reminderCount < rule.max_reminders &&
          Date.now() -
            Date.parse(
              c.submittedAt || c.decidedAt || new Date().toISOString(),
            ) >=
            rule.minimum_age_days * 86400000,
      )
      .slice(0, remaining);
    if (contacts.length) {
      const result = await queueTeamCampaign(db, {
        adminId: rule.created_by,
        requestKey: randomUUID(),
        audience: rule.audience,
        mode: "reminder",
        subject: "Your TEDxAmman team file — next steps",
        message: "",
        contacts,
        ruleId: rule.id,
      });
      queued = result.count;
      remaining -= result.count;
    }
  }
  return { queued, limited: remaining === 0 };
}
export default async () => {
  if (
    process.env.TEAM_REMINDERS_ENABLED !== "true" ||
    process.env.EMAIL_JOBS_ENABLED !== "true"
  )
    return;
  const deadline = Date.now() + 25_000;
  const db = createClient(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "",
    process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    {
      db: { retry: false },
      global: {
        fetch: (url, init) =>
          fetch(url, {
            ...init,
            signal: init?.signal ? AbortSignal.any([init.signal,AbortSignal.timeout(Math.max(1,Math.min(5000,deadline-Date.now())))]) : AbortSignal.timeout(Math.max(1,Math.min(5000,deadline-Date.now()))),
          }),
      },
    },
  );
  await monitoredService(db,'team-reminders',async()=>{
  let processed=0;let failedRule=false;
  await verifyRuntimeSmtp();
  const { data, error } = await db.rpc("claim_team_reminder_rules");
  if (error)
    throw new Error(
      "Reminder rules unavailable. Apply phase 34 before enabling automation.",
    );
  for (const rule of (data || []) as ReminderRule[]) {
    let result: Record<string, unknown>;
    if (Date.now() > deadline - 5000) {
      result = { status: "deferred", queued: 0, at: new Date().toISOString() };
    } else
      try {
        result = {
          ...(await runReminderRule(db, rule)),
          status: "completed",
          at: new Date().toISOString(),
        };
      } catch {
        result = {
          status: "failed",
          error:
            "Reminder preparation failed. Check configuration and review the delivery queue before retrying.",
          at: new Date().toISOString(),
        };
      }
    processed+=Number(result.queued || 0);if(result.status==='failed')failedRule=true;
    const finished = await db.rpc("finish_team_reminder_rule", {
      p_id: rule.id,
      p_lease: rule.lease_token,
      p_result: result,
    });
    if (finished.error || finished.data !== true)
      throw new Error("Reminder run requires reconciliation.");
  }
  if(failedRule)throw new Error('One or more reminder rules require review.');
  return processed;
  });
};
export const config: Config = { schedule: "0 * * * *" };
