// Local walkthrough of the built candidate UI. All API calls stay on loopback.
// The preview holds progress only in memory and discards uploaded bytes. It never connects to Supabase.
import { randomBytes, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { preview, type Plugin } from 'vite';
import { parseStudioAnswers, STUDIO_ROLES, STUDIO_STATIONS, STUDIO_TASKS } from '../src/lib/role-studio';

import { decodeStudioMedia, MAX_UPLOAD_BODY, StudioError } from '../netlify/shared/role-studio-service';
import { advanceV2, assertV2Upload, newV2State, openV2 } from '../netlify/shared/role-studio-v2-service';

if (process.argv.includes('--shift') || process.argv.includes('--teams')) {
  const { serveShiftPilot } = await import('./role-studio-shift-preview');
  await serveShiftPilot();
} else {
const v2 = !process.argv.includes('--v1');
const id = randomUUID();
let state = newV2State();
const token = randomBytes(32).toString('base64url');
const port = Number(process.env.STUDIO_PREVIEW_PORT || 4397);
const origin = 'http://127.0.0.1:' + port;
const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
let submitted = false;
const pending = new Map<string, { kind: 'photo' | 'video'; team?: string }>();
const rehearsal: Plugin = {
  name: 'local-role-studio-walkthrough',
  configurePreviewServer(server) {
    server.middlewares.use(async (request, response, next) => {
      const path = (request.url || '').split('?')[0];
      if (request.headers.host !== new URL(origin).host || (request.headers.origin && request.headers.origin !== origin)) {
        response.writeHead(403).end(); return;
      }
      if (!path.startsWith('/.netlify/functions/')) { next(); return; }
      const reply = (status: number, body: unknown) => {
        response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.end(JSON.stringify(body));
      };
      if (path === '/.netlify/functions/public-site-settings') { reply(200, { settings: {}, pageControls: [] }); return; }
      if (path !== '/.netlify/functions/role-studio') { reply(404, {}); return; }
      if (request.method !== 'POST' || request.headers.authorization !== 'Bearer ' + token || Date.now() >= +expiresAt) {
        reply(401, { error: 'A valid private invitation is required.' }); return;
      }
      try {
        let body = '';
        for await (const chunk of request) {
          body += chunk.toString();
          if (body.length > MAX_UPLOAD_BODY) { reply(413, { error: 'File too large.' }); return; }
        }
        const input = JSON.parse(body);
        const session = () => ({
          name: 'Preview organizer', expiresAt, status: submitted ? 'submitted' : 'invited',
          ...(v2
            ? submitted ? { version: 2, locale: state.draft.locale } : openV2(id, state)
            : !submitted ? { stations: STUDIO_STATIONS, tasks: STUDIO_TASKS, roles: STUDIO_ROLES } : {}),
        });
        if (input.action === 'open') {
          reply(200, session());
        } else if (submitted) {
          reply(409, { error: 'This walkthrough has already been submitted.' });
        } else if (input.action === 'upload') {
          if (v2) assertV2Upload(state, input);
          const { kind } = decodeStudioMedia(input);
          const mediaId = randomUUID();
          pending.set(mediaId, { kind: kind as 'photo' | 'video', team: kind === 'video' && v2 ? state.moduleIds[0] : undefined });
          reply(200, { ok: true, mediaId });
        } else if (v2 && ['save-v2', 'submit-v2'].includes(input.action)) {
          const nextState = advanceV2(id, state, input);
          const camera = nextState.draft.camera;
          if (camera && ((camera.photo && pending.get(camera.photo)?.kind !== 'photo') ||
                         (camera.video && (pending.get(camera.video)?.kind !== 'video' || pending.get(camera.video)?.team !== nextState.moduleIds[0])))) {
            throw new StudioError(422, 'Choose media uploaded for this invitation.');
          }
          state = nextState;
          submitted = input.action === 'submit-v2';
          if (submitted) pending.clear();
          reply(200, { ok: true, ...session() });
        } else if (!v2 && input.action === 'submit' && parseStudioAnswers(input.answers) &&
            ['photo', 'video'].every(kind => !input.media?.[kind] || pending.get(input.media[kind])?.kind === kind)) {
          submitted = true;
          pending.clear();
          reply(200, { ok: true });
        } else {
          reply(400, { error: 'Please check your rehearsal answers.' });
        }
      } catch (error) {
        reply(error instanceof StudioError ? error.status : 400,
          { error: error instanceof StudioError ? error.message : 'Unable to read the rehearsal request.' });
      }
    });
  },
};
await preview({
  configFile: false, root: process.cwd(), build: { outDir: resolve('dist') },
  plugins: [rehearsal], preview: { host: '127.0.0.1', port, strictPort: true },
});
console.log('Local rehearsal (synthetic invitation, memory-only progress): ' + origin + '/role-studio#token=' + token);

}
