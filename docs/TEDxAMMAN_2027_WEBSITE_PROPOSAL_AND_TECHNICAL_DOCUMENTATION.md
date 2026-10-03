# TEDxAmman 2027 Website

## Product Proposal, Architecture, Security, and Operations Manual

**Document status:** Production release

**Prepared:** 9 August 2026

**Conference date:** Confidential internal target; public date-surprise mode enabled

**Theme:** To Be Announced

**Venue:** Roman Theatre, Downtown Amman (administrator-editable)

**Production platform:** Netlify + Supabase

> This document describes the system implemented in this repository. It intentionally excludes passwords, API keys, SMTP app passwords, database credentials, invitation secrets, and recovery OTPs.

---

## 1. Executive summary

The TEDxAmman platform is a React single-page application and an internal operations system for the 2027 conference. It combines the public conference experience with ticketing, payment reconciliation, invitation access, team management, sponsorship outreach, website controls, email operations, check-in scanning, and a role-controlled administration portal.

The release architecture has four defining properties:

1. **One source of truth.** Conference date, theme, venue, lifecycle states, social links, video, announcements, and public availability are stored in Supabase and changed through authenticated Netlify Functions.
2. **Server-enforced administration.** Hiding a button is not considered authorization. Every sensitive function validates the administrator session and role on the server.
3. **Traceable operations.** Critical mutations write permanent audit records, while outbound messages write delivery lifecycle records to `email_logs`.
4. **Fail-closed ticketing.** Public checkout values are recalculated on the server. A public checkout remains pending until payment is reconciled by a trusted server callback or an authorized ticketing administrator. No usable QR ticket is sent for an unverified payment.

The visual system follows the established TEDxAmman language: black foundations, white editorial typography, TED red accents, real conference photography, restrained motion, and clear operational states. It avoids decorative dashboards or actions that only simulate a backend change.

---

## 2. Platform architecture

```mermaid
flowchart LR
    Visitor["Public visitor"] --> SPA["React 18 + Vite SPA"]
    Admin["Authorized administrator"] --> SPA
    Scanner["Check-in operator"] --> SPA
    SPA --> Functions["Netlify Serverless Functions"]
    Functions --> Auth["Custom JWT + RBAC verification"]
    Functions --> Database["Supabase PostgreSQL"]
    Functions --> Storage["Supabase Storage"]
    Functions --> SMTP["Active encrypted SMTP profile"]
    Functions --> Bank["Bank al Etihad payment gateway"]
    Database --> Logs["Audit, email, access, and payment records"]
    GitHub["GitHub main branch"] --> Netlify["Netlify build and deploy"]
    Netlify --> SPA
    Netlify --> Functions
```

### Technology stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 18, TypeScript | Public website and administration UI |
| Routing | React Router | Public and protected route composition |
| Build | Vite 6 | Bundling, code splitting, asset hashing |
| Styling | Tailwind CSS | Responsive TEDxAmman visual system |
| Motion | Framer Motion | Controlled transitions and cinematic reveals |
| Icons | Lucide React and React Icons | Consistent interface symbols |
| Charts | Recharts | Administration analytics |
| Scanner | html5-qrcode | Gate QR validation |
| Documents | PDFKit, QRCode, ExcelJS | Tickets, receipts, invoices, and exports |
| Backend | Netlify Functions, Node.js | Trusted API and workflow boundary |
| Database | Supabase PostgreSQL | Operational system of record |
| Storage | Supabase Storage | Team imagery and controlled media |
| Email | Nodemailer + runtime SMTP profiles | Transactional and administrative delivery |
| Hosting | Netlify | CDN, TLS, functions, redirects, headers |

### Request model

- The browser uses the publishable Supabase key only for explicitly public data.
- Administrative writes go through role-checked Netlify Functions using the server-only Supabase service role.
- Server secrets stay in Netlify environment variables or encrypted database fields.
- The SPA fallback redirect sends route requests to `index.html` without interfering with `/.netlify/functions/*`.

