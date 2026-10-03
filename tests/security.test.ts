import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { parsePublicBody, publicEmail, publicText, escapeHtml, enforcePublicRateLimit, trustedClientIp } from '../netlify/shared/public-request';
import { getAllowedCorsOrigin, getCorsHeaders, verifyAdminRequest } from '../netlify/shared/admin-security';
import { CONTACT_STATUS } from '../netlify/shared/contact-status';
import jwt from 'jsonwebtoken';

process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.VITE_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-only-key';
process.env.JWT_SECRET = 'local-security-test-secret-not-for-production';
const event = (body: string) => ({ body, headers: {}, isBase64Encoded: false });

test('public bodies reject null, arrays, malformed JSON and oversized inputs', () => {
  for (const body of ['null', '[]', 'false', '{', JSON.stringify({ message: 'a'.repeat(17_000) })]) {
    assert.throws(() => parsePublicBody(event(body)));
  }
  assert.equal(parsePublicBody(event('{"name":"Amman"}')).name, 'Amman');
  assert.equal(parsePublicBody({ ...event(''), body: Buffer.from('{"a":1}').toString('base64'), isBase64Encoded: true }).a, 1);
});

test('contact status values match the production table contract', async () => {
  assert.deepEqual(CONTACT_STATUS, { unread: 'unread', answered: 'answered' });
  const migration = await readFile('setup_db_phase17_security_review.sql', 'utf8');
  assert.match(migration, /status TEXT NOT NULL DEFAULT 'unread'/);
});

test('email accepts one mailbox and rejects recipient/header injection', () => {
  assert.equal(publicEmail(' Person+tag@Example.org '), 'person+tag@example.org');
  for (const input of ['a@example.org,b@example.org', 'Name <a@example.org>', 'a@example.org\r\nBcc:x@evil.org', {}, 'x', 'x@-example.org']) {
    assert.throws(() => publicEmail(input));
  }
  assert.throws(() => publicText('x'.repeat(101), 'Name', 100));
  assert.equal(escapeHtml('<img src=x onerror="bad">'), '&lt;img src=x onerror=&quot;bad&quot;&gt;');
});

test('CORS trusts exact site deployments, not arbitrary Netlify sites or production localhost', () => {
  process.env.CONTEXT = 'production';
  process.env.DEPLOY_URL = 'https://own-deploy.netlify.app';
  assert.equal(getAllowedCorsOrigin('https://own-deploy.netlify.app'), 'https://own-deploy.netlify.app');
  for (const origin of ['https://evil.netlify.app', 'https://tedxamman.org.evil.test', 'http://localhost:5173']) {
    assert.notEqual(getAllowedCorsOrigin(origin), origin);
  }
  assert.equal(getCorsHeaders({ headers: {} }).Vary, 'Origin');
});

test('client IP ignores spoofable forwarded headers', () => {
  assert.equal(trustedClientIp({ headers: { 'x-forwarded-for': '1.1.1.1', 'client-ip': '8.8.8.8' } }), 'unknown');
  assert.equal(trustedClientIp({ headers: { 'x-nf-client-connection-ip': '2001:db8::1' } }), '2001:db8::1');
});

test('public limiter fails closed when database fails and returns 429 for exceeded quota', async () => {
  await assert.rejects(enforcePublicRateLimit({ rpc: async () => ({ error: {} }) } as any, event(''), 'contact'), { statusCode: 503 });
  await assert.rejects(enforcePublicRateLimit({ rpc: async () => ({ data: false }) } as any, event(''), 'contact'), { statusCode: 429 });
  const keys: string[] = [];
  await enforcePublicRateLimit({ rpc: async (_: string, args: any) => { keys.push(args.p_key); return { data: true }; } } as any, event(''), 'contact', 'person@example.org');
  assert.equal(keys.length, 3);
  assert.ok(keys.every(key => /^[a-f0-9]{64}$/.test(key)));
});

test('admin verification rejects tampering, 2FA-pending tokens and revoked sessions', async () => {
  const sign = (audience: string, version = 1, scope?: string) => jwt.sign({ id: 'a', username: 'ahmadnazertedxamman', role: 'Super Admin', sessionVersion: version, scope }, process.env.JWT_SECRET!, { issuer: 'TEDxAmman-admin', audience, expiresIn: '1m' });
  const enabledDb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'a', username: 'ahmadnazertedxamman', role: 'Super Admin', status: 'active', session_version: 2, totp_enabled: true } }) }) }) }) } as any;
  const setupDb = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'a', username: 'ahmadnazertedxamman', role: 'Super Admin', status: 'active', session_version: 2, totp_enabled: false } }) }) }) }) } as any;
  await assert.rejects(verifyAdminRequest('Bearer invalid', enabledDb));
  await assert.rejects(verifyAdminRequest(`Bearer ${sign('TEDxAmman-admin-2fa-pending')}`, enabledDb));
  await assert.rejects(verifyAdminRequest(`Bearer ${sign('TEDxAmman-admin-panel')}`, enabledDb));
  assert.equal((await verifyAdminRequest(`Bearer ${sign('TEDxAmman-admin-panel', 2)}`, enabledDb)).id, 'a');
  const setupToken = `Bearer ${sign('TEDxAmman-admin-panel', 2, 'TOTP_SETUP')}`;
  await assert.rejects(verifyAdminRequest(setupToken, setupDb), { statusCode: 403 });
  assert.equal((await verifyAdminRequest(setupToken, setupDb, ['Super Admin'], { allowTotpSetup: true })).id, 'a');
});

