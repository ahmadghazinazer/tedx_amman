# Team onboarding enhancements — 7 October 2026

> Database status update — 8 October 2026: phases 32, 33 and 34 have now been applied to Supabase under a subsequent explicit user request. Netlify remains unchanged and automatic reminders remain off. See [migration rollout and live verification](SUPABASE_MIGRATION_ROLLOUT_2026-10-08.md). The local implementation/testing history below predates that rollout.

## Status

Implemented and tested locally. No Netlify deployment, GitHub push, production database change, or real email was performed during this work. The preview uses synthetic candidates only.

Follow-up: [8 October conference administration enhancements](CONFERENCE_ADMIN_ENHANCEMENTS_2026-10-08.md) add requirement audiences, Excel exports, exact-page access, team announcements and configurable automatic reminders. Apply phases 32 → updated 33 → 34 for that release. Automatic reminders remain disabled; the verification totals below describe this earlier pass.

## Leader workflow

1. Record the interview decision. A new approval prepares one welcome email containing organizer registration access. The decision, token, queue entry and audit record commit together; an audit failure rolls everything back.
2. Open **Team Onboarding** to see accepted people, registrations, verified files and reminders due. The funnel counts unique people across recruitment rounds.
3. Use the action list to find missing invitations, delivery problems, access problems, overdue follow-up dates, requested corrections and files awaiting review.
4. Record the responsible lead, intended team, follow-up date and private notes. Concurrent edits are rejected instead of silently overwriting another admin's work.
5. Preview and confirm selected registration reminders. Completed registrations are excluded, and every worker retry rechecks eligibility before SMTP delivery.
6. Review the file and both NDAs before assigning a team role. “Ready for assignment” means those reviews are verified; it does not assign a role or announce a leadership decision.

## Gaps fixed

- Replaced separate, partially successful approval/token/email operations with an audited transaction and stable request receipts. Retrying after a lost response does not create another token or email.
- Approval emails and organizer access now form one welcome message. Existing interview invitation history remains intact.
- Reuse an existing usable organizer code. Never rotate a candidate's original code silently. New codes are single-use and expire after 14 days.
- Store the original new code temporarily with authenticated encryption so a reminder can use that exact code. The dashboard sees only its last four characters, never the hash or encrypted payload.
- For older hash-only tokens, refer to the original delivered invitation. If that original invitation was never delivered and its code cannot be recovered, flag an access issue instead of sending an unusable placeholder.
- Prevent reminders for submitted forms, expired/revoked/used codes, withdrawn approvals and uncertain delivery outcomes. Enforce a 48-hour cooldown across recruitment rounds.
- Add preparation and reminder delivery to the existing email queue controls. “Queued” and “Sent” remain separate states; SMTP acceptance does not guarantee inbox delivery.
- Add private follow-up ownership, dates, notes, filtering, pagination, safe CSV export, document review links and round filters.
- Restrict private file review to Super Admin. Ticketing Manager can use onboarding controls within existing permissions without receiving private file links or full access codes.
- Avoid the previous 1,000-row truncation in interview decisions and use a linear booking lookup.
- Keep email copy aligned with Beyond Why, the three pillars and the planned July 10, 2027 date and venues. Proposed details are not described as confirmed.

## Local verification

| Check | Result |
| --- | --- |
| Full security/regression suite | 104 passed, 0 failed |
| Final onboarding/migration tests after retention cleanup | 15 passed, 0 failed |
| Frontend and server function type checks / production build | Passed |
| Lint | 0 errors; 428 existing warnings |
| Initial loading budget | Passed; initial JavaScript 290,110 bytes, gzip 93,407 bytes |
| Diff whitespace check | Passed |
| Desktop and mobile preview | No horizontal overflow at 1440px and 375px |
| Browser workflow | Reminder preview, follow-up save, invitation preparation, round filters, cooldown exclusion, retry/error display and role restrictions checked with synthetic data |

Database tests use PGlite and mocked SMTP/API boundaries. They verify rollback, replay, permissions, stale decisions, retained original codes, cross-round deduplication, follow-up conflicts and worker eligibility. They do not constitute live Supabase or live SMTP verification, or a real multi-session PostgreSQL load test.

## Future rollout requirements

- Preserve the existing migration sequence. Apply `setup_db_phase32_admin_dashboard_controls.sql`, then `setup_db_phase33_team_onboarding.sql`, before deploying the updated functions and scheduled email dispatcher. Phase 33 is prepared but unapplied.
- Phase 33 adds service-only onboarding/report/decision functions, tables protected by RLS, audit controls, lookup indexes and queue controls. It also clears temporary original-code ciphertext after consumption, revocation or expiry; finished onboarding email payloads are cleared after 30 days while delivery history remains.
- Verify SMTP and existing encryption/HMAC configuration. The queue preflight prevents approval-email writes when required delivery configuration is unavailable.
- Use controlled test accounts to verify approval → welcome → registration → document review and reminder delivery after an explicitly authorized rollout. Confirm skipped jobs when a form is submitted between queueing and delivery.
- Existing approved candidates are not mass-emailed. Use **Prepare invitations** only for selected eligible people. Review expired, consumed or unrecoverable old invitations through the existing access controls.
- Automatic approval preparation is implemented. Reminder sending requires an admin's recipient confirmation; no unattended recurring reminder campaign was enabled.

## Preview

Local synthetic dashboard: `http://127.0.0.1:8892/admin/team-onboarding`.

The preview server does not contact Supabase or SMTP. Its synthetic changes disappear when the process restarts. The production integration requires the unapplied migration above.

![Synthetic mobile onboarding preview](admin-audit/team-onboarding-mobile.png)