---

## 3. Public website inventory

| Route | Function |
|---|---|
| `/` | Main 2027 homepage, conference story, idea-search video, social links, countdown/date reveal, highlights, calls to action |
| `/about` | TEDxAmman purpose, context, and conference positioning |
| `/speakers` | Speaker programme and profiles |
| `/schedule` | Conference schedule and programme flow |
| `/tickets` | Ticket tiers, seating map, promo validation, checkout, payment and pending reconciliation states |
| `/past-talks` | Previous talks and conference archive |
| `/sponsors` | Partner and sponsorship presentation |
| `/contact` | Public contact routes and conference information |
| `/location` | Venue details, access, and maps |
| `/join-team` | Team application pathway |
| `/gathering` | Conference gathering content |
| `/faq` | Frequently asked questions |
| `/happynewyear` | Seasonal campaign page |
| `/legal` | Terms, privacy, ticket conditions, and policies |
| `/ourteam` | Dynamic team registry sourced from Supabase |
| `/publishtalk` | Talk publication information and form |
| `/nominate` | Speaker nomination experience and lifecycle state |
| `/deadsea` | Dead Sea conference experience page |
| `/theme` | Dynamic theme page |
| `/legacy` | 2025 legacy conference experience |
| `/media` | Media and press material |
| `/coming-soon` | Global coming-soon landing page |
| `/invite` | Controlled complimentary/free-ticket invitation route |
| `/org-invite` | Controlled organizer invitation and onboarding route |

The alias `/team` redirects to `/ourteam`. Unknown public paths render the designed not-found experience. Hidden pages return not found, while paused or stopped pages display an explicit temporary-unavailable state.

### Global content controls

- **Coming Soon mode:** an immediate, confirmed, audit-logged control replaces every public URL with the animated TEDxAmman coming-soon experience while leaving the protected admin portal available. It cannot be overwritten by a stale general-settings form.
- **Page state:** each managed route can be live, hidden, paused, or stopped.
- **Conference date:** updates public date references through the central settings context while retaining an internal planning value.
- **Date surprise mode:** currently enabled. It replaces the exact date across public pages, metadata, schedules, sponsorship messages, and the chatbot with controlled reveal copy. The unauthenticated settings API also redacts the stored date; only an authorized settings request can retrieve it.
- **Theme:** name, tagline, and details are centrally managed.
- **Venue truth state:** the Roman Theatre is restored as the current venue. Website Settings includes editable name/map fields and a safe one-click Roman Theatre restore action.
- **Lifecycle states:** tickets, nominations, and sponsorships can independently be open, closed, coming soon, or sold out where applicable.
- **Announcement bar:** an optional navigation announcement supports text and a validated internal or HTTPS link.
- **Livestream:** can be enabled only when a valid stream URL is saved.
- **Social and contact links:** centrally managed and used by public components.

---

## 4. Administration portal

### Administrator roles

| Role | Intended responsibility |
|---|---|
| Super Admin | Full system control, security, users, SMTP, settings, audit, ticketing, and content |
| Ticketing Manager | Registrations, pending payments, ticket issue, promo codes, invitations, and scanner workflows |
| Content Manager | Website settings, page controls, and team registry |
| Communications Lead | Broadcast messages and sponsor outreach |
| Check-in Scanner | Gate scanner only |
| Read-only Viewer | Approved operational views without mutation rights |

The two protected Super Admin identities are:

| Person | Username | Password-recovery mailbox |
|---|---|---|
| Ahmad Al-Nazer | `ahmadnazertedxamman` | `ahmadghazinazer@gmail.com` |
| Tareq Sarayji | `tareqsarayjitedxamman` | `tareqsarayji@gmail.com` |

These usernames are explicitly protected from deactivation, deletion, role reduction, or recovery-mailbox reassignment by ordinary administrator-management operations.

### Administration modules

