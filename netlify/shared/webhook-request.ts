import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { request } from 'node:https';
import { createHmac } from 'node:crypto';
import { AdminInputError } from './admin-input';

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    const [a, b] = address.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || b === 0 || b === 2))
      || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19 || b === 51))
      || (a === 203 && b === 0));
  }
  // Only global unicast IPv6 (2000::/3); excludes mapped IPv4, local/link-local,
  // multicast, transition ranges and documentation addresses.
  if (family === 6) {
    const normalized = address.toLowerCase();
    const [prefix, second = '0'] = normalized.split(':');
    return /^[23][0-9a-f]{3}:/.test(normalized) && prefix !== '2002'
      && !(prefix === '2001' && (parseInt(second || '0', 16) < 0x200 || parseInt(second, 16) === 0xdb8));
  }
  return false;
}

export function parseWebhookUrl(value: unknown): URL {
  let url: URL;
  try { url = new URL(String(value)); } catch { throw new AdminInputError('A valid HTTPS webhook URL is required.'); }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || (url.port && url.port !== '443')
    || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || !host.includes('.')
    || (isIP(host) && !isPublicAddress(host))) throw new AdminInputError('Webhooks require a public HTTPS address on port 443.');
  return url;
}

export async function sendWebhookTest(value: unknown, secret: string, body: string): Promise<number> {
  const url = parseWebhookUrl(value);
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  let dnsTimer: ReturnType<typeof setTimeout> | undefined;
  const addresses = await Promise.race([lookup(hostname, { all: true }), new Promise<never>((_resolve, reject) => {
    dnsTimer = setTimeout(() => reject(new Error('Webhook DNS lookup timed out.')), 3000);
  })]).finally(() => { if (dnsTimer) clearTimeout(dnsTimer); });
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) throw new AdminInputError('Webhook addresses must resolve only to public IPs.');
  const target = addresses[0];
  const signature = createHmac('sha256', secret).update(body).digest('hex');
  return new Promise((resolve, reject) => {
    // Pin the vetted address and never follow redirects (including into private networks).
    const req = request(url, {
      method: 'POST', agent: false, family: target.family, signal: AbortSignal.timeout(5000),
      lookup: (_hostname, _options, callback) => callback(null, target.address, target.family),
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'X-TEDx-Signature': `sha256=${signature}` },
    }, res => { res.resume(); resolve(res.statusCode || 502); });
    req.on('error', reject);
    req.end(body);
  });
}
