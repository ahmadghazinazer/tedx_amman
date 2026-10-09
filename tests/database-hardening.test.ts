import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { publicSpeaker } from '../netlify/shared/public-speakers';

test('public speaker teasers never transmit identity, media or talk details', () => {
  const identity = {
    id: 'speaker-id', edition_year: 2027, display_order: 4, status: 'active',
    name: 'Private Name', title: 'Private Employer', image_url: 'https://private.example/image.jpg',
    description: 'Private biography', talk_title: 'Private talk', website: 'https://private.example',
    video_url: 'https://private.example/video', created_by_admin_id: 'admin', internal_notes: 'secret',
  };
  for (const is_revealed of [false, null, undefined]) {
    const safe = publicSpeaker({ ...identity, is_revealed });
    assert.equal(safe.id, 'speaker-id');
    assert.equal(safe.name, 'To Be Revealed');
    assert.equal(safe.image_url, '');
    assert.equal(safe.is_revealed, false);
    assert.ok(!JSON.stringify(safe).includes('Private'));
    assert.ok(!JSON.stringify(safe).includes('private.example'));
    assert.ok(!('created_by_admin_id' in safe));
    assert.ok(!('internal_notes' in safe));
  }
  const revealed = publicSpeaker({ ...identity, is_revealed: true });
  assert.equal(revealed.name, identity.name);
  assert.equal(revealed.image_url, identity.image_url);
  assert.ok(!('internal_notes' in revealed));
  assert.ok(!('created_by_admin_id' in revealed));
});

test('phase 30 restricts private views/policies/functions and installs every advisor index without data loss', async () => {
  const migration = readFileSync(new URL('../setup_db_phase30_security_performance.sql', import.meta.url), 'utf8');
  const db = new PGlite();
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
    const tables = new Map<string, Set<string>>();
    for (const match of migration.matchAll(/CREATE INDEX IF NOT EXISTS (\w+) ON public\.(\w+) \(([^)]+)\)/g)) {
      const columns = tables.get(match[2]) || new Set<string>();
      match[3].split(',').forEach(c => columns.add(c.trim()));
      tables.set(match[2], columns);
    }
    for (const table of ['ai_chat_usage', 'speakers', 'newsletter_subscribers', 'payment_sessions', 'ticket_inventory', 'contact_messages', 'webhooks', 'event_schedule']) {
      if (!tables.has(table)) tables.set(table, new Set());
    }
    for (const [table, columns] of tables) {
      const extra = table === 'speakers' ? ', status text, is_revealed boolean, name text'
        : table === 'newsletter_subscribers' ? ', email text'
          : table === 'payment_sessions' ? ', client_ip text' : '';
      await db.exec(`CREATE TABLE public.${table}(id uuid PRIMARY KEY DEFAULT gen_random_uuid()${[...columns].map(c => `, ${c} uuid`).join('')}${extra}); ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
    }
    await db.exec(`
      CREATE VIEW payment_session_stats AS SELECT client_ip FROM payment_sessions;
      CREATE INDEX idx_newsletter_email ON newsletter_subscribers(email);
      CREATE INDEX idx_newsletter_subscribers_email ON newsletter_subscribers(email);
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
      GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
      INSERT INTO payment_sessions(client_ip) VALUES('192.0.2.1');
      INSERT INTO speakers(status,is_revealed,name) VALUES('active',true,'Revealed'),('active',false,'Hidden'),('inactive',true,'Inactive');
    `);
    const policies = [
      ['Enable all for service role', 'ticket_inventory'], ['Enable all for service role', 'invoices'],
      ['service_role_full_access', 'interview_slots'], ['service_role_full_access_newsletter', 'newsletter_subscribers'],
      ['service_role_full_access_contact', 'contact_messages'], ['Allow service_role full access to sponsor_pipeline', 'sponsor_pipeline'],
      ['service_role_only', 'ai_chat_usage'], ['Service role full access on speakers', 'speakers'],
    ];
    for (const [name, table] of policies) await db.exec(`CREATE POLICY "${name}" ON ${table} FOR ALL USING(true) WITH CHECK(true)`);
    await db.exec(`CREATE POLICY "Enable read for authenticated users only" ON ticket_inventory FOR SELECT USING(true);
      CREATE POLICY "Public can view active revealed speakers" ON speakers FOR SELECT USING(status='active');
      CREATE POLICY newsletter_anon_insert ON newsletter_subscribers FOR INSERT WITH CHECK(true);
      CREATE POLICY newsletter_service_read ON newsletter_subscribers FOR SELECT USING(false);
      CREATE POLICY newsletter_service_update ON newsletter_subscribers FOR UPDATE USING(false);`);
    for (const name of ['update_payment_sessions_updated_at', 'update_team_members_updated_at', 'set_current_timestamp_updated_at', 'rls_auto_enable']) {
      await db.exec(`CREATE FUNCTION ${name}() RETURNS integer LANGUAGE SQL AS 'SELECT 1'`);
    }
    await db.exec("CREATE FUNCTION increment_promo_usage(uuid) RETURNS integer LANGUAGE SQL AS 'SELECT 1'");
    await db.exec(migration);
    await db.exec(migration);
    const privileges = (await db.query<{ anon: boolean; browser: boolean; server: boolean }>(`
      SELECT has_table_privilege('anon','payment_session_stats','SELECT') AS anon,
        has_table_privilege('authenticated','payment_session_stats','SELECT') AS browser,
        has_table_privilege('service_role','payment_session_stats','SELECT') AS server
    `)).rows[0];
    assert.deepEqual(privileges, { anon: false, browser: false, server: true });
    await db.exec('SET ROLE anon');
    await assert.rejects(db.query('SELECT * FROM payment_session_stats'), { code: '42501' });
    assert.deepEqual((await db.query<{ name: string }>('SELECT name FROM speakers')).rows, [{ name: 'Revealed' }]);
    await assert.rejects(db.query('SELECT * FROM newsletter_subscribers'), { code: '42501' });
    await db.exec('RESET ROLE; SET ROLE service_role');
    assert.equal((await db.query('SELECT * FROM payment_session_stats')).rows.length, 1);
    assert.equal((await db.query('SELECT * FROM speakers')).rows.length, 3);
    await db.exec('RESET ROLE');
    const functions = await db.query<{ exposed: boolean }>("SELECT bool_or(has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE')) AS exposed FROM pg_proc WHERE pronamespace='public'::regnamespace");
    assert.equal(functions.rows[0].exposed, false);
    const indices = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname='public' AND indexname LIKE '%fk_idx'");
    assert.equal(indices.rows[0].n, 32);
    assert.equal((await db.query("SELECT * FROM pg_indexes WHERE indexname='idx_newsletter_email'")).rows.length, 0);
    assert.equal((await db.query('SELECT * FROM payment_sessions')).rows.length, 1);
  } finally { await db.close(); }
});
