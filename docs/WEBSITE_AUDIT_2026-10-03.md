# TEDxAmman website and admin audit — 3 October 2026

The local enhancement and verification pass is complete. The production site is currently blocked by Netlify `usage_exceeded`; production workflows cannot be certified while that response is active. Changes have not been deployed, and the two new database migrations have not been applied to the live database.

## Verified results

| Check | Result | Evidence |
| --- | --- | --- |
| Production frontend build and server-function TypeScript checks | Passed | `npm run build`, `npm run check:functions` |
| Security, database, checkout, email and Calendar workflow tests | 70 passed; 0 failed | `npm run test:security` |
| Responsive route smoke test | 56 routes at 1440px and 390px; 112 passed | `outputs/website-audit/browser-verified.json` |
| Browser interaction regressions | 14 passed; 0 failed | `outputs/website-audit/browser-workflows.json` |
| Lint | 0 errors; 426 existing/remaining typing, hooks and cleanup warnings | `npm run lint` |
| Runtime dependency audit | 0 reported vulnerabilities | `outputs/website-audit/runtime-dependency-audit.json` |
| SMTP authentication | Passed against the current configuration, without sending mail | `outputs/website-audit/smtp-preflight.json` |
| Client bundle secret check | 9 configured server secrets checked across 170 JS/HTML files; none found | `outputs/website-audit/client-secret-check.json` |
| Initial static JavaScript | 378,684 → 283,997 bytes; gzip 121,175 → 91,354 bytes | `outputs/website-audit/build-verified.json` |

The JavaScript figures measure the entry bundle and its static imports, approximately 25% smaller. They do not mean the entire website transfers 25% less data or loads 25% faster: route chunks, asynchronous animation features, images and external services still contribute. No production Lighthouse/Core Web Vitals score is claimed while Netlify is unavailable.

The browser tests use local API fixtures and block off-origin traffic. They establish rendering and the tested interaction/error behavior, rather than live database writes or external delivery. Database transaction tests use local PGlite PostgreSQL fixtures; competing-operation cases run in that local engine, not a production load test against multiple PostgreSQL connections. Live Supabase table availability was checked read-only; real attendee records were not changed. Your earlier Home, Speakers, Sponsors, speaker-data edits and one-off maintenance scripts were preserved.

## Implemented fixes

### Ticket purchase and admission

- Public sales are now checked on the server. Coming Soon/closed sales, hidden/internal classes, sale-date restrictions and unavailable inventory cannot be bypassed through direct requests.
- Public ticket cards use live public availability, hide nonpublic classes and disable checkout until availability is verified. Failed availability reads have a retry control.
- Checkout reserves finite capacity under a row lock, enforces promo total/per-email limits, consumes the payment session, creates the order and every ticket, and records the audit in one transaction. Ticket/audit failures roll everything back, including promo usage and the payment session.
- Public checkout remains pending until payment is verified. Browser SDK success is not treated as bank settlement proof.
- Check-in rejects unpaid/awaiting-verification and cancelled tickets. Eligibility, one-time admission and audit recording happen together; duplicate scans are rejected.
- Admin payment changes synchronize the order and all linked tickets atomically with the audit. A failed audit leaves their statuses unchanged.
- Fixed registration and organizer deletion routing. Registration deletion now targets the ticket ID sent by the dashboard and reports success only after confirmed deletion.
- Inventory and scanner reports read beyond Supabase's normal 1,000-row limit. Inventory remaining capacity accounts for pending public ticket reservations and excludes failed/refunded/cancelled allocations.
- Promo creation/editing validates discount amounts, usage limits, dates and ticket classes. Historic stringified allowed-ticket lists are normalized, and deactivation no longer writes a nonexistent `active` column.

### Admin access and controls

