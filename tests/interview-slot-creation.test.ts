import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const migration = readFileSync(new URL('../setup_db_phase29_interview_slot_creation.sql', import.meta.url), 'utf8');
const lockingMigration = readFileSync(new URL('../setup_db_phase31_interview_locking.sql', import.meta.url), 'utf8');
type SlotInput = { datetime: string; duration_minutes: number; meet_link: string; label?: string | null };
const slot = (datetime = '2099-10-05T19:00:00+03:00', duration = 10): SlotInput => ({
  datetime, duration_minutes: duration, meet_link: 'https://meet.google.com/new', label: null,
});

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE admin_users(id uuid PRIMARY KEY, status text, role text);
    CREATE TABLE interview_rounds(id uuid PRIMARY KEY, status text);
    CREATE TABLE interview_slots(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), datetime timestamptz NOT NULL,
      duration_minutes integer NOT NULL, meet_link text NOT NULL, label text,
      status text NOT NULL, interview_round_id uuid REFERENCES interview_rounds(id),
      created_by_admin_id uuid REFERENCES admin_users(id)
    );
    CREATE TABLE audit_logs(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), admin_id uuid, action text, entity_type text,
      entity_id text, new_value_json jsonb, reason text
    );
  `);
  await db.exec(migration);
  await db.exec(migration); // Reapplying must preserve records and work.
  await db.exec(lockingMigration);
  await db.exec(lockingMigration);
  const admin = randomUUID(), round = randomUUID();
  await db.query("INSERT INTO admin_users VALUES($1,'active','Super Admin')", [admin]);
  await db.query("INSERT INTO interview_rounds VALUES($1,'active')", [round]);
  const create = (slots: SlotInput[], actor = admin) => db.query<{ result: { count: number; slots: { id: string; datetime: Date }[] } }>(
    'SELECT admin_create_interview_slots($1,$2,$3::jsonb) AS result', [round, actor, JSON.stringify(slots)],
  );
  const count = async (table: 'interview_slots' | 'audit_logs') =>
    (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;
  return { db, admin, round, create, count };
}

test('three evening windows and Saturday 11 AM–2 PM create 63 adjacent 10-minute slots with one audit', async () => {
  const f = await fixture();
  try {
    const windows = [
      { day: '05', start: '19:00', count: 15, end: '21:30' },
      { day: '06', start: '19:00', count: 15, end: '21:30' },
      { day: '07', start: '19:00', count: 15, end: '21:30' },
      { day: '10', start: '11:00', count: 18, end: '14:00' },
    ];
    const slots = windows.flatMap(({ day, start, count }) => Array.from({ length: count }, (_, i) =>
      slot(new Date(Date.parse(`2099-10-${day}T${start}:00+03:00`) + i * 600_000).toISOString()),
    ));
    const result = (await f.create(slots)).rows[0].result;
    assert.equal(result.count, 63);
    assert.equal(await f.count('interview_slots'), 63);
    assert.equal(await f.count('audit_logs'), 1);
    const daily = await f.db.query<{ day: string; count: number; start: string; end: string }>(`
      SELECT to_char(datetime AT TIME ZONE 'Asia/Amman', 'DD') AS day, count(*)::int AS count,
        to_char(min(datetime) AT TIME ZONE 'Asia/Amman', 'HH24:MI') AS start,
        to_char(max(datetime + make_interval(mins => duration_minutes)) AT TIME ZONE 'Asia/Amman', 'HH24:MI') AS end
      FROM interview_slots GROUP BY day ORDER BY day
    `);
    assert.deepEqual(daily.rows, windows);
    await assert.rejects(f.create(slots), { code: '23P01' });
    assert.equal(await f.count('interview_slots'), 63);
    assert.equal(await f.count('audit_logs'), 1);
  } finally { await f.db.close(); }
});

test('overlapping booked slots, direct edits and reopen operations are rejected; cancelled slots allow reuse', async () => {
  const f = await fixture();
  try {
    const original = (await f.create([slot()])).rows[0].result.slots[0].id;
    await f.db.query("UPDATE interview_slots SET status='booked' WHERE id=$1", [original]);
    await assert.rejects(f.create([slot('2099-10-05T19:05:00+03:00')]), { code: '23P01' });
    const next = (await f.create([slot('2099-10-05T19:10:00+03:00')])).rows[0].result.slots[0].id;
    await assert.rejects(f.db.query("UPDATE interview_slots SET datetime='2099-10-05T19:09:00+03:00' WHERE id=$1", [next]), { code: '23P01' });
    await f.db.query("UPDATE interview_slots SET status='cancelled' WHERE id=$1", [original]);
    await f.create([slot()]);
    await assert.rejects(f.db.query("UPDATE interview_slots SET status='available' WHERE id=$1", [original]), { code: '23P01' });
    assert.equal(await f.count('interview_slots'), 3);
  } finally { await f.db.close(); }
});

test('a bad batch or failed audit rolls back all newly inserted slots', async () => {
  const f = await fixture();
  try {
    await assert.rejects(f.create([slot(), slot('2099-10-05T19:05:00+03:00')]), { code: '23P01' });
    assert.equal(await f.count('interview_slots'), 0);
    await assert.rejects(f.create([slot(), slot('2099-10-05T19:10:00+03:00', 13)]), { code: '22023' });
    assert.equal(await f.count('interview_slots'), 0);
    await f.db.exec("ALTER TABLE audit_logs ADD CONSTRAINT simulate_audit_failure CHECK(action <> 'CREATE_INTERVIEW_SLOT')");
    await assert.rejects(f.create([slot()]), { code: '23514' });
    assert.equal(await f.count('interview_slots'), 0);
    assert.equal(await f.count('audit_logs'), 0);
  } finally { await f.db.close(); }
});

test('slot creation requires an active authorized admin, active round and valid future input', async () => {
  const f = await fixture();
  try {
    await assert.rejects(f.create([], f.admin), { code: '22023' });
    await assert.rejects(f.create(Array.from({ length: 101 }, () => slot())), { code: '22023' });
    await assert.rejects(f.create([slot('2020-01-01T00:00:00Z')]), { code: '22023' });
    await assert.rejects(f.create([{ ...slot(), meet_link: 'javascript:alert(1)' }]), { code: '22023' });
    await assert.rejects(f.create([slot('not-a-date')]), { code: '22023' });
    await assert.rejects(f.create([slot()], randomUUID()), { code: '42501' });
    await f.db.query("UPDATE admin_users SET status='inactive' WHERE id=$1", [f.admin]);
    await assert.rejects(f.create([slot()]), { code: '42501' });
    await f.db.query("UPDATE admin_users SET status='active',role='Viewer' WHERE id=$1", [f.admin]);
    await assert.rejects(f.create([slot()]), { code: '42501' });
    await f.db.query("UPDATE admin_users SET role='Ticketing Manager' WHERE id=$1", [f.admin]);
    await f.db.query("UPDATE interview_rounds SET status='closed' WHERE id=$1", [f.round]);
    await assert.rejects(f.create([slot()]), { code: '22023' });
    assert.equal(await f.count('interview_slots'), 0);
    const grants = (await f.db.query<{ anonymous: boolean; browser: boolean; server: boolean }>(`
      SELECT has_function_privilege('anon','admin_create_interview_slots(uuid,uuid,jsonb)','EXECUTE') AS anonymous,
        has_function_privilege('authenticated','admin_create_interview_slots(uuid,uuid,jsonb)','EXECUTE') AS browser,
        has_function_privilege('service_role','admin_create_interview_slots(uuid,uuid,jsonb)','EXECUTE') AS server
    `)).rows[0];
    assert.deepEqual(grants, { anonymous: false, browser: false, server: true });
  } finally { await f.db.close(); }
});
