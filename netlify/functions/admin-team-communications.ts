import type { Handler } from "@netlify/functions";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import {
  verifyAdminRequest,
  AdminAuthorizationError,
  getCorsHeaders,
} from "../shared/admin-security";
import { parsePublicBody, PublicRequestError } from "../shared/public-request";
import {
  teamCommunicationReport,
  campaignFingerprint,
  campaignSelection,
  queueTeamCampaign,
} from "../shared/team-communications";
import {
  TEAM_AUDIENCES,
  type TeamAudience,
} from "../../src/utils/team-communications";
import {
  renderTeamAnnouncement,
  renderTeamRequirementReminder,
} from "../shared/team-communication-emails";
import { verifyRuntimeSmtp } from "../shared/smtp-runtime";
const db = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
);
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export const handler: Handler = async (event) => {
  const headers = getCorsHeaders(event, "GET, POST, OPTIONS");
  const json = (statusCode: number, data: unknown) => ({
    statusCode,
    headers,
    body: JSON.stringify(data),
  });
  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (!["GET", "POST"].includes(event.httpMethod))
    return json(405, { error: "Method not allowed" });
  try {
    const admin = await verifyAdminRequest(
      event.headers.authorization || event.headers.Authorization,
      db,
      ["Super Admin", "Communications Lead"],
      { pages: ["/admin/team-communications"] },
    );
    if (event.httpMethod === "GET") {
      const contacts = await teamCommunicationReport(db, admin.id);
      const rules =
        admin.role === "Super Admin"
          ? await db.from("team_reminder_rules").select("*").order("name")
          : { data: [], error: null };
      if (rules.error) throw new Error("Unable to load reminder rules.");
      return json(200, {
        contacts,
        rules: rules.data,
        queueEnabled: process.env.EMAIL_JOBS_ENABLED === "true",
        automationEnabled: process.env.TEAM_REMINDERS_ENABLED === "true",
      });
    }
    const body = parsePublicBody(event);
    const action = String(body.action || "");
    if (action === "export") {
      const audience = String(body.audience || ""),
        query = String(body.query || "");
      if (
        !Object.hasOwn(TEAM_AUDIENCES, audience) ||
        query.length > 200 ||
        (body.emails !== undefined &&
          (!Array.isArray(body.emails) ||
            body.emails.length > 500 ||
            body.emails.some((e) => typeof e !== "string")))
      )
        return json(400, { error: "Invalid export filters." });
      const { data, error } = await db.rpc("admin_export_team_communication", {
        p_admin: admin.id,
        p_audience: audience,
        p_query: query,
        p_emails: body.emails || null,
      });
      if (error)
        throw new Error(
          "Export was not authorized or audited. Refresh and retry.",
        );
      return json(200, { contacts: data });
    }
    if (action === "save-rule") {
      if (admin.role !== "Super Admin")
        return json(403, {
          error: "Only Super Admin can configure automated reminders.",
        });
      const audience = String(body.audience),
        name = String(body.name || "").trim(),
        id = String(body.id || randomUUID());
      if (
        !uuid.test(id) ||
        !name ||
        name.length > 100 ||
        !Object.keys(TEAM_AUDIENCES)
          .filter((a) => !["all", "verified"].includes(a))
          .includes(audience)
      )
        return json(400, { error: "Invalid reminder rule." });
      const minimumAgeDays = Number(body.minimumAgeDays),
        dailyLimit = Number(body.dailyLimit),
        maxReminders = Number(body.maxReminders);
      if (
        !Number.isInteger(minimumAgeDays) ||
        minimumAgeDays < 2 ||
        minimumAgeDays > 30 ||
        !Number.isInteger(dailyLimit) ||
        dailyLimit < 1 ||
        dailyLimit > 50 ||
        !Number.isInteger(maxReminders) ||
        maxReminders < 1 ||
        maxReminders > 5 ||
        typeof body.enabled !== "boolean"
      )
        return json(400, { error: "Choose valid reminder limits." });
      const { data, error } = await db.rpc("admin_save_team_reminder_rule", {
        p_admin: admin.id,
        p_id: id,
        p_previous: body.previousUpdatedAt || null,
        p_data: {
          name,
          audience,
          enabled: body.enabled,
          minimumAgeDays,
          dailyLimit,
          maxReminders,
        },
      });
      if (error)
        return json(409, {
          error: "Rule was not saved. Refresh to check concurrent changes.",
        });
      return json(200, { rule: data });
    }
    if (!["preview", "send"].includes(action))
      return json(400, { error: "Choose a communication action." });
    const audience = String(body.audience) as TeamAudience,
      mode = String(body.mode) as "announcement" | "reminder";
    if (
      !Object.hasOwn(TEAM_AUDIENCES, audience) ||
      !["announcement", "reminder"].includes(mode)
    )
      return json(400, { error: "Invalid team audience or message type." });
    const subject =
      mode === "reminder"
        ? "Your TEDxAmman team file — next steps"
        : String(body.subject || "").trim();
    const message =
      mode === "reminder" ? "" : String(body.message || "").trim();
    if (
      !subject ||
      subject.length > 180 ||
      /[\r\n\0]/.test(subject) ||
      (mode === "announcement" && (!message || message.length > 20000))
    )
      return json(400, {
        error: "A valid subject and announcement are required.",
      });
    if (mode === "announcement" && /\[[^\]]+\]/.test(message))
      return json(400, {
        error:
          "Replace the template placeholders before sending or previewing.",
      });
    const scheduledAt = String(body.scheduledAt || "");
    if (
      scheduledAt &&
      (!Number.isFinite(Date.parse(scheduledAt)) ||
        Date.parse(scheduledAt) < Date.now() ||
        Date.parse(scheduledAt) > Date.now() + 30 * 86400000)
    )
      return json(400, { error: "Choose a future time within 30 days." });
    if (action === "preview")
      return json(200, {
        subject,
        html:
          mode === "announcement"
            ? renderTeamAnnouncement(subject, message, "Team member")
            : renderTeamRequirementReminder(
                "Team member",
                [audience === "incomplete" ? "ted_profile" : audience],
                audience === "corrections",
              ),
      });
    const requestKey = String(body.requestKey || "");
    if (
      !uuid.test(requestKey) ||
      !Array.isArray(body.emails) ||
      !body.emails.length ||
      body.emails.length > 500
    )
      return json(400, {
        error: "Select 1–500 recipients and a valid request key.",
      });
    const emails = body.emails.map((e) => String(e).trim().toLowerCase());
    if (new Set(emails).size !== emails.length)
      return json(400, { error: "Duplicate recipients." });
    const fingerprint = campaignFingerprint({
      audience,
      mode,
      subject,
      message,
      scheduledAt,
      emails,
    });
    const receipt = await db
      .from("email_delivery_batches")
      .select("id,requested_by,fingerprint")
      .eq("request_key", requestKey)
      .maybeSingle();
    if (receipt.error) throw new Error("Unable to verify previous campaign.");
    if (receipt.data) {
      if (
        receipt.data.requested_by !== admin.id ||
        receipt.data.fingerprint !== fingerprint
      )
        return json(409, {
          error: "Request key belongs to a different draft.",
        });
      const { count, error } = await db
        .from("email_delivery_jobs")
        .select("id", { count: "exact", head: true })
        .eq("batch_id", receipt.data.id);
      if (error) throw new Error("Unable to read campaign receipt.");
      return json(200, { batchId: receipt.data.id, count, replayed: true });
    }
    if (process.env.EMAIL_JOBS_ENABLED !== "true")
      return json(503, {
        error: "The email queue is disabled. No messages were queued.",
      });
    const contacts = campaignSelection(
      await teamCommunicationReport(db, admin.id),
      emails,
      audience,
      mode,
    );
    await verifyRuntimeSmtp();
    const result = await queueTeamCampaign(db, {
      adminId: admin.id,
      requestKey,
      audience,
      mode,
      subject,
      message,
      scheduledAt,
      contacts,
    });
    return json(202, result);
  } catch (error) {
    if (
      error instanceof AdminAuthorizationError ||
      error instanceof PublicRequestError
    )
      return json(error.statusCode, { error: error.message });
    return json(503, {
      error:
        error instanceof Error
          ? error.message
          : "Team communication is unavailable.",
    });
  }
};
