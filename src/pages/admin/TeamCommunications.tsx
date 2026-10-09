import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Download,
  Mail,
  RefreshCw,
  Search,
  Send,
  Eye,
  Clock3,
  X,
  BellRing,
} from "lucide-react";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useToast } from "../../components/Toast";
import { fetchNetlifyFunction } from "../../utils/api";
import { downloadExcel } from "../../utils/excel-export";
import {
  TEAM_AUDIENCES,
  TEAM_REQUIREMENT_LABELS,
  ANNOUNCEMENT_TEMPLATES,
  matchesTeamAudience,
  teamReminderBlock,
  type TeamAudience,
  type TeamContact,
} from "../../utils/team-communications";
import EmailDeliveryQueue from "../../components/admin/EmailDeliveryQueue";
type Rule = {
  id: string;
  name: string;
  audience: TeamAudience;
  enabled: boolean;
  minimum_age_days: number;
  daily_limit: number;
  max_reminders: number;
  updated_at: string;
  last_run_at: string | null;
  last_result: { queued?: number; status?: string; error?: string } | null;
};
type Report = {
  contacts: TeamContact[];
  rules: Rule[];
  queueEnabled: boolean;
  automationEnabled: boolean;
};
const panel = "rounded-2xl border border-white/10 bg-[#151515]";
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-semibold hover:bg-white/5 disabled:opacity-40";
const input =
  "min-h-11 rounded-xl border border-white/10 bg-zinc-950 px-3 text-sm outline-none focus:border-ted-red";