| Route | Module | Real operation |
|---|---|---|
| `/admin` | Overview | Live registration, revenue, inventory, promo, and operational metrics |
| `/admin/registrations` | Registrations | Search, inspect, export, cancel/reactivate, and deliver eligible tickets |
| `/admin/unpaid` | Unpaid & abandoned | Pending-payment review and export |
| `/admin/promo-codes` | Promo codes | Create, edit, deactivate, limit, date, and ticket-tier restrictions |
| `/admin/issue-ticket` | Ticket issue | Authenticated manual, gifted, complimentary, guest, team, or sponsor allocation |
| `/admin/broadcast` | Broadcast | Filtered audience delivery with permanent email tracking |
| `/admin/sponsor-outreach` | Sponsor outreach | Structured message editing, exact live preview, recipient validation, test delivery, CC controls, and permanent records |
| `/admin/invoices` | Invoices | Create, issue, update, export, and reconcile invoices |
| `/admin/email-logs` | Email logs | Read and export actual delivery records; resends occur in the originating module |
| `/admin/inventory` | Inventory | Ticket-tier capacity, visibility, and status |
| `/admin/scanner` | Scanner | QR validation, duplicate-entry protection, and scanner statistics |
| `/admin/site-settings` | Website settings | Conference date, theme, venue, contact, lifecycle, announcement, video, social, livestream, global mode |
| `/admin/page-controls` | Page controls | Live, hidden, paused, and stopped state per managed route |
| `/admin/team-registry` | Team registry | Create, image upload, tier/title change, hide/show/suspend, and delete rules |
| `/admin/invitations` | Invitation tokens | Generate, revoke, delete, expire, inspect use, and review token history |
| `/admin/admin-users` | Admin users | Role-specific account creation and status management |
| `/admin/smtp-settings` | SMTP profiles | Create encrypted profiles, test, activate, disable, and replace sender configuration |
| `/admin/audit-logs` | System logs | Search, filter, inspect, paginate, and export permanent operations history |

The sidebar filters modules by role, route guards block direct navigation, and every sensitive backend endpoint rechecks the role. Frontend checks are usability controls, not the security boundary.

---

## 5. Authentication and administrator security

### Login

- Passwords are stored as bcrypt hashes, never plaintext.
- Successful login produces a signed HS256 JWT with issuer, audience, subject, role, username, and `session_version` claims.
- Tokens expire after four hours.
- Every request rechecks the active administrator record and current session version.
- Persistent database rate controls and failed-login auditing protect the authentication endpoint.
- Security alerts are sent for significant authentication events.

### Password reset

1. The requester submits an approved Super Admin username.
2. The system generates a cryptographically random eight-digit OTP.
3. Only an HMAC-SHA256 digest of the OTP is stored, using the server-only `ADMIN_RESET_PEPPER`.
4. The OTP expires and has a maximum of five verification attempts.
5. A database function consumes the reset request under a row lock, preventing replay.
6. The replacement password is hashed with bcrypt cost 12.
7. `session_version` is incremented, invalidating existing sessions.
8. Reset confirmations and administrative alerts are sent through the tracked email system.

### Secret separation

The following values are server-only and must never appear in Git, frontend bundles, screenshots, documentation exports, or chat messages:

- `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET`
- `ADMIN_RESET_PEPPER`
- `INVITATION_TOKEN_PEPPER`
- `INVITATION_ACCESS_SECRET`
- `SMTP_PASS`
- `SMTP_CONFIG_ENCRYPTION_KEY`
- `ETIHAD_AUTH_TOKEN`

Any credential previously pasted into a chat or terminal transcript should be rotated. A GitHub personal access token must be supplied through the credential manager or `gh auth login`, never embedded in a remote URL.

---

## 6. Team Registry

### Data model

`team_members` stores:

- name and public role;
- hierarchy tier from Founder through Officer;
- biography;
- structured social links;
- active, hidden, or suspended status;
- image URL;
- creator and timestamps.

### Media workflow

