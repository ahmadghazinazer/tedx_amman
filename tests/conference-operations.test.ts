import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import {
  canAccessAdminRoute,
  canAccessAdminApi,
  adminLandingPage,
  rolePages,
} from "../src/utils/admin-permissions";
import {
  matchesTeamAudience,
  teamReminderBlock,
  type TeamContact,
} from "../src/utils/team-communications";
import {
  campaignFingerprint,
  campaignSelection,
} from "../netlify/shared/team-communications";
import { EVENT_2027_TEXT } from "../src/content/event2027";
import { KNOWLEDGE_BASE } from "../netlify/shared/ai-knowledge";
import { prepareEmailPresentation } from "../netlify/shared/email-presentation";
import {
  renderTeamRequirementReminder,
  renderTeamAnnouncement,
} from "../netlify/shared/team-communication-emails";
import jwt from "jsonwebtoken";
import { createClient } from "@supabase/supabase-js";
import { verifyAdminRequest } from "../netlify/shared/admin-security";
import { downloadExcel } from "../src/utils/excel-export";

async function fixture() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE TABLE admin_users(id uuid PRIMARY KEY,username text UNIQUE,display_name text,email text,recovery_email text,password_hash text,role text,status text,must_change_password boolean,session_version integer DEFAULT 1,created_by_admin_id uuid,updated_at timestamptz DEFAULT now(),password_changed_at timestamptz);
 CREATE TABLE audit_logs(admin_id uuid,action text,entity_type text,entity_id text,new_value_json jsonb,reason text);
 CREATE TABLE organizer_registrations(id uuid PRIMARY KEY,email text,first_name text,last_name text,review_status text,submitted_at timestamptz DEFAULT now()-interval '5 days',updated_at timestamptz DEFAULT now(),documents jsonb DEFAULT '{}',ted_profile_url text,nda_english_status text,nda_arabic_status text,review_notes text,reviewed_at timestamptz,reviewed_by_admin_id uuid,correction_token_id uuid);
 CREATE TABLE interview_candidates(id uuid PRIMARY KEY,email text,name text,decision_status text,decided_at timestamptz DEFAULT now()-interval '5 days');`);
  await db.exec(readFileSync("setup_db_phase18_email_jobs.sql", "utf8"));
  await db.exec(
    "ALTER TABLE email_delivery_jobs ADD COLUMN context jsonb DEFAULT '{}';ALTER TABLE email_delivery_jobs ADD COLUMN payload jsonb;",
  );
  await db.exec(
    readFileSync("setup_db_phase34_conference_operations.sql", "utf8"),
  );
  // Account governance uses the current additive route catalogue.
  const operationsMigration=readFileSync('setup_db_phase37_admin_operations.sql','utf8');
  await db.exec(operationsMigration.slice(operationsMigration.indexOf('CREATE OR REPLACE FUNCTION public.admin_role_pages'),operationsMigration.indexOf('CREATE FUNCTION public.admin_has_page')));
  const admin = randomUUID(),
    manager = randomUUID(),
    registration = randomUUID(),
    candidate = randomUUID();
  await db.query(
    "INSERT INTO admin_users(id,username,role,status) VALUES($1,'ahmadnazertedxamman','Super Admin','active'),($2,'local.communications','Communications Lead','active')",
    [admin, manager],
  );
  await db.query(
    "INSERT INTO organizer_registrations(id,email,first_name,last_name,review_status,nda_english_status,nda_arabic_status) VALUES($1,'member@example.test','Synthetic','Member','submitted','pending','pending')",
    [registration],
  );
  await db.query(
    "INSERT INTO interview_candidates(id,email,name,decision_status) VALUES($1,'waiting@example.test','Synthetic Waiting','approved')",
    [candidate],
  );
  const report = async (actor = admin) =>
    (
      await db.query<{ r: TeamContact[] }>(
        "SELECT admin_team_communication_report($1) AS r",
        [actor],
      )
    ).rows[0].r;
  const queue = async (
    mode = "reminder",
    request = randomUUID(),
    actor = admin,
    rule: string | null = null,
  ) =>
    (
      await db.query<{
        r: { batchId: string; count: number; replayed: boolean };
      }>(
        "SELECT admin_queue_team_communication($1,$2,$3,$4,$5,$6,$7,NULL,$8,$9) AS r",
        [
          actor,
          request,
          "stable-fingerprint",
          randomUUID(),
          "Local team message",
          mode === "reminder" ? "incomplete" : "all",
          mode,
          JSON.stringify([
            {
              id: randomUUID(),
              recipient: "member@example.test",
              payload: { ciphertext: "local encrypted placeholder" },
            },
          ]),
          rule,
        ],
      )
    ).rows[0].r;
  return { db, admin, manager, registration, candidate, report, queue };
}
async function failAudit(db: PGlite) {
  await db.exec(
    "CREATE FUNCTION reject_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit failed';END $$;CREATE TRIGGER reject_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION reject_audit();",
  );
}
const count = async (db: PGlite, table: string) =>
  Number(
    (
      await db.query<{ n: number }>(
        `SELECT count(*)::integer AS n FROM ${table}`,
      )
    ).rows[0].n,
  );

test("page access is a role ceiling plus explicit assignment, with a safe landing page", () => {
  assert.equal(
    canAccessAdminRoute("Communications Lead", "/admin/team-communications", [
      "/admin/team-communications",
    ]),
    true,
  );
  assert.equal(
    canAccessAdminRoute("Communications Lead", "/admin/broadcast", [
      "/admin/team-communications",
    ]),
    false,
  );
  assert.equal(
    canAccessAdminRoute("Communications Lead", "/admin/admin-users", [
      "/admin/admin-users",
    ]),
    false,
  );
  assert.equal(
    canAccessAdminRoute("Super Admin", "/admin/admin-users", []),
    true,
  );
  assert.equal(
    canAccessAdminApi("Ticketing Manager", "GET", "registrations", [
      "/admin/promo-codes",
    ]),
    false,
  );
  assert.equal(
    canAccessAdminApi("Ticketing Manager", "POST", "payment-status", [
      "/admin/unpaid",
    ]),
    true,
  );
  assert.equal(
    adminLandingPage("Communications Lead", ["/admin/team-communications"]),
    "/admin/team-communications",
  );
  assert.equal(adminLandingPage("Communications Lead", []), undefined);
});
test("team report identifies missing fields, unregistered candidates and deduplicates people; private file contents are not exposed", async () => {
  const f = await fixture();
  try {
    const rows = await f.report(f.manager);
    assert.equal(rows.length, 2);
    const r = rows.find((c) => c.registrationId)!;
    assert.deepEqual(r.missing, [
      "ted_profile",
      "formalPhoto",
      "cvResume",
      "signedNdaEnglish",
      "signedNdaArabic",
    ]);
    assert.equal(matchesTeamAudience(r, "ted_profile"), true);
    assert.equal(
      teamReminderBlock(rows.find((c) => !c.registrationId)!),
      "Use Team Onboarding to send the original registration code",
    );
    assert.doesNotMatch(
      JSON.stringify(rows),
      /documents|path|date_of_birth|token_hash|ciphertext/,
    );
    await f.db.query(
      "INSERT INTO interview_candidates(id,email,name,decision_status) VALUES($1,'member@example.test','Same person','approved')",
      [randomUUID()],
    );
    assert.equal((await f.report()).length, 2);
    await f.db.query(
      "UPDATE admin_users SET page_access=ARRAY['/admin/broadcast'] WHERE id=$1",
      [f.manager],
    );
    await assert.rejects(f.report(f.manager));
    for (const role of ["anon", "authenticated"]) {
      await f.db.exec(`SET ROLE ${role}`);
      await assert.rejects(f.report());
      await f.db.exec("RESET ROLE");
    }
  } finally {
    await f.db.close();
  }
});
test("targeted reminders queue once, retain receipts, enforce cooldown and roll back when required audit fails", async () => {
  const f = await fixture();
  try {
    await failAudit(f.db);
    await assert.rejects(f.queue());
    assert.equal(await count(f.db, "email_delivery_batches"), 0);
    assert.equal(await count(f.db, "team_communication_contacts"), 0);
    await f.db.exec("DROP TRIGGER reject_audit ON audit_logs;");
    const key = randomUUID();
    const first = await f.queue("reminder", key);
    assert.equal(first.count, 1);
    assert.equal((await f.queue("reminder", key)).replayed, true);
    assert.equal((await f.queue()).count, 0);
    assert.equal(await count(f.db, "email_delivery_jobs"), 1);
    const job = (
      await f.db.query<{ id: string }>("SELECT id FROM email_delivery_jobs")
    ).rows[0].id;
    const eligible = async () =>
      (
        await f.db.query<{ r: boolean }>(
          "SELECT team_communication_eligible($1) AS r",
          [job],
        )
      ).rows[0].r;
    assert.equal(await eligible(), true);
    await f.db.exec(
      'UPDATE organizer_registrations SET documents=\'{"formalPhoto":{"path":"private/photo"},"cvResume":{"path":"private/cv"},"signedNdaEnglish":{"path":"private/en"},"signedNdaArabic":{"path":"private/ar"}}\',ted_profile_url=\'https://www.ted.com/profiles/1\'',
    );
    assert.equal(await eligible(), false);
  } finally {
    await f.db.close();
  }
});
test("announcements recheck membership and account access before delivery; replay cannot change draft ownership", async () => {
  const f = await fixture();
  try {
    const key = randomUUID();
    await f.queue("announcement", key, f.manager);
    const job = (
      await f.db.query<{ id: string }>("SELECT id FROM email_delivery_jobs")
    ).rows[0].id;
    const eligible = async () =>
      (
        await f.db.query<{ r: boolean }>(
          "SELECT team_communication_eligible($1) AS r",
          [job],
        )
      ).rows[0].r;
    assert.equal(await eligible(), true);
    await assert.rejects(f.queue("announcement", key, f.admin));
    await f.db.exec(
      "UPDATE organizer_registrations SET review_status='archived'",
    );
    assert.equal(await eligible(), false);
    await f.db.exec(
      "UPDATE organizer_registrations SET review_status='submitted';UPDATE admin_users SET status='inactive' WHERE role='Communications Lead'",
    );
    assert.equal(await eligible(), false);
  } finally {
    await f.db.close();
  }
});
test("reminder rules have audited optimistic edits, daily and lifetime limits, and pausing skips queued reminders", async () => {
  const f = await fixture();
  try {
    const id = randomUUID();
    const save = async (previous: string | null, enabled: boolean) =>
      (
        await f.db.query<{ r: { updated_at: string } }>(
          "SELECT admin_save_team_reminder_rule($1,$2,$3,$4) AS r",
          [
            f.admin,
            id,
            previous,
            JSON.stringify({
              name: "Local missing profile",
              audience: "incomplete",
              enabled,
              minimumAgeDays: 2,
              dailyLimit: 1,
              maxReminders: 1,
            }),
          ],
        )
      ).rows[0].r;
    let rule = await save(null, true);
    await assert.rejects(save(null, false));
    const first = await f.queue("reminder", randomUUID(), f.admin, id);
    assert.equal(first.count, 1);
    assert.equal(
      (
        await f.db.query<{ n: number }>(
          "SELECT team_reminder_daily_count($1) AS n",
          [id],
        )
      ).rows[0].n,
      1,
    );
    const job = (
      await f.db.query<{ id: string }>("SELECT id FROM email_delivery_jobs")
    ).rows[0].id;
    assert.equal(
      (
        await f.db.query<{ r: boolean }>(
          "SELECT team_communication_eligible($1) AS r",
          [job],
        )
      ).rows[0].r,
      true,
    );
    rule = await save(rule.updated_at, false);
    assert.equal(
      (
        await f.db.query<{ r: boolean }>(
          "SELECT team_communication_eligible($1) AS r",
          [job],
        )
      ).rows[0].r,
      false,
    );
    await f.db.exec(
      "UPDATE team_communication_contacts SET last_reminder_at=now()-interval '3 days';UPDATE email_delivery_jobs SET status='SENT';",
    );
    await save(rule.updated_at, true);
    assert.equal(
      (await f.queue("reminder", randomUUID(), f.admin, id)).count,
      0,
    );
    const hour = (
      await f.db.query<{ h: number }>(
        "SELECT extract(hour FROM now() AT TIME ZONE 'Asia/Amman')::integer AS h",
      )
    ).rows[0].h;
    const claimed = (
      await f.db.query("SELECT * FROM claim_team_reminder_rules()")
    ).rows;
    assert.equal(claimed.length, hour >= 9 && hour < 20 ? 1 : 0);
    assert.equal(
      (await f.db.query("SELECT * FROM claim_team_reminder_rules()")).rows
        .length,
      0,
    );
  } finally {
    await f.db.close();
  }
});
test("account creation and access changes commit with audits; protected admins, stale edits and cross-role grants are blocked", async () => {
  const f = await fixture();
  try {
    const target = randomUUID(),
      key = randomUUID();
    const create = () =>
      f.db.query("SELECT admin_manage_account($1,$2,$3,$4,$5,0,$6)", [
        f.admin,
        key,
        "create-user",
        target,
        "create",
        JSON.stringify({
          username: "local.operator",
          displayName: "Local Operator",
          email: "operator@example.test",
          passwordHash: "local-hash",
          role: "Ticketing Manager",
          pages: ["/admin/interview-slots"],
        }),
      ]);
    await failAudit(f.db);
    await assert.rejects(create());
    assert.equal(await count(f.db, "admin_account_requests"), 0);
    await f.db.exec("DROP TRIGGER reject_audit ON audit_logs;");
    await create();
    await create();
    assert.equal(await count(f.db, "admin_account_requests"), 1);
    const access = (previous: number, pages: string[]) =>
      f.db.query("SELECT admin_manage_account($1,$2,$3,$4,$5,$6,$7)", [
        f.admin,
        randomUUID(),
        randomUUID(),
        target,
        "set_access",
        previous,
        JSON.stringify({ role: "Ticketing Manager", pages }),
      ]);
    await assert.rejects(access(1, ["/admin/admin-users"]));
    await access(1, ["/admin/team-onboarding"]);
    await assert.rejects(access(1, ["/admin"]));
    const u = (
      await f.db.query<{ session_version: number; page_access: string[] }>(
        "SELECT session_version,page_access FROM admin_users WHERE id=$1",
        [target],
      )
    ).rows[0];
    assert.equal(u.session_version, 2);
    assert.deepEqual(u.page_access, ["/admin/team-onboarding"]);
    await assert.rejects(
      f.db.query("SELECT admin_manage_account($1,$2,$3,$4,$5,1,$6)", [
        f.admin,
        randomUUID(),
        "protected",
        f.admin,
        "set_status",
        JSON.stringify({ status: "inactive" }),
      ]),
    );
    for (const role of [
      "Ticketing Manager",
      "Content Manager",
      "Communications Lead",
      "Read-only Viewer",
      "Check-in Scanner",
    ])
      assert.deepEqual(
        (
          await f.db.query<{ pages: string[] }>(
            "SELECT admin_role_pages($1) AS pages",
            [role],
          )
        ).rows[0].pages.sort(),
        rolePages(role).sort(),
      );
  } finally {
    await f.db.close();
  }
});
test("normal organizer reviews reject missing files and concurrent edits; audit failure rolls back verified status", async () => {
  const f = await fixture();
  try {
    const previous = (
      await f.db.query<{ updated_at: string }>(
        "SELECT updated_at FROM organizer_registrations",
      )
    ).rows[0].updated_at;
    const review = () =>
      f.db.query("SELECT admin_review_organizer_file($1,$2,$3,$4,$5,$6,$7)", [
        f.admin,
        f.registration,
        previous,
        "verified",
        "verified",
        "verified",
        "Reviewed locally",
      ]);
    await assert.rejects(review());
    await f.db.exec(
      'UPDATE organizer_registrations SET documents=\'{"formalPhoto":{"path":"a"},"cvResume":{"path":"b"},"signedNdaEnglish":{"path":"c"},"signedNdaArabic":{"path":"d"}}\'',
    );
    await failAudit(f.db);
    await assert.rejects(review());
    assert.equal(
      (
        await f.db.query<{ review_status: string }>(
          "SELECT review_status FROM organizer_registrations",
        )
      ).rows[0].review_status,
      "submitted",
    );
    await f.db.exec("DROP TRIGGER reject_audit ON audit_logs;");
    await review();
    await assert.rejects(review());
  } finally {
    await f.db.close();
  }
});
test("email and AI facts use the approved planned event information; reminders never invent access codes or request private files by email", () => {
  assert.match(KNOWLEDGE_BASE, /Beyond Why/);
  assert.match(KNOWLEDGE_BASE, /10 July 2027/);
  assert.doesNotMatch(KNOWLEDGE_BASE, /PRE-REVEAL|embargoed/);
  for (const term of [
    "Roman Theatre",
    "Hashemite Square",
    "Odeon Theatre",
    "The Afters",
    "subject to confirmation",
    "official publication process",
  ])
    assert.ok(EVENT_2027_TEXT.includes(term));
  const email = prepareEmailPresentation(
    "<html><body>Hello</body></html>",
    "Local notification",
  );
  assert.match(email.html, /BEYOND YPS/);
  assert.match(email.text, /10 July 2027/);
  assert.match(email.html, /Planned date/);
  const reminder = renderTeamRequirementReminder(
    "<Unsafe>",
    ["ted_profile", "signedNdaEnglish"],
    true,
  );
  assert.match(reminder, /&lt;Unsafe&gt;/);
  assert.match(reminder, /same invitation code/);
  assert.match(reminder, /do not email identity documents/i);
  assert.doesNotMatch(reminder, /XXXX|token=/);
  const announcement = renderTeamAnnouncement(
    "Local announcement",
    "<script>literal</script>",
    "Synthetic",
  );
  assert.doesNotMatch(announcement, /<script>/);
  assert.match(announcement, /&lt;script&gt;/);
  assert.match(announcement, /Beyond Why/);
  const person = {
    email: "a@example.test",
    name: "Synthetic",
    registrationId: "1",
    candidateId: null,
    missing: ["ted_profile"],
    reviewStatus: "submitted",
    submittedAt: null,
    decidedAt: null,
    ready: false,
    lastReminderAt: null,
    reminderStatus: null,
    reminderCount: 0,
  } satisfies TeamContact;
  assert.equal(
    campaignSelection([person], [person.email], "ted_profile", "reminder")
      .length,
    1,
  );
  assert.throws(() =>
    campaignSelection([person], [person.email], "verified", "announcement"),
  );
  assert.equal(
    campaignFingerprint({
      audience: "all",
      mode: "announcement",
      subject: "s",
      message: "m",
      emails: ["b", "a"],
    }),
    campaignFingerprint({
      audience: "all",
      mode: "announcement",
      subject: "s",
      message: "m",
      scheduledAt: "",
      emails: ["a", "b"],
    }),
  );
});

test("server authorization reads assigned pages afresh and revokes stale sessions before exposing another page", async () => {
  const originalFetch = globalThis.fetch,
    previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "local-page-grants-test-only";
  const id = randomUUID(),
    role = "Communications Lead";
  let pages: string[] | null = ["/admin/team-communications"];
  let version = 1;
  const db = createClient(
    "https://page-access-fixture.supabase.co",
    "fixture-only",
  );
  globalThis.fetch = (async (input) => {
    assert.match(String(input), /\/admin_users\?/);
    return Response.json({
      id,
      username: "local.communications",
      role,
      status: "active",
      session_version: version,
      totp_enabled: true,
      page_access: pages,
    });
  }) as typeof fetch;
  const authorization = `Bearer ${jwt.sign({ id, username: "local.communications", role, sessionVersion: 1, pageAccess: ["/admin/broadcast"] }, process.env.JWT_SECRET, { issuer: "TEDxAmman-admin", audience: "TEDxAmman-admin-panel", expiresIn: "5m" })}`;
  try {
    assert.deepEqual(
      (
        await verifyAdminRequest(authorization, db, [role], {
          pages: ["/admin/team-communications"],
        })
      ).pageAccess,
      pages,
    );
    await assert.rejects(
      verifyAdminRequest(authorization, db, [role], {
        pages: ["/admin/broadcast"],
      }),
      /Forbidden|assigned/i,
    );
    pages = [];
    await assert.rejects(
      verifyAdminRequest(authorization, db, [role], {
        pages: ["/admin/team-communications"],
      }),
      /Forbidden|assigned/i,
    );
    pages = null;
    await verifyAdminRequest(authorization, db, [role], {
      pages: ["/admin/broadcast"],
    });
    version = 2;
    await assert.rejects(
      verifyAdminRequest(authorization, db, [role], {
        pages: ["/admin/broadcast"],
      }),
      /Session expired/,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test("filtered Excel exports produce styled, frozen, literal cells and a usable workbook", async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalCreate = URL.createObjectURL,
    originalRevoke = URL.revokeObjectURL;
  let output: Blob | undefined,
    filename = "",
    clicked = false;
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => ({
        set href(_value: string) {},
        set download(value: string) {
          filename = value;
        },
        click: () => {
          clicked = true;
        },
      }),
    },
  });
  URL.createObjectURL = (blob: Blob | MediaSource) => {
    assert.ok(blob instanceof Blob);
    output = blob;
    return "blob:local-workbook-test";
  };
  URL.revokeObjectURL = () => {};
  try {
    await downloadExcel(
      "Local-team.xlsx",
      ["Name", "Email", "Outstanding requirements"],
      [
        [
          '=HYPERLINK("https://example.test")',
          "member@example.test",
          "English NDA",
        ],
      ],
    );
    assert.equal(clicked, true);
    assert.equal(filename, "Local-team.xlsx");
    assert.ok(output);
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(await output.arrayBuffer()));
    const sheet = workbook.worksheets[0];
    assert.equal(sheet.rowCount, 2);
    assert.equal(sheet.getCell("A2").type, ExcelJS.ValueType.String);
    assert.equal(
      sheet.getCell("A2").value,
      '=HYPERLINK("https://example.test")',
    );
    assert.equal(sheet.getCell("B2").value, "member@example.test");
    assert.equal(sheet.views[0].state, "frozen");
    assert.equal(sheet.getRow(1).font?.bold, true);
    assert.ok(sheet.autoFilter);
  } finally {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});

test("Excel recipient selection is audited before export; filled requirements invalidate stale reminder payloads", async () => {
  const f = await fixture();
  try {
    const exported = await f.db.query<{ r: TeamContact[] }>(
      "SELECT admin_export_team_communication($1,$2,$3,NULL) AS r",
      [f.manager, "unregistered", "Waiting"],
    );
    assert.equal(exported.rows[0].r.length, 1);
    assert.equal(await count(f.db, "audit_logs"), 1);
    await failAudit(f.db);
    await assert.rejects(
      f.db.query("SELECT admin_export_team_communication($1,$2,$3,NULL)", [
        f.manager,
        "all",
        "",
      ]),
    );
    await f.db.exec("DROP TRIGGER reject_audit ON audit_logs;");
    await f.queue();
    const job = (
      await f.db.query<{ id: string }>("SELECT id FROM email_delivery_jobs")
    ).rows[0].id;
    await f.db.exec(
      "UPDATE organizer_registrations SET ted_profile_url='https://ted.com/profiles/local';",
    );
    assert.equal(
      (
        await f.db.query<{ ok: boolean }>(
          "SELECT team_communication_eligible($1) AS ok",
          [job],
        )
      ).rows[0].ok,
      false,
    );
  } finally {
    await f.db.close();
  }
});
