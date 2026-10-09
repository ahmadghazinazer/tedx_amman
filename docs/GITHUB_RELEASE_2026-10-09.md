# TEDxAmman GitHub integration — 9 October 2026

The release consolidates the complete local public website, administration application, Netlify Functions, required media, tests, locked dependencies and database migrations into the existing private repository.

Ten focused pull requests are reviewed into `codex/full-project-20261009`; a final integration pull request brings the complete result to `main`. Intermediate review branches represent portions of the same release and are not independent deployments.

All release PR titles and pushed/merged commit messages include `[skip netlify]`. Netlify builds and production publication are deliberately skipped. This upload does not run migrations, enable scheduled reminders, send emails or alter live business records.

Environment credentials, local dependencies/builds, temporary design exports, private admin screenshots and recipient-specific campaign artifacts are excluded. Selected runtime images and optimized videos remain included. The separate photo categorization archive is preserved locally and is not installed on the website.

Database rollout: preserve the existing migration history. Phases 29–38 follow their numbered dependency order; phases 35 and 36 are a required pair before deploying sponsor-call handlers. Never replay initial seed/setup SQL against populated production tables. Historical rollout reports describe database changes made earlier; this GitHub release performs no database actions.

## Validation of the complete local snapshot

- Production build, frontend and Netlify Function types: passed.
- Security and workflow regression suite: 131 passed, zero failures.
- Browser audit: 122 route/viewport checks at desktop and mobile widths, zero failures.
- Browser workflows: 14 passed, including stale-search responses and sponsor-request validation.
- Lint: zero errors; 390 existing warnings remain.
- Initial JavaScript: 288,593 bytes; 93,637 bytes gzip, within the performance budget.
- Runtime dependency audit: zero vulnerabilities.

Browser checks use synthetic data and block external network requests. Local fixtures do not establish live SMTP, inbox delivery, payment or calendar behaviour. GitHub CI validates the final integration head before merge.

## Review history

Each focused PR records its actual reviewed head and scope in a review comment and is merged with an exact-head guard. GitHub does not allow authors to formally approve their own PRs; these are recorded reviews and user-authorized merges, not independent approvals.


- [01/10: Database permissions and interview concurrency](https://github.com/ahmadghazinazer/tedx_amman/pull/4)
- [02/10: Shared design, navigation and runtime media](https://github.com/ahmadghazinazer/tedx_amman/pull/5)
- [03/10: Homepage, theme, schedule, tickets and venue](https://github.com/ahmadghazinazer/tedx_amman/pull/6)
- [04/10: Unified TEDxAmman 2025 archive and media](https://github.com/ahmadghazinazer/tedx_amman/pull/7)
- [05/10: Potential speakers, nominations and organizing team](https://github.com/ahmadghazinazer/tedx_amman/pull/8)
- [06/10: About, questions, contact and Ask Nashmi](https://github.com/ahmadghazinazer/tedx_amman/pull/9)
- [07/10: Sponsorship call requests and follow-up](https://github.com/ahmadghazinazer/tedx_amman/pull/10)
- [08/10: Server authorization, email delivery and onboarding](https://github.com/ahmadghazinazer/tedx_amman/pull/11)
- [09/10: Administration workspaces and operations interfaces](https://github.com/ahmadghazinazer/tedx_amman/pull/12)
- 10/10 covers release documentation, synthetic browser fixtures and regression verification.

The final integration PR targets `main` and includes the complete tracked application, required assets, functions, migrations, dependency lockfile and verification source.