const db = new PGlite();
before(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE admin_users(id UUID PRIMARY KEY, totp_backup_codes JSONB DEFAULT '[]'::jsonb);
    CREATE TABLE newsletter_subscribers(id UUID PRIMARY KEY, email TEXT);`);
  const phase10 = await readFile('setup_db_phase10_operations.sql', 'utf8');
  const start = phase10.indexOf('CREATE TABLE IF NOT EXISTS invitation_tokens');
  const end = phase10.indexOf('--', phase10.indexOf('CREATE INDEX IF NOT EXISTS invitation_token_audit_token_time_idx'));
  await db.exec(phase10.slice(start, end));
  await db.exec(await readFile('setup_db_phase17_security_review.sql', 'utf8'));
});
async function seed() {
  const admin = randomUUID(), token = randomUUID(), access = randomUUID(), slot = randomUUID();
  await db.query('INSERT INTO admin_users(id) VALUES($1)', [admin]);
  await db.query(`INSERT INTO invitation_tokens(id,token_hash,token_last4,token_type,label,created_by_admin_id) VALUES($1,$2,'TEST','interview','Test',$3)`, [token, randomUUID().replaceAll('-', '').padEnd(64, '0'), admin]);
  await db.query(`INSERT INTO invitation_token_uses(token_id,access_jti,ip_address) VALUES($1,$2,'test')`, [token, access]);
  await db.query(`INSERT INTO interview_slots(id,datetime,duration_minutes,meet_link) VALUES($1,now()+interval '2 days',30,'https://meet.google.com/abc-defg-hij')`, [slot]);
  return { token, access, slot };
}
const book = async (v: Awaited<ReturnType<typeof seed>>) => (await db.query<{ result: any }>(`SELECT book_interview_slot($1,$2,$3,'Candidate','candidate@example.org','+962790000000',NULL) AS result`, [v.access, v.token, v.slot])).rows[0].result;

test('booking consumes exactly one invitation and retries are read-only', async () => {
  const v = await seed();
  assert.equal((await book(v)).replayed, false);
  assert.equal((await book(v)).replayed, true);
  assert.equal((await db.query<any>('SELECT use_count FROM invitation_tokens WHERE id=$1', [v.token])).rows[0].use_count, 1);
});

test('competing bookings leave losing invitation usable on another slot', async () => {
  const a = await seed(), b = await seed();
  const results = await Promise.all([book(a), book({ ...b, slot: a.slot })]);
  assert.equal(results.filter(r => r.slot).length, 1);
  assert.equal((await db.query<any>('SELECT use_count FROM invitation_tokens WHERE id=$1', [b.token])).rows[0].use_count, 0);
  assert.ok((await book(b)).slot);
});

test('a database failure rolls back both slot and invitation changes', async () => {
  const v = await seed();
  await db.exec(`CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test audit failure'; END $$;
    CREATE TRIGGER fail_audit BEFORE INSERT ON invitation_token_audit FOR EACH ROW EXECUTE FUNCTION fail_audit();`);
  await assert.rejects(book(v));
  await db.exec('DROP TRIGGER fail_audit ON invitation_token_audit; DROP FUNCTION fail_audit();');
  assert.equal((await db.query<any>('SELECT use_count FROM invitation_tokens WHERE id=$1', [v.token])).rows[0].use_count, 0);
  assert.equal((await db.query<any>('SELECT status FROM interview_slots WHERE id=$1', [v.slot])).rows[0].status, 'available');
});

test('expired, revoked and wrong-type invitations cannot book', async () => {
  for (const mutation of ["expires_at=now()-interval '1 day'", "status='revoked'", "token_type='organizer'"]) {
    const v = await seed();
    await db.query(`UPDATE invitation_tokens SET ${mutation} WHERE id=$1`, [v.token]);
    assert.equal((await book(v)).error, 'invalid_invitation');
  }
});

test('database rate counter increments atomically and denies excess requests', async () => {
  const values = await Promise.all(Array.from({ length: 12 }, () => db.query<any>(`SELECT consume_public_rate_limit($1,5,900) AS allowed`, ['a'.repeat(64)])));
  assert.equal(values.filter(v => v.rows[0].allowed).length, 5);
});

test('anonymous users cannot read private data or execute privileged booking functions', async () => {
  await db.exec('SET ROLE anon');
  try {
    await assert.rejects(db.query('SELECT * FROM contact_messages'));
    await assert.rejects(db.query(`SELECT consume_public_rate_limit($1,5,900)`, ['b'.repeat(64)]));
    await assert.rejects(db.query(`SELECT book_interview_slot(NULL,NULL,NULL,'a','b','c',NULL)`));
  } finally { await db.exec('RESET ROLE'); }
});

test('ICS uses valid UTC timestamps and escapes injected properties', async () => {
  const { buildIcs } = await import('../netlify/functions/interview-booking');
  const ics = buildIcs({ uid: 'local@test', summary: 'Hello\r\nATTENDEE:evil', description: 'One;two,three', location: 'Amman', startUtc: new Date('2027-01-01T09:00:00Z'), endUtc: new Date('2027-01-01T09:30:00Z'), organizerEmail: 'team@example.org', organizerName: 'Team', attendeeEmail: 'candidate@example.org', attendeeName: 'Name"\r\nX-EVIL:yes', meetLink: 'https://meet.google.com/abc-defg-hij' });
  assert.ok(ics.includes('DTSTART:20270101T090000Z\r\n'));
  assert.ok(!ics.includes('ZZ'));
  assert.ok(!ics.includes('\r\nX-EVIL'));
  assert.ok(!ics.includes('\r\nATTENDEE:evil'));
});

test('privileged endpoints reject unauthenticated requests before external work', async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => { networkCalls++; throw new Error('External calls are forbidden in security tests'); }) as typeof fetch;
  try {
    for (const endpoint of ['admin-schedule', 'admin-webhooks', 'sponsor-pipeline', 'sponsor-outreach', 'admin-users', 'admin-edit-ticket', 'admin-issue-ticket', 'admin-ticket-actions', 'verify-ticket', 'admin-team', 'admin-speakers', 'site-settings', 'admin-api', 'admin-broadcast', 'admin-email-jobs', 'admin-organizer-registrations', 'admin-speaker-nominations', 'interview-slots', 'interview-bulk-invite', 'interview-decisions', 'smtp-management', 'invitation-management', 'page-management']) {
      const { handler } = await import(`../netlify/functions/${endpoint}`);
      const response = await handler({ ...event('{}'), httpMethod: endpoint === 'site-settings' ? 'PUT' : 'POST', path: `/.netlify/functions/${endpoint}`, queryStringParameters: {} }, {});
      assert.ok([401, 403].includes(response.statusCode), `${endpoint}: expected auth rejection, got ${response.statusCode}`);
    }
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('public form handlers reject recipient injection without reaching database or email', async () => {
  const originalFetch = globalThis.fetch;
  let networkCalls = 0;
  globalThis.fetch = (async () => { networkCalls++; throw new Error('Unexpected network call'); }) as typeof fetch;
  try {
    for (const endpoint of ['contact-message', 'newsletter-subscribe', 'agent-escalation', 'speaker-nomination']) {
      const { handler } = await import(`../netlify/functions/${endpoint}`);
      const payload = endpoint === 'speaker-nomination'
        ? { nominatorFirstName: 'Candidate', nominatorLastName: 'Test', nominatorEmail: 'one@example.org,two@example.org' }
        : { name: 'Candidate', email: 'one@example.org,two@example.org', message: 'Hello' };
      const response = await handler({ ...event(JSON.stringify(payload)), httpMethod: 'POST' }, {});
      assert.equal(response.statusCode, 400);
    }
    assert.equal(networkCalls, 0);
  } finally { globalThis.fetch = originalFetch; }
});

test('speaker nomination migration stores private submissions and denies anonymous reads', async () => {
  const nominationDb = new PGlite();
  try {
    await nominationDb.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    await nominationDb.exec(await readFile('setup_db_phase24_speaker_nominations.sql', 'utf8'));
    await nominationDb.exec(`INSERT INTO speaker_nominations(
      reference,nominator_first_name,nominator_last_name,nominator_email,nominator_phone,is_self_nomination,
      nominee_first_name,nominee_last_name,nominee_email,nominee_phone,nominee_city,nominee_country,
      nominee_bio,unique_idea,key_takeaway,categories,consent,source_fingerprint
    ) VALUES('NOM-2027-TEST','Nominator','One','nominator@example.org','1',true,'Speaker','One','speaker@example.org','2','Amman','Jordan','Bio','Idea','Takeaway',ARRAY['Education'],true,'fingerprint')`);
    assert.equal((await nominationDb.query<{ count: number }>('SELECT count(*)::int AS count FROM speaker_nominations')).rows[0].count, 1);
    await nominationDb.exec('SET ROLE anon');
    await assert.rejects(nominationDb.query('SELECT * FROM speaker_nominations'));
    await nominationDb.exec('RESET ROLE');
  } finally { await nominationDb.close(); }
});


test('a recovery code is consumed at most once', async () => {
  const id = randomUUID();
  await db.query(`INSERT INTO admin_users(id,totp_backup_codes) VALUES($1,'["test-hash"]')`, [id]);
  const results = await Promise.all([1,2].map(() => db.query<any>(`SELECT consume_admin_backup_code($1,'test-hash') AS consumed`, [id])));
  assert.equal(results.filter(value => value.rows[0].consumed).length, 1);
});