- Schedule, webhook and sponsor-pipeline endpoints use the shared live-session verifier, role checks and consistent CORS. Revoked sessions, setup-only tokens and tampered tokens are rejected.
- Shared permissions align admin navigation, quick actions, global search and the main admin API. Search uses the actual `full_name` ticket column and queries only records accessible to the user's role.
- Authenticated 401 responses clear the local admin session. Expiry checks run more frequently and on window focus. Failed service reads return a service error rather than incorrectly expiring the session where corrected.
- Admin pages do not render before the 2FA check succeeds. Verification errors offer a retry; they cannot silently expose child dashboard views.
- Schedule changes no longer report success after an HTTP failure. New-session cancellation removes its draft. Dragging changes local order, then a single explicit Save order commits the full validated order atomically; failures restore the saved order.
- The speaker nominations quick toggle now calls a validated PATCH, changing only its field and its audit together. It no longer sends an incomplete full-settings PUT.
- Added the missing volunteer-application control and door/open/end-time editors, along with database persistence and public settings mapping. Failed authenticated settings reads no longer supply editable fallback defaults.
- Inventory failures have a persistent error/retry control and prevent capacity edits until the live data loads. Sponsor-pipeline failures are visible and deal updates validate/whitelist editable fields, including legitimate 0% confidence.
- Replaced the outdated ReactQuill wrapper with a controlled Quill 2 editor and verified editing in the browser.
- Removed the dashboard's incomplete notification-bell control.

### Kiosk and scanner

- Kiosk Mode was calling an unsupported `scan` action on the wrong endpoint. It now calls the verified check-in endpoint and is available to the correct scanner role after a successful 2FA check.
- Added manual ticket-ID/QR-URL entry for camera problems, duplicate-request protection, and cleanup of camera/reset timers.
- Replaced the fake “Printing your badge…” claim with a real Print badge button and a printable badge layout. Physical camera permission, QR recognition, paper size and printer output still require testing on the event device.
- Scanner refresh work pauses when the document is hidden; initialization retries and audio contexts are cleaned up.

### Public site, loading and metadata

- Reduced the static bootstrap by loading animation features asynchronously; the user's reduced-motion preference is respected. Existing route, spreadsheet-export, chat and background-removal code remains lazy.
- Volunteer and talk forms only display success after an accepted HTTP response. Talk submissions remain on the branded page; failed submissions retain their entries and permit retry. Added the missing volunteer role declaration for Netlify form detection.
- Corrected talk-form input contrast and added accessible names for those controls and schedule editing.
- Added a real 1200×630 default social-share image; removed inaccurate Arabic hreflang metadata pointing to the same English page.
- Corrected canonical handling, duplicate site-name titles and conflicting static/dynamic metadata ownership. Admin, invitation and missing pages receive noindex directives; admin responses also have an X-Robots-Tag header.
- Event structured data avoids invalid-date exceptions. Analytics script loading is deferred.
- Updated vulnerable runtime packages, including Nodemailer. Pinned Quill to the checked version. Runtime audit reports zero vulnerabilities. Updated the lint toolchain and removed obsolete Nodemailer type declarations.

### Webhook safety and truthful behavior

- Webhook CRUD and test failures are surfaced instead of claiming success. Test URLs must be public HTTPS addresses and cannot contain credentials or redirect into private networks.
- DNS addresses are checked and pinned; lookup/request timeouts are bounded. Test payloads use an HMAC signature instead of sending the raw secret as a header. These controls follow the [OWASP SSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).
- The dashboard accurately explains that endpoint configuration and test pings work, while automatic event dispatch has not been implemented.

## Coverage by area

