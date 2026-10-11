import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin = 'https://tedxamman.org';
const results = [];
async function check(path, expected, options = {}) {
  const response = await fetch(origin + path, { redirect: 'manual', ...options });
  const item = { path, status: response.status, expected,
    cache: response.headers.get('cache-control'), robots: response.headers.get('x-robots-tag'),
    location: response.headers.get('location')?.split('?')[0] };
  results.push(item); assert.equal(response.status, expected, JSON.stringify(item));
  return response;
}
const health = await (await check('/__health', 200)).json();
assert.equal(health.platform,'cloudflare'); assert.equal(health.previewReadOnly, false);
for (const path of ['/', '/speakers', '/sponsors', '/legacy', '/tickets', '/media', '/theme']) {
  const response = await check(path, 200);
  assert.ok(response.headers.get('content-security-policy')?.includes('bankaletihad.com'));
  assert.notEqual(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  await response.body.cancel();
}
for (const path of ['/admin','/admin/','/admin/login','/admin/registrations']) {
  const response = await check(path, 200);
  assert.equal(response.headers.get('location'), null);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.ok(response.headers.get('cache-control')?.includes('no-store'));
  await response.body.cancel();
}
for (const path of ['/.netlify/functions/admin-users','/.netlify/functions/admin-api/ticket-detail/synthetic']) {
  for (const headers of [{}, { Authorization: 'Bearer invalid-token' }]) {
    const response = await check(path, 401, { headers });
    assert.equal(response.headers.get('location'), null);
    assert.ok(response.headers.get('content-type')?.includes('application/json'));
    assert.ok(response.headers.get('cache-control')?.includes('no-store'));
    assert.ok((await response.json()).error);
  }
}
for (const path of ['/public-site-settings','/public-speakers?year=2027','/public-team','/potential-speakers','/schedule','/public-ticket-inventory']) {
  const response = await check('/.netlify/functions' + path, 200);
  assert.ok(response.headers.get('content-type')?.includes('application/json'));
  await response.body.cancel();
}
const media = JSON.parse(await readFile('.cloudflare/assets-manifest.json','utf8'));
for (const item of media.filter(item => /\.(mp4|webm|mov|m4v)$/i.test(item.path))) {
  const response = await check('/' + item.path, 206, { headers: { Range: 'bytes=0-99' } });
  assert.equal(response.headers.get('content-range'), `bytes 0-99/${item.bytes}`);
  assert.equal((await response.arrayBuffer()).byteLength, 100);
}
const staticAsset = media.find(item => /^assets\/.+\.webp$/.test(item.path));
const staticResponse = await check('/' + staticAsset.path, 200, { method: 'HEAD' });
assert.ok(staticResponse.headers.get('cache-control')?.includes('immutable'));
await writeFile('.cloudflare/remote-production-verification.json', JSON.stringify({
  checkedAt: new Date().toISOString(), health, checks: results.length, results,
  publicReadsOnly: true, databaseMutations: 0, customerEmailsSent: 0,
}, null, 2));
console.log(`Remote production verified: ${results.length} checks; direct admin login, unauthorized API rejection, public reads, cached images, and all video ranges.`);
