# TEDxAmman administration — audit, implementation and rollout

9 October 2026. The dashboard now has **31 named workspaces**. This pass reviewed their controls and supporting permissions, database routines, delivery workflows, prior audit findings and missing conference-management services. Existing public-site and administration changes were preserved.

**Supabase phases 37 and 38 are applied. The matching application and Netlify Functions changes are local only. No Netlify deployment, Git push, real email, payment action or candidate decision was performed.**

## What changed

| Need found during the audit | Implemented result |
| --- | --- |
| Leaders had to visit multiple pages to find unfinished work | Operations Centre combines accessible attention signals, task deadlines, readiness, automation status and a searchable directory |
| No shared work register for administration | Tasks & Deadlines adds six workstreams, responsible admins, next actions, priorities, due dates, blocked/completed/archive states, search, filtering and pagination |
| Repeated setup for routine conference work | Six editable templates cover partner follow-ups, team briefings, speaker preparation, admission readiness, communication review and website review; nothing is created until Save |
| Sponsorship enquiries lacked a lifecycle | Call Requests now tracks new/contacted/scheduled/closed status, owner, Amman follow-up date and internal notes, with summary filters and confirmation-email status |
| An enquiry had to be manually recreated as a deal | Authorized users can hand it to the sponsor pipeline once; the original enquiry keeps its pipeline link |
| Simultaneous saves could overwrite another admin | Task, sponsor follow-up and pipeline writes validate the current version; stale edits fail without discarding the editor draft |
| A lost response could duplicate a new record | Stable task/deal identifiers and transactional replay checks allow an identical request to resolve safely |
| Worker configuration could be mistaken for successful operation | Automation view distinguishes runtime switches, configured credentials, unobserved/old runs, failed runs, queue backlog and reconciliation work |
| No compact record of scheduler outcomes | Email and team-reminder workers record run identity, timestamps, outcome and processed count without message contents or raw provider errors |
| Worker telemetry could consume the execution budget | Health writes have a one-second cancellation signal, no automatic retries, and best-effort failure handling; email/reminder outcomes are preserved |
| Too many navigation links competed for attention | Grouped navigation, workspace search, persistent sidebar collapse and an all-workspace directory preserve discoverability without one long menu |
| Quick search required knowing an existing record | Search opens with role-filtered workspace commands and supports keyboard navigation, Escape and focus return |
| Styling and keyboard behaviour varied | Restrained black/red/white surfaces, compact headers, consistent inputs, visible focus, native dialogs, associated field labels, mobile navigation and reduced-motion support |

The Overview includes a compact operations summary. Operations counts refresh every minute while visible, abort stale requests and avoid overlapping requests. Failure states retain the last successful snapshot and expose Refresh recovery. Attention signals are filtered by both the database and current client page permissions.

The task board is for **internal admin work**, not a new public organizer directory. Owners must be active admins with access to that task's workstream. Read-only users can inspect full task details but cannot create or change work. Explicit account page restrictions remain in effect; this migration does not add pages to individually restricted accounts.

## Workspace inventory

All 31 routes were opened in an isolated built-site preview. This is a screen/control audit, not a live transaction test in every module. Lists without representative fixtures were reviewed in their empty state.

| Workspace | Existing service or enhancement reviewed |
| --- | --- |
| Operations Centre | New priorities, readiness, service state and workspace directory |
| Tasks & Deadlines | New versioned work register, templates, due dates and minimal history |
| Overview | Existing financial/admission charts plus compact operations summary |
| Registrations | Search/filter/export, attendee details, payment/admission controls |
| Unpaid & Abandoned | Unpaid audiences, payment review and reminder controls |
| Promo Codes | Activation, usage, limits, create/edit validation |
| Issue Ticket | Manual issuance, recipient details and role gate |
| Audience Broadcasts | Audience, preview/confirmation, queue status |
| Sponsor Outreach | Recipient/template/preview controls |
| Sponsor Pipeline | Stage board, accessible editor, atomic versioned save and replay protection |
| Sponsor Call Requests | New ownership, lifecycle, deadline, notes and single pipeline handoff |
| Invoices | Filter, PDF, send/payment controls and read-only boundaries |
| Email Logs | Search/type/date filters, queue/retry status, paging and export |
| Inventory | Ticket capacity, availability and category controls |
| Check-in Scanner | Verification, payment eligibility and duplicate-admission safeguards |
| Conference Settings | Theme, pillars, date, venue and intake configuration |
| Website Pages | Public page state and availability controls |
| Schedule Builder | Sessions, reorder and save controls |
| Speakers | Public lineup and nomination management |
| Public Team Registry | Organizer hierarchy, content and photo controls |
| Invitations | Tokens, recipient controls, RSVP and invitation audit |
| Interviews | Recruitment rounds, slots, invitees, decisions and delivery state |
| Team Onboarding | Deduplicated requirements, follow-ups, preparation, reminders and exports |
| Team Communications | Audience directory, previews, announcements, reminders and rules |
| Private Organizer Files | Restricted documents, review status and private access handling |
| Newsletter | Subscription audiences, export and broadcast controls |
| Contact Messages | Conversation/status/filter/export and conflict handling |
| Webhooks | Endpoint management and signed test ping; automatic event delivery remains absent |
| Admin Accounts | Current roles/page grants, status, session revocation and protected accounts |
| Email Configuration | SMTP profiles, activation and test controls |
| Audit History | Search/filter/export and latest-record limits |

