import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { voiceCatalog } from './role-studio-voice-catalog';

const project = fileURLToPath(new URL('../', import.meta.url));
const model = 'eleven_multilingual_v2';
const format = 'mp3_44100_128';
const voiceSettings = { stability: 0.44, similarity_boost: 0.8, style: 0.12, use_speaker_boost: true };
const welcome = 'desk.consent';

type Line = ReturnType<typeof voiceCatalog>[number];

function usableMp3(data: Buffer) {
  let offset = 0;
  if (data.toString('ascii', 0, 3) === 'ID3') {
    if (data.length < 10 || data.subarray(6, 10).some(byte => byte > 127)) return false;
    const tagBytes = data.subarray(6, 10).reduce((size, byte) => size * 128 + byte, 0);
    offset = 10 + tagBytes + (data[3] === 4 && (data[5] & 0x10) ? 10 : 0);
  }
  // Both the API and dashboard export Layer III. The dashboard can use other sample rates or bitrates.
  const mpeg1Bitrates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
  const mpeg2Bitrates = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
  const sampleRates = [44100, 48000, 32000];
  let frames = 0;
  while (offset + 4 <= data.length) {
    if (data.length - offset === 128 && data.toString('ascii', offset, offset + 3) === 'TAG') {
      offset += 128;
      break;
    }
    const flags = data[offset + 1];
    const version = (flags >> 3) & 3;
    if (data[offset] !== 0xff || (flags & 0xe6) !== 0xe2 || version === 1) return false;
    const header = data[offset + 2];
    const bitrate = (version === 3 ? mpeg1Bitrates : mpeg2Bitrates)[header >> 4];
    const sampleRate = sampleRates[(header >> 2) & 3] / (version === 3 ? 1 : version === 2 ? 2 : 4);
    if (!sampleRate || !bitrate) return false;
    offset += Math.floor((version === 3 ? 144000 : 72000) * bitrate / sampleRate) + ((header >> 1) & 1);
    frames++;
  }
  return frames >= 2 && offset === data.length;
}

async function cachedMp3(path: string) {
  try {
    return usableMp3(await readFile(path));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

async function atomicWrite(path: string, data: Buffer | string) {
  const staging = path + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(staging, data, { flag: 'wx', mode: 0o600 });
    await rename(staging, path);
  } finally {
    await rm(staging, { force: true });
  }
}

async function activatePack(root: string, packId: string, lines: Line[]) {
  const manifest = { version: 1, provider: 'elevenlabs', packId, clips: lines.map(line => line.id) };
  await atomicWrite(join(root, 'active.json'), JSON.stringify(manifest) + '\n');
}

async function importDashboardClips(root: string, input: string, lines: Line[], audition: boolean, log: (message: string) => void) {
  const clips = [];
  for (const line of lines) {
    const name = line.id + '.mp3';
    const source = join(input, name);
    let audio: Buffer;
    try {
      audio = await readFile(source);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new Error('Missing dashboard download: ' + source);
      throw error;
    }
    if (!usableMp3(audio)) throw new Error('Invalid or incomplete dashboard MP3: ' + source);
    clips.push({ name, audio, sha256: createHash('sha256').update(audio).digest('hex') });
  }

  const revision = clips.map(({ name, sha256 }) => [name, sha256]);
  const packId = createHash('sha256').update(JSON.stringify(revision)).digest('hex');
  const directory = join(root, packId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  for (const { name, audio } of clips) {
    await atomicWrite(join(directory, name), audio);
    log('Imported ' + join(directory, name));
  }
  if (audition) {
    log('The two welcome samples are ready to listen to. Import the complete directory to activate the pack.');
    return;
  }
  await activatePack(root, packId, lines);
  log('Activated the complete bilingual dashboard recording pack for the local preview.');
}

async function requestClip(line: Line, voice: string, key: string, request: typeof fetch) {
  const url = new URL('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voice));
  url.searchParams.set('output_format', format);
  const response = await request(url, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(90000),
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    // Multilingual v2 recognizes the language from each line and does not accept language_code.
    body: JSON.stringify({ model_id: model, voice_settings: voiceSettings, text: line.text }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`ElevenLabs returned HTTP ${response.status} for ${line.id}. Check the voice, key permissions and account credits before retrying.`);
  }
  if (response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'audio/mpeg') {
    await response.body?.cancel();
    throw new Error(`ElevenLabs returned an unexpected content type for ${line.id}.`);
  }
  const data = Buffer.from(await response.arrayBuffer());
  if (!usableMp3(data)) throw new Error(`ElevenLabs returned incomplete MP3 audio for ${line.id}.`);
  return data;
}

export async function prepareVoicePack({
  generate = false,
  audition = false,
  importDirectory = undefined as string | undefined,
  root = join(project, 'tmp/role-studio-elevenlabs'),
  voice = process.env.ELEVENLABS_VOICE_ID?.trim(),
  key = process.env.ELEVENLABS_API_KEY?.trim(),
  request = fetch,
  log = console.log,
} = {}) {
  const lines = [...voiceCatalog()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
  const selected = audition ? lines.filter(line => line.scene === welcome) : lines;
  if (!selected.some(line => line.locale === 'en') || !selected.some(line => line.locale === 'ar')) {
    throw new Error('The recording catalog must include both English and Arabic.');
  }
  const characters = selected.reduce((sum, line) => sum + [...line.text].length, 0);
  log(`${audition ? 'Bilingual welcome audition' : 'Complete bilingual pack'}: ${selected.length} clips, ${characters} script characters.`);
  if (importDirectory !== undefined) {
    if (!importDirectory.trim() || generate) throw new Error('Use --import <directory> on its own or with --audition.');
    await importDashboardClips(root, resolve(importDirectory), selected, audition, log);
    return;
  }
  if (!generate) {
    log('Dry run. Download dashboard clips using these filenames and run --import <directory>, or use --generate for API rendering. Add --audition for only the two welcome lines.');
    for (const line of selected) log(`${line.id}.mp3  ${line.text}`);
    return;
  }
  if (!voice || !key) {
    throw new Error('Set ELEVENLABS_VOICE_ID and ELEVENLABS_API_KEY in .env.elevenlabs.local or the local shell.');
  }

  const packId = createHash('sha256').update(JSON.stringify({ voice, model, format, voiceSettings, lines })).digest('hex');
  const directory = join(root, packId);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const lock = join(directory, '.building');
  try {
    await mkdir(lock);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    throw new Error(`This pack already has a render in progress. If its process has exited, remove the empty lock directory ${lock} and retry.`);
  }
  try {
    for (const line of selected) {
      const path = join(directory, line.id + '.mp3');
      if (await cachedMp3(path)) {
        log('Reused ' + path);
        continue;
      }
      const audio = await requestClip(line, voice, key, request);
      await atomicWrite(path, audio);
      log('Rendered ' + path);
    }
    if (audition) {
      log('Welcome samples are ready to listen to. Run --generate without --audition to finish and activate this pack.');
      return;
    }
    await activatePack(root, packId, lines);
    log(`Activated ${selected.length} English and Arabic voice clips for the local preview.`);
  } finally {
    await rm(lock, { recursive: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: {
      generate: { type: 'boolean' },
      audition: { type: 'boolean' },
      import: { type: 'string' },
    } });
    const configFile = join(project, '.env.elevenlabs.local');
    if (values.generate && existsSync(configFile)) process.loadEnvFile(configFile);
    await prepareVoicePack({ generate: values.generate, audition: values.audition, importDirectory: values.import });
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Voice generation failed.');
    process.exitCode = 1;
  }
}
