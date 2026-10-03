# Security

Report suspected vulnerabilities privately to the repository owner or organizing committee. Include the affected route/function, reproduction steps using synthetic data, and the potential impact. Do not post attendee records, credentials, QR codes or session tokens in issues or pull requests.

## Credentials and data

- Copy `.env.example` to `.env` locally and populate values outside Git. Commit only placeholder configuration.
- Keep Supabase service credentials, JWT/encryption secrets, SMTP passwords, and payment/Calendar/AI credentials in server environment settings. `VITE_` variables are public browser configuration.
- Never include production database exports, recipient lists, private working documents, or generated audit output in commits.
- Revoke compromised credentials, replace the affected environment values, and invalidate related sessions where appropriate. Removing a file from the latest commit does not remove it from Git history.

## Verification

CI runs security/workflow tests, function type checks, the production build, browser tests, and a runtime dependency audit. Browser tests use isolated fixtures; they do not validate production bank settlement, email delivery or Calendar permissions. See the [audit report](docs/WEBSITE_AUDIT_2026-10-03.md) and [deployment checklist](docs/NETLIFY_UPLOAD_2026-10-04.md) for remaining integration checks.
