# Authorized interview reminder campaign — 5 October 2026

The user explicitly requested reminders to the original 50 selected candidates, using the exact original invitation codes and excluding anyone who already booked or used a token. The user supplied the sender SMTP account a.alnazer@tedxamman.org for this operation.

Original batch: `cfc37a58-c437-4d8f-b1f0-f3d4af7ff921` (50 original invitation jobs, all SENT).
Reminder campaign: `51b23791-40e0-4ba5-858a-4f22ea8d7f47`.

At preparation, 46 remained eligible and 4 were excluded because they already booked and exhausted their invitation. Exact codes were recovered read-only from the sender's original Sent emails, matched to recipient, original delivery job, current candidate/token pointer and saved token suffix. Production encryption keys were not exported, rotated or weakened.

Subject: TEDxAmman interview reminder — scheduling is now working

The message says the Schedule My Interview button issue is resolved, includes the original private code and personalized direct link, and encourages appointments today, Monday October 5, in the 7–8 PM or 9–9:30 PM Amman windows while available. Earlier onboarding is explicitly conditional on approval. Other available days remain an option.

Emails are sent individually, with the normal archive BCC, delivery logs and stable message IDs. The campaign uses the user-provided SMTP only for this operation; no saved SMTP profile is changed. Credentials are private temporary inputs and are not stored in this repository.

The script never inserts or changes invitation tokens. Reminder creation and delivery claims have audits in their database transactions. Pending jobs are held from the production scheduler; the local operational sender observes the same three-per-minute global budget and rechecks token state, completed uses, candidate status, original job mapping and bookings immediately before each send. Ambiguous SMTP outcomes are held for reconciliation rather than blindly resent. Fixed campaign/request IDs prevent duplicate sends on a repeat invocation.

Sender command: `tsx scripts/interview-reminder-2026-10-05.ts --send`, with private environment, original Sent-record and SMTP input file paths supplied through TEDX_REMINDER_ENV, TEDX_REMINDER_ORIGINAL_MAILS and TEDX_REMINDER_SMTP. `--check` verifies mappings and SMTP without sending or queueing.

Preparation and function TypeScript checks passed; email/SMTP tests passed, including the explicit SMTP override audit/identity test. No Netlify deploy or GitHub push is required or performed for this campaign. Final verified counts are recorded in `docs/operations/2026-10-05-interview-reminder-result.json`.

## Completed delivery

44 reminders were accepted by the user-authorized SMTP server and recorded SENT. Six of the original 50 were excluded: four were already booked/used at preparation, and two booked while the campaign was running and were skipped before delivery. No failed, queued, sending or uncertain jobs remain.

Read-only verification of all 44 actual Sent-folder message copies found zero original-code/direct-link mismatches and zero duplicate recipients. Database verification found zero sends to candidates who had already booked or used their tokens before delivery, zero missing delivery logs, zero recipients outside the original cohort and zero replaced original invitation pointers. No new invitation tokens were created.

Both local copies contain the campaign source, redacted email preview, final counts and this record. Private temporary SMTP credentials, Sent-mail code mappings and environment retrieval files were removed after verification. The operational SMTP override remains a server-only local change; no new Netlify deployment or GitHub push occurred during this reminder campaign.
