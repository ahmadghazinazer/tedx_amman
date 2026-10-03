# TEDxAmman engineering and security review

Review date: 16 September 2026. Scope: the local working tree, including the pre-existing uncommitted handover changes. The initial review was completed before release; the post-release verification is recorded below. No real email delivery or live booking was performed during verification.

## Assessment

This hardening pass closes confirmed application defects and adds repeatable checks. It is **not a certification of complete security**. The changes require the phase 17 and phase 18 database objects and correctly scoped production secrets. The release checks below confirm the deployed function and public API surfaces; complete policy, backup, provider-quota, and live-payment verification remains operational work.

The project now has concrete controls and regression tests instead of relying solely on a successful browser build. Visual work preserves TEDx branding and venue photography while reducing generic copy, fixing mobile navigation contrast, and separating the historical program from the next conference.

## Corrections to the handover

- The contact responder calls Google Gemini, not OpenAI. Its API key is now server-only (`GEMINI_API_KEY`); the `VITE_GEMINI_API_KEY` fallback and partial-key logging were removed.
- Interview invitations live in `invitation_tokens` and `invitation_token_uses`. Bookings are stored on `interview_slots`, using `datetime`, `status`, and candidate fields. This implementation supports one booking per slot, not the separate `interview_invitations`/`interview_bookings` tables or multi-seat counters in the handover.
- The original production build checked browser code and Vite configuration, but excluded Netlify functions. `npm run build` now includes the server function type check.
- A successful HTTP response or SMTP connection test is not evidence of authorization safety, concurrency safety, or delivery to every intended recipient.

## Findings addressed

| Priority | Finding | Implemented change |
| --- | --- | --- |
| High | Contact name/message inserted into email HTML without escaping; AI Markdown links could inject attributes | Escape all untrusted text; render only escaped text, bold formatting, and line breaks |
| High | Newsletter HTML preview executed inside the admin document | Empty-sandbox iframe with restrictive embedded CSP; no parent-page access or remote preview resources |
| High | Public contact/newsletter endpoints had no abuse limits; AI chat reset its counter on each upsert | Atomic PostgreSQL counter RPC, hashed IP/recipient keys, per-endpoint global ceiling, 429/Retry-After, and fail-closed database errors |
| High | Earlier schema policies granted broad access despite names claiming service-role-only access | Phase 17 enables RLS and revokes direct anonymous/authenticated privileges on private operational tables |
| High | Contact administration queried the database directly from the browser | Role-checked `admin-api/contact-messages`; newsletter's browser fallback removed |
| High | Second-factor verification had no dedicated durable attempt limit | Shared durable limiter after verification of the temporary JWT; algorithm, scope, and session-version binding |
| High | Concurrent requests could consume the same recovery code | Service-role-only conditional SQL update atomically removes a matching backup code |
| High | Invitation consumed before slot reservation; losing a race stranded the candidate | A single transaction locks the access session, token, and slot; reservation and token consumption commit together |
| High | Known dependency advisories | Updated compatible packages and replaced old Netlify function tooling with version 6; audit now reports zero known vulnerabilities |
| Medium | Unrestricted trust in arbitrary Netlify subdomains; CORS headers shared across requests | Exact configured deployment origins, restricted development origins, `Vary: Origin`, and request-local headers |
| Medium | Spoofable IP headers used for authentication/invitation controls | Use Netlify's client-connection IP header; ignore user-supplied forwarding headers |
| Medium | Login or invitation throttling could silently degrade when persistence failed | Return service-unavailable responses instead of allowing unprotected attempts |
| Medium | Missing body/type/length/mailbox validation | Bounded public request parsing, one-mailbox validation, header-injection rejection, and form field limits |
| Medium | Inline JavaScript permitted by CSP | Move analytics bootstrap to a same-origin asset; remove `unsafe-inline` from `script-src` |
| Medium | Potential plaintext SMTP downgrade on STARTTLS ports | Require TLS with certificate verification retained |
| Medium | Invalid calendar timestamps, control-character injection and incorrect line folding | One UTC `Z`, escaped text/parameters, and UTF-8 byte-aware folding |
| Medium | Calendar events were not persisted or cancelled with slots | Persist event IDs; deterministic insert IDs; duplicate recovery; bounded network calls; token cache; idempotent deletion; concurrent cancellation check |
| Medium | Negative batch step could loop indefinitely; slot deletion could race with booking | Validate duration/break, cap generation during the loop, and condition mutations on current status |
| Medium | API helper retried mutations after ambiguous network failures | Automatic local fallback limited to GET/HEAD |
| Medium | CSV output did not escape quotes or protect against spreadsheet formulas | RFC-style quoted cells, CRLF rows, and leading formula-character neutralization |
| Medium | Contact messages were saved only after AI generation and marked answered before delivery | Save first; mark answered only after successful send; preserve inquiries when automatic replies fail |
| Low | Oversized spreadsheet processing | Limit encoded upload size and worksheet dimensions; retain hyperlink/Arabic/headerless parsing |
| Low | Invalid mobile navigation background class | Valid opaque background, scrollable mobile menu, and expanded/control accessibility attributes |
| Low | Historical program appeared under 2027; unsupported availability and promotional copy | Clear announcement state, historical speaker labels, specific contact copy, and reduced-motion support |

