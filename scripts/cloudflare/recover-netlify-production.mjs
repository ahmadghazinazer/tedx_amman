import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';

// Authorized migration operation: reuse every published file/function digest,
// add the reviewed encrypted helper, recover originals, then restore the exact
// previous deployment. Never deploy this checkout's public files to Netlify.
if (!process.argv.includes('--recover')) throw new Error('Explicit --recover required.');
const directory = join(homedir(), '.config/tedx-cloudflare');
const read = async name => JSON.parse(await readFile(join(directory, name), 'utf8'));
const config = JSON.parse(await readFile(join(homedir(), 'Library/Preferences/netlify/config.json'), 'utf8'));
const token = config.users[config.userId].auth.token;
const siteId = '81fb29f0-4eb1-4592-883b-ebad019f3240';
const original = await read('recovery-published-deploy.json');
const originals = await read('recovery-published-files.json');
const artifact = await read('migration-recovery-artifact.json');
if (Date.now() >= artifact.expiresAt || artifact.requiredContext !== 'production') throw new Error('Recovery artifact unavailable or expired.');
if (original.state !== 'ready' || original.context !== 'production' || original.edge_functions_present) throw new Error('Unexpected source deploy; aborting.');
if (!original.available_functions?.length || !originals.length || originals.some(f => f.deploy_id !== original.id)) throw new Error('Incomplete snapshot.');
if (original.functions_region !== 'cmh' || original.functions_region_overrides?.length
  || original.available_functions.some(f => f.rg !== 'us-east-2' || f.m !== 1024)) throw new Error('Non-default function resources require a separate preservation strategy.');
