import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { prepareVoicePack } from '../scripts/role-studio-elevenlabs';
import { voiceCatalog } from '../scripts/role-studio-voice-catalog';

async function workspace(t: { after: (fn: () => Promise<void>) => void }) {
  const root = await mkdtemp(join(tmpdir(), 'shift-voice-test-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  return root;
}

// Two complete MPEG-1 Layer III frames at 128 kbps/44.1 kHz, without speech or a provider account.
function mp3() {
  const frame = new Uint8Array(417);
  frame.set([0xff, 0xfb, 0x90, 0xc0]);
  return new Response(new Uint8Array([...frame, ...frame]), { headers: { 'Content-Type': 'audio/mpeg' } });
}

const options = { generate: true, voice: 'saved-personal-voice', key: 'local-mock-key', log: () => {} };

test('dry run requires no account, makes no requests and creates no audio', async t => {
  const root = await workspace(t);
  const request = async () => { throw new Error('Unexpected TTS call'); };
  await prepareVoicePack({ root, request, log: () => {} });
  await assert.rejects(prepareVoicePack({ ...options, root, key: '', request }), /ELEVENLABS_API_KEY/);
  assert.deepEqual(await readdir(root), []);
});

test('bilingual audition is reused in a complete atomic activation and all requests use the selected voice', async t => {
  const root = await workspace(t);
  const lines = voiceCatalog();
  const welcome = lines.filter(line => line.scene === 'desk.consent');
  const captured: string[] = [];
  const request: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'https://api.elevenlabs.io/v1/text-to-speech/saved-personal-voice?output_format=mp3_44100_128');
    assert.equal(new Headers(init?.headers).get('xi-api-key'), options.key);
    assert.equal(init?.method, 'POST');
    const payload = JSON.parse(String(init?.body));
    assert.equal(payload.model_id, 'eleven_multilingual_v2');
    assert.equal(payload.language_code, undefined);
    captured.push(payload.text);
    return mp3();
  };
  await prepareVoicePack({ ...options, root, request, audition: true });
  assert.deepEqual(captured.sort(), welcome.map(line => line.text).sort());
  assert.ok(!(await readdir(root)).includes('active.json'));
  await prepareVoicePack({ ...options, root, request });
  assert.deepEqual(captured.sort(), lines.map(line => line.text).sort());
  const manifestText = await readFile(join(root, 'active.json'), 'utf8');
  const manifest = JSON.parse(manifestText);
  assert.equal(manifest.provider, 'elevenlabs');
  assert.equal(manifest.version, 1);
  assert.match(manifest.packId, /^[0-9a-f]{64}$/);
  assert.deepEqual(manifest.clips.sort(), lines.map(line => line.id).sort());
  assert.ok(!manifestText.includes(options.key) && !manifestText.includes(options.voice));
  assert.equal((await readdir(join(root, manifest.packId))).length, lines.length);
  await prepareVoicePack({ ...options, root, request });
  assert.equal(captured.length, lines.length);
});

test('interrupted or invalid voice generation preserves active pack and resumes cached clips', async t => {
  const root = await workspace(t);
  const active = '{"previous":"pack"}\n';
  await writeFile(join(root, 'active.json'), active);
  let calls = 0;
  const interrupted = async () => ++calls === 1 ? mp3() : new Response('', { status: 429 });
  await assert.rejects(prepareVoicePack({ ...options, root, request: interrupted }), /HTTP 429/);
  assert.equal(await readFile(join(root, 'active.json'), 'utf8'), active);
  for (const response of [
    new Response('invalid', { headers: { 'content-type': 'text/html' } }),
    new Response('truncated', { headers: { 'content-type': 'audio/mpeg' } }),
  ]) {
    await assert.rejects(prepareVoicePack({ ...options, root, request: async () => response }), /unexpected content type|incomplete MP3/);
    assert.equal(await readFile(join(root, 'active.json'), 'utf8'), active);
  }
  let resumedCalls = 0;
  await prepareVoicePack({ ...options, root, request: async () => { resumedCalls++; return mp3(); } });
  assert.equal(resumedCalls, voiceCatalog().length - 1);
});

test('a concurrent render of the same pack does not make a second paid request', async t => {
  const root = await workspace(t);
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let requests = 0;
  const request = async () => {
    requests++;
    started.resolve();
    await release.promise;
    return mp3();
  };
  const first = prepareVoicePack({ ...options, root, audition: true, request });
  await started.promise;
  try {
    await assert.rejects(prepareVoicePack({ ...options, root, request }), /render in progress/);
    assert.equal(requests, 1);
  } finally {
    release.resolve();
    await first;
  }
});

test('dashboard imports validate complete script filenames and audio before activation without credentials', async t => {
  const root = await workspace(t);
  const input = await workspace(t);
  const old = '{"previous":"pack"}\n';
  await writeFile(join(root, 'active.json'), old);
  const request = async () => { throw new Error('Dashboard mode made an API call'); };
  const offline = { root, importDirectory: input, key: '', voice: '', request, log: () => {} };
  await assert.rejects(prepareVoicePack({ ...offline, generate: true }), /on its own/);
  const lines = voiceCatalog();
  const welcome = lines.filter(line => line.scene === 'desk.consent');
  // Dashboard export at 24 kHz, 64 kbps (MPEG-2), with an empty ID3v2 tag and an ID3v1 footer.
  const frame = Buffer.alloc(192);
  frame.set([0xff, 0xf3, 0x84, 0xc0]);
  const audio = Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0]), frame, frame, Buffer.from('TAG'), Buffer.alloc(125)]);
  for (const line of welcome) await writeFile(join(input, line.id + '.mp3'), audio);
  await prepareVoicePack({ ...offline, audition: true });
  assert.equal(await readFile(join(root, 'active.json'), 'utf8'), old);
  await assert.rejects(prepareVoicePack(offline), /Missing dashboard download/);
  for (const line of lines) await writeFile(join(input, line.id + '.mp3'), audio);
  const source = join(input, lines[0].id + '.mp3');
  await writeFile(source, audio.subarray(0, 390));
  await assert.rejects(prepareVoicePack(offline), /Invalid or incomplete/);
  assert.equal(await readFile(join(root, 'active.json'), 'utf8'), old);
  await writeFile(source, audio);
  await prepareVoicePack(offline);
  const manifestPath = join(root, 'active.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  assert.equal(manifest.provider, 'elevenlabs');
  assert.deepEqual(manifest.clips.sort(), lines.map(line => line.id).sort());
  assert.deepEqual(await readFile(join(root, manifest.packId, lines[0].id + '.mp3')), audio);
  await prepareVoicePack(offline);
  assert.equal(JSON.parse(await readFile(manifestPath, 'utf8')).packId, manifest.packId);
  const newTake = Buffer.from(await mp3().arrayBuffer());
  await writeFile(source, newTake);
  await prepareVoicePack(offline);
  assert.notEqual(JSON.parse(await readFile(manifestPath, 'utf8')).packId, manifest.packId);
});