| Area | Local coverage | Remaining production proof |
| --- | --- | --- |
| Public pages: Home, About, Speakers, Schedule, Tickets, Talks, Sponsors, Contact, Location, Team, Theme, Legacy, Media, FAQ, legal and campaign pages | Route rendering at both widths, error boundary/overflow/local-image checks; selected visual screenshots | Real external embeds and deployed headers/cache behavior |
| Invite, organizer invite and interview pages | Route rendering; existing token, booking, decision, import, rate-limit and Calendar tests | Controlled live invite/booking with Calendar credentials |
| Login, password reset and 2FA | Route rendering; session/signature/revocation/recovery-code tests; browser gate-failure/retry/session-expiry cases | A live login and recovery using your own account |
| Dashboard/search | Role-aware action/search tests; newer search responses win; overview renders | Actual totals after deployment/migrations |
| Registrations/unpaid/promo/inventory | Delete/search/promo/authorization/pagination tests; inventory failure/retry; transactional payment tests | Controlled paid/unpaid order and exports with production data |
| Issue ticket/invoices/email logs | Route rendering, typed function build, existing branded QR/email/PDF-related tests | Controlled issuance, invoice creation/download/resend; recipient delivery |
| Scanner and kiosk | Atomic eligibility/duplicate/audit tests; browser manual kiosk check-in and duplicate rejection | Physical camera and printer |
| Website settings/page controls/schedule | Persistence/atomic-setting tests; quick toggle, failed save and cancellation browser tests | Apply migrations, reload public pages after controlled admin saves |
| Speaker/team management | Route rendering; existing asset/background-removal paths remain lazy | Controlled image upload/cutout and persistence in the configured storage bucket |
| Broadcast/outreach/pipeline/newsletter/contacts | Route rendering; editor/browser and existing queue/SMTP tests; pipeline permissions/field validation reviewed | Controlled recipient selection, actual delivery, and inbox/provider behavior |
| SMTP profiles/admin users/audit logs | Route rendering, auth/role/security tests, existing profile/preflight tests and live SMTP authentication | Controlled account lifecycle, profile rotation and production audit review |
| Webhooks | Route rendering, authentication/private-address rejection and test-path review | Ping an endpoint you control; automatic dispatch remains a feature gap |

## Outstanding gaps and limits

1. **Apply migrations 27 and 28 before deploying the matching frontend/functions.** This is required for check-in, payment changes, settings toggles, schedule reorder and checkout. They were verified locally and remain unapplied to live Supabase.
2. **No bank settlement/reconciliation callback is implemented.** Public card/wallet orders deliberately remain PENDING; authorized admin verification is still required. Automatic card-paid issuance requires the bank's documented authenticated callback and approved integration testing.
3. **Automatic webhook event delivery is absent.** Configuration and signed test pings are supported, but there is no durable dispatcher/retry queue wired to the listed events.
4. **Volunteer and published-talk submissions use Netlify Forms.** They are not integrated into a custom dashboard inbox. Contacts/newsletter/nominations/organizer registrations have their separate existing storage/views. Verify Netlify Forms detection after deployment.
5. **Pending public orders hold capacity until their status is resolved.** Capacity 0 remains unlimited. There is no new automatic abandonment/hold-expiry job; staff should resolve abandoned orders before treating seats as available. Manual admin issuance remains an intentional privileged workflow and can issue allocations outside the public checkout capacity enforcement.
6. **Legacy lint cleanup remains:** 426 warnings. Lint has zero errors, but this is not a fully strict, warning-free TypeScript conversion. Five development packages remain flagged through the same transitive braces advisory in Tailwind 3/globbing dependencies; the runtime audit is clear. Avoid a forced Tailwind 4 migration without a separate styling regression pass. [Reported braces advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm).
7. **Large optional admin tools remain:** the background-removal model/runtime assets contribute heavily to the ~274 MB static deployment. They load when that admin feature is used, not as part of the initial public entry bundle. Spreadsheet export also retains its large lazy ExcelJS chunk.
8. **No production load test or full live integration certification was performed.** Actual bank capture, recipient delivery, Calendar permissions, storage uploads, camera scanning and printer output require controlled post-upload checks. No real recipients were messaged and no production tickets/orders were modified during this audit.

The `outputs/` evidence files above are local generated artifacts and are deliberately excluded from Git. Rerun the documented checks to produce fresh reports from a checkout.

## Reproduce and keep the checks

```sh
npm ci
npm run lint
npm run test:security
npm run build
npm run check:performance
npm audit --omit=dev --audit-level=high
```

For browser tests, start `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort` in one terminal, then run `npm run test:browser` in another. The default uses installed Chrome; alternatively run `npx playwright install chromium` and set `AUDIT_BROWSER_CHANNEL=chromium`. `AUDIT_BASE_URL` overrides the preview URL. Browser fixtures prevent external mutations and mail sending.

CI now runs lint, the security/workflow tests, build, a 100 KB gzip bootstrap budget, runtime audit, and the responsive/browser suites. The CI definition was updated locally; a remote GitHub Actions run has not been claimed.

Follow `docs/NETLIFY_UPLOAD_2026-10-04.md` for tomorrow's deployment and controlled post-upload checks.
