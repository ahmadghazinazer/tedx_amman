import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import type { ShiftView } from '../src/lib/role-studio-shift';
import type { CandidateV2Bank } from '../netlify/shared/role-studio-v2-bank';
import { emptyV2Draft } from '../src/components/role-studio/V2Types';
import type { Handler, HandlerEvent } from '@netlify/functions';
import jwt from 'jsonwebtoken';
import { handler as candidate } from '../netlify/functions/role-studio';
import { handler as reviewer } from '../netlify/functions/admin-role-studio';
import {
  BUCKET,
  decodeStudioMedia,
  pruneStudioUploads,
  studioDb,
} from '../netlify/shared/role-studio-service';
import { STUDIO_ROLES, STUDIO_STATIONS, STUDIO_TASKS } from '../src/lib/role-studio';

test('private invitations, candidate evidence and reviews through handlers and the real migration', async (t) => {
  const pg = new PGlite();
  const adminId = randomUUID();
  const digest = 'a'.repeat(64);
  await pg.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(bucket_id text,name text,PRIMARY KEY(bucket_id,name)); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.audit_logs(admin_id uuid,action text,entity_type text,entity_id text);`);
  await pg.exec(await readFile(new URL('../setup_db_phase72_role_studio.sql', import.meta.url), 'utf8'));
  await pg.exec(await readFile(new URL('../setup_db_phase73a_role_studio.sql', import.meta.url), 'utf8'));
  await pg.exec(
    await readFile(new URL('../setup_db_phase73a_required_role_media.sql', import.meta.url), 'utf8'),
  );
  await pg.exec(
    await readFile(new URL('../setup_db_phase74_role_studio_shift.sql', import.meta.url), 'utf8'),
  );
  t.after(() => pg.close());
  for (const role of ['anon', 'authenticated']) {
    await pg.exec('SET ROLE ' + role);
    await assert.rejects(pg.query('SELECT * FROM role_studio_invites'));
    await assert.rejects(pg.query('SELECT * FROM role_studio_uploads'));
    await assert.rejects(pg.query('SELECT role_studio_create($1,$2,$3,$4)', [digest, 'private', 1, adminId]));
    await pg.exec('RESET ROLE');
  }
  assert.deepEqual((await pg.query('SELECT public FROM storage.buckets')).rows, [{ public: false }]);

  const secret = 'isolated-test-secret';
  const envNames = ['JWT_SECRET', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_URL'] as const;
  const oldEnv = envNames.map((key) => process.env[key]);
  process.env.JWT_SECRET = secret;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-test-service-key';
  process.env.SUPABASE_URL = 'https://studio.invalid';
  t.after(() =>
    envNames.forEach((key, i) => {
      if (oldEnv[i] === undefined) delete process.env[key];
      else process.env[key] = oldEnv[i];
    }),
  );
  const signed = (role: string) =>
    jwt.sign({ id: adminId, username: 'tareqsarayjitedxamman', role, sessionVersion: 1 }, secret, {
      algorithm: 'HS256',
      issuer: 'TEDxAmman-admin',
      audience: 'TEDxAmman-admin-panel',
      expiresIn: '1h',
    });
  const adminToken = signed('Super Admin');
  const oldFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = oldFetch;
  });
  let signFailed = false;
  const signedPaths: string[] = [];
  const storedBytes = new Map<string, ArrayBuffer>();
  const args: Record<string, string[]> = {
    role_studio_create: ['p_hash', 'p_name', 'p_days', 'p_admin'],
    role_studio_stage: ['p_hash', 'p_kind', 'p_ext', 'p_digest'],
    role_studio_submit: ['p_hash', 'p_answers', 'p_photo', 'p_video'],
    role_studio_manage: ['p_action', 'p_id', 'p_admin', 'p_decision', 'p_notes', 'p_previous_reviewed'],
    role_studio_discardable: [],
    role_studio_v2_create: ['p_hash', 'p_name', 'p_days', 'p_admin'],
    role_studio_v2_open: ['p_hash'],
    role_studio_v2_stage_media: ['p_hash', 'p_kind', 'p_ext', 'p_digest', 'p_prompt_team'],
    role_studio_v2_write: ['p_hash', 'p_revision', 'p_state', 'p_submit'],
    role_studio_v2_route_counts: [],
    role_studio_shift_create: ['p_hash', 'p_name', 'p_days', 'p_admin'],
    role_studio_shift_open: ['p_hash'],
    role_studio_shift_stage: ['p_hash', 'p_revision', 'p_kind', 'p_ext', 'p_digest', 'p_team'],
    role_studio_shift_write: ['p_hash', 'p_revision', 'p_state', 'p_next', 'p_team', 'p_done'],
  };
  const storageBase = '/storage/v1/object/';
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    assert.equal(url.origin, 'https://studio.invalid');
    const path = url.pathname;
    assert.equal(req.headers.get('apikey'), 'local-test-service-key');
    if (path.startsWith('/rest/v1/rpc/')) {
      const name = path.split('/').at(-1)!;
      assert.ok(Object.hasOwn(args, name));
      const body = await req.json();
      const values = args[name].map((key) =>
        ['p_state', 'p_answers'].includes(key) ? JSON.stringify(body[key]) : body[key],
      );
      try {
        const sql = 'SELECT * FROM ' + name + '(' + values.map((_, i) => '$' + (i + 1)).join(',') + ')';
        const { rows } = await pg.query(sql, values);
        return Response.json(
          ['role_studio_discardable', 'role_studio_v2_route_counts'].includes(name)
            ? rows
            : (rows[0] ?? null),
        );
      } catch (error) {
        return Response.json(
          { code: (error as { code: string }).code, message: 'fixture DB error' },
          { status: 400 },
        );
      }
    }
    if (path === '/rest/v1/admin_users') {
      return Response.json({
        id: adminId,
        username: 'tareqsarayjitedxamman',
        role: 'Super Admin',
        status: 'active',
        session_version: 1,
        totp_enabled: true,
        page_access: null,
      });
    }
    if (path === '/rest/v1/role_studio_invites') {
      const tokenHash = url.searchParams.get('token_hash')?.slice(3);
      const id = url.searchParams.get('id')?.slice(3);
      if (id)
        return Response.json(
          (
            await pg.query(
              "SELECT studio_version,shift_state->'teamRoute'->'avoided' AS avoided FROM role_studio_invites WHERE id=$1",
              [id],
            )
          ).rows,
        );
      const { rows } = tokenHash
        ? await pg.query('SELECT * FROM role_studio_invites WHERE token_hash=$1', [tokenHash])
        : await pg.query(
            'SELECT * FROM role_studio_invites' +
              (url.searchParams.has('submitted_at') ? ' WHERE submitted_at IS NOT NULL' : '') +
              ' ORDER BY created_at DESC,id',
          );
      return Response.json(rows);
    }
    if (path === '/rest/v1/role_studio_uploads') {
      const filter = url.searchParams.get('id');
      const ids = filter?.startsWith('eq.') ? [filter.slice(3)] : filter?.slice(4, -1).split(',');
      if (!ids)
        return Response.json(
          (
            await pg.query('SELECT * FROM role_studio_uploads WHERE invite_id=$1', [
              url.searchParams.get('invite_id')?.slice(3),
            ])
          ).rows,
        );
      if (req.method === 'DELETE') {
        await pg.query('DELETE FROM role_studio_uploads WHERE id=ANY($1::uuid[])', [ids]);
        return new Response(null, { status: 204 });
      }
      const { rows } = await pg.query(
        'SELECT * FROM role_studio_uploads WHERE invite_id=$1 AND id=ANY($2::uuid[])',
        [url.searchParams.get('invite_id')?.slice(3), ids],
      );
      return Response.json(rows);
    }
    if (path === '/rest/v1/audit_logs' && req.method === 'POST') {
      const audit = await req.json();
      await pg.query('INSERT INTO audit_logs VALUES($1,$2,$3,$4)', [
        audit.admin_id,
        audit.action,
        audit.entity_type,
        audit.entity_id,
      ]);
      return new Response(null, { status: 201 });
    }
    if (path === storageBase + 'sign/role-studio-voices') {
      const { paths } = await req.json();
      return Response.json(
        paths.map((path: string) => ({
          path,
          signedURL: '/object/sign/role-studio-voices/' + path + '?token=voice-test',
        })),
      );
    }
    if (path.startsWith(storageBase + 'sign/' + BUCKET + '/')) {
      if (signFailed) return Response.json({ message: 'unavailable' }, { status: 503 });
      const object = path.slice((storageBase + 'sign/' + BUCKET + '/').length);
      signedPaths.push(object);
      assert.equal((await req.json()).expiresIn, 300);
      return Response.json({ signedURL: '/object/sign/' + BUCKET + '/' + object + '?token=fixture' });
    }
    if (path === storageBase + BUCKET && req.method === 'DELETE') {
      const { prefixes } = await req.json();
      await pg.query('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=ANY($2::text[])', [
        BUCKET,
        prefixes,
      ]);
      return Response.json([]);
    }
    if (path.startsWith(storageBase + BUCKET + '/') && req.method === 'GET') {
      const bytes = storedBytes.get(path);
      return bytes ? new Response(bytes) : new Response(null, { status: 404 });
    }
    if (path.startsWith(storageBase + BUCKET + '/') && req.method === 'POST') {
      storedBytes.set(path, await req.arrayBuffer());
      assert.ok(req.headers.get('x-upsert') !== 'true');
      await pg.query('INSERT INTO storage.objects VALUES($1,$2) ON CONFLICT DO NOTHING', [
        BUCKET,
        path.slice((storageBase + BUCKET + '/').length),
      ]);
      return Response.json({ Key: 'fixture' });
    }
    throw new Error('Unexpected request to isolated Supabase fixture');
  };
  const call = async (handler: Handler, body: Record<string, unknown>, token?: string) => {
    const event = {
      httpMethod: 'POST',
      headers: token ? { authorization: 'Bearer ' + token } : {},
      body: JSON.stringify(body),
    } as HandlerEvent;
    const res = await handler(event, {} as never, () => {});
    assert.ok(res);
    assert.equal(res.headers?.['Cache-Control'], 'no-store');
    return { code: res.statusCode, body: JSON.parse(res.body!) };
  };
  const create = (name: string, key = randomUUID()) =>
    call(reviewer, { action: 'create', name, expiresInDays: 3, requestKey: key }, adminToken);
  assert.equal((await call(reviewer, { action: 'list' })).code, 401);
  assert.equal((await call(reviewer, { action: 'list' }, signed('Content Manager'))).code, 401);
  assert.equal((await call(candidate, { action: 'open' })).code, 401);
  const key = randomUUID();
  const first = await create('Registrant', key);
  assert.equal(first.code, 201, JSON.stringify(first.body));
  assert.equal((await create('Registrant', key)).body.token, first.body.token);
  assert.equal((await create('Changed name', key)).code, 409);
  const inv = first.body;
  assert.match(inv.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal((await pg.query('SELECT token_hash FROM role_studio_invites')).rows.length, 1);
  assert.ok(!JSON.stringify((await pg.query('TABLE role_studio_invites')).rows).includes(inv.token));
  const opened = await call(candidate, { action: 'open' }, inv.token);
  assert.equal(opened.code, 200);
  assert.ok(opened.body.stations.length >= 3);
  assert.ok(!Object.hasOwn(opened.body, 'id'));
  const other = (await create('Someone else')).body;
  const answers = {
    version: 1,
    station: STUDIO_STATIONS[0].id,
    decision: STUDIO_STATIONS[0].actions[0].id,
    pivot: STUDIO_STATIONS[0].updates[0].id,
    tasks: STUDIO_TASKS.slice(0, 2).map((item) => item.id),
    handoff: 'Meet the welcome team at the desk.',
    reason: 'The welcome lead can brief both entrances.',
    accessNote: '',
    preferredRole: STUDIO_ROLES[0].id,
    learnRole: STUDIO_ROLES[1].id,
  };
  const photo = {
    action: 'upload',
    kind: 'photo',
    contentType: 'image/png',
    data: Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').toString('base64'),
  };
  const good = await call(candidate, photo, inv.token);
  assert.equal(good.code, 200, JSON.stringify(good.body));
  assert.equal((await call(candidate, photo, inv.token)).body.mediaId, good.body.mediaId);
  assert.equal((await call(candidate, { ...photo, contentType: 'image/jpeg' }, inv.token)).code, 415);
  const media = { photo: good.body.mediaId, video: null };
  assert.equal((await call(candidate, { action: 'submit', answers, media }, other.token)).code, 422);
  assert.equal((await call(candidate, { action: 'submit', answers: {}, media }, inv.token)).code, 400);
  const spare = await call(
    candidate,
    { ...photo, data: Buffer.from('89504e470d0a1a0a01020304', 'hex').toString('base64') },
    inv.token,
  );
  const submitted = () => call(candidate, { action: 'submit', answers, media }, inv.token);
  assert.equal((await submitted()).code, 200);
  assert.equal((await submitted()).code, 200);
  assert.equal(
    (
      await call(
        candidate,
        { action: 'submit', answers: { ...answers, handoff: 'Different answer' }, media },
        inv.token,
      )
    ).code,
    409,
  );
  assert.equal((await call(candidate, photo, inv.token)).code, 409);
  const receipt = await call(candidate, { action: 'open' }, inv.token);
  assert.deepEqual(Object.keys(receipt.body).sort(), ['expiresAt', 'name', 'status']);
  assert.equal((await call(reviewer, { action: 'list' }, inv.token)).code, 401);
  assert.deepEqual(signedPaths, []);
  const detail = () => call(reviewer, { action: 'detail', id: inv.id }, adminToken);
  const report = await detail();
  assert.equal(report.code, 200, JSON.stringify(report.body));
  assert.ok(report.body.media.photo.includes('?token=fixture'));
  assert.equal(report.body.media.video, null);
  assert.equal(report.body.answers.handoff, answers.handoff);
  assert.ok(report.body.responseRows.length && report.body.suggestions.length);
  assert.equal(signedPaths[0], inv.id + '/' + media.photo + '.png');
  signFailed = true;
  assert.equal((await detail()).code, 503);
  signFailed = false;
  assert.equal(
    (
      await call(
        reviewer,
        { action: 'review', id: inv.id, decision: 'Operations', notes: 'Agreed with the organizer.' },
        adminToken,
      )
    ).code,
    200,
  );
  const listed = await call(reviewer, { action: 'list' }, adminToken);
  assert.equal(listed.code, 200);
  assert.equal(listed.body.invites.find((r: { id: string }) => r.id === inv.id).status, 'reviewed');
  assert.ok(
    !JSON.stringify(listed.body).includes('token_hash') &&
      !JSON.stringify(listed.body).includes('Agreed with'),
  );
  assert.equal((await call(reviewer, { action: 'revoke', id: other.id }, adminToken)).code, 200);
  assert.equal((await call(candidate, { action: 'open' }, other.token)).code, 401);
  assert.equal((await call(reviewer, { action: 'revoke', id: inv.id }, adminToken)).code, 409);
  const expired = (await create('Expired')).body;
  await pg.query("UPDATE role_studio_invites SET expires_at=now()-interval '1 day' WHERE id=$1", [
    expired.id,
  ]);
  assert.equal((await call(candidate, { action: 'open' }, expired.token)).code, 401);
  await pg.exec("UPDATE role_studio_uploads SET created_at=now()-interval '20 minutes'");
  await pruneStudioUploads(studioDb());
  assert.deepEqual((await pg.query('SELECT id FROM role_studio_uploads')).rows, [{ id: media.photo }]);
  assert.ok(spare.body.mediaId !== media.photo);
  assert.equal(
    (await pg.query("SELECT count(*)::int AS n FROM audit_logs WHERE action='ROLE_STUDIO_SUBMITTED'")).rows[0]
      .n,
    1,
  );
  const reviewedAt = (await detail()).body.invite.reviewedAt;
  assert.equal(
    (
      await call(
        reviewer,
        { action: 'review', id: inv.id, decision: 'Stale edit', notes: '', previousReviewedAt: null },
        adminToken,
      )
    ).code,
    409,
  );
  await pg.exec("ALTER TABLE audit_logs ADD CHECK (action<>'ROLE_STUDIO_REVIEW') NOT VALID");
  assert.equal(
    (
      await call(
        reviewer,
        { action: 'review', id: inv.id, decision: 'Other', notes: '', previousReviewedAt: reviewedAt },
        adminToken,
      )
    ).code,
    503,
  );
  assert.equal(
    (await pg.query('SELECT decision FROM role_studio_invites WHERE id=$1', [inv.id])).rows[0].decision,
    'Operations',
  );

  await pg.exec('ALTER TABLE audit_logs DROP CONSTRAINT audit_logs_action_check');

  await t.test(
    'V2 save, resume, route, submit, and read a bilingual record in the admin workspace',
    async () => {
      const created = await call(
        reviewer,
        { action: 'create', version: 2, name: 'Pilot organizer' },
        adminToken,
      );
      assert.equal(created.code, 201);
      const entry = (body: Record<string, unknown>) => call(candidate, body, created.body.token);
      let session = (await entry({ action: 'open' })).body;
      const draft = emptyV2Draft();
      const save = async (stage: number) => {
        const result = await entry({ action: 'save-v2', revision: session.revision, stage, draft });
        assert.equal(result.code, 200, JSON.stringify(result.body));
        session = result.body;
        assert.equal(session.stage, stage + 1);
      };
      draft.locale = 'ar';
      draft.consent = { age: 'adult', accepted: true, guardian: false };
      await save(0);
      draft.profile = {
        ...draft.profile,
        hours: 6,
        eventWeek: true,
        languages: ['ar', 'en'],
        returning: false,
        help: 'تنسيق مواعيد الفريق',
      };
      await save(1);
      const firstBank: CandidateV2Bank = session.bank;
      draft.picks = {
        love: firstBank.tasks.slice(0, 5).map((x) => x.id),
        avoid: firstBank.tasks.slice(5, 7).map((x) => x.id),
      };
      await save(2);
      draft.core = {
        radio: Object.fromEntries(
          firstBank.core.issues.map((issue) => [issue.id, { action: 'handle', owner: '' }]),
        ),
        judgment: { most: 'b', least: 'd' },
        handover: 'سأقابل فريق الاستقبال عند البوابة الثانية.',
      };
      await save(3);
      const routed: CandidateV2Bank = (await entry({ action: 'open' })).body.bank;
      assert.equal(routed.modules.length, 2);
      assert.deepEqual(routed, session.bank);
      for (const module of routed.modules) {
        draft.modules[module.teamId] = {
          judgments: Object.fromEntries(
            module.questions.map((q) => [q.id, { most: q.options[0].id, least: q.options[1].id }]),
          ),
          work: {
            variant: module.work.variants[0]?.id ?? '',
            choice: module.work.choices[0]?.id ?? '',
            text: 'سأؤكد الوقت مع مسؤول المناوبة ثم أبلغ الفريق.',
          },
        };
      }
      await save(4);
      const upload = await entry({ ...photo, cameraConsent: true });
      assert.equal(upload.code, 200);
      draft.camera = { enabled: true, photo: upload.body.mediaId, video: null, written: '' };
      assert.equal(
        (await entry({ action: 'save-v2', stage: 5, revision: session.revision, draft })).code,
        422,
      );
      const video = await entry({
        action: 'upload',
        kind: 'video',
        contentType: 'video/mp4',
        cameraConsent: true,
        promptTeam: routed.modules[0].teamId,
        data: Buffer.from('000000186674797069736f6d', 'hex').toString('base64'),
      });
      assert.equal(video.code, 200, JSON.stringify(video.body));
      draft.camera.video = video.body.mediaId;
      await save(5);
      draft.debrief = {
        ranked: routed.teams.slice(0, 3).map((x) => x.id),
        learn: routed.teams[3].id,
        lead: false,
      };
      const submit = { action: 'submit-v2', revision: session.revision, draft };
      assert.equal((await entry(submit)).code, 200);
      assert.equal((await entry(submit)).code, 200);
      assert.equal((await entry({ action: 'open' })).body.locale, 'ar');
      const report = await call(reviewer, { action: 'detail', id: created.body.id }, adminToken);
      assert.equal(report.code, 200);
      assert.equal(report.body.roleOptions.length, 5);
      assert.ok(report.body.responseRows.some((r: { value: string }) => r.value === draft.core.handover));
      assert.ok(report.body.media.photo.includes('?token=fixture'));
      assert.ok(report.body.media.video.includes('?token=fixture'));
    },
  );
  await t.test(
    'V3 website tokens deliver the shift, save both desks and all media, and export private results to an authorized reviewer',
    async () => {
      const request = {
        action: 'create',
        version: 3,
        name: 'Shift fixture',
        expiresInDays: 3,
        requestKey: randomUUID(),
      };
      const created = await call(reviewer, request, adminToken);
      assert.equal(created.code, 201);
      assert.deepEqual((await call(reviewer, request, adminToken)).body, created.body);
      const { id, token } = created.body;
      const entry = (body: Record<string, unknown>) => call(candidate, body, token);
      const opened = await entry({ action: 'open' });
      assert.equal(opened.code, 200);
      let view = opened.body as ShiftView;
      assert.equal(view.version, 3);
      assert.equal(view.experience, 'team-shift');
      assert.equal(view.moment.id, 'desk.consent');
      assert.equal((await entry({ ...photo, cameraConsent: true })).code, 409);
      assert.equal((await entry({ action: 'shift-photo' })).code, 404);
      const list = await call(reviewer, { action: 'list' }, adminToken);
      assert.ok(list.body.invites.find((invite: { id: string }) => invite.id === id).openedAt);
      const photoIds: string[] = [];
      while (view.moment.kind !== 'card') {
        assert.ok(view.revision < 45);
        const m = view.moment;
        let move: string = m.options[0]?.id;
        let value: unknown;
        switch (m.id) {
          case 'desk.consent':
            move = 'agree';
            value = { accepted: true, locale: 'ar' };
            break;
          case 'desk.hours':
            move = 'send';
            value = { hours: 8, weekdayEvenings: true, weekends: true, eventWeek: true };
            break;
          case 'desk.languages':
            move = 'send';
            value = ['ar', 'en'];
            break;
          case 'desk.returning':
            move = 'returning';
            break;
          case 'desk.skills':
            move = 'send';
            value = ['writing'];
            break;
          case 'desk.help':
            move = 'send';
            value = 'I can explain venue access.';
            break;
          case 'jobs.claim': {
            const jobs = m.tasks!.map((task) => task.id);
            move = 'claim';
            value = { love: jobs.slice(0, 5), avoid: jobs.slice(5, 7) };
            break;
          }
          case 'teams.route':
            move = 'choose';
            value = { primary: 'curation', exploration: 'social', avoided: ['partnerships'] };
            break;
          case 'core.handover': {
            const upload = await entry({
              action: 'upload',
              kind: 'handover',
              contentType: 'audio/ogg',
              data: Buffer.from('OggS-test').toString('base64'),
            });
            assert.equal(upload.code, 200, JSON.stringify(upload.body));
            move = 'voice';
            value = upload.body.mediaId;
            break;
          }
          case 'camera.pass': {
            assert.equal(view.promptTeam, 'curation');
            const video = {
              action: 'upload',
              kind: 'video',
              cameraConsent: true,
              promptTeam: view.promptTeam,
              contentType: 'video/mp4',
              data: Buffer.from('000000186674797069736f6d', 'hex').toString('base64'),
            };
            assert.equal((await entry({ ...video, promptTeam: 'cx' })).code, 409);
            const savedPhoto = await entry({ ...photo, cameraConsent: true });
            const savedVideo = await entry(video);
            assert.equal(savedPhoto.code, 200);
            assert.equal(savedVideo.code, 200);
            photoIds.push(savedPhoto.body.mediaId, savedVideo.body.mediaId);
            move = 'save';
            value = { cameraConsent: true, photo: photoIds[0], video: photoIds[1] };
            break;
          }
          case 'lights.debrief': {
            const ids = m.teams!.map((t) => t.id);
            assert.ok(!ids.includes('partnerships'));
            move = 'rank';
            value = { ranked: ids.slice(0, 3), learn: ids[0], lead: false };
            break;
          }
          case 'lights.replay':
            move = 'finish';
            break;
          default:
            if (m.kind === 'board') {
              move = 'assign';
              value = m.board!.cards.slice(0, m.board!.slots.length).map((c) => c.id);
            }
            if (m.kind === 'triage') move = 'handle';
            if (m.kind === 'work') value = 'سأراجع التفاصيل مع الفريق ثم أرسل تحديثاً واضحاً للجميع.';
        }
        assert.equal(m.elevenLabsAudio, undefined, 'No private voice URL is available in the public demo.');
        const action = {
          action: 'shift-act',
          revision: view.revision,
          moment: m.id,
          move,
          value,
          elapsedMs: 3500,
          transcriptRead: !!m.transcript,
        };
        const result = await entry(action);
        assert.equal(result.code, 200, m.id + ': ' + JSON.stringify(result.body));
        assert.equal(result.body.revision, view.revision + 1);
        if (m.id === 'desk.consent' || m.id === 'lights.replay') {
          assert.equal((await entry(action)).body.revision, result.body.revision);
          assert.equal((await entry({ ...action, move: 'different' })).code, 409);
          assert.equal((await entry({ action: 'open' })).body.moment.id, result.body.moment.id);
        }
        view = result.body;
      }
      assert.equal((await entry({ action: 'shift-photo' })).body.src, 'data:image/png;base64,' + photo.data);
      const manage = (action: string, body: Record<string, unknown> = {}) =>
        call(reviewer, { id, action, ...body }, adminToken);
      const details = await manage('detail');
      assert.equal(details.code, 200, JSON.stringify(details.body));
      assert.equal(details.body.shift.teamRoute.suggestions.length, 2);
      assert.equal(details.body.suggestions.length, 2);
      assert.ok(details.body.responseRows.every((r: { label: string; value: string }) => r.label && r.value));
      assert.ok(!details.body.roleOptions.some((r: { id: string }) => r.id === 'partnerships'));
      assert.ok(
        Object.values(details.body.media).every(
          (uri) => typeof uri === 'string' && uri.includes('token=fixture'),
        ),
      );
      for (const kind of ['photo', 'video', 'handover']) {
        const download = await manage('media-download', { kind });
        assert.equal(download.code, 200);
        assert.ok(download.body.url.includes('download='));
      }
      assert.equal((await manage('review', { decision: 'Partnerships', notes: '' })).code, 400);
      assert.equal(
        (await manage('review', { decision: 'Curation', notes: 'Reviewed both work samples.' })).code,
        200,
      );
      assert.equal((await call(reviewer, { action: 'export' }, token)).code, 401);
      const exported = await manage('export');
      assert.equal(exported.code, 200, JSON.stringify(exported.body));
      const report = exported.body.results.find((r: { invite: { id: string } }) => r.invite.id === id);
      assert.equal(report.notes, 'Reviewed both work samples.');
      assert.equal(report.invite.decision, 'Curation');
      assert.equal(report.shift.teamRoute.suggestions.length, 2);
      assert.deepEqual(
        [...new Set(exported.body.results.map((r: { version: number }) => r.version))].sort(),
        [1, 2, 3],
      );
      assert.ok(
        !exported.body.results.some(
          (r: { invite: { submittedAt: string | null } }) => r.invite.submittedAt === null,
        ),
      );
      for (const privateValue of [token, '?token=', ...photoIds])
        assert.ok(!JSON.stringify(exported.body).includes(privateValue));
    },
  );
});

test('media caps, canonical base64 and camera container checks', () => {
  const upload = (kind: string, contentType: string, data: string) =>
    decodeStudioMedia({ kind, contentType, data });
  assert.throws(() => upload('photo', 'image/jpeg', Buffer.alloc(1048577).toString('base64')), /large|size/);
  assert.throws(() => upload('video', 'video/mp4', Buffer.alloc(3145729).toString('base64')), /large|size/);
  assert.throws(() => upload('photo', 'image/svg+xml', 'YWJj'), /Unsupported/);
  assert.throws(() => upload('photo', 'image/png', 'xy*z'), /encoding/);
  assert.throws(() => upload('video', 'video/webm', Buffer.alloc(20).toString('base64')), /contents/);
  assert.equal(
    upload(
      'video',
      'video/webm;codecs=vp8',
      Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.from('webm')]).toString('base64'),
    ).ext,
    'webm',
  );
  assert.equal(
    upload('video', 'video/mp4', Buffer.from('000000186674797069736f6d', 'hex').toString('base64')).ext,
    'mp4',
  );
});
