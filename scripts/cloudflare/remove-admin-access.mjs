import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';

if (!process.argv.includes('--remove')) throw new Error('Explicit --remove required.');
const preference = JSON.parse(await readFile('cloudflare/access-policy.json', 'utf8'));
assert.equal(preference.adminLoginGate, 'disabled');
const credentials = JSON.parse(await readFile(`${homedir()}/.config/tedx-cloudflare/credentials.json`, 'utf8'));
async function api(path, method = 'GET') {
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${credentials.account_id}/${path}`, {
    method, headers: { Authorization: `Bearer ${credentials.api_token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(`Cloudflare Access request failed (${response.status}).`);
  return data.result;
}
const targets = [
  { name: 'TEDxAmman production admin', domain: 'tedxamman.org/admin', state: 'production-access-state.json', uris: [
    'tedxamman.org/admin', 'tedxamman.org/.netlify/functions/admin-*',
    'www.tedxamman.org/admin', 'www.tedxamman.org/.netlify/functions/admin-*',
  ] },
  { name: 'TEDxAmman preview admin', domain: 'tedxamman-preview.ahmadghazinazer.workers.dev/admin', state: 'access-state.json', uris: [
    'tedxamman-preview.ahmadghazinazer.workers.dev/admin',
    'tedxamman-preview.ahmadghazinazer.workers.dev/.netlify/functions/admin-*',
  ] },
];
const applications = await api('access/apps');
const selected = applications.filter(app => targets.some(target => target.domain === app.domain));
for (const app of selected) {
  const target = targets.find(item => item.domain === app.domain);
  assert.equal(app.name, target.name);
  assert.equal(app.type, 'self_hosted');
  assert.deepEqual(app.destinations.map(item => item.uri).sort(), [...target.uris].sort());
}
await mkdir('.cloudflare', { recursive: true });
const snapshots = await Promise.all(selected.map(async app => ({
  application: await api(`access/apps/${app.id}`),
  policies: await api(`access/apps/${app.id}/policies`),
})));
const checkedAt = new Date().toISOString();
const backup = `.cloudflare/admin-access-backup-${checkedAt.replace(/[:.]/g, '-')}.json`;
await writeFile(backup, JSON.stringify({ checkedAt, applications: snapshots }, null, 2), { mode: 0o600, flag: 'wx' });
for (const app of selected) {
  await api(`access/apps/${app.id}`, 'DELETE');
  console.log(`Removed the extra login gate: ${app.name}.`);
}
const remaining = await api('access/apps');
assert.ok(!remaining.some(app => targets.some(target => target.domain === app.domain)));
const untouchedIds = applications.filter(app => !selected.some(item => item.id === app.id)).map(app => app.id).sort();
assert.deepEqual(remaining.map(app => app.id).sort(), untouchedIds);
for (const target of targets) {
  const path = `.cloudflare/${target.state}`;
  let previous = {};
  try { previous = JSON.parse(await readFile(path, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  await writeFile(path, JSON.stringify({ ...previous, checkedAt, active: false,
    removedApplicationId: previous.applicationId || previous.removedApplicationId,
    applicationId: null, reason: preference.reason, applicationAuthenticationRetained: true,
  }, null, 2), { mode: 0o600 });
}
await writeFile('.cloudflare/admin-access-removal.json', JSON.stringify({ checkedAt, backup,
  removedApplications: selected.map(app => ({ id: app.id, name: app.name, domain: app.domain })),
  remainingApplicationsUnchanged: true, websiteAuthenticationRetained: true,
}, null, 2), { mode: 0o600 });
console.log('Verified removal of the TEDxAmman login gates; unrelated Access applications retained.');
