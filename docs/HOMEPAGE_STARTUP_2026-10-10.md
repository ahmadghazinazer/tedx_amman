# Homepage startup check — 10 October 2026

The live website was observed rendering the older “Is Coming Back” homepage on a fresh visit, then replacing it with the Beyond Why hero after public settings arrived. The current public endpoint returns BEYOND WHY; the deployed browser fallback is outdated. This is a settings-driven layout switch, not a database theme rollback.

The local settings provider already starts with the canonical published 2027 defaults and normalizes retired labels in cache/API responses. The initial HTML title and description/social metadata still advertised an unannounced theme; they now describe Beyond Why, the three pillars and planned 10 July 2027 date. The build guard now inspects the initial HTML as well as application sources.

A cancelled settings request could block StrictMode’s immediate remount refresh during local development. Cleanup now clears the pending request before aborting it, so the next mount can fetch without waiting for the periodic refresh.

## Verification

An isolated Vite server held the settings response while the real homepage rendered. Beyond Why was visible before the response. Releasing a deliberately retired-theme fixture updated a visible test announcement while preserving the Beyond Why hero, tagline and pillars; the old homepage did not appear. The announcement and delayed fixture were test-only and never changed production settings.

Ten affected content/guard tests passed, the source/initial-HTML build guard passed, and both application and functions TypeScript checks passed. Screenshots and a local verification receipt are under ignored `outputs/home-startup-2026-10-10/`.

No Netlify deployment, Git push, Supabase change or email delivery occurred. The live fallback change requires a separately authorized application release.
