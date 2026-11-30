import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('website shift migration preserves earlier invitations and commits each private selection, media and final result exactly once', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(bucket_id text,name text,PRIMARY KEY(bucket_id,name)); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.audit_logs(admin_id uuid,action text,entity_type text,entity_id text);`);
  const migrate = async (file: string) =>
    db.exec(await readFile(new URL('../' + file, import.meta.url), 'utf8'));
  for (const f of [
    'setup_db_phase72_role_studio.sql',
    'setup_db_phase73a_role_studio.sql',
    'setup_db_phase73a_required_role_media.sql',
  ])
    await migrate(f);
  const admin = randomUUID(),
    token = '3'.repeat(64),
    key2 = '4'.repeat(64);
  await db.query("SELECT id FROM role_studio_create($1,'Original',6,$2)", ['1'.repeat(64), admin]);
  await db.query("SELECT id FROM role_studio_v2_create($1,'Second version',6,$2)", ['2'.repeat(64), admin]);
  await migrate('setup_db_phase74_role_studio_shift.sql');
  assert.deepEqual(
    (await db.query('SELECT studio_version,shift_state FROM role_studio_invites ORDER BY studio_version'))
      .rows,
    [
      { studio_version: 1, shift_state: null },
      { studio_version: 2, shift_state: null },
    ],
  );
  for (const role of ['anon', 'authenticated']) {
    const perm = await db.query(
      "SELECT has_table_privilege($1,'role_studio_invites','SELECT') AS read, has_function_privilege($1,'role_studio_shift_write(text,integer,jsonb,text,text,boolean)','EXECUTE') AS write",
      [role],
    );
    assert.deepEqual(perm.rows, [{ read: false, write: false }]);
  }
  const invite = async (key: string, name: string) =>
    (
      await db.query<{ id: string }>('SELECT id FROM role_studio_shift_create($1,$2,5,$3)', [
        key,
        name,
        admin,
      ])
    ).rows[0].id;
  const id = await invite(token, 'One');
  assert.equal(await invite(token, 'One'), id);
  await assert.rejects(invite(token, 'Another person'), { code: 'RS409' });
  const other = await invite(key2, 'Two');
  const open = (key: string) =>
    db.query('SELECT shift_state,shift_moment,shift_opened_at FROM role_studio_shift_open($1)', [key]);
  await assert.rejects(open('1'.repeat(64)), { code: 'RS401' });
  assert.ok((await open(token)).rows[0].shift_opened_at);
  const write = (key: string, revision: number, state: object, next: string, done = false) =>
    db.query('SELECT shift_state,submitted_at FROM role_studio_shift_write($1,$2,$3::jsonb,$4,$5,$6)', [
      key,
      revision,
      JSON.stringify(state),
      next,
      'cx',
      done,
    ]);
  type Move = { id: string; move: string; value?: unknown };
  const logs: Move[] = [{ id: 'desk.consent', move: 'agree', value: { accepted: true, locale: 'en' } }];
  const stage = (key: string, n: number, kind: string, ext: string, team: string | null = null) =>
    db.query<{ id: string }>('SELECT id FROM role_studio_shift_stage($1,$2,$3,$4,$5,$6)', [
      key,
      n,
      kind,
      ext,
      'b'.repeat(64),
      team,
    ]);
  const state = (logs: Move[], media?: { photo: string; video: string }) => ({
    revision: logs.length,
    index: logs.length,
    lastRequest: logs.at(-1)!.id,
    log: [...logs],
    media: media ?? null,
  });
  await assert.rejects(stage(token, 0, 'photo', 'jpg'), { code: 'RS409' });
  const consent = state(logs);
  await write(token, 0, consent, 'core.handover');
  await write(token, 0, consent, 'core.handover');
  await assert.rejects(write(token, 0, { ...consent, lastRequest: 'changed' }, 'core.handover'), {
    code: 'RS409',
  });
  const handover = (await stage(token, 1, 'handover', 'ogg')).rows[0].id;
  assert.equal((await stage(token, 1, 'handover', 'ogg')).rows[0].id, handover);
  await assert.rejects(stage(token, 1, 'video', 'mp4', 'cx'), { code: 'RS409' });
  logs.push({ id: 'core.handover', move: 'voice', value: handover });
  const put = (inviteId: string, fileId: string, ext: string) =>
    db.query("INSERT INTO storage.objects VALUES ('role-studio-private',$1)", [
      `${inviteId}/${fileId}.${ext}`,
    ]);
  await assert.rejects(write(token, 1, state(logs), 'camera.pass'), { code: 'RS422' });
  await put(id, handover, 'ogg');
  await write(token, 1, state(logs), 'camera.pass');
  const p = (await stage(token, 2, 'photo', 'jpg')).rows[0].id;
  await assert.rejects(stage(token, 2, 'video', 'webm', 'curation'), { code: 'RS409' });
  const v = (await stage(token, 2, 'video', 'webm', 'cx')).rows[0].id;
  const media = { photo: p, video: v };
  logs.push({ id: 'camera.pass', move: 'save', value: media });
  await put(other, p, 'jpg');
  await put(id, v, 'webm');
  await assert.rejects(write(token, 2, state(logs, media), 'lights.replay'), { code: 'RS422' });
  await put(id, p, 'jpg');
  await write(token, 2, state(logs, media), 'lights.replay');
  logs.push({ id: 'lights.replay', move: 'finish' });
  const completed = state(logs, media);
  await db.query('DELETE FROM storage.objects WHERE name=$1', [`${id}/${v}.webm`]);
  await assert.rejects(write(token, 3, completed, 'lights.card', true), { code: 'RS422' });
  await put(id, v, 'webm');
  await write(token, 3, completed, 'lights.card', true);
  await write(token, 3, completed, 'lights.card', true);
  assert.equal(
    (await db.query("SELECT count(*)::int AS n FROM audit_logs WHERE action='ROLE_STUDIO_SUBMITTED'")).rows[0]
      .n,
    1,
  );
  const submitted = (
    await db.query('SELECT photo_id,video_id,handover_id,submitted_at FROM role_studio_invites WHERE id=$1', [
      id,
    ])
  ).rows[0];
  assert.ok(submitted.submitted_at);
  assert.deepEqual([submitted.photo_id, submitted.video_id, submitted.handover_id], [p, v, handover]);
  await db.query("SELECT role_studio_manage('review',$1,$2,'CX & PR','Ready',NULL)", [id, admin]);
  await db.query("UPDATE role_studio_uploads SET created_at=now()-interval '100 days'");
  await db.query(
    "UPDATE role_studio_invites SET placement_confirmed_at=now()-interval '89 days' WHERE id=$1",
    [id],
  );
  assert.equal((await db.query('SELECT id FROM role_studio_discardable()')).rows.length, 0);
  await db.query(
    "UPDATE role_studio_invites SET placement_confirmed_at=now()-interval '90 days' WHERE id=$1",
    [id],
  );
  assert.equal((await db.query('SELECT id FROM role_studio_discardable()')).rows.length, 3);
  await db.query("SELECT role_studio_manage('revoke',$1,$2)", [other, admin]);
  await assert.rejects(open(key2), { code: 'RS401' });
  await assert.rejects(invite(key2, 'Two'), { code: 'RS409' });
  await db.query("UPDATE role_studio_invites SET expires_at=now()-interval '1 minute' WHERE id=$1", [id]);
  await assert.rejects(open(token), { code: 'RS401' });
});