const emptyRule = {
  name: "",
  audience: "incomplete" as TeamAudience,
  enabled: false,
  minimumAgeDays: 2,
  dailyLimit: 20,
  maxReminders: 3,
};
export default function TeamCommunications() {
  const { token, user } = useAdminAuth();
  const { showToast } = useToast();
  const [report, setReport] = useState<Report | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"directory" | "compose" | "automation">(
      "directory",
    ),
    [audience, setAudience] = useState<TeamAudience>("all"),
    [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [page, setPage] = useState(1);
  const [mode, setMode] = useState<"announcement" | "reminder">("announcement"),
    [subject, setSubject] = useState(""),
    [message, setMessage] = useState(""),
    [scheduledAt, setScheduledAt] = useState("");
  const [preview, setPreview] = useState(""),
    [confirm, setConfirm] = useState(false),
    [rule, setRule] = useState(emptyRule),
    [editing, setEditing] = useState<Rule | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    sequence = useRef(0),
    operation = useRef<{ signature: string; key: string } | null>(null);
  const auth = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const request = useCallback(
    async (body?: unknown) => {
      const response = await fetchNetlifyFunction("admin-team-communications", {
        method: body ? "POST" : "GET",
        headers: { ...auth, "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to load team communications.");
      return data;
    },
    [auth],
  );
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const data = await request();
      if (current === sequence.current) {
        setReport(data);
        setSelected([]);
      }
    } catch (e) {
      if (current === sequence.current) {
        setReport(null);
        setError(e instanceof Error ? e.message : "Unable to load team");
      }
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [request]);
  useEffect(() => {
    const requests = sequence;
    void load();
    return () => {
      requests.current++;
    };
  }, [load]);
  useEffect(() => {
    setPage(1);
    setSelected([]);
  }, [audience, query]);
  useEffect(() => {
    if (preview || confirm) dialog.current?.showModal();
    else dialog.current?.close();
  }, [preview, confirm]);
  const ruleDraft = useRef<{ signature: string; id: string } | null>(null);
  const contacts = report?.contacts || [],
    filtered = contacts.filter(
      (p) =>
        matchesTeamAudience(p, audience) &&
        `${p.name} ${p.email}`.toLowerCase().includes(query.toLowerCase()),
    ),
    pages = Math.max(1, Math.ceil(filtered.length / 20)),
    visible = filtered.slice(
      (Math.min(page, pages) - 1) * 20,
      Math.min(page, pages) * 20,
    );
  const chosen = contacts.filter((p) => selected.includes(p.email));
  const toggle = (email: string) =>
    setSelected((previous) =>
      previous.includes(email)
        ? previous.filter((e) => e !== email)
        : previous.length < 500
          ? [...previous, email]
          : previous,
    );
  const draft = () => ({
    mode,
    audience,
    subject,
    message,
    scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : "",
  });
  const exportExcel = async () => {
    setBusy(true);
    try {
      const rows: TeamContact[] = (
        await request({
          action: "export",
          audience,
          query,
          emails: chosen.length ? selected : undefined,
        })
      ).contacts;
      await downloadExcel(
        `TEDxAmman_Team_${audience}_${new Date().toISOString().slice(0, 10)}.xlsx`,
        [
          "Name",
          "Email",
          "Registration",
          "File review",
          "Ready for assignment",
          "Outstanding requirements",
          "Last reminder",
          "Reminder delivery",
          "Reminder count",
        ],
        rows.map((p) => [
          p.name,
          p.email,
          p.registrationId ? "Submitted" : "Not submitted",
          p.reviewStatus || "",
          p.ready ? "Yes" : "No",
          p.missing.map((m) => TEAM_REQUIREMENT_LABELS[m] || m).join("; "),
          p.lastReminderAt || "",
          p.reminderStatus || "",
          p.reminderCount,
        ]),
      );
      showToast(`${rows.length} team records exported to Excel.`, "success");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Export failed", "error");
    } finally {
      setBusy(false);
    }
  };
  const compose = (kind: "announcement" | "reminder") => {
    setMode(kind);
    setTab("compose");
    setError("");
  };
  const showPreview = async () => {
    setBusy(true);
    setError("");
    try {
      setPreview((await request({ action: "preview", ...draft() })).html);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Preview unavailable");
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    setBusy(true);
    setError("");
    try {
      const data = { action: "send", ...draft(), emails: [...selected].sort() };
      const signature = JSON.stringify(data);
      if (operation.current?.signature !== signature)
        operation.current = { signature, key: crypto.randomUUID() };
      const result = await request({
        ...data,
        requestKey: operation.current.key,
      });
      setConfirm(false);
      operation.current = null;
      showToast(
        `${result.count} messages ${scheduledAt ? "scheduled" : "queued"}${result.replayed ? " (existing batch)" : ""}.`,
        "success",
      );
      await load();
      setTab("directory");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Campaign was not queued.");
    } finally {
      setBusy(false);
    }
  };
  const saveRule = async () => {
    setBusy(true);
    setError("");
    try {
      const signature = JSON.stringify({ rule, editing: editing?.id });
      if (ruleDraft.current?.signature !== signature)
        ruleDraft.current = {
          signature,
          id: editing?.id || crypto.randomUUID(),
        };
      await request({
        action: "save-rule",
        ...rule,
        id: ruleDraft.current.id,
        previousUpdatedAt: editing?.updated_at || null,
      });
      ruleDraft.current = null;
      setRule(emptyRule);
      setEditing(null);
      showToast(
        "Reminder rule saved. Global automation rollout switch is separate.",
        "success",
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rule was not saved");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:justify-between gap-4">
        <div>
          <p className="text-xs text-gray-400 uppercase tracking-widest">
            TEDxAmman 2027 / Team operations
          </p>
          <h1 className="mt-2 text-3xl font-bold">Team communications</h1>
          <p className="mt-2 text-sm text-gray-400 max-w-2xl">
            One directory for team requirements, targeted updates and measured
            follow-up.
          </p>
        </div>
        <button
          className={button}
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>
      <nav
        aria-label="Team communication sections"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            "directory",
            "compose",
            ...(user?.role === "Super Admin" ? ["automation"] : []),
          ] as const
        ).map((t) => (
          <button
            key={t}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => setTab(t as typeof tab)}
            className={`${button} ${tab === t ? "bg-ted-red text-white" : ""}`}
          >
            {t === "directory"
              ? "Team directory"
              : t === "compose"
                ? "Compose message"
                : "Reminder automation"}
          </button>
        ))}
      </nav>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200"
        >
          {error}
        </div>
      )}
      {loading ? (
        <p role="status">Loading team records…</p>
      ) : (
        report && (
          <>
            {tab === "directory" && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    ["Accepted team", contacts.length],
                    [
                      "Registration missing",
                      contacts.filter((c) => !c.registrationId).length,
                    ],
                    [
                      "Requirements missing",
                      contacts.filter(
                        (c) => c.registrationId && c.missing.length,
                      ).length,
                    ],
                    [
                      "Ready for assignment",
                      contacts.filter((c) => c.ready).length,
                    ],
                  ].map(([label, count]) => (
                    <div key={label} className={`${panel} p-5`}>
                      <p className="text-xs text-gray-400">{label}</p>
                      <p className="text-3xl font-bold mt-2">{count}</p>
                    </div>
                  ))}
                </div>
                <section className={`${panel} p-4 sm:p-6 space-y-4`}>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <label className="flex-1 text-xs text-gray-400">
                      Audience
                      <select
                        className={`${input} block w-full mt-2 text-white`}
                        aria-label="Team audience"
                        value={audience}
                        onChange={(e) =>
                          setAudience(e.target.value as TeamAudience)
                        }
                      >
                        {Object.entries(TEAM_AUDIENCES).map(([key, label]) => (
                          <option key={key} value={key}>
                            {label} (
                            {
                              contacts.filter((c) =>
                                matchesTeamAudience(c, key as TeamAudience),
                              ).length
                            }
                            )
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex-1 text-xs text-gray-400">
                      Search
                      <div className="relative mt-2">
                        <Search className="absolute left-3 top-3" size={16} />
                        <input
                          aria-label="Search team members"
                          className={`${input} w-full pl-10 text-white`}
                          value={query}
                          maxLength={200}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Name or email"
                        />
                      </div>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={button}
                      disabled={!filtered.length || busy}
                      onClick={() => void exportExcel()}
                    >
                      <Download size={16} />
                      Export Excel{" "}
                      {chosen.length ? "selection" : "filtered list"}
                    </button>
                    <button
                      className={button}
                      disabled={!selected.length}
                      onClick={() => compose("announcement")}
                    >
                      <Mail size={16} />
                      Announcement
                    </button>
                    <button
                      className={button}
                      disabled={
                        !selected.length ||
                        chosen.some((c) => teamReminderBlock(c))
                      }
                      onClick={() => compose("reminder")}
                    >
                      <BellRing size={16} />
                      Requirements reminder
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-3 text-sm">
                    <button
                      className="text-gray-300 underline"
                      onClick={() =>
                        setSelected(filtered.slice(0, 500).map((p) => p.email))
                      }
                    >
                      Select all matching{" "}
                      {filtered.length > 500 ? "(first 500)" : ""}
                    </button>
                    <button
                      onClick={() => setSelected([])}
                      className="text-gray-400"
                    >
                      Clear selection
                    </button>
                    <span className="text-gray-400">
                      {filtered.length} records · {selected.length} selected
                    </span>
                  </div>
                  {audience === "unregistered" && (
                    <p className="text-sm text-amber-200">
                      Registration reminders must use each person's original
                      access code.{" "}
                      <Link className="underline" to="/admin/team-onboarding">
                        Open Team Onboarding
                      </Link>{" "}
                      to select and send them.
                    </p>
                  )}
                  <div className="divide-y divide-white/10">
                    {visible.map((person) => (
                      <article
                        key={person.email}
                        className="py-4 flex gap-3 min-w-0"
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${person.name}`}
                          checked={selected.includes(person.email)}
                          onChange={() => toggle(person.email)}
                          className="mt-1 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold">{person.name}</h3>
                          <p className="text-xs text-gray-400 break-all mt-1">
                            {person.email}
                          </p>
                          <p className="text-sm mt-2 text-gray-300">
                            {person.missing.length
                              ? person.missing
                                  .map((m) => TEAM_REQUIREMENT_LABELS[m] || m)
                                  .join(" · ")
                              : person.ready
                                ? "File and NDAs verified"
                                : "Awaiting document review"}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {(
                              {
                                submitted: "Submitted",
                                under_review: "Under review",
                                verified: "Verified",
                                needs_update: "Corrections requested",
                              } as Record<string, string>
                            )[person.reviewStatus || ""] ||
                              "Registration not submitted"}
                            {person.reminderStatus
                              ? ` · Reminder ${person.reminderStatus.toLowerCase()}`
                              : ""}
                            {teamReminderBlock(person) && person.registrationId
                              ? ` · ${teamReminderBlock(person)}`
                              : ""}
                          </p>
                        </div>
                        {person.ready && (
                          <span className="text-xs text-emerald-300 shrink-0">
                            Ready
                          </span>
                        )}
                      </article>
                    ))}
                  </div>
                  {!visible.length && (
                    <p className="py-8 text-gray-400">
                      No members match this audience.
                    </p>
                  )}
                  <div className="flex justify-between gap-2">
                    <button
                      className={button}
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Previous
                    </button>
                    <span className="text-xs text-gray-400 self-center">
                      Page {Math.min(page, pages)} of {pages}
                    </span>
                    <button
                      className={button}
                      disabled={page >= pages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </button>
                  </div>
                </section>
                <EmailDeliveryQueue scope="team" />
              </>
            )}
            {tab === "compose" && (
              <section className={`${panel} p-5 sm:p-7 space-y-5`}>
                <h2 className="text-xl font-bold">
                  {mode === "announcement"
                    ? "Team announcement"
                    : "Requirements reminder"}
                </h2>
                <p className="text-sm text-gray-400">
                  {selected.length} selected recipients ·{" "}
                  {TEAM_AUDIENCES[audience]}. Each person receives a private
                  individual email.
                </p>
                {mode === "announcement" ? (
                  <>
                    <label className="text-sm block">
                      Start from a template
                      <select
                        aria-label="Announcement template"
                        className={`${input} mt-2 block w-full`}
                        defaultValue=""
                        onChange={(e) => {
                          const t =
                            ANNOUNCEMENT_TEMPLATES[Number(e.target.value)];
                          if (t) {
                            setSubject(t.subject);
                            setMessage(t.message);
                          }
                        }}
                      >
                        <option value="" disabled>
                          Choose a template
                        </option>
                        {ANNOUNCEMENT_TEMPLATES.map((t, i) => (
                          <option key={t.label} value={i}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm block">
                      Subject
                      <input
                        aria-label="Announcement subject"
                        className={`${input} block w-full mt-2`}
                        value={subject}
                        maxLength={180}
                        onChange={(e) => setSubject(e.target.value)}
                      />
                    </label>
                    <label className="text-sm block">
                      Message
                      <textarea
                        aria-label="Announcement message"
                        className={`${input} py-3 block w-full mt-2 min-h-64`}
                        value={message}
                        maxLength={20000}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                    </label>
                  </>
                ) : (
                  <p className="text-sm text-gray-300">
                    The email lists each person's outstanding requirements and
                    gives the correct next step. Original correction invitations
                    are retained. Private files are not requested through email.
                  </p>
                )}
                <label className="text-sm block">
                  Schedule delivery (optional)
                  <input
                    aria-label="Schedule team message"
                    type="datetime-local"
                    className={`${input} block mt-2`}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                  />
                  <span className="block mt-1 text-xs text-gray-500">
                    Your browser's local time; converted to an exact timestamp.
                    Leave empty to queue now. Up to 30 days ahead.
                  </span>
                </label>
                <div className="flex gap-3 flex-wrap">
                  <button
                    className={button}
                    disabled={busy}
                    onClick={() => void showPreview()}
                  >
                    <Eye size={16} />
                    Preview email
                  </button>
                  <button
                    className={`${button} bg-ted-red`}
                    disabled={
                      busy ||
                      !selected.length ||
                      !report.queueEnabled ||
                      (mode === "reminder" &&
                        chosen.some((c) => teamReminderBlock(c)))
                    }
                    onClick={() => setConfirm(true)}
                  >
                    <Send size={16} />
                    Review recipients
                  </button>
                  <button
                    className={button}
                    onClick={() => setTab("directory")}
                  >
                    Back to directory
                  </button>
                </div>
              </section>
            )}
            {tab === "automation" && user?.role === "Super Admin" && (
              <div className="space-y-5">
                <section className={`${panel} p-5 space-y-4`}>
                  <h2 className="text-xl font-bold flex items-center gap-2">
                    <Clock3 size={20} />
                    Reminder rules
                  </h2>
                  <p className="text-sm text-gray-400">
                    Hourly checks during 09:00–20:00 Amman time. At least 48
                    hours between reminders, with a daily limit and a maximum
                    per person. Pausing a rule also stops its queued reminders
                    before delivery.
                  </p>
                  <p
                    className={
                      report.automationEnabled
                        ? "text-emerald-300 text-sm"
                        : "text-amber-200 text-sm"
                    }
                  >
                    {report.automationEnabled
                      ? "Global automation switch enabled"
                      : "Global automation switch off — rules will not run until an authorized rollout."}
                  </p>
                  {report.rules.map((r) => (
                    <article
                      key={r.id}
                      className="border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between"
                    >
                      <div>
                        <h3 className="font-bold">{r.name}</h3>
                        <p className="text-sm text-gray-400">
                          {TEAM_AUDIENCES[r.audience]} ·{" "}
                          {r.enabled ? "Enabled" : "Paused"} · {r.daily_limit}
                          /day · up to {r.max_reminders}/person
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Last run:{" "}
                          {r.last_run_at
                            ? new Date(r.last_run_at).toLocaleString("en-GB", {
                                timeZone: "Asia/Amman",
                              })
                            : "Never"}
                          {r.last_result
                            ? ` · ${r.last_result.status} · ${r.last_result.queued || 0} queued`
                            : ""}
                        </p>
                      </div>
                      <button
                        className={button}
                        onClick={() => {
                          setEditing(r);
                          setRule({
                            name: r.name,
                            audience: r.audience,
                            enabled: r.enabled,
                            minimumAgeDays: r.minimum_age_days,
                            dailyLimit: r.daily_limit,
                            maxReminders: r.max_reminders,
                          });
                        }}
                      >
                        Edit / pause
                      </button>
                    </article>
                  ))}
                  {!report.rules.length && (
                    <p className="text-sm text-gray-500">
                      No reminder rules configured.
                    </p>
                  )}
                </section>
                <form
                  className={`${panel} p-5 space-y-4`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveRule();
                  }}
                >
                  <h3 className="font-bold">
                    {editing ? "Edit reminder rule" : "New reminder rule"}
                  </h3>
                  <label className="block text-sm">
                    Rule name
                    <input
                      aria-label="Rule name"
                      required
                      maxLength={100}
                      className={`${input} block w-full mt-2`}
                      value={rule.name}
                      onChange={(e) =>
                        setRule({ ...rule, name: e.target.value })
                      }
                    />
                  </label>
                  <label className="block text-sm">
                    Missing requirement
                    <select
                      aria-label="Reminder rule audience"
                      className={`${input} block w-full mt-2`}
                      value={rule.audience}
                      onChange={(e) =>
                        setRule({
                          ...rule,
                          audience: e.target.value as TeamAudience,
                        })
                      }
                    >
                      {Object.entries(TEAM_AUDIENCES)
                        .filter(([key]) => !["all", "verified"].includes(key))
                        .map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="grid sm:grid-cols-3 gap-4">
                    {[
                      ["Minimum days waiting", "minimumAgeDays", 2, 30],
                      ["Daily recipient limit", "dailyLimit", 1, 50],
                      ["Maximum reminders/person", "maxReminders", 1, 5],
                    ].map(([label, key, min, max]) => (
                      <label key={String(key)} className="text-sm">
                        {label}
                        <input
                          aria-label={String(label)}
                          required
                          type="number"
                          min={Number(min)}
                          max={Number(max)}
                          className={`${input} block w-full mt-2`}
                          value={
                            rule[
                              key as
                                | "minimumAgeDays"
                                | "dailyLimit"
                                | "maxReminders"
                            ]
                          }
                          onChange={(e) =>
                            setRule({ ...rule, [key]: Number(e.target.value) })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label className="flex gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        setRule({ ...rule, enabled: e.target.checked })
                      }
                    />
                    Enable this rule when the global automation switch is on
                  </label>
                  <div className="flex gap-3">
                    <button className={`${button} bg-ted-red`} disabled={busy}>
                      Save rule
                    </button>
                    {editing && (
                      <button
                        type="button"
                        className={button}
                        onClick={() => {
                          setEditing(null);
                          setRule(emptyRule);
                        }}
                      >
                        Cancel editing
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}
          </>
        )
      )}
      <dialog
        ref={dialog}
        onCancel={() => {
          setPreview("");
          setConfirm(false);
        }}
        className="w-[calc(100%_-_2rem)] max-w-3xl bg-zinc-950 text-white border border-zinc-700 rounded-2xl p-5 backdrop:bg-black/70"
      >
        <div className="flex justify-between gap-4">
          <h2 className="text-xl font-bold">
            {preview ? "Email preview" : "Confirm team communication"}
          </h2>
          <button
            className={button}
            aria-label="Close communication preview"
            onClick={() => {
              setPreview("");
              setConfirm(false);
            }}
          >
            <X size={16} />
          </button>
        </div>
        {preview ? (
          <iframe
            title="Team email preview"
            sandbox=""
            srcDoc={preview}
            className="mt-4 w-full h-[65vh] bg-white rounded-lg"
          />
        ) : (
          <>
            <p className="text-sm text-gray-300 my-4">
              {selected.length} recipients ·{" "}
              {mode === "reminder" ? "Requirements reminder" : subject} ·{" "}
              {scheduledAt
                ? new Date(scheduledAt).toLocaleString()
                : "Queue now"}
            </p>
            <ul className="max-h-48 overflow-auto text-sm space-y-2">
              {chosen.map((c) => (
                <li key={c.email} className="break-all">
                  {c.name} — {c.email}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-gray-500">
              The worker checks current membership and requirements before each
              delivery. No recipient list is exposed to other members.
            </p>
            <button
              className={`${button} bg-ted-red mt-5`}
              disabled={busy}
              onClick={() => void send()}
            >
              {busy ? "Preparing…" : "Confirm and queue"}
            </button>
          </>
        )}
        {error && (
          <p role="alert" className="text-red-300 mt-4">
            {error}
          </p>
        )}
      </dialog>
    </div>
  );
}