## Automation that is available

1. **Automatic attention signals:** overdue work and sponsorship follow-ups, blocked tasks, messages awaiting replies, pending recruitment decisions, organizer file reviews, speaker nominations and payment-review counts. These are role-filtered views of current data, not automated decisions.
2. **Scheduled email queue:** existing delivery claims, encrypted payloads, eligibility checks, retry/reconciliation safeguards and queue controls are preserved. New telemetry makes the last observed run visible after the updated worker is released.
3. **Team requirement reminders:** existing rules retain waiting periods, eligibility rechecks, per-person cooldowns, daily caps, maximum reminders, leases and the Amman preparation window. New monitoring records worker failure when a rule fails. Rules and runtime switches must both permit preparation.
4. **Request/deal handoff:** a saved sponsor enquiry can create exactly one associated pipeline deal, with the required page permissions and audit in the same database transaction.

No new production reminder rule was enabled. This pass does not automatically email overdue task owners or book sponsor calls. Setting an enquiry to “Call scheduled” records internal tracking; it does not create a Google Calendar appointment or send another confirmation.

Health recording uses Supabase's documented [request cancellation signal](https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal). Health is best-effort: a missing observation is not proof of failure or proof of delivery. SMTP acceptance and a configured credential are not proof of inbox arrival.

## Database and access

Installed in order, after the existing phases through 36:

1. `setup_db_phase37_admin_operations.sql` — role catalogue, private tasks, private worker health, guarded reports and atomic task/audit routines.
2. `setup_db_phase38_sponsor_followups.sql` — additive enquiry fields/indexes, pipeline versions, guarded enquiry report, atomic follow-up/handoff and versioned deal save.

Phase 37's snapshot references the phase-38 call fields, so **install both before serving the new dashboard code**. Both migrations are already installed on the connected Supabase project. Do not rerun these CREATE statements blindly; use a new migration for future changes.

Live read-only checks confirmed:

- RLS is enabled on `admin_tasks` and `admin_service_health`.
- Anonymous and ordinary authenticated roles cannot select those private tables.
- Snapshot, task report and call workflow report return valid JSON objects for an existing authorized administrator.
- The call version column exists; new task and worker-health tables remain empty. Installation did not create operational work or run a worker.
- New RPCs are restricted to server identities, use pinned search paths and check current active-admin/page/workstream access. Required task/call/deal audits commit with their mutations.
- Supabase security advisors returned no WARN or ERROR findings. The 22 INFO “RLS enabled, no policy” findings include intentionally private, deny-all server tables. Performance advisors reported INFO unused indexes; indexes were not removed on the basis of a new/low-traffic observation.

The new APIs recheck sessions, TOTP and current page grants; accept only validated input; paginate results; return conflicts explicitly; and never silently retry mutations. Global queue/runtime history remains Super Admin only. Private files, email payloads and credentials are excluded from operations data.

## Verification and practical limits

