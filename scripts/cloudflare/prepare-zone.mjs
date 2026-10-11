import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const directory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(directory, 'credentials.json'), 'utf8'));
const snapshot = JSON.parse(await readFile(join(directory, 'cutover-inventory.json'), 'utf8'));
if (!snapshot.zone) throw new Error('Inventory the pending tedxamman.org zone first.');
async function api(path, method = 'GET', body) {
  const response = await fetch('https://api.cloudflare.com/client/v4/' + path, {
    method, headers: { Authorization: `Bearer ${credentials.api_token}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(`Cloudflare zone preparation failed: ${response.status}`);
  return data.result;
}
const zone = await api(`zones/${snapshot.zone.id}`);
if (zone.name !== 'tedxamman.org' || zone.account.id !== credentials.account_id || zone.status !== 'pending' || zone.plan.price !== 0) {
  throw new Error('This preparation script operates only on this account’s pending Free zone. It cannot modify an active production zone.');
}
const settings = await api(`zones/${zone.id}/settings`);
const desired = { ssl: 'strict', min_tls_version: '1.2', tls_1_3: 'on', http3: 'on', always_use_https: 'on', automatic_https_rewrites: 'on' };
const changes = [];
await writeFile(join(directory, 'zone-settings-before.json'), JSON.stringify({ checkedAt: new Date().toISOString(), zoneId: zone.id, settings }, null, 2), { mode: 0o600, flag: 'wx' }).catch(error => { if (error.code !== 'EEXIST') throw error; });
for (const [id, value] of Object.entries(desired)) {
  const existing = settings.find(item => item.id === id);
  if (!existing || existing.editable === false) throw new Error(`Free zone setting ${id} is unavailable; no plan upgrade is permitted.`);
  if (existing.value !== value) {
    if (process.argv.includes('--apply')) {
      const updated = await api(`zones/${zone.id}/settings/${id}`, 'PATCH', { value });
      if (updated.value !== value) throw new Error(`Unable to confirm ${id}.`);
    }
    changes.push({ id, before: existing.value, after: value });
  }
}
const report = { checkedAt: new Date().toISOString(), zoneStatus: zone.status, freePlan: true, applied: process.argv.includes('--apply'), settings: desired, changes, dnsChanged: false, productionChanged: false };
await writeFile('.cloudflare/zone-preparation.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
