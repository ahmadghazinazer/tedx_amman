# Published event content audit — 9 October 2026

> Rollout update: phase 39 was applied to production Supabase on 9 October 2026 after explicit authorization. [Rollout and verification](SUPABASE_PHASE39_ROLLOUT_2026-10-09.md). No Netlify deployment or real email delivery occurred. The local-only status below records the earlier audit stage.

## Scope and release boundary

Audited active source in `src`, `netlify/functions`, `netlify/shared`, operational scripts, public assets and schema history for obsolete 2027 theme/date defaults and alternate email-sending paths. This extends the email template audit. All work and verification remained local: no Netlify release, Git push, production database connection/change or real email delivery.

## Causes addressed

The organizer email was one manifestation of inconsistent defaults. Older settings defaults and SQL seeds still used an unannounced theme, missing pillars, a January placeholder date and fixed door hours. Stale cached settings and an admin shortcut could reintroduce obsolete copy even after individual templates had been edited.

- One canonical event record provides Beyond Why, the planned 10 July 2027 date, Asia/Amman timezone, three pillars and full event information.
- Shared settings normalization repairs known obsolete theme labels, descriptions, taglines and missing pillars. Both server settings responses and browser caches use it. Historical 2025 and deliberately customized current content remain intact.
- Defaults no longer invent opening/closing hours. Explicit stored privacy, intake, ticketing and operational settings are preserved.
- Admin settings no longer offers the retired private-theme shortcut. Saves reject obsolete 2027 theme labels/descriptions before persistence; missing 2027 pillars receive the approved defaults.
- Page metadata, ticket theme fallback, practical arrival copy and chatbot replies were checked and corrected where stale. Legitimate unannounced programme/venue information is preserved.
- The shared SMTP formatter repairs exact standalone legacy theme labels and refreshes the complete marked event brief in HTML and plain text, including saved/queued templates. It does not rewrite submitted guest messages or historical prose. Existing received messages cannot be retroactively changed.

## Release safeguards

`npm run build` now starts with `npm run check:event-content`. Its TypeScript syntax scan covers 211 application source files and fails on retired theme copy, known retired theme defaults, transport creation outside the shared SMTP runtime, and direct mail sends outside the existing shared sender / sponsorship runtime path. Tests exercise bad JSX, defaults, template strings, SMTP calls and permitted historical content. This is a source-level guard, not a claim that arbitrary dynamic aliases or external providers can never bypass it.

Runtime tests cover stale API/cache values, date privacy, intentional custom content, chatbot fallback, saved email labels and rejection of obsolete admin edits. The existing email audit covers 23 actual template previews, full event details, HTML/plain-text consistency, recipients/CC, attachments, QR CID references and signed links. External Supabase Auth-generated messages are outside application-owned templates.

## Prepared database migration

`setup_db_phase39_published_event_content.sql` is **unapplied to production**. Apply only during a separately authorized rollout, after phases 8, 11, 14 and 27.

The transaction replaces known retired 2027 editorial values and missing pillars, updates future row defaults and adds a database CHECK against retired theme values/descriptions. It preserves 2025 records, custom nonempty content, existing dates/privacy, ticket/intake controls, RLS and grants. Changed rows receive an atomic before/after audit entry. Audit failure rolls back the entire migration; repeat application does not duplicate repair audits. Lock and statement timeouts bound the operation.

Local in-memory PostgreSQL tests verify repair, custom/history preservation, defaults, constraints, idempotence, anonymous access denial and complete rollback on audit failure. Historical setup migrations remain unchanged; this forward migration corrects their defaults for future installations. Production-stored settings and queued jobs have not been inspected or changed in this local-only audit.

Constraint reference: [PostgreSQL CHECK constraints](https://www.postgresql.org/docs/current/ddl-constraints.html).

## Verification

- Full automated suite: 150 tests passed, no failures/skips; database tests use local PGlite and email tests capture output without real delivery.
- Build passed, including the source guard, application TypeScript, functions TypeScript and Vite. Existing large-chunk warnings remain.
- 23 synthetic email previews regenerated with corresponding plain-text files under ignored `tmp/email-previews`.
- After adding explicit admin-description rejection, the affected admin/settings and guard tests and functions checks were rerun.

See `EMAIL_TEMPLATE_AUDIT_2026-10-09.md` for template-family coverage and visual preview verification. Future live rollout still requires deployment of this code and explicit authorization to apply the prepared migration; this audit did neither.
