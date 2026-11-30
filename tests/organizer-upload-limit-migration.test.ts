import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const migration = await readFile('setup_db_phase42_organizer_cv_upload_limit.sql', 'utf8');
async function fixture() {
  const db = new PGlite();
  await db.exec(`CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE audit_logs(action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,reason text);
    INSERT INTO storage.buckets VALUES('organizer-documents',false,5242880,ARRAY['application/pdf','application/msword']),('team_photos',true,5242880,ARRAY['image/png']);`);
  return db;
}

test('CV storage limit update is private, scoped, audited and safe to apply again', async () => {
  const db = await fixture();
  try {
    await db.exec(migration);
    await db.exec(migration);
    const buckets = (await db.query('SELECT * FROM storage.buckets ORDER BY id')).rows;
    assert.deepEqual(buckets, [
      { id: 'organizer-documents', public: false, file_size_limit: 10485760, allowed_mime_types: ['application/pdf', 'application/msword'] },
      { id: 'team_photos', public: true, file_size_limit: 5242880, allowed_mime_types: ['image/png'] },
    ]);
    const audits = (await db.query<{ old_value_json: { file_size_limit: number }; new_value_json: { file_size_limit: number } }>('SELECT * FROM audit_logs')).rows;
    assert.equal(audits.length, 1);
    assert.equal(audits[0].old_value_json.file_size_limit, 5242880);
    assert.equal(audits[0].new_value_json.file_size_limit, 10485760);
  } finally { await db.close(); }
});

test('bucket change rolls back if its required audit fails and refuses a public bucket', async () => {
  const db = await fixture();
  try {
    await db.exec(`CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$;
      CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_audit();`);
    await assert.rejects(db.exec(migration)); await db.exec('ROLLBACK');
    assert.equal((await db.query<{file_size_limit:number}>("SELECT file_size_limit FROM storage.buckets WHERE id='organizer-documents'")).rows[0].file_size_limit,5242880);
    await db.exec("DROP TRIGGER fail_audit ON audit_logs; UPDATE storage.buckets SET public=true WHERE id='organizer-documents';");
    await assert.rejects(db.exec(migration)); await db.exec('ROLLBACK');
    assert.equal((await db.query<{count:number}>('SELECT count(*)::int AS count FROM audit_logs')).rows[0].count,0);
  } finally { await db.close(); }
});
