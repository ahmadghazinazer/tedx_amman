# Production release — 10 October 2026

The user explicitly requested publishing everything to Netlify. Deployed from the original Data project:
`/Users/ahmadghazinazer/Data/Ahmad Al-Nazer/Projects/TEDxAmman Website/tedx_amman`.

Production: https://tedxamman.org
Deployment: 6aca970e8528b316d489888c (ready and confirmed published).
Immutable release: https://6aca970e8528b316d489888c--tedx-amman.netlify.app
Logs: https://app.netlify.com/projects/tedx-amman/deploys/6aca970e8528b316d489888c

## Included and verified

Current compiled website/admin changes, event film media, carousel timing, sponsorship/legacy redesigns, current email templates, and potential-speaker management are published. All 53 server functions are present and all three schedules match the production build. No environment values or queue/reminder switches were changed.

- Production-context Netlify build passed.
- 157 security tests passed.
- All 53 packaged function modules loaded in isolation without invoking handlers.
- Performance budget passed; initial JavaScript gzip 94,785 bytes.
- 22 private local/production credential values were checked against 220 browser output files; none were found. Public URLs and public sender addresses are expected in client content.
- Netlify confirms this exact deployment is the ready, published release.
- Live application entry scripts match the local build by SHA-256.
- Home, tickets, speakers, sponsors, media, legacy, team and admin speaker paths return 200 with the expected entry.
- The live potential-speaker endpoint returns 13 projected public profiles, with version/visibility fields omitted. Unauthenticated edits return 401.
- Site settings returns 200. Sponsor-call GET returns 405 and unauthenticated admin operations returns 401.

## Supabase

Phase 40 migration 20261010194819 was installed and verified before publication. See SUPABASE_PHASE40_ROLLOUT_2026-10-10.md. Existing confirmed speakers and other business records were preserved. No live synthetic profiles were created.

## Verification limits

These release checks used read-only HTTP/database checks and isolated local tests. No real sponsor/candidate email, purchase, booking or authenticated live profile edit was performed as a test. Physical device rendering was not retested during this release. Existing bundle-size warnings remain.

Evidence is in outputs/production-release-2026-10-10/. No GitHub push was performed.
