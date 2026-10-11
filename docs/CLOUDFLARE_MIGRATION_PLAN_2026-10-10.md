# TEDxAmman: Cloudflare Free migration plan

Updated 11 October 2026, Amman time. The production website is live on Cloudflare Free with all 23 original secret bindings, active HTTPS, and the website’s existing admin authentication. The additional Cloudflare Access admin login was removed at the owner’s request on 11 October. Netlify is reversibly disabled; all three Cloudflare schedules are enabled. Two natural Cloudflare email-dispatch runs completed successfully. The hosting/scheduler handoff is complete; external transaction and sustained-load verification limits are recorded below.

All source changes are in `/Users/ahmadghazinazer/Data/Ahmad Al-Nazer/Projects/TEDxAmman Website/tedx_amman`.

Preview: <https://tedxamman-preview.ahmadghazinazer.workers.dev>.

Namecheap now shows `katelyn.ns.cloudflare.com` and `mario.ns.cloudflare.com`, verified after reloading its signed-in domain page. Cloudflare confirmed zone activation; some recursive nameserver caches still report Netlify during propagation. The old Netlify DNS zone now temporarily points apex/www IPv4 and IPv6 addresses to the verified Cloudflare edge, preserving its Google mail records. A temporary Netlify deployment recovered five hidden original keys through signed encrypted responses; the exact original deployment was restored and the helper deployment deleted. No customer test emails, manual application database mutations, or paid Cloudflare subscriptions were performed. Normal production scheduler execution resumed after handoff; it records service telemetry and performs its existing maintenance duties.

## What is working now

| Capability | Verified state |
| --- | --- |
| Workers Free | Account subscription verified; backend compressed to 2.84 MiB, below its 3 MiB package limit |
| Free static delivery | Public pages, JavaScript, CSS and images bypass Worker execution; immutable caching on hashed assets |
| Videos | All 15 deployed video files accept byte-range seeking on the preview; every media asset is below 25 MiB |
| Zero Trust Free | Enabled, $0 subscription; the production and preview admin Access applications were removed at the owner’s request on 11 October |
| Admin authentication | Website login, password, TOTP, session validation and role permissions retained; no additional Cloudflare login |
| Public data | Separate read-only speaker/team endpoints prevent Access from blocking public pages; admin credentials are stripped from these reads |
| Security headers | Existing CSP/security policy retained; preview excluded from indexing; query strings redacted in Worker observability |
| Domain TLS | Universal SSL certificate active for apex/wildcard; live HTTPS verified. Full (strict), TLS 1.2 minimum, TLS 1.3, HTTP/3 and HTTPS redirects/rewrites verified |
| Email DNS preservation | All five existing Google Workspace MX records and the existing SPF TXT record matched in the active zone; one MX record missed by the automatic scan was copied from the full Netlify export |
| Secrets | Preview receives four necessary Supabase bindings; all 23 real original production bindings are uploaded and their names verified. No masked placeholders remain |
| Automated email transport | Original active Supabase SMTP profile decrypts; SMTP TLS/authentication passed on the real Cloudflare edge after preserving the hostname during socket resolution. No messages sent; temporary probe removed |
| Google Calendar credentials | OAuth refresh and read-only event-list access passed both locally and from an isolated Cloudflare Worker. Gemini credential validation also passed from Cloudflare. Calendar writes/conferencing remain untested |
| Scheduled jobs | Netlify project reversibly disabled; drain window completed; exactly three original Cloudflare schedules enabled. Two natural email-dispatch runs had `ok` outcomes and service health recorded `succeeded`, with zero jobs processed. Preview jobs remain disabled |
| Database | Existing Supabase schema and records retained; host migration itself requires no new database migration |