- Automated suite: **131 tests passed, zero failures**. Tests include task/workstream isolation, page grants, inactive/revoked sessions, TOTP, read-only denial, audit rollback, duplicate/replay handling, competing versions, single pipeline conversion, service-run ordering, date validation and bounded telemetry failures, alongside the existing ticketing/recruitment/email safeguards.
- Frontend and Netlify Function TypeScript checks and production build passed.
- Lint: **zero errors, 390 warnings** remain across the repository. Most are legacy typing, unused variables and hook dependency warnings; this is not a warning-free-code claim.
- Performance budget and whitespace checks passed. Initial JavaScript is 288,593 bytes (93,637 bytes gzip). Optional lazy tools still trigger Vite's large-chunk warning. Bundle size is not a measured live loading-time score.
- Browser checks: all 31 screens at 1280px and 320px; new operations/tasks/calls at 768px and 1440px; read-only and communications roles; saved task and sponsor dates; stale two-admin edits; pipeline save/handoff; editor labels, Escape and focus return; full read-only details; forbidden-route redirect; mobile drawer; quick search; simulated 503 followed by recovery.
- No document horizontal overflow was observed in those tested fixture layouts. Tables/boards may scroll within their own workspace. This does not establish compatibility with every browser, display or unusual content length.
- All browser mutations used an in-memory localhost fixture with external network blocked. They did not reach real customers, payment providers or candidates. The single earlier lazy-chunk error occurred when rebuilding underneath an already-open preview; final route checks used the reloaded build.
- Real SMTP/inbox delivery, Google Calendar creation/cancellation, payment callbacks, camera scanning, production concurrency/load and Netlify worker executions were not exercised. Worker history appears only after an authorized release and the first recorded execution.

Browser observations and screenshots are in [`admin-audit/2026-10-09-operations`](admin-audit/2026-10-09-operations/browser-screen-audit.json).

## Prioritized remaining roadmap

The following services are still missing or need provider-level work. They are deliberately not represented as completed features.

| Priority | Missing service | Concrete next implementation and acceptance check |
| --- | --- | --- |
| P0, before enabling delivery | Live integration release checks | Controlled SMTP recipient/inbox, encryption, worker execution, pause/retry, calendar and payment-provider checks; inspect actual outcomes before trusting automation |
| P1 | Automatic webhook events | Durable transactional outbox, signed ticket/payment/interview events, subscription checks, retry backoff, attempt history and manual replay; prove duplicate and lost-response handling |
| P1 | External-action reconciliation | Track pending/failed calendar and multi-step legacy content/contact operations; move remaining required database audits into transactions; expose recoverable actions |
| P1 | Conference crew operations | Shifts, zones, role assignments, availability, briefings and attendance; conflict checks and limited departmental access |
| P1 | Stage and speaker readiness | Participation/consent, coaching milestones, technical rider, slides, rehearsal and recording/publication checklist; no public confirmation before an authorized decision |
| P1 | Incident and accessibility coordination | Restricted incident register, responsible owner, severity, resolution, venue access needs and emergency contacts; separate sensitive-data permissions and retention |
| P2 | Partner deliverables | Contract/benefit milestones, branding approvals, village needs, invoices and fulfillment linked to deals; avoid committing commercial terms automatically |
| P2 | Venue and production assets | Equipment, supplier contacts, rehearsal/rundown, transport and load-in plans; dependencies and clash checks |
| P2 | Budget/procurement | Cost centres, quotations, approval stages, budget versus actual and export; monetary approval remains explicit |
| P2 | Consent and publication operations | Recording releases, rights, photo approvals, asset provenance and publication status with expiry/retention controls |
| P2 | Escalation and reporting | Optional task notifications/digests, dependencies, daily leadership exports and targeted escalation; recipient approval, cooldown, pause and delivery audit required |
| P3 | Data quality and retention | Cross-module duplicate review, recovery rules, audit-preserving retention and scheduled cleanup with previews; never merge/delete people silently |

This is an implemented administration enhancement pass plus an explicit plan for the remaining services. It does not imply that every possible conference module or external integration is complete.

## Local handover

The new preview is `http://127.0.0.1:8894/admin/operations`. It uses synthetic authentication/data and must never be deployed as an authentication service. Existing differing canonical files are backed up before synchronization; source/migration/test/proof hashes are verified. Recovery manifest: `/var/folders/m1/bqw1v3xj73z329551_3t7y000000gn/T/tedx-admin-ops-backup-2026-10-09-l2rw7_0k/manifest.json`. `.env`, installed dependencies and generated deployment artifacts are excluded. Netlify stays unchanged until the user authorizes a release.

![Operations Centre — synthetic desktop preview](admin-audit/2026-10-09-operations/operations-desktop.png)

![Sponsor follow-up — synthetic tablet preview](admin-audit/2026-10-09-operations/sponsor-followup-tablet.png)
