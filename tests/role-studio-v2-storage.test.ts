import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('Phase 73a preserves invitations, resumes drafts, and expires confirmed media on day 90', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA storage; CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(bucket_id text,name text,PRIMARY KEY(bucket_id,name)); ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.audit_logs(admin_id uuid,action text,entity_type text,entity_id text);`);
  const migration = (filename: string) => readFile(new URL('../' + filename, import.meta.url), 'utf8');
  await db.exec(await migration('setup_db_phase72_role_studio.sql'));
  const admin = randomUUID(), legacy = '1'.repeat(64), token = '2'.repeat(64);
  await db.query("SELECT id FROM role_studio_create($1,'Legacy',5,$2)", [legacy, admin]);
  await db.exec(await migration('setup_db_phase73a_role_studio.sql'));
  assert.deepEqual((await db.query('SELECT name,studio_version,v2_state FROM role_studio_invites')).rows,
    [{ name: 'Legacy', studio_version: 1, v2_state: null }]);
  const oldIncomplete='8'.repeat(64), oldSubmitted='9'.repeat(64);
  const oldDraft={revision:8,stage:6,draft:{consent:{accepted:true,age:'adult',guardian:false},camera:{photo:null,video:null,enabled:false,written:'Prior written response.'}},moduleIds:['swat','cx']};
  for(const digest of [oldIncomplete,oldSubmitted]) {
    await db.query("SELECT id FROM role_studio_v2_create($1,'Earlier invite',5,$2)",[digest, admin]);
    await db.query('UPDATE role_studio_invites SET v2_state=$2::jsonb WHERE token_hash=$1',[digest,JSON.stringify(oldDraft)]);
  }
  await db.query('UPDATE role_studio_invites SET submitted_at=now() WHERE token_hash=$1',[oldSubmitted]);
  await db.exec(await migration('setup_db_phase73a_required_role_media.sql'));
  const resume = (hash:string) => db.query<{v2_state:typeof oldDraft;submitted_at:string|null}>('SELECT v2_state,submitted_at FROM role_studio_v2_open($1)',[hash]);
  const repaired=(await resume(oldIncomplete)).rows[0];
  assert.equal(repaired.v2_state.stage,5); assert.equal(repaired.v2_state.revision,9);
  assert.equal(repaired.v2_state.draft.camera.written,'Prior written response.');
  const completed=(await resume(oldSubmitted)).rows[0];
  assert.ok(completed.submitted_at); assert.deepEqual(completed.v2_state,oldDraft);
  for (const role of ['anon', 'authenticated']) {
    const permissions = await db.query(`SELECT has_table_privilege($1,'role_studio_invites','SELECT') AS can_read,
      has_function_privilege($1,'role_studio_v2_write(text,integer,jsonb,boolean)','EXECUTE') AS can_write`, [role]);
    assert.deepEqual(permissions.rows, [{ can_read: false, can_write: false }]);
  }

  const permissions=await db.query(`SELECT has_function_privilege('service_role','role_studio_v2_write_base(text,integer,jsonb,boolean)','EXECUTE') AS bypass_write,
    has_function_privilege('service_role','role_studio_v2_stage_media_base(text,text,text,text)','EXECUTE') AS bypass_media`);
  assert.deepEqual(permissions.rows,[{bypass_write:false,bypass_media:false}]);
  const { rows: [invite] } = await db.query<{ id: string }>("SELECT id FROM role_studio_v2_create($1,'Test organizer',5,$2)", [token, admin]);
  const open = () => db.query<{ v2_state: { revision: number }, v2_opened_at: string }>(
    'SELECT v2_state,v2_opened_at FROM role_studio_v2_open($1)', [token]);
  assert.ok((await open()).rows[0].v2_opened_at);
  const draft = { consent: { accepted: true, age: 'adult', guardian: false }, camera: { enabled:true, photo: null as string | null, video: null as string | null } };
  const state = (stage: number) => ({ revision: stage, stage, lastRequest: 'stage-' + stage, draft, moduleIds: ['swat', 'cx'] });
  const write = (revision: number, data: object, submit = false) =>
    db.query('SELECT id FROM role_studio_v2_write($1,$2,$3::jsonb,$4)', [token, revision, JSON.stringify(data), submit]);
  await write(0, state(1));
  await write(0, state(1));
  assert.equal((await open()).rows[0].v2_state.revision, 1);
  await assert.rejects(write(0, { ...state(1), lastRequest: 'edit-from-an-old-tab' }), { code: 'RS409' });
  for (let stage = 2; stage <= 5; stage++) await write(stage - 1, state(stage));

  const { rows: [photo] } = await db.query<{ id: string }>("SELECT id FROM role_studio_v2_stage_media($1,'photo','jpg',$2)", [token, '3'.repeat(64)]);
  const path = invite.id + '/' + photo.id + '.jpg';
  await db.query("INSERT INTO storage.objects VALUES ('role-studio-private',$1)", [path]);
  draft.camera.photo = photo.id;
  await assert.rejects(write(5,state(6)),{code:'RS422'});
  const { rows: [video] } = await db.query<{ id: string, prompt_team_id:string }>("SELECT id,prompt_team_id FROM role_studio_v2_stage_media($1,'video','mp4',$2,'swat')",[token,'4'.repeat(64)]);
  assert.equal(video.prompt_team_id,'swat');
  await assert.rejects(db.query("SELECT id FROM role_studio_v2_stage_media($1,'video','mp4',$2,'cx')",[token,'5'.repeat(64)]),{code:'RS409'});
  const clipPath=invite.id+'/'+video.id+'.mp4';
  draft.camera.video=video.id;
  await assert.rejects(write(5,state(6)),{code:'RS422'},'A staged row without an uploaded object cannot advance');
  await db.query("INSERT INTO storage.objects VALUES ('role-studio-private',$1)",[clipPath]);
  await assert.rejects(write(5,{...state(6),moduleIds:['cx','swat']}),{code:'RS422'},'The clip must belong to the assigned prompt');
  const originalId=draft.camera.video;
  draft.camera.video=photo.id;
  await assert.rejects(write(5,state(6)),{code:'RS422'},'Photo and video cannot share an ID');
  draft.camera.video=originalId;
  draft.camera.enabled=false;
  await assert.rejects(write(5,state(6)),{code:'RS422'});
  draft.camera.enabled=true;
  await write(5, state(6));
  await db.query("DELETE FROM storage.objects WHERE bucket_id='role-studio-private' AND name=$1",[clipPath]);
  await assert.rejects(write(6,state(7),true),{code:'RS422'},'Finalization rechecks storage');
  const repairedMedia=(await open()).rows[0].v2_state as unknown as {stage:number,revision:number,draft:typeof draft};
  assert.equal(repairedMedia.stage,5); assert.equal(repairedMedia.draft.camera.video,null); assert.equal(repairedMedia.draft.camera.photo,photo.id);
  assert.equal(repairedMedia.revision,7);
  await db.query("INSERT INTO storage.objects VALUES ('role-studio-private',$1)",[clipPath]);
  await write(7,{...state(6),revision:8});
  await write(8,{...state(7),revision:9},true);
  await write(8, {...state(7), revision:9}, true);
  const submissions = await db.query("SELECT count(*)::int AS n FROM audit_logs WHERE action='ROLE_STUDIO_SUBMITTED'");
  assert.equal(submissions.rows[0].n, 1);
  await db.query("SELECT id FROM role_studio_manage('review',$1,$2,'SWAT','First shift',NULL)", [invite.id, admin]);
  const confirmed = await db.query('SELECT placement_confirmed_at=reviewed_at AS recorded FROM role_studio_invites WHERE id=$1', [invite.id]);
  assert.equal(confirmed.rows[0].recorded, true);
  await db.query("UPDATE role_studio_uploads SET created_at=now()-interval '100 days' WHERE id=$1", [photo.id]);
  await db.query("UPDATE role_studio_invites SET placement_confirmed_at=now()-interval '89 days' WHERE id=$1", [invite.id]);
  assert.equal((await db.query('SELECT id FROM role_studio_discardable()')).rows.length, 0);
  await db.query("UPDATE role_studio_invites SET placement_confirmed_at=now()-interval '90 days' WHERE id=$1", [invite.id]);
  assert.deepEqual((await db.query('SELECT id FROM role_studio_discardable()')).rows, [{ id: photo.id }]);
  await db.query("UPDATE role_studio_invites SET expires_at=now()-interval '1 day' WHERE id=$1", [invite.id]);
  await assert.rejects(open(), { code: 'RS401' });
});
