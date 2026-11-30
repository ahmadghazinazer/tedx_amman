import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { newPilot, pilotScenes, pilotVariants, pilotView } from '../netlify/shared/role-studio-shift-pilot';
import { voiceCatalog } from '../scripts/role-studio-voice-catalog';
import { pilotVoicePreview } from '../scripts/role-studio-voice-preview';
import { voiceClipId } from '../src/lib/role-studio-voice-id';

test('a personal voice pack activates for both languages together and serves only issued clips', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'role-studio-voice-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const voice = pilotVoicePreview(root);
  const packId = 'a'.repeat(64);
  const clips = voiceCatalog();
  const expiresAt = new Date(Date.now() + 60000).toISOString();
  const welcome = () => pilotView(newPilot('voice-test', 'Test', 0, expiresAt));
  assert.equal((await voice.withVoice(welcome())).moment.elevenLabsAudio, undefined);
  await mkdir(join(root, packId));
  const manifest = { version: 1, provider: 'elevenlabs', packId, clips: clips.map((c) => c.id) };
  await writeFile(join(root, 'active.json'), JSON.stringify(manifest));
  const data = (id: string) => Buffer.from(`ID3\x04\x00\x00\x00\x00\x00\x00${id}`);
  await Promise.all(clips.slice(1).map((c) => writeFile(join(root, packId, `${c.id}.mp3`), data(c.id))));
  assert.equal((await voice.withVoice(welcome())).moment.elevenLabsAudio, undefined);
  await writeFile(join(root, packId, `${clips[0].id}.mp3`), data(clips[0].id));
  const { elevenLabsAudio: urls, transcript } = (await voice.withVoice(welcome())).moment;
  assert.ok(urls && transcript);
  assert.notEqual(urls.en, urls.ar);
  for (const variant of pilotVariants.keys()) {
    const state = newPilot('voice-test', 'Test', variant, expiresAt);
    for (const [index, scene] of pilotScenes.entries()) {
      if (!scene.transcript) continue;
      const original = pilotView({ ...state, index });
      const personal = await voice.withVoice(original);
      for (const locale of ['en', 'ar'] as const) {
        const originalText = original.moment.transcript![locale];
        const clip = clips.find((c) => c.sourceId === voiceClipId(originalText, locale));
        assert.ok(clip);
        assert.equal(personal.moment.transcript![locale], clip.text);
        assert.ok(personal.moment.elevenLabsAudio![locale]);
      }
    }
  }
  const server = createServer((req, res) => {
    if (!voice.serve(req, res, req.url!, expiresAt)) res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise<void>((resolve) => server.close(() => resolve())));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  for (const locale of ['en', 'ar'] as const) {
    const response = await fetch(base + urls[locale]);
    assert.equal(response.headers.get('content-type'), 'audio/mpeg');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), data(voiceClipId(transcript[locale], locale)));
  }
  const partial = await fetch(base + urls.ar, { headers: { Range: 'bytes=0-1' } });
  assert.equal(partial.status, 206);
  assert.equal(await partial.text(), 'ID');
  assert.equal((await fetch(base + urls.en, { headers: { Range: 'bytes=999999-' } })).status, 416);
  assert.equal((await fetch(base + '/role-studio-pilot-voice/unknown.mp3')).status, 404);
  const stale = { ...manifest, clips: [...manifest.clips.slice(1), manifest.clips[1]] };
  await writeFile(join(root, 'active.json'), JSON.stringify(stale));
  assert.equal((await voice.withVoice(welcome())).moment.elevenLabsAudio, undefined);
});
