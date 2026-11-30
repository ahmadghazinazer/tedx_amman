# Role Studio development demo

The assessment content in this repository is fictional. It supports local testing of invitations, dispatch, team routing, media, review and export. Team routing and score values in the demo are illustrative. Recruitment uses a separate private bank.

Use Node 22 and install dependencies with `npm ci`. Start a local in-memory session with `npx tsx scripts/preview-role-studio.ts --teams` and open one of the disposable invitations it prints. No live credentials are needed. Open the printed reviewer URL to inspect synthetic results. Read the transcripts if no demo voice pack is configured.

Run `npx tsx --test tests/role-studio*.test.ts` for the Role Studio checks and `node scripts/cloudflare/role-studio-release.mjs --build` for an isolated Worker build. Production deployment and uploads require the approved private release workspace.