- The admin UI validates image type and optimizes uploads to WebP at a maximum 1200 × 1600 working size.
- The server accepts JPEG, PNG, or WebP only and enforces a 5 MB decoded limit.
- Server-generated random filenames prevent collisions and path manipulation.
- Files are stored in `team_photos`; only the public read path is exposed.
- The public page enforces a consistent 3:4 frame, object-cover crop, restrained cinematic filter, and gradient treatment.
- Historical local image paths resolve to optimized WebP equivalents during migration.

### Founder protection

Only a Super Admin can create or modify a Founder-tier record. Founder records cannot be permanently deleted through the normal team API. All create, status, hierarchy, and delete operations are audited.

---

## 7. Ticketing and payment controls

### Server-authoritative checkout

The server owns the ticket price map for all five tiers. It recalculates:

- unit price and quantity;
- base cost;
- promo eligibility and discount;
- service or delivery charge;
- final amount and currency.

Client-submitted financial totals are not trusted. Quantity is limited to 1–10, ticket types and payment methods use allowlists, buyer and attendee addresses are validated, and promo date, tier, global usage, and per-email limits are checked again at order creation.

### Gateway session binding

Before opening the payment SDK, the backend:

1. calculates the trusted amount;
2. requests the bank capture context using a server-held authorization token;
3. creates a random internal session ID;
4. stores a hash of the capture token, exact amount, ticket tier, quantity, payment method, promo, IP address, and expiry;
5. returns the bank data and internal ID to the browser.

Final checkout requires the internal session and transient completion token. The server verifies the session is pending and unexpired, matches the checkout and IP binding, and claims it with a conditional update that must return the claimed row. The transient token is not stored in order notes.

### Settlement boundary

The browser SDK's `COMPLETED` status is not treated as bank-side settlement proof. Public orders remain `PENDING`, including card and wallet checkouts, until one of these occurs:

- a signed, documented Bank al Etihad server webhook/verification integration confirms settlement; or
- a Super Admin or Ticketing Manager reconciles the payment using the administration portal and records a mandatory note/reference.

This is intentionally fail-closed. Unverified orders receive an order confirmation but no usable QR. After payment is marked paid, eligible ticket emails are sent from the Registrations module, and both the payment change and delivery are recorded.

