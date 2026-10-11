import { chmod, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { openEnvelope, signChallenge } from './recovery/envelope.mjs';
import { resolveEnvironment } from './environment-values.mjs';

// Requires a separately authorized, production-context Netlify deployment.
// This collector cannot deploy or modify Netlify, DNS, customers or mail.
if (!process.argv.includes('--collect')) throw new Error('Explicit --collect is required to invoke the prepared recovery helper.');
const directory = join(homedir(), '.config/tedx-cloudflare');
const artifact = JSON.parse(await readFile(join(directory, 'migration-recovery-artifact.json'), 'utf8'));
if (Date.now() >= artifact.expiresAt) throw new Error('Recovery helper has expired; prepare a new reviewed artifact.');
if (!/^migration-recovery-[a-f0-9]{12}$/.test(artifact.name)) throw new Error('Unexpected recovery endpoint name.');
const privateKey = await readFile(join(directory, 'migration-recovery-private.pem'), 'utf8');
const request = signChallenge(privateKey);
const origin = artifact.collectionOrigin || 'https://tedx-amman.netlify.app';
if (!['https://tedxamman.org', 'https://tedx-amman.netlify.app'].includes(origin) && !/^https:\/\/[a-f0-9]+--tedx-amman\.netlify\.app$/.test(origin)) throw new Error('Unexpected Netlify recovery hostname.');
const response = await fetch(`${origin}/.netlify/functions/${artifact.name}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request), redirect: 'error', signal: AbortSignal.timeout(15000),
});
if (!response.ok) throw new Error(`Recovery endpoint did not provide an envelope (${response.status}). No values saved.`);
const originals = openEnvelope(privateKey, request, await response.json());
const source = JSON.parse(await readFile(join(directory, 'netlify-production-environment.json'), 'utf8'));
const overridesPath = join(directory, 'production-secret-overrides.json');
let overrides = {};
try { overrides = JSON.parse(await readFile(overridesPath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
for (const [name, value] of Object.entries(originals)) {
  if (overrides[name] && overrides[name] !== value) throw new Error(`Existing original would be replaced: ${name}`);
}
const merged = { ...overrides, ...originals };
const result = resolveEnvironment(source, merged);
if (result.unresolved.length) throw new Error('Recovery did not resolve all production placeholders. No values saved.');
await writeFile(overridesPath, JSON.stringify(merged), { mode: 0o600 });
await chmod(overridesPath, 0o600);
console.log('Original keys recovered into the private local file. No values printed. Remove the temporary Netlify helper before proceeding with production migration.');
