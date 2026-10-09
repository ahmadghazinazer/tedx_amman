# Admin dashboard audit — 5 October 2026

Completed locally in `tedx_amman`. No Git push, Netlify deployment, production database mutation, or real email was performed during this audit. Existing website changes were preserved.

## Fixes and enhancements

- **Recruitment rounds:** ignore stale responses after switching rounds; clear candidate selections, drafts and uploads; keep separate errors for slots, invitees and decisions; load invitee totals immediately; refresh all three datasets together.
- **Interview scheduling:** date cancellation requires a valid recruitment round and scopes both affected slots and suggested alternatives to that round. Impossible dates are rejected. Batch previews reject invalid duration/break values and stop at 500 slots. New time-window defaults are 7–9:30 PM; existing appointments are untouched.
- **Follow-up exports:** cancelled appointments count as not scheduled in the decision filter and export. A capacity message explains when candidates exceed available slots and points to the follow-up sheet; it does not create new appointments.
- **Email operations:** delivery status is visible in Interview Slots, Broadcast, Newsletter and Email Logs. Ticketing managers can see/manage only their own interview batches. Retry keeps the original encrypted message and personal token; SENT, SENDING and REVIEW jobs cannot be bulk retried. Queue actions are serialized and audited in one database transaction. Uncertain outcomes still require mail-provider reconciliation.
- **Reminder eligibility:** every retry checks the original candidate/token relationship, current decision, existing bookings, token usage and expiry before SMTP. Missing context or failed lookups stops delivery. This does not send another reminder campaign.
- **Contact messages:** added status editing for Super Admin with concurrent-change detection and an atomic audit; export follows the current search; stale data disables status edits and export; load failures remain visible with Refresh recovery.
- **Sponsor pipeline:** added the missing Delete Deal control with explicit confirmation and transactional audit. Stage/save/delete operations cannot overlap within the page. Failed saves keep the editor and draft open. Deal editing has a keyboard-accessible button. Reads page through the database row limit.
- **Large lists:** contacts, newsletter subscribers, invoices, promo codes and promo usage page through Supabase’s row limit with stable ordering. A failed page prevents returning a partial report.
- **Email history:** search applies automatically after a short debounce; late responses cannot overwrite newer searches; filter options persist on empty results; date filtering uses Amman time; export uses the displayed filter; the 500-record limit is explicit.
- **Recovery and safety:** successful reloads clear old errors in logs/promo usage; organizer-photo responses cannot follow the wrong record; clipboard failures are reported honestly; malformed website-settings responses cannot crash the editor. Stalled admin requests are bounded, caller cancellation is preserved, and mutations are never automatically retried.
- **Access and navigation:** route guards use the shared permission map; expired authenticated requests end the session; restricted browser storage does not break the in-memory login. Mobile navigation supports Escape, focus return, tab containment and an inert closed sidebar. Tables scroll within the page rather than widening the whole dashboard. Reload explicitly warns about unsaved edits. Toasts announce status and have named dismiss controls.

## Screen inventory

All 26 sections were opened using an isolated built-site preview. This is a screen/control audit, not evidence of a live end-to-end transaction in every section. Empty-state fixtures were used where noted by the underlying test data.