The bank's public developer material confirms that its partner APIs use HTTPS, OAuth-style authorization, and mutual TLS, and that event/webhook capabilities exist. Production auto-fulfilment should be enabled only against the bank's merchant-specific signed callback documentation: [Bank al Etihad developer portal](https://developer.bankaletihad.com/) and [authentication guide](https://developer.bankaletihad.com/docs/guides/sandbox/authentication).

### Scanner

- QR content resolves to a stored ticket identifier.
- Server verification rejects invalid, cancelled, already scanned, or ineligible payment states.
- Successful scans update the persistent scan state and timestamp.
- Scanner statistics are retrieved from the server and role restricted.

---

## 8. Invitation routes

`/invite` and `/org-invite` are backed by managed invitation tokens rather than a static JavaScript list.

The system supports:

- cryptographically generated tokens;
- token hash storage rather than plaintext storage;
- invitation type and allowed-use limits;
- expiry, active, revoked, deleted, and consumed states;
- atomic token consumption and completion functions;
- access-attempt records;
- use history and token-specific audit records;
- administrator generation, revocation, deletion, and inspection;
- email notifications and central audit records for sensitive changes.

This prevents the old fixed five-digit list from functioning as an untracked master key.

---

## 9. Sponsorship outreach

The Sponsor Outreach module generates branded, human-reviewable sponsor communications and attachments. It supports production and explicit test delivery. The composer uses the live conference year, theme privacy state, date-surprise copy, and venue from Website Settings, so an outdated hardcoded conference detail cannot silently enter a message.

### Composer and preview

- optional named contacts instead of a generic team greeting;
- formal executive, warm partnership, or concise introduction tone;
- optional subject override;
- sanitized custom opening, partnership focus, and requested next step;
- configurable HTTPS call-to-action label and URL;
- automatic authenticated preview refresh after each edit;
- sandboxed preview rendering with no script, navigation, or referrer privileges;
- exact To, CC, BCC, subject, and final HTML review before delivery.

### Recipient behavior

- `sponsorship@tedxamman.org` is an unremovable permanent CC.
- The UNFPA control adds `dudin@unfpa.org` only when enabled.
- An administrator may enter one additional validated manual CC address.
- Duplicate To, CC, and BCC addresses are removed case-insensitively.
- Production delivery requires at least one valid To recipient.
- Test delivery goes only to the explicitly supplied test mailbox and does not expose production CC/BCC recipients.
- Recipient counts are bounded.

Before SMTP delivery, the server creates the email lifecycle record and an initiated audit record. Success or failure updates the delivery status. The final subject, routing, composition-choice flags, and conference-settings snapshot are retained without storing message credentials. Preview generation does not send or create a false delivery record.

---

## 10. Email and SMTP architecture

### Central delivery service

`sendSecureEmail()` is the normal outbound path. It:

- resolves the active SMTP profile;
- inserts an `email_logs` row before SMTP delivery;
- updates the record to `SENT` or `FAILED`;
- preserves metadata required for operational review;
- applies the archive BCC unless a controlled workflow explicitly disables it;
- blocks delivery when the required log cannot be created.

Internal recursion-safe security alerts may skip normal logging when logging failure itself is the subject of the alert.

### SMTP profiles

- SMTP passwords are encrypted with AES-256-GCM using `SMTP_CONFIG_ENCRYPTION_KEY`.
- The password, IV, and authentication tag never return to the browser after save.
- The UI reports only whether a credential is configured.
- Only the server runtime decrypts the active credential immediately before transport creation.
- Super Admins can create, test, activate, disable, and replace profiles.
- Sender name and reply-to behavior remain centrally controlled.

The default environment sender account is `a.alnazer@tedxamman.org`. Its app password belongs only in Netlify environment variables or the encrypted profile record.

---

## 11. Database and storage inventory

| Object | Purpose |
|---|---|
| `admin_users` | Administrator identity, role, password hash, status, recovery address, session version |
| `admin_login_attempts` | Persistent login rate and security history |
| `admin_password_reset_requests` | Expiring, attempt-limited OTP reset records |
| `audit_logs` | Permanent operational mutation history |
| `email_logs` | Outbound message lifecycle and metadata |
| `site_settings` | Public conference settings and lifecycle switches |
| `page_controls` | Per-route availability state and message |
| `team_members` | Dynamic public team registry |
| `ticket_inventory` | Capacity, visibility, and tier status |
| `tickets` | Individual attendee and QR eligibility records |
| `orders` | Buyer, financial, payment, and reconciliation records |
| `payment_sessions` | Short-lived gateway checkout bindings |
| `promo_codes` | Discount rules, limits, dates, and eligibility |
| `invoices` | Administrative billing and reconciliation |
| `invitation_tokens` | Managed invitation definitions |
| `invitation_token_uses` | Token consumption records |
| `invitation_access_attempts` | Invitation security attempts |
| `invitation_token_audit` | Invitation-specific history |
| `smtp_profiles` | Encrypted runtime mail profiles |
| `newsletter_subscribers` | Newsletter opt-ins |
| `team_photos` bucket | Publicly readable, server-managed team images |

The browser cannot directly mutate administrative tables. The service role is restricted to Netlify Functions. Row Level Security remains enabled as defence in depth.

---

## 12. Performance engineering

### Code delivery

- Every public and administration route is loaded through `React.lazy`.
- React, motion, icons, Supabase, charts, scanner, and spreadsheet dependencies are split into stable vendor chunks.
- ExcelJS is loaded only when an administrator requests an export.
- The initial application chunk is approximately 31 KB before gzip, rather than carrying the full administration suite.
- Route-specific photography is loaded only with its route.

### Media delivery

- Team and high-cost ticket portraits use WebP.
- The 16 MB nomination hero was replaced by an approximately 82 KB WebP.
- The 4.3 MB invitation panorama was replaced by an approximately 83 KB WebP.
- The largest 6.4 MB ticket portrait was replaced by an approximately 163 KB WebP.
- The seating map is approximately 65 KB.
- The highlight video was reduced to approximately 22 MB, uses fast-start metadata, and has `preload="none"`.
- Below-fold images use lazy loading and asynchronous decoding.

### CDN and runtime

- Hashed `/assets/*` responses receive one-year immutable caching.
- Public settings explicitly bypass browser and Netlify CDN caching so emergency controls cannot be served from stale state.
- New page loads read the live mode immediately. Open visitor tabs refresh settings every 15 seconds, on focus/visibility changes, and instantly across same-browser tabs after an admin mode change.
- Administrator saves force a fresh settings read, while Coming Soon Mode uses a dedicated immediate endpoint.
- YouTube uses privacy-enhanced embeds and lazy iframe loading.
- The Content Security Policy explicitly permits required YouTube, bank, map, analytics, and Supabase origins while denying object embedding and external framing.

---

## 13. Netlify security headers

The production configuration applies:

- HTTP Strict Transport Security for one year with subdomains;
- `X-Content-Type-Options: nosniff`;
- `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`;
- strict-origin referrer policy;
- restricted camera, microphone, and geolocation permissions;
- same-origin opener and resource policies;
- Content Security Policy allowlists;
- `object-src 'none'`, `base-uri 'self'`, and `form-action 'self'`;
- automatic HTTPS upgrade for insecure subresources.

TLS is terminated and managed by Netlify for the production domain. Supabase, SMTP, and the bank integration communicate over encrypted network transports.

---

## 14. Release verification completed

| Check | Result |
|---|---|
| TypeScript and Vite production build | Passed |
| Netlify Functions bundle | Passed |
| ESLint release gate | Passed with progressive typing warnings, zero errors |
| Production dependency vulnerability audit | 0 known low, moderate, high, or critical findings |
| Netlify Dev startup | Passed; Vite ready in 168 ms during the recorded smoke run |
| Public route smoke test | Home, Team, Tickets, Admin Login returned HTTP 200 |
| Public settings function | Returned HTTP 200 with live data and no-store policy |
| Sponsor and Team auth guards | Unauthorized calls returned HTTP 401 |
| Payment input validation | Invalid tier returned HTTP 400 |
| Gateway session enforcement | Missing completed session returned HTTP 403 |
| Live Supabase registry read | `team_members` and `team_photos` verified; eight active members observed during audit |
| Secret scan | No tracked credential values intentionally added by this release |

The TypeScript codebase still contains progressive `any` and unused-symbol warnings inherited across legacy modules. They are visible in lint output and should be reduced incrementally; they do not prevent the production compiler, function bundler, or runtime smoke tests from passing.

---

## 15. Required database migration

Run the repository file `setup_db_phase11_release_audit.sql` once in the Supabase SQL Editor before deploying this release. It is idempotent and may be rerun.

It adds or hardens:

- `team_members`, indexes, constraints, trigger, RLS, and public-active read policy;
- `team_photos` MIME and 5 MB limits;
- complete conference, social, lifecycle, video, and announcement settings;
- payment-session method and promo binding;
- email metadata/error fields and operational indexes;
- audit and email indexes;
- removal of direct browser access to audit, email, and payment-session data.

After execution, confirm that the SQL Editor reports success and no transaction rollback.

---

## 16. Environment checklist

Set these in Netlify for Production, Deploy Preview, and local development only where appropriate:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
JWT_SECRET
ADMIN_RESET_PEPPER
INVITATION_TOKEN_PEPPER
INVITATION_ACCESS_SECRET
ALLOWED_ORIGIN
SMTP_HOST
SMTP_PORT
SMTP_USER
SMTP_PASS
SMTP_CONFIG_ENCRYPTION_KEY
ARCHIVE_BCC_EMAIL
ADMIN_ALERT_EMAILS
ETIHAD_ENV
ETIHAD_AUTH_TOKEN
```

Recommended production values:

- `ALLOWED_ORIGIN=https://tedxamman.org`
- `ETIHAD_ENV=production` only after bank production approval
- `SMTP_HOST=smtp.gmail.com`
- `SMTP_PORT=465`
- `SMTP_USER=a.alnazer@tedxamman.org`

Use at least 32 random bytes for each independent secret. Never reuse the JWT, OTP pepper, invitation secret, or SMTP encryption key.

---

## 17. Operations runbook

### Local production-like testing

```bash
cd "/Users/ahmadghazinazer/Data/Ahmad Al-Nazer/Projects/TEDxAmman Website/tedx_amman"
npm ci
npx netlify-cli dev
```

Open `http://localhost:8888`. Netlify Dev runs Vite and the local serverless functions together. If the terminal reports `vite: command not found`, the local `node_modules` directory is absent or incomplete; run `npm ci` and start Netlify Dev again.

### Quality gates

```bash
npm run lint
npm run build
npx netlify functions:build --src netlify/functions --functions .netlify/functions-build
npm audit --omit=dev
```

### Git branch flow

```bash
git switch feat/release-audit-performance-2026-08-09
git add -A
git commit -m "feat: harden operations and optimize TEDxAmman 2027"
git push -u origin feat/release-audit-performance-2026-08-09

git switch dev
git merge --no-ff feat/release-audit-performance-2026-08-09
git push origin dev

git switch main
git merge --no-ff dev
git push origin main
```

Do not place a GitHub token in the command or remote URL. Authenticate with the system credential manager or:

```bash
gh auth login
```

### Production deployment

After the Phase 11 SQL migration and environment verification:

```bash
npx netlify-cli status
npx netlify-cli deploy --prod
```

Then verify:

1. `/`, `/tickets`, `/ourteam`, `/invite`, and `/org-invite`;
2. `/admin/login` and OTP reset request delivery;
3. website settings read and save;
4. one sponsor-outreach test email, then review a production preview with Dudin and a manual CC (test delivery intentionally suppresses production CC/BCC);
5. a test-mode ticket order through the bank sandbox;
6. payment reconciliation before QR delivery;
7. scanner rejection of an unpaid or already-scanned ticket;
8. corresponding `audit_logs` and `email_logs` records.

---

## 18. Release acceptance criteria

This release is ready when all of the following are true:

- Phase 11 SQL completed in the linked Supabase project.
- Netlify production environment variables contain no missing required values.
- The GitHub remote contains no plaintext secrets or generated dependency/build folders.
- Feature, `dev`, and `main` branches contain the tested commit sequence.
- Netlify production deploy succeeds from the expected commit.
- Public pages load without console-breaking errors.
- Team changes made in Admin appear on `/ourteam` after refresh.
- Global mode and page controls change the real public routes.
- Sponsor CC behavior is confirmed with a controlled test message.
- Manual and gateway orders remain pending until trusted reconciliation.
- QR tickets cannot be delivered or scanned before paid/waived eligibility.
- Every critical test produces the expected audit or email record.

---

## 19. Recommended next phase

1. Obtain Bank al Etihad's merchant-specific signed webhook or server verification specification and automate `PENDING → PAID` reconciliation.
2. Add end-to-end browser tests for settings, page controls, invitations, sponsor test delivery, and ticket reconciliation.
3. Reduce the remaining progressive TypeScript lint warnings module by module.
4. Add automated image transformation at upload time for all public content media.
5. Add monitored reconciliation alerts for payment sessions that remain pending, fail after capture, or have no linked order.

This keeps the platform operationally honest: no fake resend controls, no browser-authoritative payment totals, no plaintext SMTP recovery, and no QR issuance before trusted payment status.