Public limiter defaults: 5 requests per IP, 3 per recipient/account where supplied, and 100 overall per endpoint in a fixed 15-minute window. These are deliberately conservative initial values and can affect shared networks. A missing trusted IP is grouped under a single `unknown` bucket. The limits are abuse controls, not protection against distributed denial of service or a guarantee of staying within provider quotas.

## Verification

- `npm run build`: passes, including browser and Netlify function TypeScript checks.
- `npm run test:security`: 20 tests pass.
- `npm run lint`: passes with warnings; existing typing, unused-code, and hook warnings remain. This is not a warning-free codebase.
- `npm audit`: 0 known vulnerabilities after the dependency updates. This is a package-advisory snapshot, not proof that the application has no vulnerabilities.
- No locally configured server credential values were found in generated JavaScript; no nonstandard `VITE_` secrets were found in the local environment files checked. Git history and hosted environment settings were not scanned.
- Desktop and 390px mobile visual checks covered the homepage, contact page, and mobile navigation. These used the local Vite preview with fallback site settings; authenticated admin screens and external integrations were not exercised live.
- External email/Calendar interactions in tests are mocked. Tests perform no live mail sends or calendar writes.

The database tests execute the migration and routines in embedded PostgreSQL (PGlite), with a minimal fixture matching the relevant existing schema. They check failed-reservation rollback, retry behavior, competing requests, expiry/revocation, anonymous denial, counter increments, and one-time recovery-code use. PGlite serializes requests on one connection; these tests **do not substitute for a multi-connection PostgreSQL load test** or validate the complete historical migration chain.

## Release sequence

1. Review and back up the deployed database schema. Confirm phase 16 is applied, especially `admin_users.totp_backup_codes`, and compare the live interview schema with phase 17. Earlier operations/invitation migrations are prerequisites.
2. Apply `setup_db_phase17_security_review.sql` in staging first. It changes privileges as well as adding routines and missing tables. Verify public direct reads/writes fail and service-role operations still work. Check any external tools that might rely on direct table access.
3. Configure Node 22.12+ for build/runtime. `netlify.toml` selects Node 22 for the build. Confirm the deployed function runtime also meets the Netlify functions v6 requirement.
4. Configure server-only `RATE_LIMIT_SECRET` (or existing `JWT_SECRET` fallback), `GEMINI_API_KEY`, the desired Gemini model, SMTP settings, and the chosen Google Calendar credential method. Refer to `.env.example`. Never add provider secrets under a `VITE_` name.
5. Deploy the matching function and frontend changes together after the migration. New public guards and booking/backup-code routines intentionally fail closed when the migration is missing.
6. Run staging smoke tests: admin login/2FA/reset, invitation verification, two simultaneous candidates competing for a slot, safe retry, cancellation, failed SMTP/Calendar behavior, contact receipt, subscriber loading, broadcast preview, and payment SDK behavior under the tightened CSP. Use designated test recipients only.
7. Confirm the scheduled `security-maintenance` function runs and prunes abuse counters older than two days. Invitation expiry is already enforced at access and booking time and derived in the admin UI; there is no need to rewrite audit records to an unsupported `expired` status.
8. Re-run build, security tests, lint, and dependency audit before release. Monitor 429/503 responses, mail failures, calendar reconciliation errors, and provider usage after deployment.

