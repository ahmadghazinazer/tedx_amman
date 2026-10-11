import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const directory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(directory, 'credentials.json'), 'utf8'));
async function api(path) {
  const response = await fetch('https://api.cloudflare.com/client/v4/' + path, { headers: { Authorization: `Bearer ${credentials.api_token}` } });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(`Read-only Cloudflare inventory failed: ${response.status}`);
  return data.result;
}
const subscriptions = await api(`accounts/${credentials.account_id}/subscriptions`);
const zones = await api('zones?name=tedxamman.org');
const zone = zones.find(item => item.name === 'tedxamman.org' && item.account.id === credentials.account_id);
const dnsRecords = zone ? await api(`zones/${zone.id}/dns_records?per_page=500`) : [];
// Export the complete authoritative DNS zone, including DKIM selectors that a
// DNS scan cannot discover, when the existing Netlify CLI session permits it.
let authoritativeRecords = null;
try {
  const cli = JSON.parse(await readFile(join(homedir(), 'Library/Preferences/netlify/config.json'), 'utf8'));
  const token = cli.users?.[cli.userId]?.auth?.token;
  if (token) {
    const headers = { Authorization: `Bearer ${token}` };
    const response = await fetch('https://api.netlify.com/api/v1/dns_zones', { headers });
    if (!response.ok) throw new Error('Unable to export authoritative Netlify DNS.');
    const source = (await response.json()).find(item => item.name === 'tedxamman.org');
    if (source) {
      const records = await fetch(`https://api.netlify.com/api/v1/dns_zones/${source.id}/dns_records`, { headers });
      if (!records.ok) throw new Error('Unable to export authoritative Netlify DNS records.');
      authoritativeRecords = await records.json();
    }
  }
} catch (error) { if (error.code !== 'ENOENT') throw error; }
const dns = {};
for (const [name, type] of [['tedxamman.org','NS'],['tedxamman.org','A'],['tedxamman.org','AAAA'],['www.tedxamman.org','CNAME'],['tedxamman.org','MX'],['tedxamman.org','TXT'],['_dmarc.tedxamman.org','TXT'],['google._domainkey.tedxamman.org','TXT'],['tedxamman.org','CAA']]) {
  dns[`${name} ${type}`] = (await promisify(execFile)('/usr/bin/dig', ['+short', name, type])).stdout.trim().split('\n').filter(Boolean);
}
await writeFile(join(directory, 'cutover-inventory.json'), JSON.stringify({
  checkedAt: new Date().toISOString(), subscriptions, zone: zone || null, dnsRecords, dns, authoritativeRecords,
  readOnly: true, productionChanged: false,
}, null, 2), { mode: 0o600 });
console.log(JSON.stringify({
  zeroCostPlans: subscriptions.filter(item => item.price === 0).map(item => item.rate_plan.id),
  domainInThisAccount: Boolean(zone), zoneStatus: zone?.status || null,
  authoritativeNameservers: dns['tedxamman.org NS'], mailRecordsFound: dns['tedxamman.org MX'].length,
  cloudflareDnsRecords: dnsRecords.length, authoritativeRecordsExported: authoritativeRecords?.length || 0,
  snapshotSavedPrivately: true, productionChanged: false,
}, null, 2));
