import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { bundle } from './build.mjs';
import { resolveEnvironment, requireEnvironment } from './environment-values.mjs';

const directory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(directory, 'credentials.json'), 'utf8'));
const source = JSON.parse(await readFile(join(directory, 'netlify-production-environment.json'), 'utf8'));
let overrides = {};
try { overrides = JSON.parse(await readFile(join(directory, 'production-secret-overrides.json'), 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const { resolved: environment } = resolveEnvironment(source, overrides);
const bindingNames = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SMTP_CONFIG_ENCRYPTION_KEY', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'];
// Refuse masked/missing keys before creating any remote resources.
requireEnvironment(environment, bindingNames);
const name = 'tedxamman-smtp-probe';
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/workers/scripts/${name}`;
const origin = `https://${name}.ahmadghazinazer.workers.dev`;
const authorization = { Authorization: `Bearer ${credentials.api_token}` };
const guard = randomBytes(32).toString('hex');
const existing = await fetch(endpoint, { headers: authorization });
if (existing.status !== 404) throw new Error('Cannot safely own a new SMTP probe; refusing to overwrite an existing Worker.');
await bundle('cloudflare/smtp-probe.ts', '.cloudflare/smtp-probe.mjs');
if (gzipSync(await readFile('.cloudflare/smtp-probe.mjs')).length > 3 * 1024 * 1024) throw new Error('SMTP probe exceeds Free size limit.');
await writeFile('.cloudflare/smtp-probe.json', JSON.stringify({ name, account_id: credentials.account_id, main: 'smtp-probe.mjs', no_bundle: true, find_additional_modules: false, compatibility_date: '2026-10-10', compatibility_flags: ['nodejs_compat'], workers_dev: true, preview_urls: false }), { mode: 0o600 });
let deployed = false;
try {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--config', '.cloudflare/smtp-probe.json'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CLOUDFLARE_API_TOKEN: credentials.api_token, WRANGLER_SEND_METRICS: 'false' } });
    // Suppress deployment chatter and binding values; report status only.
    child.stdout.resume(); child.stderr.resume();
    child.on('error', reject); child.on('exit', code => code === 0 ? resolve() : reject(new Error(`SMTP probe deployment exited ${code}`)));
  });
  deployed = true;
  const secrets = Object.fromEntries(bindingNames.map(key => [key, environment[key]]));
  secrets.PROBE_GUARD = guard;
  for (const [key, value] of Object.entries(secrets)) {
    const response = await fetch(endpoint + '/secrets', { method: 'PUT', headers: { ...authorization, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: key, text: value, type: 'secret_text' }) });
    if (!response.ok || !(await response.json()).success) throw new Error(`Cannot bind SMTP probe secret ${key}.`);
  }
  let result;
  for (let attempt = 0; attempt < 10; attempt++) {
    const response = await fetch(origin + '/verify', { headers: { 'X-Probe-Guard': guard }, signal: AbortSignal.timeout(20000) });
    // Wait only for deployment propagation. Never repeat failed SMTP auth.
    if (response.status === 404) { await new Promise(resolve => setTimeout(resolve, 2000)); continue; }
    if (response.headers.get('content-type')?.includes('application/json')) result = { ...(await response.json()), status: response.status };
    else result = { verified: false, status: response.status, code: 'WORKER_RESPONSE', realEmailsSent: 0, productionMutations: 0 };
    break;
  }
  if (!result) throw new Error('SMTP probe did not become ready.');
  const report = { checkedAt: new Date().toISOString(), ...result, providerConnectionOnly: true, temporaryWorkerRemoved: false };
  await writeFile('.cloudflare/smtp-verification.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  if (deployed) {
    const response = await fetch(endpoint, { method: 'DELETE', headers: authorization });
    if (!response.ok) throw new Error('Temporary SMTP probe cleanup failed.');
    try { const report = JSON.parse(await readFile('.cloudflare/smtp-verification.json', 'utf8')); report.temporaryWorkerRemoved = true; await writeFile('.cloudflare/smtp-verification.json', JSON.stringify(report, null, 2)); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    console.log('Temporary SMTP Worker and its secrets removed. No emails sent.');
  }
}