Static asset requests that bypass the Worker are free and unlimited. API requests and the current video range adapter execute the Worker and consume its daily allowance. Workers Free has 100,000 requests/day and a 10 ms CPU limit per invocation; fitting the package does not establish CPU suitability. [Static billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

## Evidence and remaining limits

- Frontend build, function types, Cloudflare types, package coverage and credential scans passed. All 55 source functions are covered: 52 HTTP handlers and three scheduled handlers. Dist and both Cloudflare asset staging directories were scanned.
- 172 security/workflow tests passed; the recovery helper’s additional missing-build-context test also passed, including public read endpoints rejecting mutations/removing admin credentials and migration helpers rejecting masked or stale encryption keys.
- 16 local workerd checks passed: all handler imports, synthetic PDF/QR, spreadsheet round trip, JWT/password verification, request adapter, public speaker/team projections, disabled schedules, preview guards, and encrypted sponsorship email queue payload with all submitted fields and the existing three CC recipients.
- 37 initial checks against the actual Cloudflare preview passed: public pages/APIs, the then-enabled Access redirects, blocked submissions, immutable images, and byte ranges for all videos. The updated checks after Access removal are recorded below.
- 36 live production HTTP checks and 48 live production browser checks passed, in addition to the preview checks. Browser checks cover Chrome desktop, Android Chrome emulation, WebKit desktop and iPhone WebKit emulation. No page exceptions, horizontal overflow or broken local images were found. This is not physical-device or actual Edge/Safari certification.
- A temporary isolated Worker successfully generated branded QR codes and checked a synthetic bcrypt password at work factor 12. Six latest requests returned 200 and tail outcomes were `ok`; the Worker and its tail were removed afterward. The available tail did not report CPU durations, and the analytics query returned no samples. Heavy-operation CPU suitability under sustained use remains unproven.
- SMTP TLS/authentication succeeded on an isolated deployed Worker using the original active database profile. The Cloudflare bundle preserves the SMTP hostname instead of allowing Nodemailer to pre-resolve it to an IP; Node/Netlify behavior and certificate verification are retained. The first remote probe identified a socket failure; the revised transport then returned 200. No `sendMail` was invoked and the temporary Worker/secrets were removed.
- Google OAuth refresh and event-list reading succeeded using the existing Calendar events scope. A calendar metadata read was outside that scope and returned 403; the relevant event-list endpoint returned 200. No events were created, modified or deleted.
- Actual customer email delivery/CC receipt, Calendar meeting/conference creation, bank checkout/callbacks, and production admin writes were not exercised by synthetic/read-only checks. Natural production scheduled jobs are observed separately after handoff.

Evidence JSON is generated under ignored `.cloudflare/`. The full authoritative DNS export and settings rollback snapshots are stored privately outside the repository under `~/.config/tedx-cloudflare/`; no tokens or email configuration values appear in this document.

## Free benefits to use deliberately

| Service | Decision |
| --- | --- |
| Workers/static assets/CDN | Implemented on the live production site and preview; static-first routing retained |
| Access/Zero Trust | Available on the Free account; admin Access applications removed at the owner’s request on 11 October. Free supports up to 50 users. [Plan](https://www.cloudflare.com/plans/zero-trust-services/) |
| HTTPS, TLS and HTTP/3 | Active Free zone and Universal SSL certificate verified; production HTTPS and HTTP/2 verified. HTTP/3 is enabled; actual HTTP/3 negotiation was not tested. Full (strict) verifies origin certificates. [TLS](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/), [HTTP/3](https://developers.cloudflare.com/speed/optimization/protocol/http3/) |
| Images transformations | Available Free allowance: 5,000 unique transformations/month. Not enabled in site routing yet; retain current optimized WebP assets and introduce only bounded widths with fallback to originals after domain activation. Hosted Images storage/delivery is paid. [Pricing](https://developers.cloudflare.com/images/pricing/) |
| Stream | Not activated: video storage and delivery are paid. Current MP4 assets already fit static hosting. [Pricing](https://developers.cloudflare.com/stream/pricing/) |
| R2 | Not needed for current assets; reconsider if individual files exceed the static file limit. Its free allowance is metered, not unlimited |
| Turnstile | Optional next enhancement for abusive public form traffic. Requires frontend tokens, server validation and accessibility testing; not installed merely to activate another product |
| Analytics/logs | Preview observability enabled with URL query redaction; track Worker requests/errors/CPU and stay within Free retention/usage limits |
| D1, KV, Queues, Workers AI | Not introduced: the current Supabase database, transactional email queue and existing AI provider remain in place. Adding parallel stores would create migration work without a demonstrated benefit |

Cloudflare's free allowances do not remove the existing Supabase, Google Workspace, bank or AI provider limits/costs. No automatic paid fallback or purchase is configured.

## A–Z execution order

| Step | Action and acceptance condition | Status |
| --- | --- | --- |
| A | Confirm the original source folder and preserve all existing local changes | Done |
| B | Inventory pages, HTTP functions, jobs, external providers and media | Done |
| C | Export existing secrets privately; recover original masked values and keep encryption keys, token peppers and JWT secret unchanged | Done: originals recovered; no key rotation |
| D | Export the complete authoritative DNS zone, including selectors a DNS scan may miss | Done |
| E | Preserve email/verification records in the pending Cloudflare zone; keep mail records unproxied | Done |
| F | Rebuild frontend and keep every static file within hosting limits | Done |
| G | Adapt function request/response handling, trusted client IPs, binary bodies and error responses | Done |
| H | Package server images/font metrics and verify Node compatibility for PDF, QR, mail and spreadsheet libraries | Done locally; QR/password and SMTP authentication remote probes passed |
| I | Separate public data endpoints from protected admin names; reject public endpoint writes | Done |
| J | Configure Free Access allowlist without broad bypass policies | Initially done; removed on preview and production at the owner’s request on 11 October |
| K | Deploy read-only preview with writes/jobs disabled and no public version URLs | Done |
| L | Verify cache headers, public pages and all video range requests | Done |
| M | Verify desktop and mobile browser rendering and public data fetches | Done in Chrome/WebKit emulation |
| N | Collect trustworthy CPU metrics for cold/warm PDF, QR, bcrypt, exports and mail composition; establish that Free is reliable for the required workloads | Open |
| O | If a workload exceeds Free limits, move/optimize that workload using an appropriate existing backend or an explicitly reviewed alternative; never weaken password hashing or silently upgrade | Conditional |
| P | Stage production secrets on the final Worker only when its environment is complete; reject masked placeholders, verify required bindings and optional Google auth alternatives | Done: 23 original bindings verified on production Worker |
| Q | Verify live SMTP connection/authentication and controlled test delivery with full information/CCs; verify Google credentials in an isolated test calendar | SMTP auth passed remotely; OAuth/event reads and Gemini credentials passed remotely. Actual test sends and calendar writes were deliberately not performed |
| R | Exercise Bank al Etihad sandbox checkout, signature checks, callbacks, retry/idempotency, expiry and capacity; do not create live purchases as a readiness test | Open; sandbox access needed |
| S | Preserve application authorization on private admin APIs and public read access | Done: additional Access login removed at the owner’s request; unauthenticated private production APIs return 401 |
| T | Preserve public callback, invitation, interview, unsubscribe, ticket download and scanner behavior; verify redirects do not intercept POST callbacks | Open for external integrations |
| U | Prepare final Worker routes, edge certificates and canonical www redirect; snapshot the exact Netlify production deploy for rollback | Done: routes/certificate active; www → apex 308 preserves paths, query strings and POST methods |
| V | Present final production readiness, precise DNS changes, scheduler handoff and rollback for the user's cutover approval | Authorized by the user, including registrar/browser control and necessary Netlify deployment |
| W | Change registrar nameservers only after complete DNS parity; handle DNSSEC/DS records deliberately and verify mail/verification records at the new authoritative servers | Saved and activated by Cloudflare; recursive propagation continues; no DS record at the parent |
| X | Route website traffic to Cloudflare, verify HTTPS/CSP/assets/public APIs and controlled checkout/email/admin workflows immediately | Website, public API, media and headers passed; initial Access checks passed before its subsequent removal. Real customer checkout/mail/admin writes not used as tests |
| Y | Stop the old Netlify scheduler, then enable exactly one Cloudflare scheduler. Preserve email queue encryption and idempotency; never run both dispatchers concurrently | Done: Netlify disabled, drain window completed, Cloudflare enabled with original keys |
| Z | Observe errors, CPU, quota, mail queues and payments; retain rollback until stable, then retire obsolete Netlify infrastructure | Initial observation passed: two natural dispatcher runs succeeded, zero jobs processed. Keep disabled Netlify backup/DNS during propagation; sustained-load and real transaction checks remain open |

## Cutover and rollback details

Namecheap delegates to `katelyn.ns.cloudflare.com` and `mario.ns.cloudflare.com`; Cloudflare's zone is active. The original Netlify DNS zone is retained for cached delegations: only the four NETLIFY/NETLIFYv6 website records were replaced with verified Cloudflare A/AAAA addresses at 120-second TTL. Google mail records were preserved. This bridge is temporary during propagation, not a permanent external DNS configuration using Cloudflare IPs. The original records are backed up privately.

Netlify blocked the schedule-removal deploy because account credits were exhausted (HTTP 403). After verifying the Cloudflare website and allowing six minutes for old website address caches, its documented reversible project-disable operation succeeded. The original deploy/configuration remains stored; the project is not deleted. Netlify DNS is separate and remains available. Allow old in-flight scheduled invocations to drain before enabling Cloudflare jobs. [Netlify project disable](https://docs.netlify.com/manage/projects/disable-project/).

Do not replace Google Workspace MX/SPF/DKIM/DMARC records with Cloudflare Email Routing. This migration changes website hosting, not the mail provider. Copy any DNS changes made since the private export immediately before cutover. Preserve subdomains, verification TXT records, and certificate restrictions; review DNSSEC with the registrar before changing nameservers.

## Google Workspace and the environment inventory

Namecheap is the registrar, Cloudflare is the new authoritative DNS provider, and Google Workspace continues serving email. Netlify DNS remains temporarily for cached delegations. Moving website hosting does not require moving Gmail accounts. Cloudflare's active zone has all five Google MX records (including their original priorities) and the existing SPF TXT record. The authoritative export contains no Google verification TXT, DKIM selector, or DMARC record; those must not be described as copied or recreated with guessed values. Keep the already verified Workspace domain and its existing mail configuration. Recheck the full DNS export immediately before cutover. [Google MX guidance](https://support.google.com/a/answer/87127), [Google verification guidance](https://knowledge.workspace.google.com/admin/domains/verify-your-domain-with-a-txt-record).

The 26 listed Netlify variable names are inventoried. `NODE_VERSION` is a build setting; `ALLOWED_ORIGIN` and `EMAIL_JOBS_ENABLED` are explicit Cloudflare runtime settings. The other 23 become bindings, with only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` also intended for public frontend builds. Supabase service keys, SMTP passwords, OAuth secrets, JWT keys, encryption keys and peppers stay server-only. Alert/CC/archive recipients and provider configuration must carry over as well.

Seven production values are write-only in Netlify and exported as masked placeholders. Netlify's UI/API/CLI cannot reveal those originals. The original project's SMTP encryption key was cryptographically verified against the active Supabase SMTP profile. The local bank token matches the visible production suffix, but bank provider validation remains pending. The following five originals were recovered through the temporary signed, encrypted Netlify production helper:

- `ADMIN_RESET_PEPPER`
- `EMAIL_JOB_ENCRYPTION_KEY`
- `INVITATION_ACCESS_SECRET`
- `INVITATION_TOKEN_PEPPER`
- `RATE_LIMIT_SECRET`

The local reset pepper and email queue key differed from the production suffix and were rejected. Exact current production originals were recovered and stored privately with restrictive permissions. All 23 bindings are now staged on Cloudflare. Fifteen sampled historical payloads decrypted with the preserved key; two historical payloads did not. There were no QUEUED/SENDING jobs affected. Historical failures were left unchanged; no messages were resent and no encryption keys rotated. The temporary recovery deployment reused all 456 public file digests and 53 original function packages, restored the original publication, and was then deleted.

Google OAuth credentials authorize the website's Calendar integration; they are separate from Google Workspace DNS verification. SMTP variables authorize automated website mail; preserving MX/SPF alone does not prove website email delivery. SMTP authentication and Google event reads are now verified; actual message delivery/CC receipt and Calendar meeting creation have not been exercised as migration tests. Existing production configuration and provider authentication are preserved; normal production workflows resume at handoff.

Keep Netlify's last working deploy, configuration, DNS zone, and private original DNS snapshot available. For a failure, disable the Cloudflare scheduler first and confirm it stopped; re-enable the original Netlify project, verify its existing deploy and scheduler, then remove the two Cloudflare Worker routes so its retained Netlify origin serves website traffic. Restore original website DNS records from the private snapshot if cached delegations need to follow that rollback. Never re-enable Netlify execution while Cloudflare's dispatcher remains enabled. Prefer a website-routing rollback over another registrar nameserver change when feasible; nameserver changes have propagation delays.

Database mutations committed before rollback remain in Supabase. Never roll back by restoring an old database snapshot over current ticket purchases, speaker changes, sponsor requests, or queued mail.

## Repeatable local commands

Use Node 22.12 or newer from the original project directory.

```sh
npm run cloudflare:build
npm run test:security
npm run cloudflare:test
npm run cloudflare:check
npm run cloudflare:dev
```

Local Cloudflare preview: <http://localhost:8892>. It is intentionally read-only.

```sh
npm run cloudflare:verify-preview
npm run cloudflare:browser-preview
npm run cloudflare:inventory
```

These audit commands do not submit customer forms or change production records. `cloudflare:deploy:preview` rebuilds/tests and uploads only the read-only Cloudflare preview; it does not deploy Netlify or switch the live domain. Access, pending-zone settings and pending-zone mail preparation have separate narrowly scoped scripts. Their source and safeguards should be reviewed before rerunning them.

## Production verification and updates

Production is <https://tedxamman.org>; apex and www routes are attached to Cloudflare. A Free zone redirect sends www to the canonical apex with HTTP 308, preserving paths, query strings and POST methods. GET and harmless POST `/__health` redirect checks passed without following a customer/provider action. The production `workers.dev` address and version preview URLs remain disabled. Admin pages open directly to the website’s existing login/TOTP. Private production admin APIs reject missing or invalid website credentials with HTTP 401; preview admin APIs retain their read-only HTTP 503 guard.

After the initial guarded handoff, future production updates retain the enabled scheduler mode and require the saved activation receipt plus a matching already-enabled remote Worker. Run the build and checks above, then `node scripts/cloudflare/deploy-production.mjs --deploy` with Node 22 from the original folder. This updater cannot perform the initial scheduler handoff. `node scripts/cloudflare/verify-production.mjs` makes public reads and checks that private admin APIs reject missing or invalid credentials; `node scripts/cloudflare/browser-preview.mjs --production` audits the live public pages while blocking submissions and external provider requests.

Keep the disabled Netlify project for rollback and its DNS zone for at least 48 hours of propagation. Its temporary website A/AAAA addresses are not needed by the new Cloudflare authoritative zone. Do not delete the Netlify team account or DNS zone while cached delegations may still use it. The project/deployment/configuration and DNS zone were not deleted. Only the four obsolete website NETLIFY/NETLIFYv6 records were replaced during the temporary DNS bridge; their original snapshot is stored privately.

Final evidence: `.cloudflare/production-routing.json`, `production-access-state.json`, `production-tls-verification.json`, `remote-production-verification.json` (38 current checks), `browser-production-verification.json` (48 checks), `old-dns-bridge.json`, `netlify-scheduler-handoff.json`, `production-scheduler-activation.json`, `production-jobs-observation.json`, and `canonical-redirect-verification.json`. Google Public DNS also returned all five Google MX targets and the original SPF after activation. The temporary scheduler observation tail was deleted; no manual dispatch or test customer messages were sent.


## Google Workspace verification follow-up — 11 October 2026

Google Admin was inspected in the authenticated Workspace administrator session. `tedxamman.org` remains **Verified** and Gmail is **ON for everyone**. All five legacy Google MX records match Google recommendations; SPF is **Complete**. The existing 2048-bit Google DKIM public key was missing in DNS. It was copied directly from Google Admin, validated as an RSA public key, and published at `google._domainkey.tedxamman.org` on Cloudflare without rotating the key or stopping Google signing. The same public key was added to the retained old DNS zone to cover cached delegations during propagation.

Google Admin now reports **DKIM: Complete**, **SPF: Complete**, and the domain email setup status **All ok**. Both Cloudflare authoritative nameservers, Google DNS (8.8.8.8), and Cloudflare DNS (1.1.1.1) resolve the exact DKIM value. No user account, mailbox, message, mail routing, MX priority, or SMTP credential was changed; no real email was sent as a test. Evidence: `.cloudflare/google-workspace-verification.json` and the two associated Google Admin screenshots.

## Admin login preference — 11 October 2026

At the owner’s request, the extra Cloudflare Access login was removed from both TEDxAmman production (apex/www admin pages and `admin-*` APIs) and preview. The complete former application configurations and policies were backed up privately before removal. Unrelated Access applications were preserved; no hosting, mail DNS, secret, scheduler, database or website authentication setting was changed.

`cloudflare/access-policy.json` records the disabled preference. Both Access setup scripts now refuse to reinstall the login gate while that preference is disabled. The application’s password, TOTP, JWT/session validation and role checks remain in place. Production HTTP verification passed 38 checks, preview verification passed 37 checks, and all 18 local security tests passed. Live browser checks confirmed the normal website login and protected-route redirect in Chrome desktop, Android Chrome emulation, WebKit desktop and iPhone WebKit emulation, without submitting credentials. These checks do not certify physical devices or an authenticated admin session.

Private evidence: `.cloudflare/admin-access-removal.json` (including the backup path), `.cloudflare/admin-login-direct-verification.json`, `.cloudflare/admin-access-security-tests.log`, and the updated remote verification receipts.
