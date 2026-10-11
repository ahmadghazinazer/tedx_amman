# Supabase phase 39 rollout — 9 October 2026

Applied to **TEDxAmman DB** (`gdxqtmdgotbokzhrvfnn`) after explicit user authorization to update Supabase. No Netlify deployment, Git push, email sending, queue retries or other migrations were performed.

## Applied change

Migration `20261009192546` / `phase39_published_event_content` updates future settings defaults to BEYOND WHY, the approved tagline, full 2027 event information and all three pillars. The planned date default is 10 July 2027 in Asia/Amman; unannounced door hours default to empty strings and date surprise mode defaults to false. A validated CHECK rejects obsolete 2027 theme labels and announcement descriptions.

The existing production settings row already contained the published theme and pillars, so it needed no repair. Its complete contents, existing operational hours, dates, privacy, intake and ticketing controls remained unchanged. Historical 2025 and custom editorial content are preserved.

## Verification

- Live constraint checks rejected six retired theme labels and the old announcement description. Each attempted change rolled back inside an exception subtransaction.
- Complete settings, RLS flags, policies and grants match the preflight snapshot.
- Record counts match: settings 1; tickets 1; organizer registrations 24; interview candidates 88; invitation tokens 131; sponsor call requests 2; email delivery jobs 152.
- Email states match: SENT 144, FAILED 6, SKIPPED 2. No messages were sent, enqueued or retried.
- Database catalog confirms the new defaults and validated CHECK. The stored migration source matches the original file exactly.
- Local migration tests covered repair, defaults, history/custom preservation, idempotence, access denial and atomic rollback on audit failure.

The migration and history recording were audited transactionally. A serialization issue in the embedded history source was discovered by checksum verification and corrected with a separate atomic audit entry. This affected only the recorded source text; applied DDL and business records were correct and unchanged by the correction. Both as-executed and corrected scripts are retained privately.

## Rollout record

Applied at `2026-10-09T19:29:46.031817+00:00`. Original migration SHA-256: `267a76dac445ba2d637732428955968e40634253e6d02918027d5f013fdca329`.

The unchanged source file retains its pre-rollout “prepared locally” comment for exact history/checksum reproducibility. **This rollout record supersedes that status comment** and the earlier local-only audit status. The public verification receipt is `SUPABASE_PHASE39_VERIFICATION_2026-10-09.json`.

Private preflight settings/catalog backups, executed scripts and full verification output are outside the repository at:

`/var/folders/m1/bqw1v3xj73z329551_3t7y000000gn/T/tedx-phase39-backup-cf1_0xmv`

Application email-template fixes remain local and require a separately authorized Netlify release to reach the live website.
