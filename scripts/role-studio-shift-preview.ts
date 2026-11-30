import { randomBytes, randomInt, randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import QRCode from 'qrcode';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { preview, type Plugin } from 'vite';
import {
  actPilot,
  newPilot,
  newTeamShift,
  pilotReview,
  pilotVariants,
  pilotView,
  type PilotMedia,
} from '../netlify/shared/role-studio-shift-pilot';
import { decodeShiftHandover, decodeStudioMedia, MAX_UPLOAD_BODY, StudioError } from '../netlify/shared/role-studio-service';
import type { ShiftAct } from '../src/lib/role-studio-shift';
import { pilotVoicePreview } from './role-studio-voice-preview';

const token = () => randomBytes(32).toString('base64url');
const json = (res: ServerResponse, status: number, data: unknown) => {
  res
    .writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    })
    .end(JSON.stringify(data));
};
async function body(req: IncomingMessage) {
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > MAX_UPLOAD_BODY) throw new StudioError(413, 'This upload is too large.');
    chunks.push(Buffer.from(chunk));
  }
  try {
    const result = JSON.parse(Buffer.concat(chunks).toString());
    if (result && typeof result === 'object' && !Array.isArray(result)) return result;
  } catch {
    /* return bad request */
  }
  throw new StudioError(400, 'Invalid request.');
}
export async function serveShiftPilot() {
  const voice = pilotVoicePreview();
  const reviewerHTML = await readFile(new URL('./role-studio-shift-review.html', import.meta.url), 'utf8');
  const port = Number(process.env.STUDIO_PREVIEW_PORT || 4397),
    lan = process.argv.includes('--lan');
  const cert = process.env.STUDIO_PREVIEW_TLS_CERT,
    key = process.env.STUDIO_PREVIEW_TLS_KEY;
  if (Boolean(cert) !== Boolean(key))
    throw new Error('Set both STUDIO_PREVIEW_TLS_CERT and STUDIO_PREVIEW_TLS_KEY.');
  const https = cert && key ? { cert: await readFile(cert), key: await readFile(key) } : undefined;
  const protocol = https ? 'https' : 'http';
  const addresses = lan
    ? Object.values(networkInterfaces())
        .flatMap((v) => v ?? [])
        .filter(
          (i) =>
            i.family === 'IPv4' &&
            !i.internal &&
            /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address),
        )
        .map((i) => i.address)
    : [];
  const hosts = new Set(['127.0.0.1', 'localhost', ...addresses].map((h) => h + ':' + port));
  const seedIndex = process.argv.indexOf('--pilot-seed');
  const seed = seedIndex < 0 ? token() : process.argv[seedIndex + 1];
  if (!seed || seed.startsWith('--')) throw new Error('Give --pilot-seed a value.');
  const rotation = seedIndex < 0 ? randomInt(pilotVariants.length) : 0;
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    reviewer = token();
  const initialize = process.argv.includes('--teams') ? newTeamShift : newPilot;
  const invites = Array.from({ length: 3 }, (_, index) => ({
    token: token(),
    state: initialize(seed + ':' + index, 'Pilot organizer ' + (index + 1), rotation + index, expiresAt),
    media: new Map<string, PilotMedia>(),
    digests: new Map<string, string>(),
  }));
  const selected = (i: (typeof invites)[number], kind: string) =>
    kind === 'handover'
      ? i.state.log.find((r) => r.id === 'core.handover' && r.move === 'voice')?.value
      : i.state.media?.[kind as 'photo' | 'video'];
  const plugin: Plugin = {
    name: 'private-shift-phone-playtest',
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const host = req.headers.host ?? '',
          path = (req.url ?? '').split('?')[0],
          local =
            (host === '127.0.0.1:' + port || host === 'localhost:' + port) &&
            ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '');
        if (!hosts.has(host) || (req.headers.origin && req.headers.origin !== protocol + '://' + host)) {
          json(res, 403, {});
          return;
        }
        if (voice.serve(req, res, path, expiresAt)) return;
        if (path === '/role-studio-pilot-review') {
          if (!local) {
            json(res, 404, {});
            return;
          }
          res
            .writeHead(200, {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
              'Referrer-Policy': 'no-referrer',
              'X-Frame-Options': 'DENY',
            })
            .end(reviewerHTML);
          return;
        }
        if (!path.startsWith('/.netlify/functions/')) {
          next();
          return;
        }
        if (path === '/.netlify/functions/public-site-settings') {
          json(res, 200, { settings: {}, pageControls: [] });
          return;
        }
        if (path !== '/.netlify/functions/role-studio') {
          json(res, 404, {});
          return;
        }
        try {
          const auth = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')?.[1];
          const invite = invites.find((i) => i.token === auth);
          const isReviewer = local && auth === reviewer;
          if (req.method !== 'POST' || Date.now() >= Date.parse(expiresAt) || (!invite && !isReviewer))
            throw new StudioError(401, 'Open your private playtest invitation.');
          const input = await body(req);
          if (isReviewer) {
            if (input.action === 'shift-invitations') {
              const address = input.address || addresses[0];
              if (!address) {
                json(res, 200, { addresses, invites: [] });
                return;
              }
              if (!addresses.includes(address))
                throw new StudioError(400, 'Choose a listed network address.');
              const links = await Promise.all(
                invites.map(async (invite) => {
                  const url = protocol + '://' + address + ':' + port + '/role-studio#token=' + invite.token;
                  return {
                    name: invite.state.name,
                    url,
                    qr: await QRCode.toDataURL(url, { width: 224, margin: 4 }),
                  };
                }),
              );
              json(res, 200, { addresses, address, invites: links });
              return;
            }
            if (input.action === 'shift-review') {
              const records = pilotReview(invites.map((i) => i.state)).map((r, k) => ({
                ...r,
                availableMedia: ['photo', 'video', 'handover'].filter(
                  (kind) => typeof selected(invites[k], kind) === 'string',
                ),
              }));
              json(res, 200, { records });
              return;
            }
            if (
              input.action === 'shift-review-media' &&
              Number.isInteger(input.index) &&
              invites[input.index] &&
              ['photo', 'handover', 'video'].includes(input.kind)
            ) {
              const i = invites[input.index],
                id = selected(i, input.kind);
              const item = typeof id === 'string' ? i.media.get(id) : null;
              if (item) {
                json(res, 200, { src: item.src });
                return;
              }
            }
            throw new StudioError(400, 'Unknown review request.');
          }
          if (!invite) throw new StudioError(401, 'Open your invitation.');
          if (input.action === 'open' || input.action === 'shift-open') {
            json(res, 200, await voice.withVoice(pilotView(invite.state)));
            return;
          }
          if (input.action === 'shift-act') {
            invite.state = actPilot(invite.state, input as ShiftAct, invite.media);
            json(res, 200, await voice.withVoice(pilotView(invite.state, false)));
            return;
          }
          if (input.action === 'shift-photo') {
            const item = invite.state.media?.photo && invite.media.get(invite.state.media.photo);
            if (item) {
              json(res, 200, { src: item.src });
              return;
            }
            throw new StudioError(404, 'No saved badge.');
          }
          if (input.action === 'upload') {
            const view = pilotView(invite.state);
            const current = view.moment.id;
            if (
              (input.kind === 'handover' && current !== 'core.handover') ||
              (input.kind !== 'handover' &&
                (current !== 'camera.pass' ||
                  input.cameraConsent !== true ||
                  (input.kind === 'video' && input.promptTeam !== view.promptTeam)))
            )
              throw new StudioError(409, 'Media is unavailable at this moment.');
            const decoded = input.kind === 'handover' ? decodeShiftHandover(input) : decodeStudioMedia(input);
            const digest = createHash('sha256')
              .update(String(decoded.kind))
              .update(decoded.bytes)
              .digest('hex');
            let id = invite.digests.get(digest);
            if (!id) {
              if (invite.media.size >= 12)
                throw new StudioError(429, 'This playtest has reached its upload limit.');
              id = randomUUID();
              invite.digests.set(digest, id);
              invite.media.set(id, {
                kind: decoded.kind as PilotMedia['kind'],
                team: decoded.kind === 'video' ? view.promptTeam : undefined,
                src: `data:${decoded.type};base64,${decoded.bytes.toString('base64')}`,
              });
            }
            json(res, 200, { ok: true, mediaId: id });
            return;
          }
          throw new StudioError(400, 'Unknown playtest action.');
        } catch (error) {
          json(res, error instanceof StudioError ? error.status : 500, {
            error: error instanceof StudioError ? error.message : 'Cannot complete this playtest action.',
          });
        }
      });
    },
  };
  await preview({
    configFile: false,
    root: process.cwd(),
    build: { outDir: resolve('dist') },
    plugins: [plugin],
    preview: { https, host: lan ? '0.0.0.0' : '127.0.0.1', port, strictPort: true },
  });
  for (const h of ['127.0.0.1', ...new Set(addresses)])
    for (const [idx, i] of invites.entries())
      console.log(`Pilot ${idx + 1}: ${protocol}://${h}:${port}/role-studio#token=${i.token}`);
  console.log(
    `Private facilitator: ${protocol}://127.0.0.1:${port}/role-studio-pilot-review#token=${reviewer}`,
  );
}
