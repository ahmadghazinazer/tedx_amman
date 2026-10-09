# TEDxAmman GitHub integration — 9 October 2026

The release consolidates the complete local public website, administration application, Netlify Functions, required media, tests, locked dependencies and database migrations into the existing private repository.

Ten focused pull requests are reviewed into `codex/full-project-20261009`; a final integration pull request brings the complete result to `main`. Intermediate review branches represent portions of the same release and are not independent deployments.

All release PR titles and pushed/merged commit messages include `[skip netlify]`. Netlify builds and production publication are deliberately skipped. This upload does not run migrations, enable scheduled reminders, send emails or alter live business records.

Environment credentials, local dependencies/builds, temporary design exports, private admin screenshots and recipient-specific campaign artifacts are excluded. Selected runtime images and optimized videos remain included. The separate photo categorization archive is preserved locally and is not installed on the website.

Database rollout: preserve the existing migration history. Phases 29–38 follow their numbered dependency order; phases 35 and 36 are a required pair before deploying sponsor-call handlers. Never replay initial seed/setup SQL against populated production tables. Historical rollout reports describe database changes made earlier; this GitHub release performs no database actions.

Full release validation and per-PR review receipts are recorded when review completes. Local fixtures do not establish live SMTP, payment or calendar behaviour.
