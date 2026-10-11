import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { bundle } from './build.mjs';

const credentials = JSON.parse(await readFile(join(homedir(), '.config/tedx-cloudflare/credentials.json'), 'utf8'));
const name = 'tedxamman-compat-probe';
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/workers/scripts/${name}`;
const guard = randomBytes(32).toString('hex');
await bundle('cloudflare/free-plan-probe.ts', '.cloudflare/free-plan-probe.mjs');
if (gzipSync(await readFile('.cloudflare/free-plan-probe.mjs')).length > 3 * 1024 * 1024) throw new Error('Probe exceeds Free size limit.');
await writeFile('.cloudflare/free-plan-probe.json', JSON.stringify({
  name, account_id: credentials.account_id, main: 'free-plan-probe.mjs', no_bundle: true,
  compatibility_date: '2026-10-10', compatibility_flags: ['nodejs_compat'],
  workers_dev: true, preview_urls: false, find_additional_modules: false, vars: { PROBE_GUARD: guard },
}), { mode: 0o600 });
const authorization = { Authorization: `Bearer ${credentials.api_token}` };
// Refuse to replace an existing Worker; cleanup owns only this temporary name.
const existing = await fetch(endpoint, { headers: authorization });
if (existing.ok) throw new Error('A compatibility probe already exists. Inspect it before replacing anything.');
if (existing.status !== 404) throw new Error(`Cannot check probe ownership: ${existing.status}`);
let deployed = false;
let tail;
let socket;
const metrics = [];
try {
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'deploy', '--config', '.cloudflare/free-plan-probe.json'], {
      stdio: ['ignore','pipe','pipe'], env: { ...process.env, CLOUDFLARE_API_TOKEN: credentials.api_token, WRANGLER_SEND_METRICS: 'false' },
    });
    // Wrangler can print binding values, including the temporary probe guard.
    child.stdout.resume(); child.stderr.resume();
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Probe upload exited ${code}`)));
  });
  deployed = true;
  // A newly created workers.dev hostname can take time to begin serving the
  // uploaded script. Require our guarded 404 before measuring CPU operations.
  let ready = false;
  for (let attempt = 0; attempt < 15; attempt++) {
    const response = await fetch(`https://${name}.ahmadghazinazer.workers.dev/not-a-probe`);
    if (response.status === 404 && await response.text() === 'Not found') { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  if (!ready) throw new Error('Probe hostname did not become ready. No CPU conclusions can be drawn.');
  const tailResponse = await fetch(`${endpoint}/tails`, { method: 'POST', headers: { ...authorization, 'Content-Type': 'application/json' }, body: '{}' });
  if (!tailResponse.ok) throw new Error(`Unable to observe probe CPU: ${tailResponse.status}`);
  tail = (await tailResponse.json()).result;
  socket = new WebSocket(tail.url, 'trace-v1');
  socket.on('message', bytes => {
    const data = JSON.parse(bytes.toString());
    metrics.push({ outcome: data.outcome, cpuTimeMs: data.cpuTimeMs, wallTimeMs: data.wallTimeMs,
      operation: data.event?.request?.url ? new URL(data.event.request.url).pathname : null });
  });
  await new Promise((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject); });
  socket.send(JSON.stringify({ debug: false }), { binary: false, compress: false, mask: false, fin: true });
  await new Promise(resolve => setTimeout(resolve, 3000));
  const results = [];
  for (const path of ['/qr', '/password']) {
    for (let sample = 1; sample <= 3; sample++) {
      const response = await fetch(`https://${name}.ahmadghazinazer.workers.dev${path}`, { headers: { 'X-Probe-Guard': guard } });
      const body = await response.text();
      const result = { operation: path.slice(1), sample, status: response.status, cpuExceeded: body.includes('1102'), result: response.ok ? JSON.parse(body) : body.slice(0,120) };
      results.push(result); console.log(JSON.stringify(result));
    }
  }
  await new Promise(resolve => setTimeout(resolve, 15000));
  console.log(JSON.stringify({ metrics }));
  await writeFile('.cloudflare/free-plan-remote-verification.json', JSON.stringify({ checkedAt: new Date().toISOString(), plan: 'Workers Free', results, metrics, productionMutations: 0, realEmailsSent: 0 }, null, 2));
} finally {
  if (socket) socket.close();
  if (tail) await fetch(`${endpoint}/tails/${tail.id}`, { method: 'DELETE', headers: authorization });
  if (deployed) {
    const removed = await fetch(endpoint, { method: 'DELETE', headers: authorization });
    if (!removed.ok) throw new Error(`Temporary probe cleanup failed: ${removed.status}`);
    console.log('Temporary compatibility Worker removed.');
  }
}
