# TEDxAmman 2027

The conference website and operations platform for TEDxAmman, an independently organized TEDx event in Amman, Jordan. TED reported an audience of about 4,000 at the Roman Theatre in 2025, when Amman hosted TED's Global Idea Search. The 2027 edition is *Beyond Why*. [Official website](https://tedxamman.org/) · [TEDxAmman 2027 at TED](https://www.ted.com/tedx/events/70736) · [TED's 2025 Amman episode](https://www.ted.com/talks/ted_idea_search_amman_jordan)

The platform brings together the public programme and talk archive, registration, ticketing and QR check-in, organizer onboarding, and role-based operations for the volunteer team. Role Studio gives organizers a bilingual rehearsal of conference scenarios and gives team leads a record of the decisions and work samples they can review before placement.

The mobile companion is a roadmap item. The first release would prioritize Arabic and English programme browsing, venue information on poor connections, and reliable ticket retrieval.

## Getting started

Use Node.js 22.12 or later.

```sh
git clone https://github.com/ahmadghazinazer/tedx_amman.git
cd tedx_amman
nvm use
npm ci
cp .env.example .env
npm run dev
```

The Vite preview serves the frontend. For a backend preview, run `npm run cloudflare:build` and `npm run cloudflare:dev` with a local test configuration. Automated tests use synthetic records. Use separate test infrastructure for provider integrations.

## Verification

```sh
npm run lint
npm run test:security
npm run build
npm run cloudflare:bundle
npm run cloudflare:types
npm run cloudflare:check
npm run cloudflare:test
npm run check:performance
npm audit --omit=dev --audit-level=high
```

For browser checks, run `npx playwright install chromium` and `npm run preview -- --host 127.0.0.1 --port 4174 --strictPort`. In a separate terminal, run `AUDIT_BROWSER_CHANNEL=chromium AUDIT_BASE_URL=http://127.0.0.1:4174 npm run test:browser`.

## Repository map

| Path | Purpose |
| --- | --- |
| `src/` | React and TypeScript site, organizer flows, and admin workspace |
| `cloudflare/` | Cloudflare Workers and request adapters |
| `netlify/functions/`, `netlify/shared/` | Server endpoints, shared middleware, and scheduled jobs |
| `setup_db*.sql` | Supabase schema and incremental migrations |
| `tests/`, `scripts/` | Development, build, and verification tools |

Use [CONTRIBUTING.md](CONTRIBUTING.md) for development and pull requests, and [SECURITY.md](SECURITY.md) for private reporting. The deployment and migration scripts require authorized project access. A GitHub push does not apply migrations or update Cloudflare.

## Copyright and permitted use

All rights reserved to Ahmad Al-Nazer, Tareq Sarayji, and the TEDxAmman organizing committee. The conference code is proprietary. TED/TEDx marks and third-party photographs, footage, music, fonts, and model assets remain subject to their respective rights and terms.
