import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { createClient } from '@supabase/supabase-js';
import { requireEnvironment } from './environment-values.mjs';

const mode = process.argv[2];
if (!['--build', '--check-ready', '--deploy'].includes(mode) || process.argv.length !== 3) {
  throw new Error('Use --build, --check-ready, or --deploy.');
}
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const directory = '.cloudflare/role-studio';
const assets = directory + '/assets';
const config = 'wrangler.role-studio.jsonc';
const wrangler = 'node_modules/wrangler/bin/wrangler.js';

function run(script, args, environment = {}, quiet = false) {
  return new Promise((accept, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...environment },
      stdio: quiet ? 'ignore' : 'inherit',
    });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? accept() : reject(new Error(script + ' exited ' + code + '.')));
  });
}

async function buildRelease() {
  await build({
    configFile: false,
    publicDir: false,
    envDir: false,
    base: '/role-studio/',
    plugins: [react()],
    build: {
      outDir: assets,
      emptyOutDir: true,
      target: 'es2020',
      assetsInlineLimit: 0,
      rollupOptions: { input: resolve('role-studio-release.html') },
    },
  });
  const sizes = {};
  for (const file of await readdir(join(assets, 'assets'))) {
    if (/\.(mp4|m4a|webm)$/i.test(file)) sizes['/assets/' + file] = (await stat(join(assets, 'assets', file))).size;
  }
  await writeFile(join(assets, 'studio-media-sizes.json'), JSON.stringify(sizes));
  await run('scripts/check-role-studio-bundle.mjs', [assets]);
  await run(wrangler, ['deploy', '--dry-run', '--config', config, '--outdir', directory + '/worker']);
}

async function productionBindings() {
  const source = JSON.parse(await readFile('.cloudflare/production-secrets.json', 'utf8'));
  const bindings = {
    SUPABASE_URL: source.SUPABASE_URL || source.VITE_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: source.SUPABASE_SERVICE_ROLE_KEY,
    JWT_SECRET: source.JWT_SECRET,
  };
  requireEnvironment(bindings, Object.keys(bindings));
  return bindings;
}

async function verifyReadiness(bindings) {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = bindings;
  const response = await fetch(url + '/rest/v1/', {
    headers: { apikey: key, Authorization: 'Bearer ' + key, Accept: 'application/openapi+json' },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Could not verify the Role Studio schema.');
  const { paths } = await response.json();
  for (const name of ['shift_create', 'shift_open', 'shift_stage', 'shift_write', 'manage', 'discardable']) {
    if (!paths?.['/rpc/role_studio_' + name]?.post) throw new Error('Missing database routine role_studio_' + name);
  }
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await db.from('role_studio_invites').select('id,shift_state,shift_opened_at').limit(0);
  if (error) throw new Error('Role Studio shift columns are unavailable.');
  const pack = JSON.parse(await readFile('content/role-studio/v2/mimi-release.json', 'utf8'));
  for (const name of ['role-studio-private', 'role-studio-voices']) {
    const bucket = await db.storage.getBucket(name);
    if (bucket.error || bucket.data?.public !== false) throw new Error('Missing private bucket ' + name);
  }
  const files = await db.storage.from('role-studio-voices').list(pack.packId, { limit: 1000 });
  const audioNames = new Set(files.data?.map(file => file.name));
  if (files.error || !pack.clips.length || pack.clips.some(clip => !audioNames.has(clip.id + '.mp3'))) {
    throw new Error('The private Mimi voice pack is incomplete.');
  }
  console.log('Verified shift database routines, private media buckets and ' + pack.clips.length + ' Mimi recordings.');
}

if (mode !== '--build' && JSON.parse(await readFile('content/role-studio/v2/mimi-release.json', 'utf8')).packId === 'demo-fixture') {
  throw new Error('The public Role Studio demo cannot deploy to production. Use the approved private release workspace.');
}
if (mode !== '--check-ready') await buildRelease();
if (mode !== '--build') {
  const bindings = await productionBindings();
  await verifyReadiness(bindings);
  if (mode === '--deploy') {
    const credentials = JSON.parse(await readFile(join(homedir(), '.config/tedx-cloudflare/credentials.json'), 'utf8'));
    const folder = await mkdtemp(join(tmpdir(), 'tedx-role-studio-'));
    try {
      const secrets = join(folder, 'bindings.json');
      await writeFile(secrets, JSON.stringify(bindings), { mode: 0o600 });
      await run(wrangler, ['deploy', '--config', config, '--secrets-file', secrets], {
        CLOUDFLARE_ACCOUNT_ID: credentials.account_id,
        CLOUDFLARE_API_TOKEN: credentials.api_token,
      }, true);
      console.log('Published tedxamman-role-studio and its scoped routes.');
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }
}
