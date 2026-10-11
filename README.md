# TEDxAmman 2027 Website

The public conference website and operations platform for TEDxAmman, built with React, TypeScript, Supabase and Cloudflare Workers. Shared backend handlers retain their historical Netlify directory names.

**Restoring after replacing or erasing a laptop:** follow [the new-laptop guide](docs/backup/NEW_LAPTOP.md). Original media and private configuration are preserved in the encrypted GitHub Release backup; the recovery key is sent separately by email.

The platform includes conference pages, speakers and schedule, ticket checkout and QR admission, a role-based admin dashboard, invitations and interviews, invoices, tracked email workflows, and website settings.

## Getting started

Use **Node.js 22.12 or later**; `.nvmrc` selects Node 22.

```sh
git clone https://github.com/ahmadghazinazer/tedx_amman.git
cd tedx_amman
nvm use
npm ci
cp .env.example .env
```

Populate `.env` with your own environment values. Public `VITE_SUPABASE_*` variables are browser configuration; all other credentials remain server-side. Never commit `.env` or production records.

```sh
# Frontend development
npm run dev

# Build the frontend and Cloudflare backend, then run the preview runtime
npm run cloudflare:build
npm run cloudflare:dev
```

Cloudflare preview runs at `http://localhost:8892`; restore `.dev.vars.preview` from the encrypted backup first. Preview blocks database writes and scheduled jobs. The legacy `npx netlify-cli dev` adapter is available for localhost:8888 development. The frontend-only Vite server cannot provide backend workflows by itself.

## Quality checks

```sh
npm run lint
npm run test:security
npm run build
npm run check:performance
npm audit --omit=dev --audit-level=high
```

`npm run build` type-checks the frontend and Netlify Functions, then builds the static application in `dist/`. The performance check enforces a 100 KB gzip budget for initial static JavaScript.

For browser tests:

```sh
npx playwright install chromium
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
# In another terminal:
AUDIT_BROWSER_CHANNEL=chromium npm run test:browser
```

Browser tests exercise 56 routes at desktop/mobile widths and selected admin/public interactions using isolated API fixtures. Reports are generated in the ignored `outputs/website-audit/` directory. The Verify GitHub Actions workflow runs these checks on pushes and pull requests to `main`, and can also be started manually.

The [3 October audit](docs/WEBSITE_AUDIT_2026-10-03.md) records 70 passing security/workflow tests, 112 passing responsive route checks and 14 passing browser interaction checks. Lint still reports legacy warnings. Local checks do not establish live payment settlement, email delivery, Calendar permissions or physical camera/printer behavior.

## Deploying to Cloudflare

Production is hosted on Cloudflare Workers with static assets, using the **free plan**. Cloudflare manages the domain's DNS and Google Workspace handles email. The additional Cloudflare Access admin login gate is disabled; the website keeps its own admin authentication.

```sh
npm run cloudflare:build
npm run cloudflare:test
node scripts/cloudflare/deploy-production.mjs --deploy
```

The production helper requires recovered private credentials and the recorded scheduler handoff. It prevents accidentally enabling a second scheduler or using a paid plan. Preview deploys use `npm run cloudflare:deploy:preview`. See [the restoration guide](docs/backup/NEW_LAPTOP.md) and Cloudflare deployment scripts for configuration. Building or pushing to GitHub does not by itself deploy production or change the database.

Backend handlers in `netlify/functions/` are wrapped by `cloudflare/worker.ts`. Keep these handlers, shared helpers and the `/.netlify/functions/` compatibility URLs: they are used on Cloudflare. `netlify.toml` remains as historical/local adapter configuration.

The existing Supabase database survives a laptop erase. The repository includes incremental migrations through phase 40. **Do not rerun historical setup scripts or operation SQL against the existing live database.** A new database requires a separately reviewed migration/data restore. Payment settlement, SMTP delivery and Calendar permissions require provider-level verification beyond local fixtures.

## Repository structure

| Path | Purpose |
| --- | --- |
| `src/` | Public pages, admin dashboard, components and client utilities |
| `assets/`, `src/assets/`, `public/` | Required photography, branding, media and public resources |
| `cloudflare/`, `wrangler.jsonc`, `scripts/cloudflare/` | Worker adapters, free-plan builds and deployment tooling |
| `netlify/functions/` | Shared server endpoints and scheduled functions run by Cloudflare |
| `netlify/shared/` | Shared authentication, email, validation and database helpers |
| `setup_db*.sql` | Existing schema and incremental database migrations |
| `tests/`, `scripts/` | Automated checks, build utilities and developer tooling |
| `docs/` | Architecture, audit and release instructions |

Background-removal model files are included because the admin image editor uses them. They are large optional assets and load when that feature is used. Credentials, private working documents, original media and recipient-specific maintenance scripts are excluded from normal Git commits and preserved in the encrypted Release backup. Generated output is rebuilt.

See [CONTRIBUTING.md](CONTRIBUTING.md) for development checks, [SECURITY.md](SECURITY.md) for credential handling and private reporting, and the [technical documentation](docs/TEDxAMMAN_2027_WEBSITE_PROPOSAL_AND_TECHNICAL_DOCUMENTATION.md) for the architecture and route inventory.

## License & Copyright


All rights reserved to Ahmad Al-Nazer, Tareq Sarayji, and the TEDxAmman organizing committee. This source code is proprietary and intended solely for the operation of the official TEDxAmman digital presence. Unauthorized duplication, modification, or distribution is strictly prohibited.