| Section | Controls reviewed |
| --- | --- |
| Overview | Counters, refresh, charts, role-filtered quick links |
| Registrations | Search/filter/export, detail, payment and admission controls |
| Unpaid & Abandoned | Search/filter, reminder controls, financial boundaries |
| Promo Codes | Create/edit, usage, activation, limits and validation |
| Issue Ticket | Ticket form, recipient details, validation and permission gate |
| Broadcast | Audience/preview/test/send controls and delivery queue |
| Sponsor Outreach | Recipient/template/preview controls |
| Sponsor Pipeline | Stages, edit/save, failure recovery, delete confirmation |
| Invoices | List/filter, PDF/send/payment controls and read-only boundaries |
| Email Logs | Search, type/date filters, pagination, export and queue status |
| Inventory | Capacity, visibility, status and ticket-category controls |
| Scanner Tools | Ticket verification, duplicate-admission protection |
| Website Settings | Edition/date/theme/pillars, intake states, socials, venue and broadcast settings |
| Page Controls | Page states, public message, reason and intake toggles |
| Schedule Builder | Session fields, reorder/save controls |
| Speakers 2027 | Speaker/content management controls |
| Team Registry | Member/content management controls |
| Invitations | Token/recipient and invitation controls |
| Interview Slots | Slots, rounds, calendar, invitees, decisions, imports/exports, delivery queue |
| Organizer Files | List/review, private records and signed photo handling |
| Newsletter Subs | Search/status filter, copy/export, broadcast and queue |
| Contact Msgs | Search/expand, status editing, export, selection/delete and recovery |
| Dev Webhooks | Endpoint/event/key controls, test ping, load/retry and delete |
| Admin Users | Roles, status, recovery and access controls |
| SMTP Profiles | Profile/test/activation controls; no actual SMTP connection tested |
| System Logs | Search/filter/export/delete, visible errors and latest-500 wording |

## Verification

- **89 automated tests passed**, including payment/audit rollback, duplicate admission, queue retry isolation, original reminder eligibility, contact-status conflict detection, sponsor deletion rollback and role boundaries.
- **Production build passed**, including frontend and Netlify-function TypeScript checks.
- **Lint passed with zero errors**; 428 legacy typing, unused-variable and React-hook warnings remain. These warnings are not a clean-code claim.
- **Performance budget passed:** initial JavaScript 288,971 bytes, 93,025 bytes compressed. This is bundle size, not a measured live loading-time score. Vite still reports large lazy chunks for heavy optional tools such as spreadsheet/image processing.
- **Browser checks:** all 26 sections; automatic email search/empty-result recovery; round A/B isolation; contact status update; simulated contact-load failure disables export/edit, then recovers; simulated sponsor save failure preserves the draft, then succeeds; read-only navigation hides Issue Ticket and a direct forbidden URL returns to Overview.
- **Mobile checks at 390 × 844:** interview and contact screens remain within viewport width; mobile menu opens, closes with Escape and returns focus to its opener.
- `scripts/admin-preview-fixture.mjs` serves synthetic data at `http://127.0.0.1:8892/admin/login`. It makes no upstream requests and applies a Content Security Policy that blocks external network access. Synthetic login: `super` / `local-fixture-only`, authenticator code `123456`; `viewer` exercises read-only access. This test server must never be deployed as an authentication service.
- Proof images: `admin-audit/interview-dashboard.jpg` and `admin-audit/contact-mobile.jpg`.

## Prepared database update — not applied

`setup_db_phase32_admin_dashboard_controls.sql` adds server-only routines for email queue actions, contact-status changes and sponsor deletion. It changes no existing records when installed and sends no email. Apply after phases **17, 18, 20, 26 and 27** and verify that the remaining existing migrations through phase 31 are present. Apply it in staging and verify permissions/rollback before deploying the matching functions. The new actions deliberately fail closed if this migration is missing; no unaudited fallback is provided.

## Remaining limitations and unfinished capabilities

- **Automatic webhook event delivery remains unimplemented.** Endpoint management and signed test pings exist; those do not prove automatic ticket/payment/interview events are delivered. The UI states this explicitly. A durable outbox, event wiring, retry/reconciliation and integration tests are needed for that feature.
- Legacy multi-step cancellation/calendar/email operations and several older content/contact-delete writes do not share one atomic database operation. The new queue/status/deal-delete routines are atomic, but this audit does not claim every legacy write has transactional audit coverage. External calendar and SMTP actions always need separate failure reconciliation.
- Production credentials, real SMTP acceptance/inbox delivery, Google Calendar creation/cancellation, payment-provider callbacks, camera scanning and live Supabase policies/indexes were not exercised. Local fixtures cannot prove those integrations.
- This is a completed local audit/enhancement pass. It is not a guarantee that every production workflow works in every state. No production deployment or migration has been performed.