const bundle = await readFile(`.cloudflare/netlify-recovery-zips/${artifact.name}.zip`);
const digest = createHash('sha256').update(bundle).digest('hex');
const packageMap = await read('recovery-package-map.json');
const packageBuffers = new Map();
for (const originalFunction of original.available_functions) {
  const saved = packageMap.find(item => item.name === originalFunction.n);
  if (!saved?.file) throw new Error(`Original function package unavailable: ${originalFunction.n}`);
  const bytes = await readFile(saved.file);
  if (createHash('sha256').update(bytes).digest('hex') !== originalFunction.d) throw new Error('Original package checksum changed.');
  packageBuffers.set(originalFunction.d, { bytes, name: originalFunction.n, runtime: originalFunction.r });
}
async function api(path, method = 'GET', body, binary = false) {
  const response = await fetch(`https://api.netlify.com/api/v1${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': binary ? 'application/octet-stream' : 'application/json' },
    ...(body === undefined ? {} : { body: binary ? body : JSON.stringify(body) }), signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    await writeFile(join(directory, 'recovery-api-error.json'), await response.text(), { mode: 0o600 });
    throw new Error(`Netlify operation failed: ${method} ${path} (${response.status}). Details saved privately.`);
  }
  return response.status === 204 ? null : response.json();
}
const current = await api(`/sites/${siteId}`);
if (current.published_deploy?.id !== original.id) throw new Error('Published deploy changed since the snapshot.');
const draft = process.argv.includes('--draft');
const functions = draft ? {} : Object.fromEntries(original.available_functions.map(f => [f.n, f.d]));
if (functions[artifact.name]) throw new Error('Helper already present.');
const functionsConfig = Object.fromEntries((draft ? [] : original.available_functions).map(f => [f.n, {
  display_name: f.dn, generator: f.g, build_data: f.bd, priority: f.p,
  // Existing CMH / 1024 MiB defaults are retained; explicitly specifying a
  // per-function region is rejected on this Netlify account's free plan.
}]));
functions[artifact.name] = digest;
functionsConfig[artifact.name] = { build_data: { runtimeAPIVersion: 1 } };
const manifest = {
  files: Object.fromEntries(originals.map(f => [f.path, f.sha])), functions,
  functions_config: functionsConfig, function_schedules: draft ? [] : original.function_schedules,
  branch: original.branch, framework: original.framework, async: true, draft,
};
const state = { sourceDeployId: original.id, filesPreserved: originals.length, functionsPreserved: original.available_functions.length,
  schedulesPreserved: original.function_schedules, recovered: false, restored: false };
const save = () => writeFile(join(directory, 'recovery-deployment-state.json'), JSON.stringify(state), { mode: 0o600 });
let created;
try {
  created = await api(`/sites/${siteId}/deploys?production=true&title=Temporary%20encrypted%20migration%20key%20recovery`, 'POST', manifest);
  state.temporaryDeployId = created.id; await save();
  console.log(`Temporary deployment ${created.id}: reusing ${originals.length} files and ${original.available_functions.length} original functions.`);
  const deadline = Date.now() + 180000;
  let uploaded = false;
  while (Date.now() < deadline) {
    const deploy = await api(`/deploys/${created.id}`);
    if (deploy.state === 'error') throw new Error('Temporary deploy failed; restoring original.');
    if (deploy.context && deploy.context !== 'production') throw new Error('Temporary deploy did not use the production context.');
    if (['prepared', 'uploading', 'uploaded', 'processing', 'processed', 'ready'].includes(deploy.state)) {
      if (deploy.required?.length || deploy.required_functions?.some(sha => sha !== digest && !packageBuffers.has(sha))) throw new Error('Netlify requested an unverified artifact; no replacement is permitted.');
      if (!uploaded && deploy.required_functions?.length) {
        const requested = deploy.required_functions;
        for (let offset = 0; offset < requested.length; offset += 4) {
          await Promise.all(requested.slice(offset, offset + 4).map(async sha => {
            const item = sha === digest ? { bytes: bundle, name: artifact.name, runtime: 'nodejs22.x' } : packageBuffers.get(sha);
            const background = item.name.endsWith('-background') ? '&invocation_mode=background' : '';
            await api(`/deploys/${created.id}/functions/${item.name}?runtime=${item.runtime}${background}`, 'PUT', item.bytes, true);
          }));
          console.log(`Verified function packages uploaded: ${Math.min(offset + 4, requested.length)}/${requested.length}.`);
        }
        uploaded = true;
      }
      if (deploy.state === 'ready') {
        if (!draft && JSON.stringify(deploy.function_schedules) !== JSON.stringify(original.function_schedules)) throw new Error('Schedule parity failed.');
        {
          const current = await api(`/sites/${siteId}`);
          if (current.published_deploy?.id !== (draft ? original.id : created.id)) throw new Error('Unexpected published deployment.');
          const origin = draft ? new URL(deploy.deploy_ssl_url).origin : 'https://tedxamman.org';
          if (origin !== 'https://tedxamman.org' && !/^https:\/\/[a-f0-9]+--tedx-amman\.netlify\.app$/.test(origin)) throw new Error('Unexpected recovery hostname.');
          artifact.collectionOrigin = origin;
          await writeFile(join(directory, 'migration-recovery-artifact.json'), JSON.stringify(artifact), { mode: 0o600 });
        }
        const child = spawn(process.execPath, ['scripts/cloudflare/collect-recovery.mjs', '--collect'], { stdio: 'inherit' });
        const code = await new Promise(resolve => child.on('exit', resolve));
        if (code !== 0) throw new Error('Encrypted recovery collector failed.');
        state.recovered = true; await save(); break;
      }
    }
    await new Promise(resolve => setTimeout(resolve, 2500));
  }
  if (!state.recovered) throw new Error('Recovery did not finish before the deadline.');
} catch (error) {
  state.failure = error.message; await save(); throw error;
} finally {
  if (created) {
    if (!draft) await api(`/sites/${siteId}/deploys/${original.id}/restore`, 'POST');
    const restored = await api(`/sites/${siteId}`);
    if (restored.published_deploy?.id !== original.id) throw new Error('Original deployment restoration needs immediate attention.');
    const inventory = await api(`/sites/${siteId}/functions`);
    if (inventory.functions?.some(f => f.n === artifact.name)) throw new Error('Recovery helper still appears in the published function inventory.');
    state.restored = true; await save();
    console.log('Original published Netlify deployment restored; temporary recovery function removed from the live site.');
    // Remove the unpublished helper deployment as well, so its deploy URL cannot
    // retain an invocable recovery endpoint after collecting the keys.
    const temporary = await api(`/deploys/${created.id}`);
    if (!['ready', 'error'].includes(temporary.state)) await api(`/deploys/${created.id}/cancel`, 'POST');
    await api(`/deploys/${created.id}`, 'DELETE');
    state.temporaryDeployDeleted = true; await save();
  }
}
