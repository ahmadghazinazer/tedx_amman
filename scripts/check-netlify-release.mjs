// Read-only post-deployment check. Use the exact deploy ID from the CLI receipt.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';

const deployId = process.argv[2];
if (!deployId || !/^[a-f0-9]{24}$/.test(deployId)) throw new Error('Pass the published Netlify deploy ID.');
const manifest = JSON.parse(await readFile('.netlify/functions/manifest.json', 'utf8'));
const { stdout } = await promisify(execFile)('netlify', ['api', 'getDeploy', '--data', JSON.stringify({ deploy_id: deployId })], { maxBuffer: 2_000_000 });
const deploy = JSON.parse(stdout);
if (deploy.state !== 'ready') throw new Error('Deployment is not ready.');
const deployed = new Set((deploy.available_functions || []).map(fn => fn.n));
const scheduled = new Map((deploy.function_schedules || []).map(fn => [fn.name, fn.cron]));
for (const fn of manifest.functions) {
  if (!deployed.has(fn.name)) throw new Error(`Missing deployed function: ${fn.name}`);
  if (fn.schedule && scheduled.get(fn.name) !== fn.schedule) {
    throw new Error(`Missing or incorrect schedule: ${fn.name}. Deploy from netlify/functions source, not the raw ZIP directory.`);
  }
}
console.log(`Deployment ${deployId}: ${deployed.size} functions; all ${scheduled.size} schedules match the build.`);
