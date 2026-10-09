# Supabase migration rollout — 8 October 2026

## Result

Applied all three missing prepared migrations to TEDxAmman's production Supabase project `gdxqtmdgotbokzhrvfnn`, following the user's explicit database-only authorization. Existing migration history through phase 31 and the corresponding schema dependencies were verified first. Older seed/setup scripts were not replayed against populated tables.

| Migration | Recorded version |
| --- | --- |
| phase32_admin_dashboard_controls | 20261008062555 |
| phase33_team_onboarding | 20261008062615 |
| phase34_conference_operations | 20261008062708 |

Netlify, GitHub, application environment settings and live application code were not changed. The enhanced dashboard remains local. No reminder rule was enabled, no candidate decision was changed, no token was generated and no email was queued or sent by this work.

## Applied capabilities

- Phase 32: audited email-queue actions, contact status updates and sponsor-deal deletion.
- Phase 33: atomic approval/invitation/queue preparation, retained original invitation access, onboarding reports, follow-up ownership and audit-safe recruitment-round creation.
- Phase 34: exact-page account grants, session-revoking account changes, team requirement reports and exports, private team campaign preparation, configurable reminder rules and atomic document review.
- Final SQL includes bounded lock/statement waits, schema-cache refresh notifications, indexes for new foreign-key relationships and fixed search paths for the new helper functions.

Installing a function does not run its business action. The application must call it through the corresponding updated handler. Automatic reminders still require the updated scheduled application function, both global flags and an enabled rule; this rollout changes none of those switches.

## Live verification

- All three recorded migrations returned success and appear in Supabase's migration history.
- Six new tables have RLS enabled. Ordinary `anon` and `authenticated` roles have no SELECT access; the server role has access.
- All 24 new/updated functions reject browser-role execution. Service-callable routines have server grants; the internal token-cleanup trigger function deliberately does not grant direct execution to the server role.
- Actual report calls under `service_role` succeeded: 21 approved-candidate onboarding rows and 27 team-directory rows. Only counts were returned to the verification output, not personal records.
- Unknown communication jobs are ineligible. Existing admin page assignments remain untouched (`page_access` is null for both current admins).
- Local migration/regression checks after the final SQL adjustments: 35 passed, zero failed.
- Source-file hashes and permissions are recorded in [the verification receipt](operations/SUPABASE_MIGRATION_RECEIPT_2026-10-08.json).

The first read-only report probe used the array-length function on the onboarding response object rather than its `candidates` array. That probe was corrected and passed; it required no database-function change and performed no business mutation.

## Business records preserved

The following counts were identical immediately before and after installation:

| Record type | Before | After |
| --- | --- | --- |
| slots | 95 | 95 |
| admins | 2 | 2 |
| tokens | 130 | 130 |
| emailJobs | 150 | 150 |
| candidates | 88 | 88 |
| bookedSlots | 72 | 72 |
| emailBatches | 20 | 20 |
| organizerRegistrations | 17 | 17 |

Email states also remained unchanged: 143 SENT, five FAILED and two SKIPPED. Existing failed deliveries were not retried by the migration. The six new operational tables are initially empty and there are zero enabled reminder rules.

## Advisor results

Supabase security/performance advisors returned no WARN or ERROR items. Informational results remain:

- 19 [RLS-enabled tables without browser policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). These are deliberately server-only tables. Adding a permissive browser policy would contradict their access model; grants and ordinary-role denial were verified.
- 56 [indexes without recorded usage](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index), including newly installed indexes. This is not evidence that the new or foreign-key indexes should be removed before real workload measurements.

No unrelated policies were opened or indexes removed to silence these notices. Full real SMTP delivery, calendar/payment integrations and frontend workflows remain outside this database-only rollout.

## Recovery and local copies

Pre-change function definitions, trigger definitions, policies, indexes, column metadata, counts and the original SQL files were saved privately at `/var/folders/m1/bqw1v3xj73z329551_3t7y000000gn/T/tedx-supabase-migration-backup-2026-10-08-5s1rsees`. This is a schema snapshot, not a full business-data backup. Destructive rollback was not performed.

Applied SQL, this report and the verification receipt are synchronized to both local project folders. The earlier enhancement reports remain historical records and link to this current rollout status.
