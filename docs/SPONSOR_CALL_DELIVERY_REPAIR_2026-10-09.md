# Sponsorship call delivery repair — 9 October 2026

## Cause and outcome

The latest call request was present in `sponsor_call_requests`, with a linked encrypted confirmation job. The scheduled email worker crashed at startup with `ERR_MODULE_NOT_FOUND` for `nodemailer`, before it could claim any jobs. The local `node_modules` directory was a symlink outside the checkout; the modern function packager placed that link in its ZIP instead of the required dependency files. Earlier public endpoint availability and TypeScript checks did not detect this runtime defect.

Dependencies were materialized inside the checkout using filesystem clones, preserving the original dependency cache. All 52 function ZIPs now import successfully in an isolated directory, with synthetic configuration and without invoking handlers. The email worker package now contains its actual Nodemailer dependencies.

Production deployment `6ac8decadc72e5771513349f` restores all 52 functions and all three schedules. The existing queued sponsorship confirmation completed as `SENT`, on its first attempt, at `2026-10-09T12:37:13.00522Z`. Its email audit is `SENT` with no error and includes:

- `a.alnazer@tedxamman.org`
- `t.sarayji@tedxamman.org`
- `sponsorship@tedxamman.org`

The next scheduled worker run also completed successfully. SMTP acceptance is verified; recipient inbox placement cannot be established from the application audit. No duplicate sponsor request or test email was created, and no database migration was necessary. The older failed confirmation was not blindly retried.

An intermediate raw-ZIP deployment omitted schedule metadata; verification caught it and the final deployment used the source directory to preserve Netlify's function configuration. Do not use `.netlify/functions` as the deploy source.

## Release checks

Before publication, run `netlify build --context production`, then `npm run check:function-packages`. The package check extracts each ZIP outside the repository, rejects a linked dependency directory and imports the application module with network calls blocked. A deliberately missing Nodemailer package was correctly rejected, even though Nodemailer exists in the working checkout.

Publish from `netlify/functions` source using the production-context build. After publication, run `npm run check:netlify-release -- <deploy-id>`. This read-only check compares the deployed function names and cron schedules with the build manifest. The intermediate deployment correctly failed this check; the final deployment passed.

The 25 relevant sponsorship/email tests passed. Production build, frontend/function TypeScript checks and the frontend performance budget passed. Evidence and deployment receipts are in the ignored `outputs/sponsor-call-repair-2026-10-09/` directory. The earlier release report remains a record of its original checks; this repair supersedes its email-runtime assessment.
