import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { requireEnvironment } from './environment-values.mjs';

if (!process.argv.includes('--deploy')) throw new Error('Explicit --deploy required.');
const directory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(directory, 'credentials.json'), 'utf8'));
const inventory = JSON.parse(await readFile('.cloudflare/environment-inventory.json', 'utf8'));
if (!inventory.productionReady || inventory.unresolvedMaskedNames.length) throw new Error('Original production keys must be recovered first.');
const environment = JSON.parse(await readFile('.cloudflare/production-secrets.json', 'utf8'));
requireEnvironment(environment, inventory.productionNames);
const config = JSON.parse(await readFile('wrangler.jsonc', 'utf8'));
const liveProduction = config.env.production.vars.CF_RUN_SCHEDULES === 'true';
if (!['false','true'].includes(config.env.production.vars.CF_RUN_SCHEDULES) || config.env.production.workers_dev !== false) throw new Error('Explicit scheduler mode and a disabled production workers.dev address required.');
if (liveProduction) {
  const activation = JSON.parse(await readFile('.cloudflare/production-scheduler-activation.json','utf8'));
  if (!activation.netlifyExecutionStopped || !activation.schedulesEnabled || activation.worker !== 'tedxamman') throw new Error('Completed scheduler handoff required for live production updates.');
}
const headers = { Authorization: `Bearer ${credentials.api_token}` };
const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/subscriptions`, { headers });
const subscriptions = await response.json();
if (!response.ok || !subscriptions.success || !subscriptions.result.some(s => s.rate_plan?.id === 'free' && s.price === 0)) throw new Error('Workers Free plan could not be verified.');
if (liveProduction) {
  const current = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/workers/scripts/tedxamman/settings`, {headers});
  const data = await current.json();
  if (!current.ok || !data.success || data.result.bindings.find(b => b.name === 'CF_RUN_SCHEDULES')?.text !== 'true') throw new Error('This updater cannot perform an initial scheduler activation. Use the guarded handoff script.');
}
async function wrangler(args) {
  const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', ...args], {
    stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, CLOUDFLARE_API_TOKEN: credentials.api_token, CLOUDFLARE_ACCOUNT_ID: credentials.account_id, WRANGLER_SEND_METRICS: 'false' },
  });
  // Never print secret values, binding dumps or provider error bodies.
  child.stdout.resume(); child.stderr.resume();
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', resolve); });
  if (code !== 0) throw new Error(`Wrangler ${args[0]} exited ${code}.`);
}
await wrangler(['deploy', '--env', 'production']);
console.log(liveProduction ? 'Live production Worker and static assets updated; scheduler mode retained.' : 'Production Worker and static assets staged; schedulers disabled.');
await wrangler(['secret', 'bulk', '.cloudflare/production-secrets.json', '--env', 'production']);
const check = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/workers/scripts/tedxamman/settings`, { headers });
const settings = await check.json();
if (!check.ok || !settings.success) throw new Error('Cannot verify production bindings.');
const names = settings.result.bindings.filter(b => b.type === 'secret_text').map(b => b.name).sort();
if (JSON.stringify(names) !== JSON.stringify([...inventory.productionNames].sort())) throw new Error('Production secret binding names do not match the reviewed inventory.');
const schedule = settings.result.bindings.find(b => b.name === 'CF_RUN_SCHEDULES');
if (schedule?.text !== config.env.production.vars.CF_RUN_SCHEDULES) throw new Error('Verified production scheduler mode was not retained.');
await writeFile('.cloudflare/production-deployment.json', JSON.stringify({ checkedAt: new Date().toISOString(), worker: 'tedxamman', productionSecretsBound: names.length, originalKeysPreserved: true, schedulesEnabled: liveProduction, customDomainsConnected: liveProduction, subscriptionPrice: 0 }, null, 2));
console.log(`${names.length} original production secret bindings verified on Cloudflare Free.`);
