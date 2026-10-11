#!/usr/bin/env node
// Uses only Node built-ins so recovery works before installing project dependencies.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, writeFile, rename, unlink, stat } from 'node:fs/promises';
import { resolve, join, basename } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const FORMAT = 'TEDxAmman-backup-AES256GCM-v1';
const CHUNK_BYTES = 1024 ** 3;
const [command, inputArg, outputArg, keyArg] = process.argv.slice(2);
if (!['encrypt', 'decrypt', 'verify'].includes(command) || !inputArg || (command !== 'verify' && (!outputArg || !keyArg))) {
  console.error('Usage: node scripts/backup/archive.mjs encrypt ARCHIVE OUTPUT_DIR KEY_FILE\n       node scripts/backup/archive.mjs verify MANIFEST\n       node scripts/backup/archive.mjs decrypt MANIFEST OUTPUT_ARCHIVE KEY_FILE');
  process.exit(1);
}
const input = resolve(inputArg);
const hashFile = async path => {
  const hash = createHash('sha256');
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest('hex');
};
if (command === 'encrypt') {
  const output = resolve(outputArg), keyPath = resolve(keyArg);
  await mkdir(output, { recursive: true, mode: 0o700 });
  const key = randomBytes(32), iv = randomBytes(12);
  // Refuse to overwrite a recovery key from an earlier backup.
  await writeFile(keyPath, key.toString('hex') + '\n', { mode: 0o600, flag: 'wx' });
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(FORMAT));
  const parts = [];
  let handle, partHash, partSize = 0;
  const finishPart = async () => {
    if (!handle) return;
    await new Promise((ok, fail) => { handle.on('error', fail); handle.end(ok); });
    parts[parts.length - 1].bytes = partSize;
    parts[parts.length - 1].sha256 = partHash.digest('hex');
    handle = undefined;
  };
  const sink = new Writable({
    write(bytes, encoding, callback) {
      (async () => {
        while (bytes.length) {
          if (!handle) {
            const filename = `tedxamman-backup.part-${String(parts.length + 1).padStart(3, '0')}.enc`;
            handle = createWriteStream(join(output, filename), { mode: 0o600, flags: 'wx' });
            partHash = createHash('sha256'); partSize = 0;
            parts.push({ filename });
          }
          const count = Math.min(bytes.length, CHUNK_BYTES - partSize);
          const portion = bytes.subarray(0, count);
          partHash.update(portion); partSize += count;
          await new Promise((ok, fail) => handle.write(portion, error => error ? fail(error) : ok()));
          bytes = bytes.subarray(count);
          if (partSize === CHUNK_BYTES) await finishPart();
        }
      })().then(() => callback(), callback);
    },
    final(callback) { finishPart().then(() => callback(), callback); }
  });
  await pipeline(createReadStream(input), cipher, sink);
  const archive = await stat(input);
  const manifest = { format: FORMAT, createdAt: new Date().toISOString(), cipher: 'aes-256-gcm', iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex'), archive: { filename: basename(input), bytes: archive.size, sha256: await hashFile(input) }, parts };
  await writeFile(join(output, 'backup-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600 });
  key.fill(0);
  console.log(JSON.stringify({ encrypted: true, parts: parts.length, bytes: archive.size, manifest: join(output, 'backup-manifest.json') }));
} else {
  const manifest = JSON.parse(await readFile(input, 'utf8'));
  if (manifest.format !== FORMAT || manifest.cipher !== 'aes-256-gcm' || !manifest.parts?.length || !/^[a-f0-9]{24}$/.test(manifest.iv) || !/^[a-f0-9]{32}$/.test(manifest.tag)) throw new Error('Unsupported or invalid backup manifest.');
  const directory = resolve(input, '..');
  for (const part of manifest.parts) {
    if (!/^tedxamman-backup\.part-\d{3}\.enc$/.test(part.filename)) throw new Error('Invalid part filename.');
    const path = join(directory, part.filename);
    if ((await stat(path)).size !== part.bytes || await hashFile(path) !== part.sha256) throw new Error(`Checksum mismatch: ${part.filename}`);
  }
  if (command === 'verify') {
    console.log(JSON.stringify({ verified: true, parts: manifest.parts.length, encryptedBytes: manifest.parts.reduce((n, p) => n + p.bytes, 0) }));
  } else {
    const keyText = (await readFile(resolve(keyArg), 'utf8')).trim();
    if (!/^[a-f0-9]{64}$/i.test(keyText)) throw new Error('Recovery key must contain exactly 64 hexadecimal characters.');
    const key = Buffer.from(keyText, 'hex'), output = resolve(outputArg), temporary = output + '.unverified';
    try { await stat(output); throw new Error('Refusing to overwrite an existing output archive.'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(manifest.iv, 'hex'));
    decipher.setAAD(Buffer.from(FORMAT)); decipher.setAuthTag(Buffer.from(manifest.tag, 'hex'));
    async function* allParts() { for (const part of manifest.parts) yield* createReadStream(join(directory, part.filename)); }
    try {
      await pipeline(Readable.from(allParts()), decipher, createWriteStream(temporary, { mode: 0o600, flags: 'wx' }));
      if ((await stat(temporary)).size !== manifest.archive.bytes || await hashFile(temporary) !== manifest.archive.sha256) throw new Error('Archive checksum mismatch.');
      await rename(temporary, output);
      console.log(JSON.stringify({ authenticated: true, archiveVerified: true, output }));
    } catch (error) {
      await unlink(temporary).catch(() => {});
      throw error;
    } finally { key.fill(0); }
  }
}
