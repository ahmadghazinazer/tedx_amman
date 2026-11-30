import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { CONFERENCE_2027_PILLARS } from '../src/content/conference2027';

const migration = await readFile('setup_db_phase39_published_event_content.sql', 'utf8');
async function fixture() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE site_settings(id integer PRIMARY KEY,active_edition text NOT NULL DEFAULT '2027',theme_name text NOT NULL DEFAULT 'To Be Announced',theme_tagline text,theme_details text,pillars_json jsonb,updated_at timestamptz,
      conference_date timestamptz NOT NULL DEFAULT '2027-07-10T09:00:00+03:00',date_surprise_mode boolean DEFAULT true,doors_open text NOT NULL DEFAULT '12:00 PM',doors_close text NOT NULL DEFAULT '11:45 PM',coming_soon_mode boolean DEFAULT true,status_ticket_sales text DEFAULT 'SOLD_OUT',contact_email text DEFAULT 'custom@example.test');
    ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
    CREATE POLICY no_browser_write ON site_settings FOR ALL USING(false) WITH CHECK(false);
    CREATE TABLE audit_logs(id serial PRIMARY KEY,action text,entity_type text,entity_id text,old_value_json jsonb,new_value_json jsonb,reason text);
    INSERT INTO site_settings(id,theme_tagline,theme_details) VALUES(1,'A new idea is taking shape.','The TEDxAmman conference theme will be announced soon.');
    INSERT INTO site_settings(id,active_edition,theme_name,theme_details) VALUES(2,'2025','The Power of Why?','Historical programme');
    INSERT INTO site_settings(id,theme_name,theme_tagline,theme_details,pillars_json) VALUES(3,'BEYOND WHY','Custom tagline','Custom approved details','[{"id":"yps","title":"Custom pillar"}]');`);
  return db;
}

test('forward migration repairs only stale 2027 editorial fields, audits them and preserves operations, history and permissions', async () => {
  const db = await fixture();
  try {
    const previous = (await db.query('SELECT * FROM site_settings ORDER BY id')).rows as Record<string,unknown>[];
    await db.exec(migration);
    const rows = (await db.query('SELECT * FROM site_settings ORDER BY id')).rows as Record<string,unknown>[];
    assert.equal(rows[0].theme_name,'BEYOND WHY');
    const repairedDetails = String(rows[0].theme_details);
    // Phase 39 preserves its original editorial copy as later event details evolve.
    assert.match(repairedDetails,/^TEDxAmman 2027 — Event Details\nTheme: Beyond Why\n/);
    assert.match(repairedDetails,/\nThe Afters\nA proposed gala dinner[^\n]+subject to confirmation\.\n/);
    assert.deepEqual(rows[0].pillars_json,CONFERENCE_2027_PILLARS);
    for(const field of ['conference_date','date_surprise_mode','doors_open','doors_close','coming_soon_mode','status_ticket_sales','contact_email']) assert.deepEqual(rows[0][field],previous[0][field]);
    assert.deepEqual(rows[1],previous[1]);
    assert.deepEqual(rows[2],previous[2]);
    const audits = (await db.query('SELECT * FROM audit_logs')).rows as Record<string,any>[];
    assert.equal(audits.length,1);
    assert.equal(audits[0].old_value_json.theme_name,'To Be Announced');
    assert.equal(audits[0].new_value_json.theme_details,repairedDetails);
    await db.exec(migration);
    assert.equal((await db.query('SELECT count(*)::int count FROM audit_logs')).rows[0].count,1);
    assert.equal((await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='site_settings'::regclass")).rows[0].relrowsecurity,true);
    await db.exec('SET ROLE anon');
    await assert.rejects(db.query('SELECT * FROM site_settings'),/permission denied/);
    await db.exec('RESET ROLE');
    for(const theme of ['To Be Announced','Theme To Be Announced','TBA','Coming Soon','Beyond Why Coming Soon']) await assert.rejects(db.query('UPDATE site_settings SET theme_name=$1 WHERE id=1',[theme]),/published_2027_theme/);
    await assert.rejects(db.query('UPDATE site_settings SET theme_details=$1 WHERE id=1',['The conference theme will be announced soon.']),/published_2027_theme/);
    await db.exec('INSERT INTO site_settings(id) VALUES(4)');
    const fresh=(await db.query('SELECT * FROM site_settings WHERE id=4')).rows[0] as Record<string,unknown>;
    assert.equal(fresh.theme_name,'BEYOND WHY');assert.equal(fresh.theme_details,repairedDetails);
    assert.equal(fresh.date_surprise_mode,false);assert.equal(fresh.doors_open,'');
    assert.equal(new Date(String(fresh.conference_date)).toISOString(),new Date('2027-07-10T00:00:00+03:00').toISOString());
  } finally {await db.close();}
});

test('required audit failure rolls back the entire correction and schema defaults', async () => {
  const db=await fixture();
  try {
    await db.exec("CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit unavailable'; END $$; CREATE TRIGGER fail_audit BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION fail_audit();");
    await assert.rejects(db.exec(migration),/audit unavailable/);
    await db.exec('ROLLBACK');
    assert.equal((await db.query('SELECT theme_name FROM site_settings WHERE id=1')).rows[0].theme_name,'To Be Announced');
    assert.equal((await db.query("SELECT count(*)::int count FROM pg_constraint WHERE conname='site_settings_published_2027_theme'")).rows[0].count,0);
  } finally {await db.close();}
});