## Remaining work and limits

- **Durable side effects:** booking is transactional in PostgreSQL, but SMTP and Google Calendar are external systems. A process crash after reservation can still leave booking follow-up work unfinished. Deterministic event IDs and retry-safe booking prevent duplicate reservations; the new email outbox covers broadcasts, while interview calendar/email follow-up still needs to be moved to the same durable job model. Do not advertise exactly-once email delivery.
- **Bulk sends:** newsletter and ticket broadcasts now use phase 18 durable jobs with recipient-level idempotency, progress, leases, and reconciliation. Bulk interview invitations still use a synchronous function and should be migrated to the queue before large campaigns.
- **Other public workflows:** payment, organizer registration, escalation, password-reset, and ticket flows require their own end-to-end abuse and business-logic review. This pass does not certify every endpoint.
- **Live database/infrastructure:** read-only production checks confirmed the phase 17 rate-limit surface, interview-slot surface, phase 18 email-job tables, and `email_batch_status` RPC are reachable with the service role. Installed RLS policy details, storage bucket permissions, backup restore, secret rotation, and provider-quota verification still require an operations review. Historical SQL alone is not evidence of the complete live state.
- **Authentication:** admin JWTs remain accessible to browser JavaScript. The tightened CSP and sandboxed preview reduce exposure; a broader session design review should consider HttpOnly cookies, CSRF controls, enforced server-side enrollment requirements, and authenticator replay handling.
- **Abuse and delivery:** public signup still lacks double opt-in. Infrastructure rate controls, challenge verification, provider quotas, and notification retry policy need deployment-specific decisions. Local counters cannot guarantee no spam or quota exhaustion.
- **Spreadsheet resources:** upload and dimension limits help, but compressed workbook expansion still needs stronger resource isolation for hostile XLSX files. Upload is admin-authorized.
- **Performance and maintenance:** the spreadsheet chunk still exceeds Vite's size warning threshold. Existing lint warnings and large mixed-purpose components remain. Hiding warnings would not improve engineering quality.
- **Presentation:** the reviewed pages are clearer and mobile navigation is readable. Whether a site “looks AI-generated” is subjective; this was a targeted refinement, not a complete redesign or a claim about authorship.

## Technical references

