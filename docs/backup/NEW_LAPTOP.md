# Restore TEDxAmman on a new laptop

The private GitHub repository contains the current website source, runtime images and videos, background-removal models, locked dependencies, tests, Cloudflare configuration, and schema migrations. The **Laptop backup — 11 October 2026** GitHub Release also preserves original photos/videos, private working files, local Git history and deployment credentials in encrypted download parts. The recovery key is delivered separately to **a.alnazer@tedxamman.org**; it is never committed or uploaded with the backup.

## 1. Install and clone

Install Git, Node.js **22.12 or later** (Node 22 recommended), npm and GitHub CLI. Sign in to GitHub as an account with access to the private repository.

```sh
gh auth login
git clone https://github.com/ahmadghazinazer/tedx_amman.git
cd tedx_amman
npm ci
```

Keep the repository private: event media and source are proprietary. Dependencies and generated build folders are recreated by `npm ci` and the build commands.

## 2. Download and authenticate the encrypted backup

Open the repository's Releases page, or download using the CLI. Save the emailed 64-character recovery key in a file outside the repository named `tedxamman-recovery-key.txt`, with restricted permissions. Do not paste it into a terminal command, commit, issue or chat.

```sh
mkdir -p ../tedxamman-recovery
gh release download laptop-backup-2026-10-11 \
  --repo ahmadghazinazer/tedx_amman \
  --dir ../tedxamman-recovery
chmod 600 ../tedxamman-recovery-key.txt
node scripts/backup/archive.mjs verify ../tedxamman-recovery/backup-manifest.json
node scripts/backup/archive.mjs decrypt \
  ../tedxamman-recovery/backup-manifest.json \
  ../tedxamman-recovery/tedxamman-restored.tar.gz \
  ../tedxamman-recovery-key.txt
mkdir -p ../tedxamman-recovery/restored
tar -xzf ../tedxamman-recovery/tedxamman-restored.tar.gz \
  -C ../tedxamman-recovery/restored
```

Decryption checks every part's SHA-256, authenticates AES-256-GCM and checks the original archive's SHA-256 before exposing a usable archive. A wrong key or damaged part fails recovery and removes the unauthenticated output. Extract into an empty recovery directory, then copy only the required private configuration into the fresh clone. The manifest and encryption/decryption tool require no npm dependencies.

## 3. Restore private configuration

The archive has two roots: `tedx_amman/` (the local project snapshot and original media) and `tedx-cloudflare/` (the Cloudflare deployment configuration previously under `~/.config`). It also includes the original Yasar portrait, when present, under `tedx_amman/.cloudflare/backup-input/external-originals/`.

```sh
mkdir -p .cloudflare "$HOME/.config/tedx-cloudflare"
cp -R ../tedxamman-recovery/restored/tedx-cloudflare/. "$HOME/.config/tedx-cloudflare/"
cp -R ../tedxamman-recovery/restored/tedx_amman/.cloudflare/. .cloudflare/
cp ../tedxamman-recovery/restored/tedx_amman/.env .env
# If present, restore local overrides and Wrangler preview bindings as well:
cp ../tedxamman-recovery/restored/tedx_amman/.env.local .env.local
cp ../tedxamman-recovery/restored/tedx_amman/.dev.vars.preview .dev.vars.preview
chmod 700 "$HOME/.config/tedx-cloudflare" .cloudflare
```

These files include production/preview bindings, encryption peppers/keys, SMTP and Google Calendar credentials, Supabase service credentials, Cloudflare account credentials and migration/provider receipts. Preserve the existing keys: replacing them can invalidate encrypted SMTP settings, queued email jobs, admin reset links and invitation tokens. Never place them in `src/`, `public/`, Git commits or browser-exposed `VITE_*` variables. Reissue credentials through their providers if a stored token has expired or been revoked.

Use the original media directories as design source. The site uses optimized versions already in Git. `local-history.bundle` under `.cloudflare/backup-input/` preserves the previous local Git branches separately; it is not needed to build the current main branch and may contain historical private files. Keep it private.

## 4. Build and run locally

```sh
npm run lint
npm run test:security
npm run cloudflare:build
npm run cloudflare:test
npm run cloudflare:dev
```

The Cloudflare preview runtime runs at `http://localhost:8892`. Preview configuration intentionally blocks writes and scheduled jobs. `npm run dev` serves the frontend; backend functions require the Cloudflare runtime or `npx netlify-cli dev` (the legacy localhost:8888 development adapter).

Generated `cloudflare/generated/`, `.cloudflare/worker.mjs`, static asset packages and `dist/` are rebuilt. Backend source still lives in `netlify/functions` and `netlify/shared` because the Cloudflare adapter runs those handlers; their folder names do not mean production is hosted on Netlify.

## 5. Existing hosted services and deployment

Erasing the laptop does **not** erase GitHub, Cloudflare DNS/Workers, Google Workspace mail, or the hosted Supabase database. Continue using the existing services and IDs from the recovered configuration. Cloudflare controls DNS; Google Workspace handles mail. Preserve Google's MX, SPF, DKIM and verification records. Cloudflare Access's extra admin login gate is disabled; the site's existing admin authentication remains in use.

Production uses `wrangler.jsonc` environment `production`, Worker `tedxamman`, on the free plan. Run the following only when intentionally deploying a tested website update:

```sh
npm run cloudflare:build
npm run cloudflare:test
node scripts/cloudflare/deploy-production.mjs --deploy
```

The production helper requires the restored `.cloudflare/production-secrets.json`, `environment-inventory.json`, `production-scheduler-activation.json`, and home credentials. It checks the free plan and scheduler handoff before deploying, then uploads server bindings. Do not enable the retired Netlify scheduled jobs or add a second production scheduler. Preview deployments use `npm run cloudflare:deploy:preview` and separate preview bindings.

The database migrations include phases 1–40 and are historical/incremental. **Do not replay setup SQL or `docs/operations/*.sql` against the existing live database.** Reusing the current hosted database needs no import. The encrypted snapshot also contains read-only JSON exports of all 44 public application tables under `.cloudflare/backup-input/database-snapshot/`, with row counts and checksums. These reads are not one transactional snapshot. A genuinely new Supabase project needs a separate reviewed migration and data restore process; this backup is not a PostgreSQL logical dump or an export of hosted Storage/Auth data.

## Coverage and verification

The release's `BACKUP_VERIFICATION.json` records the exact source commit, uploaded parts, checksum/decryption checks and clean-checkout build results. `SOURCE_FILES.json` inventories the committed source; `ARCHIVE_FILES.json` inside the encrypted snapshot inventories its files by path and size. The original laptop's installed tools, `node_modules`, generated builds and unrelated personal files are excluded. Keep access to GitHub and the recovery-key mailbox on another device before erasing the laptop.
