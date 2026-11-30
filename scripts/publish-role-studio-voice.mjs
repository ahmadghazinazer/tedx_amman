import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const { values } = parseArgs({ options: { upload: { type: 'boolean' }, 'env-file': { type: 'string' }, 'pack-root': { type: 'string' } } });
const release = JSON.parse(await readFile(new URL('../content/role-studio/v2/mimi-release.json', import.meta.url), 'utf8'));
if (values.upload && JSON.parse(await readFile('content/role-studio/v2/mimi-release.json', 'utf8')).packId === 'demo-fixture') {
  throw new Error('The public Role Studio demo cannot deploy to production. Use the approved private release workspace.');
}
const directory = resolve(values['pack-root'] || 'tmp/role-studio-elevenlabs', release.packId);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const recordings = await Promise.all(release.clips.map(async clip => {
  const bytes = await readFile(resolve(directory, clip.id + '.mp3'));
  if (digest(bytes) !== clip.sha256) throw new Error('Local recording failed verification: ' + clip.id);
  return { ...clip, bytes, path: release.packId + '/' + clip.id + '.mp3' };
}));

if (values.upload) {
  const env = values['env-file'] ? JSON.parse(await readFile(values['env-file'], 'utf8')) : process.env;
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const bucket = 'role-studio-voices';
  const { data: config, error } = await db.storage.getBucket(bucket);
  if (error || config?.public !== false) throw new Error('A private Role Studio voice bucket is required');
  const storage = db.storage.from(bucket);
  const { data: existing, error: listError } = await storage.list(release.packId);
  if (listError) throw new Error('Voice bucket listing failed');
  const names = new Set(existing.map(object => object.name));
  for (const recording of recordings) {
    if (!names.has(recording.id + '.mp3')) {
      const { error } = await storage.upload(recording.path, recording.bytes, { contentType: 'audio/mpeg', upsert: false });
      if (error && !['409','Duplicate'].includes(String(error.statusCode || error.error))) throw new Error('Upload failed: ' + recording.id);
    }
    const { data, error } = await storage.download(recording.path);
    if (error || !data || digest(Buffer.from(await data.arrayBuffer())) !== recording.sha256) {
      throw new Error('Remote recording failed verification: ' + recording.id);
    }
  }
}
console.log('Verified ' + recordings.length + ' Mimi recordings ' + (values.upload ? 'in private storage.' : 'locally.'));
