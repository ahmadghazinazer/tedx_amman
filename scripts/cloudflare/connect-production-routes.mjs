import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
const credentials = JSON.parse(await readFile(join(homedir(), '.config/tedx-cloudflare/credentials.json'), 'utf8'));
async function api(path, method = 'GET', body) {
  const response = await fetch(`https://api.cloudflare.com/client/v4/${path}`, { method, headers: { Authorization: `Bearer ${credentials.api_token}`, 'Content-Type': 'application/json' }, ...(body ? {body: JSON.stringify(body)} : {}) });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(`Cloudflare ${path}: HTTP ${response.status}`);
  return data.result;
}
const stage = JSON.parse(await readFile('.cloudflare/production-deployment.json', 'utf8'));
const access = JSON.parse(await readFile('.cloudflare/production-access-state.json', 'utf8'));
if (stage.productionSecretsBound !== 23 || !stage.originalKeysPreserved || access.domain !== 'tedxamman.org/admin' || access.allowlistedAdministrators < 1) throw new Error('Complete production deployment and Access protection first.');
const zones = await api('zones?name=tedxamman.org');
const zone = zones.find(z => z.name === 'tedxamman.org' && z.account.id === credentials.account_id);
if (!zone || zone.plan.price !== 0) throw new Error('Expected Cloudflare Free zone.');
const dns = await api(`zones/${zone.id}/dns_records?per_page=500`);
const mx = dns.filter(r => r.type === 'MX').map(r => `${r.priority} ${r.content.toLowerCase().replace(/\.$/, '')}`).sort();
const expected = ['1 aspmx.l.google.com', '5 alt1.aspmx.l.google.com', '5 alt2.aspmx.l.google.com', '10 alt3.aspmx.l.google.com', '10 alt4.aspmx.l.google.com'].sort();
if (JSON.stringify(mx) !== JSON.stringify(expected) || !dns.some(r => r.type === 'TXT' && r.content.includes('include:_spf.google.com'))) throw new Error('Google MX/SPF parity must be verified before connecting production routes.');
const settings = await api(`accounts/${credentials.account_id}/workers/scripts/tedxamman/settings`);
if (settings.bindings.filter(b => b.type === 'secret_text').length !== 23 || settings.bindings.find(b => b.name === 'CF_PREVIEW_READ_ONLY')?.text !== 'false') throw new Error('Unexpected production bindings.');
let routes = await api(`zones/${zone.id}/workers/routes`);
const before = routes;
for (const pattern of ['tedxamman.org/*', 'www.tedxamman.org/*']) {
  const existing = routes.find(r => r.pattern === pattern);
  if (existing && existing.script !== 'tedxamman') throw new Error('Existing domain route belongs to another Worker; refusing overwrite.');
  if (!existing) await api(`zones/${zone.id}/workers/routes`, 'POST', { pattern, script: 'tedxamman' });
}
routes = await api(`zones/${zone.id}/workers/routes`);
await writeFile('.cloudflare/production-routing.json', JSON.stringify({checkedAt: new Date().toISOString(), zoneId: zone.id, zoneStatus: zone.status, before, routes, googleMxRecords: mx.length, googleSpfPreserved: true, nameservers: zone.name_servers, subscriptionPrice: 0}, null, 2));
console.log(JSON.stringify({ routes: routes.map(r=>({pattern:r.pattern,script:r.script})), zoneStatus:zone.status, googleMxRecords:mx.length, googleSpfPreserved:true, nameservers:zone.name_servers }, null, 2));