- [PostgreSQL row locking](https://www.postgresql.org/docs/current/explicit-locking.html): basis for transactional reservation locking.
- [Google Calendar event insertion](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert): caller-specified event IDs and conference creation behavior.
- [Netlify function configuration](https://docs.netlify.com/build/functions/configuration/): execution limits and runtime configuration; large synchronous email loops remain a release concern.

## Continued performance and email enhancements

The follow-up pass adds the following implementation work:

- Public settings now use a dedicated unauthenticated endpoint with a short Netlify edge cache (`s-maxage=15`, stale-while-revalidate), while authenticated settings and forced refreshes remain uncached. The browser uses a five-minute local cache, request deduplication, cancellation, visibility-aware refresh, and a 60-second refresh interval.
- The homepage is route-lazy and the AI chat is loaded only after the visitor opens it. ExcelJS, the scanner, and background-removal models stay behind their feature boundaries. Motion-heavy homepage effects pause for hidden tabs, reduced motion, and out-of-view canvases.
- Website photographs imported with `?optimized` are rotated, resized to a 1600px ceiling, and emitted as WebP at quality 82 by `scripts/optimized-images.ts`. Original files remain available for print and email use. `scripts/measure-build.mjs` records initial JavaScript and image bytes.
- The measured initial JavaScript payload changed from 183,859 to 120,402 gzip bytes (34.5% lower). Bundled website image bytes changed from 35,703,782 to 10,617,459 (70.3% lower). These are build measurements; Lighthouse and real-user timings still need to be collected after deployment.
- `email-presentation.ts` is a shared final pass for every transporter, including legacy direct-send paths. It removes active content, canonicalizes TEDxAmman routes, preserves signed query strings and CID images, adds a preheader and accessible footer, and generates a plain-text alternative. `replyTo` defaults to the active authenticated sender.
- SMTP result handling now checks accepted/rejected recipients. A failure after message submission is marked uncertain and is never blindly retried. Connection failures before submission may retry. All transporters enforce TLS 1.2+, certificate verification, file/URL attachment restrictions, and bounded DNS/connection/socket timeouts.
- `setup_db_phase18_email_jobs.sql` adds service-role-only encrypted delivery batches and per-recipient jobs. `email-dispatch.ts` claims at most three leased jobs per minute, expires stalled leases into `REVIEW`, skips recipients who have unsubscribed, uses stable Message-IDs, and never silently duplicates a message. `admin-email-jobs.ts` and the Email Logs queue view expose progress, failed retries, cancellation, and reconciliation warnings.
- Newsletter sends receive signed, expiring List-Unsubscribe links. GET only displays the confirmation page; POST performs the unsubscribe update, protecting against link scanners.
- Local sample files generated by `npm run preview:emails` cover broadcast, ticket invitation, organizer invitation, and interview invitation layouts. They were visually checked at desktop and 390px phone width; no real message was sent.

### New release requirements

Apply phase 18 after phase 17 in staging, set a separately generated `EMAIL_JOB_ENCRYPTION_KEY`, and keep `EMAIL_JOBS_ENABLED=false` until queue smoke tests pass. Netlify scheduled functions run in UTC and have a 30-second limit; the dispatcher is intentionally bounded to remain within that limit. Scheduled functions only run automatically on published deploys. See the [Netlify Scheduled Functions documentation](https://docs.netlify.com/build/functions/scheduled-functions/) and [Netlify caching documentation](https://docs.netlify.com/build/caching/caching-overview/).

The broadcast UI now requires a UUID request key and reports `202 queued`; an existing deployment must not enable queue sends until the frontend and phase 18 database migration are deployed together. Existing ticket and sponsorship templates retain their detailed layouts, while the common transporter final pass enforces the same safety and navigation rules.

### Latest verification

- `npm run build`: passes browser TypeScript, Netlify function TypeScript, and Vite production build.
- `npm run test:security`: 30 tests pass, including queue leases, encrypted payloads, canonical links, SMTP ambiguity handling, unsubscribe tokens, cache isolation, booking concurrency, calendar behavior, and existing request/auth tests.
- `npm run lint`: 0 errors and 361 warnings. The warnings are pre-existing legacy typing and hook cleanup work; they do not block the build.
- `git diff --check`: clean after whitespace cleanup.
- `npm audit --audit-level=high`: no high or critical advisories at the time of this pass.

### Post-release verification

- Production deploy `6aaa657ee09bcdb060068a9f` was published on 16 September 2026 through Netlify CLI. The production URL is [tedxamman.org](https://tedxamman.org); the immutable deploy URL is [6aaa657ee09bcdb060068a9f--tedx-amman.netlify.app](https://6aaa657ee09bcdb060068a9f--tedx-amman.netlify.app).
- Netlify reports 37 ready functions, including scheduled `email-dispatch` (`* * * * *`) and `security-maintenance` (`17 2 * * *`). No deploy error was reported.
- Production HTTP checks returned the expected security headers, immutable one-year caching for hashed assets, a cacheable public-settings response with credentials stripped, `401` for unauthenticated admin and queue requests, and `400`/`no-store` for an invalid newsletter unsubscribe token.
- Production secrets `EMAIL_JOB_ENCRYPTION_KEY` and `RATE_LIMIT_SECRET` were generated independently and configured in Netlify. `EMAIL_JOBS_ENABLED=true` is enabled after the phase 18 surfaces were confirmed. Secret values were not printed or committed.
- No real recipient email, calendar write, booking, payment, or broadcast was triggered. The scheduled worker will process only queued jobs using the configured production credentials.
