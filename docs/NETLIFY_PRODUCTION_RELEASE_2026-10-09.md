# TEDxAmman production release — 9 October 2026

The user explicitly authorized publishing all current project changes to Netlify.

- Production: https://tedxamman.org
- Site: `tedx-amman` (`81fb29f0-4eb1-4592-883b-ebad019f3240`)
- Published deployment: `6ac8b62949737ae2432e0758`; state `ready`
- Published at: `2026-10-09T09:40:18.451Z`
- Immutable release: https://6ac8b62949737ae2432e0758--tedx-amman.netlify.app
- Logs: https://app.netlify.com/projects/tedx-amman/deploys/6ac8b62949737ae2432e0758
- All current compiled public/admin application changes, runtime media, styles and 52 freshly bundled Netlify Functions are included.

## Verification

- Regression suite: 131 passed, zero failures.
- Production-context Netlify build and frontend/function TypeScript checks passed.
- Initial JavaScript gzip size: 93,767 bytes; performance budget passed.
- All 38 literal database RPCs referenced by the server code are present in the live service-role API schema. The required sponsor-follow-up and admin task/service-health fields are present.
- Twelve private production environment values were checked against the browser output; none were found. Only the two intended public Supabase variables use the VITE prefix.
- Netlify confirms this exact deployment is ready and published to the production domain.
- Live entry scripts match the local production build by SHA-256.
- Homepage, tickets, speakers, sponsorship, media, legacy, team and admin operations paths return 200 with the expected application entry.
- Public settings read from the database successfully; ticket availability returns successfully with sales closed.
- The admin operations function denies unauthenticated access with 401; sponsor-call submission rejects GET with 405.
- Live Tickets desktop and 390px mobile rendering checked; no horizontal overflow or failed ticket-page images observed. The live theme is BEYOND WHY and ticket buttons remain Coming Soon.

## Operational state

No schema migration, business-record change, real booking/payment or test email was performed during this release. Existing production email-queue settings were preserved. Team-reminder preparation remains disabled; deployment does not enable its runtime switch or reminder rules. Live SMTP inbox delivery, payments, calendar creation and authenticated admin workflows were not exercised through real transactions.

The Supabase MCP authentication refresh was unavailable, so database compatibility was checked read-only through the existing production service-role API schema, without exposing credentials or retrieving business records. The existing database rollout receipts remain the migration-history record.

Previous deployment available for Netlify rollback: `6ac374b10e5c4c0f5eb4cece`.

Evidence: `outputs/production-release-2026-10-09/` contains build/test logs, non-secret preflight and publication metadata, live route/function/hash checks and desktop/mobile screenshots. No GitHub push was performed.
