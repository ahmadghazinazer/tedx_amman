# TEDxAmman 2027 Website

The public conference website and operations platform for TEDxAmman, built with React, TypeScript, Supabase and Netlify Functions.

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

# Frontend and Netlify Functions together
npx netlify-cli dev
```

Netlify Dev serves the application at `http://localhost:8888`. The frontend-only Vite server cannot provide the backend workflows by itself.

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

## Deploying to Netlify

Deploy the frontend and Functions together using `netlify.toml`:

| Setting | Value |
| --- | --- |
| Node.js | 22 |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Functions directory | `netlify/functions` |

Configure credentials in Netlify environment settings and enable Netlify Forms detection. A static `dist` upload alone does not include the backend changes.

For the existing database, **ensure phases 27–31 are installed before deploying this version**. They were applied to the existing TEDxAmman database on 3 October 2026. Other installations must apply them in order. They depend on the earlier project migrations; they are not standalone database installers. Phase 29 prevents overlapping interview slots and saves new slots together with their audit record. Phase 30 hardens database permissions and adds missing foreign-key indexes. Phase 31 keeps interview overlap locks separate from invitation processing. Follow the [deployment checklist](docs/NETLIFY_UPLOAD_2026-10-04.md) for migration verification, environment setup and controlled integration checks. GitHub upload does not apply SQL migrations or deploy the website.

Public card/wallet checkout remains pending until an authorized admin verifies payment; an authenticated bank-settlement callback is not implemented. Webhook configuration and signed test pings work, while automatic event delivery is not implemented. Volunteer and talk submissions use Netlify Forms. These limits are documented in the audit.

## Repository structure

| Path | Purpose |
| --- | --- |
| `src/` | Public pages, admin dashboard, components and client utilities |
| `assets/`, `src/assets/`, `public/` | Required photography, branding, media and public resources |
| `netlify/functions/` | Server endpoints and scheduled functions |
| `netlify/shared/` | Shared authentication, email, validation and database helpers |
| `setup_db*.sql` | Existing schema and incremental database migrations |
| `tests/`, `scripts/` | Automated checks, build utilities and developer tooling |
| `docs/` | Architecture, audit and release instructions |

Background-removal model files are included because the admin image editor uses them. They are large optional assets and load when that feature is used. Credentials, generated output, private working documents and recipient-specific maintenance scripts are excluded from this repository.

See [CONTRIBUTING.md](CONTRIBUTING.md) for development checks, [SECURITY.md](SECURITY.md) for credential handling and private reporting, and the [technical documentation](docs/TEDxAMMAN_2027_WEBSITE_PROPOSAL_AND_TECHNICAL_DOCUMENTATION.md) for the architecture and route inventory.

## License & Copyright


All rights reserved to Ahmad Al-Nazer, Tareq Sarayji, and the TEDxAmman organizing committee. This source code is proprietary and intended solely for the operation of the official TEDxAmman digital presence. Unauthorized duplication, modification, or distribution is strictly prohibited.
