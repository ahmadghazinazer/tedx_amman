import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';

const directory = join(homedir(), '.config/tedx-cloudflare');
const privatePath = join(directory, 'migration-recovery-private.pem');
let privateKey, publicKey;
try {
  privateKey = await readFile(privatePath, 'utf8');
  const { createPublicKey } = await import('node:crypto');
  publicKey = createPublicKey(privateKey).export({ type: 'spki', format: 'pem' });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  const pair = generateKeyPairSync('rsa', { modulusLength: 3072, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  privateKey = pair.privateKey; publicKey = pair.publicKey;
  await writeFile(privatePath, privateKey, { flag: 'wx', mode: 0o600 });
}
await chmod(privatePath, 0o600);
const name = `migration-recovery-${randomBytes(6).toString('hex')}`;
const expiresAt = Date.now() + 12 * 60 * 60 * 1000;
const staging = '.cloudflare/netlify-recovery';
await mkdir(staging, { recursive: true });
await build({ stdin: { contents: `import {createRecoveryHandler} from './scripts/cloudflare/recovery/handler.mjs'; export const handler = createRecoveryHandler(${JSON.stringify(publicKey)}, ${expiresAt});`, resolveDir: resolve('.') }, outfile: `${staging}/${name}.mjs`, bundle: true, platform: 'node', format: 'esm', target: 'node22', minify: true, logLevel: 'warning' });
const artifact = { name, bundlePath: resolve(`${staging}/${name}.mjs`), expiresAt, requiredContext: 'production', deployed: false };
await writeFile(join(directory, 'migration-recovery-artifact.json'), JSON.stringify(artifact), { mode: 0o600 });
await writeFile(`${staging}/review.json`, JSON.stringify({ ...artifact, requestAuthentication: 'RSA-PSS signed 90-second challenge', responseEncryption: 'RSA-OAEP + AES-256-GCM', realEmailsSent: 0, databaseWrites: 0, publicAppChanges: 0, expiresAfterHours: 12 }, null, 2));
console.log('Prepared the signed/encrypted recovery helper locally only. It is outside Netlify function discovery; no deployment or runtime invocation performed.');
