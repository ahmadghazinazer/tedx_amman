import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import type { ShiftView } from '../src/lib/role-studio-shift';
import { voiceClipId } from '../src/lib/role-studio-voice-id';
import { voiceCatalog } from './role-studio-voice-catalog';

const manifestSchema = z.object({
  version: z.literal(1),
  provider: z.literal('elevenlabs'),
  packId: z.string().regex(/^[a-f0-9]{64}$/),
  clips: z.array(z.string().regex(/^(en|ar)-[a-f0-9]{8}$/)),
});
const mount = '/role-studio-pilot-voice/';

/** Each private preview issues opaque clip URLs only for the scene an invite has reached. */
export function pilotVoicePreview(directory = resolve('tmp/role-studio-elevenlabs')) {
  const catalog = voiceCatalog();
  const bySource = new Map(catalog.map((clip) => [clip.sourceId, clip]));
  const expected = catalog.map((clip) => clip.id).sort();
  let currentManifest = '';
  let ready: Promise<Map<string, string> | undefined> | undefined;
  const issued = new Map<string, Buffer>();

  async function load(manifest: string) {
    const parsed = manifestSchema.parse(JSON.parse(manifest));
    if (parsed.clips.length !== expected.length || parsed.clips.sort().some((id, i) => id !== expected[i]))
      throw new Error('Incomplete voice pack');
    const entries = await Promise.all(
      expected.map(async (id) => {
        const bytes = await readFile(join(directory, parsed.packId, `${id}.mp3`));
        const looksLikeMp3 = bytes.length > 3 &&
          (bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0));
        if (!looksLikeMp3) throw new Error('Invalid MP3 in voice pack');
        return { id, bytes, url: mount + randomBytes(24).toString('base64url') + '.mp3' };
      }),
    );
    for (const entry of entries) issued.set(entry.url, entry.bytes);
    return new Map(entries.map((entry) => [entry.id, entry.url]));
  }

  async function withVoice(view: ShiftView): Promise<ShiftView> {
    const { transcript } = view.moment;
    if (!transcript) return view;
    let manifest: string;
    try {
      manifest = await readFile(join(directory, 'active.json'), 'utf8');
    } catch {
      return view;
    }
    if (manifest !== currentManifest || !ready) {
      currentManifest = manifest;
      ready = load(manifest).catch(() => {
        if (currentManifest === manifest) ready = undefined;
        return undefined;
      });
    }
    const urls = await ready;
    const english = bySource.get(voiceClipId(transcript.en, 'en'));
    const arabic = bySource.get(voiceClipId(transcript.ar, 'ar'));
    if (!urls || !english || !arabic) return view;
    return {
      ...view,
      moment: {
        ...view.moment,
        transcript: { en: english.text, ar: arabic.text },
        elevenLabsAudio: { en: urls.get(english.id)!, ar: urls.get(arabic.id)! },
      },
    };
  }

  function serve(req: IncomingMessage, res: ServerResponse, path: string, expiresAt: string) {
    if (!path.startsWith(mount)) return false;
    const bytes = issued.get(path);
    if (!bytes || Date.now() >= Date.parse(expiresAt) || (req.method !== 'GET' && req.method !== 'HEAD')) {
      res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
      return true;
    }
    const headers = {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, no-store',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
    };
    let start = 0;
    let end = bytes.length - 1;
    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        start = match[1] ? Number(match[1]) : Math.max(0, bytes.length - Number(match[2]));
        if (match[1] && match[2]) end = Math.min(Number(match[2]), end);
      }
      if (!match || (!match[1] && !match[2]) || start > end || !Number.isSafeInteger(start)) {
        res.writeHead(416, { ...headers, 'Content-Range': `bytes */${bytes.length}` }).end();
        return true;
      }
    }
    res.writeHead(range ? 206 : 200, {
      ...headers,
      'Content-Length': end - start + 1,
      ...(range && { 'Content-Range': `bytes ${start}-${end}/${bytes.length}` }),
    }).end(req.method === 'HEAD' ? undefined : bytes.subarray(start, end + 1));
    return true;
  }
  return { serve, withVoice };
}
