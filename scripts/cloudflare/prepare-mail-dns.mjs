import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const directory = join(homedir(), '.config/tedx-cloudflare');
const credentials = JSON.parse(await readFile(join(directory, 'credentials.json'), 'utf8'));
const inventory = JSON.parse(await readFile(join(directory, 'cutover-inventory.json'), 'utf8'));
if (!inventory.zone || !inventory.authoritativeRecords) throw new Error('Export authoritative Netlify DNS before preparing email records.');
async function api(path, method = 'GET', body) {
  const response = await fetch('https://api.cloudflare.com/client/v4/' + path, {
    method, headers: { Authorization: `Bearer ${credentials.api_token}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(`Pending-zone DNS preparation failed: ${response.status}`);
  return data.result;
}
const zone = await api(`zones/${inventory.zone.id}`);
if (zone.name !== 'tedxamman.org' || zone.account.id !== credentials.account_id || zone.status !== 'pending' || zone.plan.price !== 0) throw new Error('Only the pending Free zone can be prepared; active DNS is out of scope.');
let current = await api(`zones/${zone.id}/dns_records?per_page=500`);
await writeFile(join(directory, 'pending-dns-before.json'), JSON.stringify({ checkedAt: new Date().toISOString(), zoneId: zone.id, records: current }, null, 2), { mode: 0o600, flag: 'wx' }).catch(error => { if (error.code !== 'EEXIST') throw error; });
const normalize = value => String(value).replace(/^"|"$/g, '').replace(/\.$/, '').toLowerCase();
const content = (value, type) => type === 'TXT' ? String(value).replace(/^"|"$/g, '') : normalize(value);
const matching = (record, source) => record.type === source.type && normalize(record.name) === normalize(source.hostname) && content(record.content, source.type) === content(source.value, source.type) && (source.type !== 'MX' || record.priority === source.priority);
const records = inventory.authoritativeRecords.filter(item => ['MX', 'TXT', 'CAA', 'CNAME'].includes(item.type));
const missing = records.filter(item => !current.some(record => matching(record, item)));
// CAA's flags/tag need explicit conversion. Stop rather than inventing values.
if (missing.some(record => record.type === 'CAA')) throw new Error('Review CAA conversion before creating that record.');
if (process.argv.includes('--apply')) {
  for (const record of missing) {
    await api(`zones/${zone.id}/dns_records`, 'POST', {
      type: record.type, name: record.hostname, content: record.value,
      ttl: 1, proxied: false, ...(record.type === 'MX' ? { priority: record.priority } : {}),
      comment: 'Preserved from authoritative Netlify DNS during migration preparation.',
    });
  }
  current = await api(`zones/${zone.id}/dns_records?per_page=500`);
  if (records.some(item => !current.some(record => matching(record, item)))) throw new Error('Email DNS preservation is incomplete.');
}
const report = {
  checkedAt: new Date().toISOString(), pendingZone: true, applied: process.argv.includes('--apply'),
  authoritativeRecordsChecked: records.length, missingBefore: missing.length,
  missingAfter: records.filter(item => !current.some(record => matching(record, item))).length,
  mailInventory: {
    mxRecords: records.filter(record => record.type === 'MX').length,
    spfRecords: records.filter(record => record.type === 'TXT' && /v=spf1/i.test(record.value)).length,
    googleVerificationRecords: records.filter(record => record.type === 'TXT' && /google-site-verification=/i.test(record.value)).length,
    dkimRecords: records.filter(record => /\._domainkey\./i.test(record.hostname)).length,
    dmarcRecords: records.filter(record => /^_dmarc\./i.test(record.hostname)).length,
  },
  nameserversChanged: false, productionChanged: false,
};
await writeFile('.cloudflare/dns-preparation.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
